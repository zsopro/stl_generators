/**
 * js/meshImport.js
 * STL (bináris/ASCII) és 3MF import közös, formátumfüggetlen háló-adatmodellbe.
 *
 * Biztonsági elvek:
 * - A bemeneti Blobot nem módosítja.
 * - Méret- és elemszámkorlátokat alkalmaz.
 * - Hibás indexet, koordinátát, ZIP-struktúrát vagy nem támogatott 3MF-komponenst elutasít.
 * - A 3MF anyagazonosítókat háromszögönkénti metaadatként megőrzi.
 * - STL-nél a mértékegység nem állapítható meg a fájlból; az eredmény mm-ként kezelt, de ezt jelzi.
 */

import {
  DEFAULT_FILAMENT_COLOURS, MAX_SLICER_FILAMENTS, decodeTrianglePaint,
  parseBambuFilamentColours, parseBambuModelSettings, readTrianglePaintAttribute
} from "./slicerPaintEncoding.js";
import { MESH_IMPORT_LIMITS, assertLimit, makeMesh } from "./importedMesh.js";
import { millimetersPerUnit } from "./lengthUnits.js";
import { parseXmlTree } from "./xmlScanner.js";
import { readZip } from "./zipReader.js";

const textDecoder = new TextDecoder("utf-8", { fatal: true });
const probeDecoder = new TextDecoder("utf-8");
/** STL triangle soup -> indexed mesh: az azonos koordinátájú csúcsokat összevonja. */
function weldTriangleSoup(positions, indices) {
  const uniquePositions=[], remapped=new Uint32Array(indices.length), lookup=new Map();
  for(let i=0;i<indices.length;i++){
    const source=indices[i],offset=source*3,x=positions[offset],y=positions[offset+1],z=positions[offset+2];
    const key=x+","+y+","+z;
    let target=lookup.get(key);
    if(target===undefined){target=uniquePositions.length/3;lookup.set(key,target);uniquePositions.push(x,y,z);}
    remapped[i]=target;
  }
  return {positions:uniquePositions,indices:remapped};
}

function checkBlob(blob, limits) {
  if (!(blob instanceof Blob)) throw new TypeError("A modellimporthoz File vagy Blob szükséges.");
  assertLimit(blob.size, limits.maxFileBytes, "A fájlméret");
}
function readAsciiSTL(text, metadata, limits, tolerant = false) {
  if (!/^\s*solid(?:\s|$)/i.test(text) || (!tolerant && !/\bendsolid\b/i.test(text))) throw new Error("Az STL nem felismerhető érvényes ASCII STL szerkezetként.");
  const facets = text.match(/\bfacet\s+normal\b/gi) || [];
  assertLimit(facets.length, limits.maxTriangles, "Az STL háromszögszáma");
  const vertexPattern = /\bvertex\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)/gi;
  const positions = [], indices = [];
  let match, vertexBuffer = [], skippedInvalid = 0;
  while ((match = vertexPattern.exec(text))) {
    const xyz = match.slice(1, 4).map(Number);
    vertexBuffer.push(xyz);
    if (vertexBuffer.length === 3) {
      if (vertexBuffer.every(point => point.every(Number.isFinite))) {
        for (const point of vertexBuffer) { const index = positions.length / 3; positions.push(...point); indices.push(index); }
      } else if (tolerant) skippedInvalid++;
      else throw new Error("Az ASCII STL nem véges csúcskoordinátát tartalmaz.");
      vertexBuffer = [];
    }
  }
  const completeTriangles = indices.length / 3;
  if ((!tolerant && (completeTriangles !== facets.length || vertexBuffer.length)) || completeTriangles === 0) throw new Error("Az ASCII STL háromszög- és csúcsadatai hiányosak vagy nem egyeznek.");
  assertLimit(positions.length / 3, limits.maxVertices, "Az STL csúcsszáma");
  const welded = weldTriangleSoup(positions, indices);
  const warnings = [];
  if (tolerant && (!/\bendsolid\b/i.test(text) || completeTriangles + skippedInvalid !== facets.length || vertexBuffer.length)) warnings.push("Részleges STL-helyreállítás: csak a teljes és véges koordinátájú háromszögek kerültek át. Kihagyott hibás háromszögek: " + skippedInvalid + "; hiányos záró csúcsadatok: " + vertexBuffer.length + ".");
  return makeMesh(welded.positions, welded.indices, { ...metadata, format: "stl", unit: "unknown", unitWarning: "Az STL formátum nem tárol mértékegységet; a koordinátákat milliméterként kezeljük.", importWarnings: warnings, partial: warnings.length > 0 });
}
async function readSTL(blob, metadata, limits, tolerant = false) {
  const buffer = await blob.arrayBuffer();
  if (buffer.byteLength < 15) throw new Error("Az STL fájl túl rövid.");
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const binaryPossible = buffer.byteLength >= 84;
  const count = binaryPossible ? view.getUint32(80, true) : -1;
  const binaryLengthMatches = binaryPossible && 84 + count * 50 === buffer.byteLength;
  const prefix = probeDecoder.decode(bytes.subarray(0, Math.min(bytes.length, 512))).trimStart();
  const looksAscii = /^solid(?:\s|$)/i.test(prefix) && /\bvertex\b/i.test(probeDecoder.decode(bytes.subarray(0, Math.min(bytes.length, 8192))));
  if (!binaryLengthMatches && looksAscii) {
    return readAsciiSTL(probeDecoder.decode(bytes), metadata, limits, tolerant);
  }
  if (!binaryLengthMatches && !(tolerant && binaryPossible && buffer.byteLength > 84 && Math.floor((buffer.byteLength - 84) / 50) > 0 && Math.floor((buffer.byteLength - 84) / 50) < count)) throw new Error("Az STL fájl hossza nem egyezik a bináris fejléc háromszögszámával, és ASCII STL-ként sem olvasható.");
  const availableCount = binaryLengthMatches ? count : Math.floor((buffer.byteLength - 84) / 50);
  if (!availableCount) throw new Error("A csonka bináris STL-ben nem maradt teljes háromszög.");
  assertLimit(count, limits.maxTriangles, "Az STL fejléc szerinti háromszögszáma");
  assertLimit(availableCount * 3, limits.maxVertices, "Az STL csúcsszáma");
  const positions = [], indices = [];
  let skippedInvalid = 0;
  for (let face = 0; face < availableCount; face++) {
    const offset = 84 + face * 50 + 12, triangle = [];
    for (let corner = 0; corner < 3; corner++) {
      const point = [];
      for (let axis = 0; axis < 3; axis++) point.push(view.getFloat32(offset + corner * 12 + axis * 4, true));
      triangle.push(point);
    }
    if (!triangle.every(point => point.every(Number.isFinite))) {
      if (!tolerant) throw new Error(`Nem véges STL koordináta a(z) ${face}. háromszögnél.`);
      skippedInvalid++; continue;
    }
    for (const point of triangle) { const index = positions.length / 3; positions.push(...point); indices.push(index); }
  }
  if (!indices.length) throw new Error("A bináris STL-ben nem maradt teljes, véges koordinátájú háromszög.");
  const welded = weldTriangleSoup(positions, indices);
  const warnings = [];
  if (!binaryLengthMatches) warnings.push("Csonka bináris STL: a fejléc " + count + " háromszöget jelez, de csak " + availableCount + " teljes háromszög olvasható ki.");
  if (skippedInvalid) warnings.push("Részleges STL-helyreállítás: " + skippedInvalid + " háromszög kimaradt, mert nem véges (NaN vagy végtelen) koordinátát tartalmazott.");
  return makeMesh(welded.positions, welded.indices, { ...metadata, format: "stl", unit: "unknown", unitWarning: "Az STL formátum nem tárol mértékegységet; a koordinátákat milliméterként kezeljük.", importWarnings: warnings, partial: warnings.length > 0 });
}

function salvage3MFModel(xml, metadata, limits) {
  const sourceXml = xml;
  const meshMatch = /<mesh\b([\s\S]*?)(?:<\/mesh>|$)/i.exec(sourceXml);
  if (!meshMatch) throw new Error("A sérült 3MF XML-ben nem található kinyerhető mesh elem.");
  xml = meshMatch[1];
  const positions = [], indices = [], originalToCompact = [];
  let skippedVertices = 0, skippedTriangles = 0;
  const readAttr = (raw, key) => {
    const re = new RegExp(key + "\\s*=\\s*([\"'])(.*?)\\1", "i"), match = re.exec(raw);
    return match ? match[2] : null;
  };
  const vertexPattern = /<vertex\b([^>]*)\/?\s*>/gi;
  const trianglePattern = /<triangle\b([^>]*)\/?\s*>/gi;
  let match;
  while ((match = vertexPattern.exec(xml))) {
    const point = ["x","y","z"].map(k => Number(readAttr(match[1], k)));
    if (!point.every(Number.isFinite)) { originalToCompact.push(-1); skippedVertices++; continue; }
    originalToCompact.push(positions.length / 3); positions.push(...point);
    assertLimit(positions.length / 3, limits.maxVertices, "A 3MF csúcsszáma");
  }
  while ((match = trianglePattern.exec(xml))) {
    const face = ["v1","v2","v3"].map(k => Number(readAttr(match[1], k)));
    if (!face.every(Number.isInteger) || face.some(v => v < 0 || v >= originalToCompact.length || originalToCompact[v] < 0)) { skippedTriangles++; continue; }
    indices.push(...face.map(v => originalToCompact[v]));
    assertLimit(indices.length / 3, limits.maxTriangles, "A 3MF háromszögszáma");
  }
  if (!positions.length || !indices.length) throw new Error("A sérült 3MF XML-ből nem sikerült érvényes csúcsokból álló teljes háromszöghálót kinyerni.");
  const unitMatch = /<model\b[^>]*\bunit\s*=\s*["'](micron|millimeter|centimeter|inch|foot|meter)["']/i.exec(sourceXml);
  const scale = millimetersPerUnit(unitMatch?.[1] || "millimeter");
  for (let i=0;i<positions.length;i++) positions[i] *= scale;
  const warnings = ["Részleges 3MF-helyreállítás: sérült XML-ből történt adatkinyerés; a build-transzformációk és anyag-hozzárendelések nem garantáltak."];
  if (skippedVertices || skippedTriangles) warnings.push("Kihagyott elemek: " + skippedVertices + " hibás csúcs, " + skippedTriangles + " hibás vagy érvénytelen csúcsra hivatkozó háromszög.");
  // A sikeres részleges import nem veszteségmentes helyreállítás: a mesh-en
  // kívüli adatok elvesztését külön, strukturáltan is jelezzük.
  const declaredObjects = (sourceXml.match(/<object\b/gi) || []).length;
  const recovery = Object.freeze({
    mode: "salvaged-xml",
    lossless: false,
    declaredObjectCount: declaredObjects,
    recoveredObjectCount: 1,
    skippedVertices, skippedTriangles,
    lost: Object.freeze({
      objectHierarchy: declaredObjects > 1,
      buildTransforms: /<build\b/i.test(sourceXml),
      materials: /<basematerials\b|<colorgroup\b/i.test(sourceXml),
      textures: /<texture2d\b/i.test(sourceXml),
      slicerPaint: /\s(?:paint_color|(?:slic3rpe:)?mmu_segmentation)=/i.test(sourceXml)
    })
  });
  const lostNames = Object.entries(recovery.lost).filter(([, value]) => value).map(([key]) => ({
    objectHierarchy: "objektumhierarchia", buildTransforms: "build-transzformációk",
    materials: "anyagok és színek", textures: "textúrák", slicerPaint: "szeletelő-festés"
  })[key]);
  if (lostNames.length) warnings.push("A helyreállítás során elveszett adatok: " + lostNames.join(", ") + ". A geometrián kívüli adatok nem rekonstruálhatók ebből a fájlból.");
  return makeMesh(positions, indices, { ...metadata, format:"3mf", unit:"millimeter", partial:true, importWarnings:warnings, recovery });
}
function xmlDocument(entries, path) {
  const data = entries.get(path);
  if (!data) throw new Error("A 3MF csomagból hiányzik: " + path);
  const xml = textDecoder.decode(data);
  if (typeof DOMParser === "function") {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("Hibás XML a 3MF csomagban: " + path);
    return doc;
  }
  // A DOMParser nélküli (worker/Node) útvonal ugyanazt a 3MF-hibaüzenetet adja.
  try { return parseXmlTree(xml); }
  catch (error) { throw new Error("Hibás XML a 3MF csomagban: " + path + " (" + error.message + ")"); }
}
function children(node, name) { return node?.children ? Array.from(node.children).filter(child => child.localName === name) : []; }
/**
 * 3MF mátrix: sorvektoros konvenció (x' = m00·x + m10·y + m20·z + m30), forrásegységben.
 * A visszaadott belső alak soronként az x', y', z' együtthatóit, majd az mm-re váltott eltolást tartalmazza.
 */
function parseTransform(raw, unitScale = 1) {
  if (!raw) return [1,0,0,0,1,0,0,0,1,0,0,0];
  const values = raw.trim().split(/\s+/).map(Number);
  if (values.length !== 12 || !values.every(Number.isFinite)) throw new Error("A 3MF build transzformációja érvénytelen.");
  const [a,b,c, d,e,f, g,h,i, x,y,z] = values;
  return [a,d,g, b,e,h, c,f,i, x*unitScale,y*unitScale,z*unitScale];
}
function transformPoint(point, m) {
  const [x,y,z] = point;
  return [m[0]*x+m[1]*y+m[2]*z+m[9], m[3]*x+m[4]*y+m[5]*z+m[10], m[6]*x+m[7]*y+m[8]*z+m[11]];
}
function composeTransform(a, b) {
  const out = new Array(12);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      out[row * 3 + col] = a[row * 3] * b[col] + a[row * 3 + 1] * b[3 + col] + a[row * 3 + 2] * b[6 + col];
    }
    out[9 + row] = a[row * 3] * b[9] + a[row * 3 + 1] * b[10] + a[row * 3 + 2] * b[11] + a[9 + row];
  }
  return out;
}
function transformDeterminant(m) {
  return m[0] * (m[4] * m[8] - m[5] * m[7])
    - m[1] * (m[3] * m[8] - m[5] * m[6])
    + m[2] * (m[3] * m[7] - m[4] * m[6]);
}
/**
 * Toleráns módban a szerkezeti elemzés bármely hibája után megpróbáljuk a
 * nyers modell-XML-ből kinyerni a hálót; a veszteséget a recovery jelentés írja le.
 */
async function read3MF(blob, metadata, limits, tolerant = false) {
  try { return await read3MFStructured(blob, metadata, limits, tolerant); }
  catch (error) {
    if (!tolerant) throw error;
    let entries;
    try { entries = await readZip(blob, limits, true); } catch { throw error; }
    const candidate = [...entries.entries()].find(([name]) => /(^|\/)3dmodel\.model$/i.test(name));
    if (!candidate) throw error;
    // A helyreállítás nem nyelheti el a tényleges okot: ha a mentés maga is
    // elbukik (például Production Extension csomagnál, ahol a gyökér
    // 3dmodel.model nem tartalmaz mesh elemet), az EREDETI szerkezeti hibát
    // dobjuk tovább, nem a mentés általános üzenetét.
    let salvaged;
    try { salvaged = salvage3MFModel(probeDecoder.decode(candidate[1]), metadata, limits); }
    catch { throw error; }
    // A szerkezeti hiba oka megőrződik, hogy a felület ne csak azt mutassa, MI
    // veszett el, hanem azt is, MIÉRT kellett helyreállítani.
    if (salvaged.recovery) {
      salvaged.recovery = Object.freeze({ ...salvaged.recovery, cause: error?.message || String(error) });
    }
    return salvaged;
  }
}

async function read3MFStructured(blob, metadata, limits, tolerant = false) {
  const entries = await readZip(blob, limits, tolerant);
  let rels;
  try { rels = xmlDocument(entries, "_rels/.rels"); }
  catch (error) {
    const candidate = [...entries.entries()].find(([name]) => /(^|\/)3dmodel\.model$/i.test(name));
    if (tolerant && candidate) return salvage3MFModel(probeDecoder.decode(candidate[1]), metadata, limits);
    throw error;
  }
  const relationship = Array.from(rels.getElementsByTagName("*")).find(node => node.localName === "Relationship" && /3dmodel$/i.test(node.getAttribute("Type") || ""));
  if (!relationship) throw new Error("A 3MF gyökérkapcsolat nem mutat modellfájlra.");
  const target = (relationship.getAttribute("Target") || "").replace(/^\//, "");
  if (!target || target.includes("\\") || target.split("/").includes("..")) throw new Error("A 3MF modellkapcsolat útvonala érvénytelen.");
  const modelPath = target;
  let doc;
  try { doc = xmlDocument(entries, modelPath); }
  catch (error) { if (tolerant) return salvage3MFModel(probeDecoder.decode(entries.get(modelPath) || new Uint8Array()), metadata, limits); throw error; }
  const root = doc.documentElement;
  if (root.localName !== "model") throw new Error("A 3MF modell XML gyökéreleme nem model.");
  const unitName = root.getAttribute("unit") || "millimeter";
  const unitScale = millimetersPerUnit(unitName);
  if (!unitScale) throw new Error("A 3MF nem támogatott vagy ismeretlen mértékegységet használ: " + unitName);
  const resources = children(root, "resources")[0], build = children(root, "build")[0];
  if (!resources || !build) throw new Error("A 3MF modellből hiányzik a resources vagy build elem.");
  const objects = new Map();
  const materialGroups = new Map();
  const normalize3MFColor = raw => {
    const value=String(raw||"");
    return /^#?[0-9a-f]{8}$/i.test(value)&&value.slice(-2).toUpperCase()==="FF"?value.slice(0,-2):value||null;
  };
  // Production Extension (Bambu Studio, OrcaSlicer): a komponens és a build item külön modellfájlra mutathat (p:path).
  const queuedPaths = new Set([modelPath]);
  const referencedPath = node => (node.getAttribute("p:path") || node.getAttribute("path") || "").replace(/^\//, "");
  const scopedId = (path, id) => id === null || path === modelPath ? id : path + "#" + id;
  // Bambu Studio / PrusaSlicer többanyagú festés: a csomagszintű objektum-extruderek
  // és filament-színek; a háromszögenkénti festést a readResources olvassa.
  const objectSettings = entries.has("Metadata/model_settings.config")
    ? parseBambuModelSettings(probeDecoder.decode(entries.get("Metadata/model_settings.config"))) : new Map();
  const filamentColours = entries.has("Metadata/project_settings.config")
    ? parseBambuFilamentColours(probeDecoder.decode(entries.get("Metadata/project_settings.config"))) : [];
  const slicerPaint = { paintedTriangles: 0, subdividedTriangles: 0, filaments: new Set(), objectExtruders: objectSettings.size };
  // A veszteségjelentés minden modellrészt (Production Extension) figyelembe vesz.
  const unsupportedFound = new Set();
  let declaredObjectCount = 0, hasTextures = false;
  const readResources = (resources, path, unitScale) => {
    declaredObjectCount += children(resources, "object").length;
    if (children(resources, "texture2dgroup").length) hasTextures = true;
    for (const name of ["compositematerials", "multiproperties", "pbspeculardisplayproperties", "pbmetallicdisplayproperties"]) {
      if (children(resources, name).length) unsupportedFound.add(name);
    }
    const scoped = id => scopedId(path, id);
    const reference = (node, id) => {
      const target = referencedPath(node) || path;
      if (target.includes("\\") || target.split("/").includes("..")) throw new Error("A 3MF komponens modellútvonala érvénytelen.");
      queuedPaths.add(target);
      return scopedId(target, id);
    };
    for (const group of children(resources, "basematerials")) {
      const id = group.getAttribute("id");
      materialGroups.set(scoped(id), children(group, "base").map((base, index) => ({ id: index, type: "base", name: base.getAttribute("name") || "", color: normalize3MFColor(base.getAttribute("displaycolor")) })));
    }
    for (const group of children(resources, "colorgroup")) {
      const id = group.getAttribute("id");
      materialGroups.set(scoped(id), children(group, "color").map((color, index) => ({ id: index, type: "color", name: "", color: normalize3MFColor(color.getAttribute("color")) })));
    }
    for (const object of children(resources, "object")) {
      const id = object.getAttribute("id"), mesh = children(object, "mesh")[0], componentsNode = children(object, "components")[0];
      if (!id) throw new Error("A 3MF objektum azonosítója hiányzik.");
      if (!mesh && !componentsNode) continue;
      if (mesh && componentsNode) throw new Error("A 3MF objektum egyszerre tartalmaz mesh és components geometriát; ez a kevert szerkezet jelenleg nem támogatott.");
      if (componentsNode) {
        const components = children(componentsNode, "component").map(component => {
          const objectid = component.getAttribute("objectid");
          if (!objectid) throw new Error("A 3MF komponens objektumazonosítója hiányzik.");
          return { objectid: reference(component, objectid), transform: parseTransform(component.getAttribute("transform"), unitScale) };
        });
        objects.set(scoped(id), { type: "components", sourceId: id, name: object.getAttribute("name") || `Object ${id}`, components, skippedVertices: 0, skippedTriangles: 0 });
        continue;
      }
      const vertexNodes = children(children(mesh, "vertices")[0] || {}, "vertex");
      const triangleNodes = children(children(mesh, "triangles")[0] || {}, "triangle");
      // 3MF object-level properties are defaults inherited by triangles that
      // do not declare their own pid/p1 pair.
      const objectPid = scoped(object.getAttribute("pid"));
      const objectPindexRaw = object.getAttribute("pindex");
      const objectPindex = objectPindexRaw === null ? null : Number(objectPindexRaw);
      const objectDefaultValid = objectPid && objectPindex !== null &&
        Number.isInteger(objectPindex) && objectPindex >= 0 &&
        materialGroups.has(objectPid) && objectPindex < materialGroups.get(objectPid).length;
      // A model_settings.config a fájl saját (nem hatókörözött) objektumazonosítóit használja.
      const objectExtruder = objectSettings.get(id)?.extruder || null;
      assertLimit(vertexNodes.length, limits.maxVertices, "A 3MF objektum csúcsszáma");
      assertLimit(triangleNodes.length, limits.maxTriangles, "A 3MF objektum háromszögszáma");
      const vertices = vertexNodes.map((node, index) => {
        const point = ["x","y","z"].map(axis => {
          const raw = node.getAttribute(axis);
          return raw === null || raw.trim() === "" ? NaN : Number(raw);
        });
        if (!point.every(Number.isFinite)) {
          if (!tolerant) throw new Error(`Érvénytelen 3MF csúcskoordináta: objektum ${id}, csúcs ${index}.`);
          return null;
        }
        return point.map(value => value * unitScale);
      });
      let skippedVertices = vertices.filter(vertex => vertex === null).length;
      let skippedTriangles = 0;
      const triangles = [];
      for (let index = 0; index < triangleNodes.length; index++) {
        const node = triangleNodes[index];
        const ids = ["v1","v2","v3"].map(key => {
          const raw = node.getAttribute(key), value = raw === null || raw.trim() === "" ? NaN : Number(raw);
          return Number.isInteger(value) ? value : -1;
        });
        if (ids.some(value => value < 0 || value >= vertices.length || vertices[value] === null)) {
          if (!tolerant) throw new Error(`Érvénytelen 3MF háromszögindex: objektum ${id}, háromszög ${index}.`);
          skippedTriangles++; continue;
        }
        let pid = scoped(node.getAttribute("pid")), p1 = node.getAttribute("p1");
        if (pid === null && p1 === null && objectDefaultValid) {
          pid = objectPid;
          p1 = String(objectPindex);
        }
        if (pid && p1 !== null && materialGroups.has(pid)) {
          const materialIndex = Number(p1);
          if (!Number.isInteger(materialIndex) || materialIndex < 0 || materialIndex >= materialGroups.get(pid).length) {
            if (!tolerant) throw new Error("Érvénytelen 3MF anyagindex.");
            skippedTriangles++; continue;
          }
        }
        let filament = objectExtruder;
        const paintRaw = readTrianglePaintAttribute(node);
        if (paintRaw) {
          let decoded = null;
          try { decoded = decodeTrianglePaint(paintRaw); }
          catch (error) {
            if (!tolerant) throw new Error(`Érvénytelen szeletelő festés: objektum ${id}, háromszög ${index} (${error.message}).`);
            skippedTriangles++; continue;
          }
          if (decoded.leaves.some(leaf => leaf.state > MAX_SLICER_FILAMENTS)) {
            if (!tolerant) throw new Error(`A szeletelő festés túllépi a ${MAX_SLICER_FILAMENTS} filamentet: objektum ${id}, háromszög ${index}.`);
            skippedTriangles++; continue;
          }
          slicerPaint.paintedTriangles++;
          if (decoded.subdivided) slicerPaint.subdividedTriangles++;
          if (decoded.dominantState > 0) filament = decoded.dominantState;
        }
        if (filament) slicerPaint.filaments.add(filament);
        triangles.push({ ids, pid, p1: p1 === null ? null : Number(p1), filament: filament || null });
      }
      objects.set(scoped(id), { type: "mesh", sourceId: id, name: object.getAttribute("name") || `Object ${id}`, vertices, triangles, skippedVertices, skippedTriangles });
    }
    return reference;
  };
  const referenceFromRoot = readResources(resources, modelPath, unitScale);
  const buildItems = children(build, "item").map(item => ({ objectId: referenceFromRoot(item, item.getAttribute("objectid")), item }));
  // A Set bejárása a közben felvett útvonalakra is kiterjed.
  for (const path of queuedPaths) {
    if (path === modelPath) continue;
    const partRoot = xmlDocument(entries, path).documentElement, partUnit = partRoot.getAttribute("unit") || "millimeter";
    if (millimetersPerUnit(partUnit) === null) throw new Error("A 3MF nem támogatott vagy ismeretlen mértékegységet használ: " + partUnit);
    const partResources = children(partRoot, "resources")[0];
    if (partResources) readResources(partResources, path, millimetersPerUnit(partUnit));
  }
  const positions = [], indices = [], triangleMaterials = [], materials = [];
  const materialLookup = new Map();
  for (const [groupId, group] of materialGroups) for (const item of group) {
    const key = groupId + ":" + item.id; materialLookup.set(key, materials.length); materials.push({ ...item, groupId });
  }
  // 3MF permits triangles without a pid/p1 material assignment even when
  // other triangles in the same model use base/color groups. Generic Asset
  // requires every triangle material index to reference a real material.
  // Add a neutral fallback entry instead of leaking the 0xFFFFFFFF sentinel.
  // A szeletelő festés filamentjei akkor is anyagot jelentenek, ha a
  // 3MF core resources nem tartalmaz hozzájuk basematerials bejegyzést.
  const filamentMaterialIndex = new Map();
  // project_settings.config nélkül (pl. saját exportunk) az anyagpaletta színét vesszük át,
  // de csak akkor, ha az adott filament minden háromszöge ugyanazt a színt hivatkozza.
  const faceColours = new Map();
  for (const object of objects.values()) for (const face of object.triangles || []) {
    if (!face.filament) continue;
    const at = face.pid && face.p1 !== null ? materialLookup.get(face.pid + ":" + face.p1) : undefined;
    if (!faceColours.has(face.filament)) faceColours.set(face.filament, new Set());
    faceColours.get(face.filament).add(at === undefined ? null : materials[at].color);
  }
  const paletteColourFor = filament => {
    const own = faceColours.get(filament);
    // Csak akkor vezethető le szín, ha a filament minden háromszöge ugyanarra az
    // egy palettabejegyzésre hivatkozik. Ha két filament UGYANAZT a színt használja,
    // az nem többértelműség, hanem duplikátum: a szín akkor is helyes mindkettőre,
    // ezért itt nincs egyediségi szűrés. (Korábban volt, és az azonos színű
    // alkatrészeket az alapértelmezett palettára dobta vissza.)
    if (own?.size !== 1) return null;
    const [colour] = own;
    return colour;
  };
  for (const filament of [...slicerPaint.filaments].sort((a, b) => a - b)) {
    const colour = filamentColours[filament - 1] || paletteColourFor(filament) || DEFAULT_FILAMENT_COLOURS[(filament - 1) % DEFAULT_FILAMENT_COLOURS.length];
    filamentMaterialIndex.set(filament, materials.length);
    materials.push({ id: "filament-" + filament, type: "filament", name: "Filament " + filament, color: colour, filament });
  }
  const materialIndexForFace = face => {
    if (face.filament && filamentMaterialIndex.has(face.filament)) return filamentMaterialIndex.get(face.filament);
    const key = face.pid && face.p1 !== null ? face.pid + ":" + face.p1 : null;
    return key && materialLookup.has(key) ? materialLookup.get(key) : -1;
  };
  const hasUnassignedMaterial=[...objects.values()].some(object=>object.type==="mesh"&&object.triangles.some(face=>materialIndexForFace(face)<0));
  const defaultMaterialIndex=hasUnassignedMaterial?materials.length:-1;
  if(hasUnassignedMaterial)materials.push({id:"default",type:"default",name:"Default",color:"#E2E8F0"});
  const assemblyParts = [];
  let instanceSequence = 0;
  const toMatrix4 = matrix => [
    matrix[0],matrix[3],matrix[6],0, matrix[1],matrix[4],matrix[7],0,
    matrix[2],matrix[5],matrix[8],0,
    matrix[9],matrix[10],matrix[11],1
  ];
  const boundsForPart = points => {
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<points.length;i+=3)for(let axis=0;axis<3;axis++){min[axis]=Math.min(min[axis],points[i+axis]);max[axis]=Math.max(max[axis],points[i+axis]);}
    if(!points.length)return {min:[0,0,0],max:[0,0,0],size:[0,0,0]};
    return {min,max,size:max.map((v,i)=>v-min[i])};
  };
  const appendObject = (objectId, matrix, ancestry = [], parentId = null, localMatrix = [1,0,0,0,1,0,0,0,1,0,0,0]) => {
    const object = objects.get(objectId);
    if (!object) throw new Error("A 3MF build vagy komponens ismeretlen objektumra hivatkozik: " + objectId);
    if (ancestry.includes(objectId)) throw new Error("A 3MF komponenshierarchia körkörös hivatkozást tartalmaz: " + [...ancestry, objectId].join(" → "));
    if (ancestry.length >= 128) throw new Error("A 3MF komponenshierarchia túllépi a biztonságos 128 szintű mélységet.");
    const instanceId = "3mf-instance-" + (++instanceSequence);
    if (object.type === "components") {
      assemblyParts.push({id:instanceId,name:object.name,kind:"group",parentId,
        transform:{localMatrix:toMatrix4(localMatrix),worldMatrix:toMatrix4(matrix)},bounds:{min:[0,0,0],max:[0,0,0],size:[0,0,0]},triangleCount:0,vertexCount:0,selectable:false,
        sourceRef:{objectId:String(object.sourceId)}});
      const nextAncestry = [...ancestry, objectId];
      for (const component of object.components) {
        const world = composeTransform(matrix, component.transform);
        appendObject(component.objectid, world, nextAncestry, instanceId, component.transform);
      }
      return;
    }
    const localPositions=[],localIndices=[],materialIds=new Set(),localMaterialIndices=[];
    const vertexMap = new Array(object.vertices.length).fill(-1);
    for(let i=0;i<object.vertices.length;i++){const vertex=object.vertices[i];if(!vertex)continue;vertexMap[i]=localPositions.length/3;localPositions.push(...vertex);}
    for(const face of object.triangles){
      const [a,b,d]=face.ids.map(index=>vertexMap[index]);
      if([a,b,d].some(value=>value<0))continue;
      localIndices.push(a,b,d);
      const faceIndex=materialIndexForFace(face);
      const materialIndex=faceIndex>=0?faceIndex:defaultMaterialIndex;
      if(materialIndex>=0)materialIds.add(String(materialIndex));
      localMaterialIndices.push(materialIndex);
    }
    assemblyParts.push({id:instanceId,name:object.name,kind:"mesh",parentId,
      transform:{localMatrix:toMatrix4(localMatrix),worldMatrix:toMatrix4(matrix)},
      geometry:{positions:Float32Array.from(localPositions),indices:Uint32Array.from(localIndices)},
      bounds:boundsForPart(localPositions),triangleCount:localIndices.length/3,vertexCount:localPositions.length/3,
      materialIds:[...materialIds],selectable:localIndices.length>0,sourceRef:{objectId:String(object.sourceId)},metadata:{triangleMaterialIndices:localMaterialIndices}});
    const base = positions.length / 3, vertexMapForWorld = new Array(object.vertices.length).fill(-1);
    for (let vertexIndex = 0; vertexIndex < object.vertices.length; vertexIndex++) {
      const vertex = object.vertices[vertexIndex];
      if (!vertex) continue;
      const transformed = transformPoint(vertex, matrix);
      if (!transformed.every(Number.isFinite)) {
        if (!tolerant) throw new Error("A 3MF transzformáció nem véges koordinátát eredményezett.");
        object.skippedVertices++;
        continue;
      }
      vertexMapForWorld[vertexIndex] = positions.length / 3;
      positions.push(...transformed);
    }
    const reverse = transformDeterminant(matrix) < 0;
    for (const face of object.triangles) {
      const [oldA, oldB, oldC] = face.ids, a = vertexMapForWorld[oldA], b = vertexMapForWorld[oldB], cc = vertexMapForWorld[oldC];
      if ([a,b,cc].some(value => value < 0)) { if (!tolerant) throw new Error("A 3MF háromszög hibás csúcsra hivatkozik."); object.skippedTriangles++; continue; }
      if (reverse) indices.push(a, cc, b);
      else indices.push(a, b, cc);
      const faceMaterial = materialIndexForFace(face);
      triangleMaterials.push(faceMaterial >= 0 ? faceMaterial : defaultMaterialIndex);
    }
    assertLimit(positions.length / 3, limits.maxVertices, "A 3MF összesített csúcsszáma");
    assertLimit(indices.length / 3, limits.maxTriangles, "A 3MF összesített háromszögszáma");
  };
  if (!buildItems.length) throw new Error("A 3MF build elem nem tartalmaz nyomtatható item elemet.");
  for (const { objectId, item } of buildItems) {
    const transform = parseTransform(item.getAttribute("transform"), unitScale);
    appendObject(objectId, transform, [], null, transform);
  }
  const skippedVertices = [...objects.values()].reduce((sum, object) => sum + object.skippedVertices, 0);
  const skippedTriangles = [...objects.values()].reduce((sum, object) => sum + object.skippedTriangles, 0);
  const partialWarnings = skippedVertices || skippedTriangles ? ["Részleges 3MF-import: " + skippedVertices + " hibás csúcs és " + skippedTriangles + " hibás háromszög kimaradt. A beolvasott érvényes geometria megmaradt."] : [];
  const unsupportedResources = [...unsupportedFound];
  const recovery = Object.freeze({
    mode: partialWarnings.length ? "partial" : "complete",
    // A kihagyott (sem mesh, sem components) objektumok is veszteséget jelentenek,
    // ezért az objektumszám egyezése is feltétele a veszteségmentességnek —
    // különben a felület el sem jutna a jelentés kiírásáig.
    lossless: !partialWarnings.length && !unsupportedResources.length && !hasTextures
      && declaredObjectCount === objects.size,
    declaredObjectCount,
    recoveredObjectCount: objects.size,
    skippedVertices, skippedTriangles,
    lost: Object.freeze({
      objectHierarchy: false,
      buildTransforms: false,
      materials: false,
      textures: hasTextures,
      slicerPaint: false,
      unsupportedResources: Object.freeze(unsupportedResources)
    })
  });
  return makeMesh(positions, indices, {
    ...metadata, format: "3mf", unit: "millimeter", coordinateSystem:"right-handed",upAxis:"Z",handedness:"right",partial: partialWarnings.length > 0,
    materials, triangleMaterials: materials.length ? triangleMaterials : null, assemblyParts, recovery,
    slicerPaint: slicerPaint.paintedTriangles || slicerPaint.objectExtruders
      ? { paintedTriangles: slicerPaint.paintedTriangles, subdividedTriangles: slicerPaint.subdividedTriangles,
          objectExtruders: slicerPaint.objectExtruders, filaments: [...slicerPaint.filaments].sort((a, b) => a - b) }
      : null,
    importWarnings: [...partialWarnings,
      ...(unsupportedResources.length ? ["A 3MF a következő, még nem támogatott erőforrástípusokat tartalmazza: " + unsupportedResources.join(", ") + ". Ezek megjelenítési tulajdonságai kimaradtak, a geometria beolvasásra került."] : []),
      ...(slicerPaint.subdividedTriangles ? ["A szeletelő festés " + slicerPaint.subdividedTriangles + " háromszöget részterületekre oszt; az import a domináns filamentet rendeli a teljes háromszöghöz, ezért a színhatár kissé eltérhet a szeletelőben látottól."] : []),
      ...(hasTextures ? ["A 3MF textúra-alapú anyagok importja még nem támogatott; a textúrák nem jelennek meg, de a geometria beolvasásra került."] : [])]
  });
}

/** Fájlimport: { mesh, source, warnings }. A source az eredeti File/Blob referenciája. */
export async function import3DModel(file, options = {}) {
  const limits = { ...MESH_IMPORT_LIMITS, ...(options.limits || {}) };
  checkBlob(file, limits);
  const name = String(file.name || options.name || "model");
  const extension = name.split(".").pop().toLowerCase();
  const metadata = { sourceName: name };
  let mesh;
  if (extension === "stl") mesh = await readSTL(file, metadata, limits, options.tolerant === true);
  else if (extension === "3mf") mesh = await read3MF(file, metadata, limits, options.tolerant === true);
  else throw new Error("Nem támogatott fájlformátum. Jelenleg STL (bináris/ASCII) és 3MF importálható.");
  return { mesh, source: file, warnings: [...(mesh.unitWarning ? [mesh.unitWarning] : []), ...mesh.importWarnings] };
}

export { MESH_IMPORT_LIMITS };
