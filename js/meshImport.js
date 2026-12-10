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

const DEFAULT_LIMITS = Object.freeze({
  maxFileBytes: 256 * 1024 * 1024,
  maxExpandedBytes: 512 * 1024 * 1024,
  maxVertices: 5_000_000,
  maxTriangles: 5_000_000
});
const textDecoder = new TextDecoder("utf-8", { fatal: true });
const probeDecoder = new TextDecoder("utf-8");
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function assertLimit(value, max, label) {
  if (!Number.isSafeInteger(value) || value < 0 || value > max) {
    throw new Error(`${label} túllépi a biztonsági korlátot (${max.toLocaleString("hu-HU")}).`);
  }
}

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

function makeMesh(positions, indices, metadata = {}) {
  if (!positions.length || !indices.length || indices.length % 3) throw new Error("A fájl nem tartalmaz teljes, nem üres háromszöghálót.");
  const vertexCount = positions.length / 3, triangleCount = indices.length / 3;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const value = positions[i + axis];
      if (!Number.isFinite(value)) throw new Error(`Nem véges koordináta található a(z) ${i / 3}. csúcsnál.`);
      min[axis] = Math.min(min[axis], value); max[axis] = Math.max(max[axis], value);
    }
  }
  for (let i = 0; i < indices.length; i++) {
    const index = indices[i];
    if (!Number.isInteger(index) || index < 0 || index >= vertexCount) throw new Error(`Érvénytelen hálóindex a(z) ${i}. pozíción.`);
  }
  return {
    positions: Float32Array.from(positions),
    indices: Uint32Array.from(indices),
    vertexCount, triangleCount,
    bounds: { min, max, size: max.map((v, i) => v - min[i]) },
    format: metadata.format || "unknown",
    unit: metadata.unit || "unknown",
    unitWarning: metadata.unitWarning || null,
    sourceName: metadata.sourceName || "",
    triangleMaterials: metadata.triangleMaterials ? Uint32Array.from(metadata.triangleMaterials) : null,
    materials: metadata.materials || [],
    importWarnings: metadata.importWarnings || [],\n    partial: metadata.partial === true
  };
}
function checkBlob(blob, limits) {
  if (!(blob instanceof Blob)) throw new TypeError("A modellimporthoz File vagy Blob szükséges.");
  assertLimit(blob.size, limits.maxFileBytes, "A fájlméret");
}
function readAsciiSTL(text, metadata, limits, tolerant = false) {
  if (!/^\s*solid(?:\s|$)/i.test(text) || (!tolerant && !/\bendsolid\b/i.test(text))) throw new Error("Az STL nem felismerhető érvényes ASCII STL szerkezetként.");
  const positions = [], indices = [];
  const facets = text.match(/\bfacet\s+normal\b/gi) || [];
  assertLimit(facets.length, limits.maxTriangles, "Az STL háromszögszáma");
  const vertexPattern = /\bvertex\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)/gi;
  let match;
  while ((match = vertexPattern.exec(text))) {
    const xyz = match.slice(1, 4).map(Number);
    if (!xyz.every(Number.isFinite)) throw new Error("Az ASCII STL nem véges csúcskoordinátát tartalmaz.");
    const index = positions.length / 3;
    positions.push(...xyz); indices.push(index);
  }
  const completeVertices = Math.floor(indices.length / 3) * 3;
  if ((!tolerant && positions.length / 9 !== facets.length) || completeVertices === 0) throw new Error("Az ASCII STL háromszög- és csúcsadatai hiányosak vagy nem egyeznek.");
  positions.length = completeVertices; indices.length = completeVertices;
  assertLimit(positions.length / 3, limits.maxVertices, "Az STL csúcsszáma");
  const welded = weldTriangleSoup(positions, indices);
  const warnings = tolerant && (!/\bendsolid\b/i.test(text) || completeVertices / 3 !== facets.length) ? ["Részleges STL-helyreállítás: csak a teljesen kiolvasható háromszögek kerültek át; a hiányos adat kimaradt."] : [];
  return makeMesh(welded.positions, welded.indices, { ...metadata, format: "stl", unit: "unknown", unitWarning: "Az STL formátum nem tárol mértékegységet; a koordinátákat milliméterként kezeljük.", importWarnings:warnings, partial:warnings.length>0 });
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
  const positions = new Float32Array(availableCount * 9), indices = new Uint32Array(availableCount * 3);
  for (let face = 0; face < availableCount; face++) {
    const offset = 84 + face * 50 + 12;
    for (let corner = 0; corner < 3; corner++) {
      const vertex = face * 3 + corner;
      indices[vertex] = vertex;
      for (let axis = 0; axis < 3; axis++) {
        const value = view.getFloat32(offset + corner * 12 + axis * 4, true);
        if (!Number.isFinite(value)) throw new Error(`Nem véges STL koordináta a(z) ${face}. háromszögnél.`);
        positions[vertex * 3 + axis] = value;
      }
    }
  }
  const welded = weldTriangleSoup(positions, indices);
  const warnings = !binaryLengthMatches ? ["Csonka bináris STL: a fejléc " + count + " háromszöget jelez, de csak " + availableCount + " teljes háromszög olvasható ki."] : [];
  return makeMesh(welded.positions, welded.indices, { ...metadata, format: "stl", unit: "unknown", unitWarning: "Az STL formátum nem tárol mértékegységet; a koordinátákat milliméterként kezeljük.", importWarnings:warnings, partial:warnings.length>0 });
}

async function inflateRaw(bytes, expectedSize) {
  if (typeof DecompressionStream !== "function") throw new Error("A böngésző nem támogatja a ZIP deflate-raw kibontását; ehhez korszerű böngésző szükséges.");
  let stream;
  try { stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")); }
  catch { throw new Error("A böngésző nem tudta elindítani a 3MF ZIP tömörített adatának kibontását."); }
  const reader = stream.getReader(), chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > expectedSize) { await reader.cancel(); throw new Error("A 3MF kibontott bejegyzése nagyobb a ZIP fejlécben megadott méretnél."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  if (total !== expectedSize) throw new Error("A 3MF ZIP kibontott mérete nem egyezik a fejlécben megadott értékkel.");
  const result = new Uint8Array(total); let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
  return result;
}
async function readZipStrict(blob, limits) {
  const buffer = await blob.arrayBuffer(), bytes = new Uint8Array(buffer), view = new DataView(buffer);
  const minEocd = Math.max(0, bytes.length - 22 - 65535);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= minEocd; i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0 || eocd + 22 > bytes.length) throw new Error("A 3MF fájlból hiányzik a ZIP lezáró rekord.");
  const disk = view.getUint16(eocd + 4, true), centralDisk = view.getUint16(eocd + 6, true);
  const diskCount = view.getUint16(eocd + 8, true), count = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true), centralOffset = view.getUint32(eocd + 16, true);
  const commentLength = view.getUint16(eocd + 20, true);
  if (disk || centralDisk || diskCount !== count || eocd + 22 + commentLength !== bytes.length || centralOffset + centralSize !== eocd) {
    throw new Error("A 3MF ZIP többkötetes, csonka vagy hibás központi könyvtárat tartalmaz.");
  }
  if (count === 0 || count === 0xffff || centralOffset === 0xffffffff) throw new Error("Üres vagy ZIP64 3MF csomag jelenleg nem támogatott.");
  const entries = new Map(); let offset = centralOffset, expandedTotal = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > eocd || view.getUint32(offset, true) !== 0x02014b50) throw new Error("Hibás 3MF ZIP központi könyvtár rekord.");
    const flags = view.getUint16(offset + 8, true), method = view.getUint16(offset + 10, true);
    const crc = view.getUint32(offset + 16, true), compressed = view.getUint32(offset + 20, true), expanded = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true), extraLength = view.getUint16(offset + 30, true), commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true), end = offset + 46 + nameLength + extraLength + commentLen;
    if (end > eocd || flags & 0x0001 || flags & 0x0008 || ![0, 8].includes(method) || localOffset + 30 > centralOffset || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error("A 3MF ZIP bejegyzése titkosított, adatleíró jelzést használ, vagy hibás.");
    }
    const name = textDecoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (name.startsWith("/") || name.split("/").includes("..") || entries.has(name)) throw new Error("A 3MF ZIP veszélyes vagy duplikált fájlútvonalat tartalmaz.");
    const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength, dataEnd = dataStart + compressed;
    if (dataEnd > centralOffset) throw new Error("A 3MF ZIP bejegyzés adata átfed a központi könyvtárral.");
    const localName = textDecoder.decode(bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength));
    if (localName !== name || view.getUint16(localOffset + 8, true) !== method) throw new Error("A 3MF ZIP helyi és központi fejléce eltér.");
    expandedTotal += expanded; assertLimit(expandedTotal, limits.maxExpandedBytes, "A 3MF kibontott mérete");
    const compressedBytes = bytes.subarray(dataStart, dataEnd);
    const data = method === 0 ? compressedBytes.slice() : await inflateRaw(compressedBytes, expanded);
    if (data.length !== expanded || crc32(data) !== crc) throw new Error("Hibás méret vagy CRC32 a 3MF ZIP bejegyzésben: " + name);
    entries.set(name, data);
    offset = end;
  }
  if (offset !== eocd) throw new Error("A 3MF ZIP központi könyvtár mérete hibás.");
  return entries;
}

async function readZip(blob, limits, tolerant = false) {
  try { return await readZipStrict(blob, limits); }
  catch (strictError) {
    if (!tolerant) throw strictError;
    const buffer = await blob.arrayBuffer(), bytes = new Uint8Array(buffer), view = new DataView(buffer);
    const entries = new Map(); let offset = 0, expanded = 0;
    while (offset + 30 <= bytes.length) {
      if (view.getUint32(offset, true) !== 0x04034b50) { offset++; continue; }
      const flags = view.getUint16(offset + 6, true), method = view.getUint16(offset + 8, true);
      const compressed = view.getUint32(offset + 18, true), size = view.getUint32(offset + 22, true);
      const nameLength = view.getUint16(offset + 26, true), extraLength = view.getUint16(offset + 28, true);
      if ((flags & 9) || ![0, 8].includes(method) || compressed === 0xffffffff || size === 0xffffffff) { offset++; continue; }
      const nameStart = offset + 30, dataStart = nameStart + nameLength + extraLength, dataEnd = dataStart + compressed;
      if (dataEnd > bytes.length) { offset++; continue; }
      let name; try { name = textDecoder.decode(bytes.subarray(nameStart, nameStart + nameLength)); } catch { offset++; continue; }
      if (!name || name.startsWith("/") || name.split("/").includes("..")) { offset++; continue; }
      let data;
      try { data = method === 0 ? bytes.slice(dataStart, dataEnd) : await inflateRaw(bytes.subarray(dataStart, dataEnd), size); } catch { offset++; continue; }
      if (data.length !== size || crc32(data) !== view.getUint32(offset + 14, true)) { offset++; continue; }
      expanded += size; assertLimit(expanded, limits.maxExpandedBytes, "A 3MF kibontott mérete");
      entries.set(name, data); offset = dataEnd;
    }
    if (!entries.size) throw strictError;
    return entries;
  }
}
function salvage3MFModel(xml, metadata, limits) {
  const sourceXml = xml;
  const meshMatch = /<mesh\b([\s\S]*?)(?:<\/mesh>|$)/i.exec(sourceXml);
  if (!meshMatch) throw new Error("A sérült 3MF XML-ben nem található kinyerhető mesh elem.");
  xml = meshMatch[1];
  const positions = [], indices = [];
  const readAttr = (raw, key) => {
    const re = new RegExp(key + "\\s*=\\s*([\"'])(.*?)\\1", "i"), match = re.exec(raw);
    return match ? match[2] : null;
  };
  const vertexPattern = /<vertex\b([^>]*)\/?\s*>/gi;
  const trianglePattern = /<triangle\b([^>]*)\/?\s*>/gi;
  let match;
  while ((match = vertexPattern.exec(xml))) {
    const point = ["x","y","z"].map(k => Number(readAttr(match[1], k)));
    if (!point.every(Number.isFinite)) continue;
    positions.push(...point); assertLimit(positions.length / 3, limits.maxVertices, "A 3MF csúcsszáma");
  }
  while ((match = trianglePattern.exec(xml))) {
    const face = ["v1","v2","v3"].map(k => Number(readAttr(match[1], k)));
    if (!face.every(Number.isInteger) || face.some(v => v < 0 || v >= positions.length / 3)) continue;
    indices.push(...face); assertLimit(indices.length / 3, limits.maxTriangles, "A 3MF háromszögszáma");
  }
  if (!positions.length || !indices.length) throw new Error("A sérült 3MF XML-ből nem sikerült teljes csúcsokat és érvényes háromszögeket kinyerni.");
  const unitMatch = /<model\b[^>]*\bunit\s*=\s*["'](micron|millimeter|centimeter|inch|foot|meter)["']/i.exec(sourceXml);
  const scale = ({micron:.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000})[unitMatch?.[1] || "millimeter"];
  for (let i=0;i<positions.length;i++) positions[i] *= scale;
  return makeMesh(positions, indices, { ...metadata, format:"3mf", unit:"millimeter", partial:true,
    importWarnings:["Részleges 3MF-helyreállítás: sérült XML-ből csak az érvényes csúcsok és háromszögek kerültek kinyerésre. A build-transzformációk és anyag-hozzárendelések nem garantáltak."] });
}
function xmlDocument(entries, path) {
  const data = entries.get(path);
  if (!data) throw new Error("A 3MF csomagból hiányzik: " + path);
  const xml = textDecoder.decode(data);
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("Hibás XML a 3MF csomagban: " + path);
  return doc;
}
function children(node, name) { return node?.children ? Array.from(node.children).filter(child => child.localName === name) : []; }
function parseTransform(raw) {
  if (!raw) return [1,0,0,0,1,0,0,0,1,0,0,0];
  const values = raw.trim().split(/\s+/).map(Number);
  if (values.length !== 12 || !values.every(Number.isFinite)) throw new Error("A 3MF build transzformációja érvénytelen.");
  return values;
}
function transformPoint(point, m) {
  const [x,y,z] = point;
  return [m[0]*x+m[1]*y+m[2]*z+m[9], m[3]*x+m[4]*y+m[5]*z+m[10], m[6]*x+m[7]*y+m[8]*z+m[11]];
}
async function read3MF(blob, metadata, limits, tolerant = false) {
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
  const unitScale = ({ micron: 0.001, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1000 })[unitName];
  if (!unitScale) throw new Error("A 3MF nem támogatott vagy ismeretlen mértékegységet használ: " + unitName);
  const resources = children(root, "resources")[0], build = children(root, "build")[0];
  if (!resources || !build) throw new Error("A 3MF modellből hiányzik a resources vagy build elem.");
  const objects = new Map();
  const materialGroups = new Map();
  for (const group of children(resources, "basematerials")) {
    const id = group.getAttribute("id");
    materialGroups.set(id, children(group, "base").map((base, index) => ({ id: index, type: "base", name: base.getAttribute("name") || "", color: base.getAttribute("displaycolor") || null })));
  }
  for (const group of children(resources, "colorgroup")) {
    const id = group.getAttribute("id");
    materialGroups.set(id, children(group, "color").map((color, index) => ({ id: index, type: "color", name: "", color: color.getAttribute("color") || null })));
  }
  for (const object of children(resources, "object")) {
    const id = object.getAttribute("id"), mesh = children(object, "mesh")[0];
    if (!id) throw new Error("A 3MF objektum azonosítója hiányzik.");
    if (!mesh) {
      if (children(object, "components").length) throw new Error("A 3MF komponens-alapú objektumok importja még nem támogatott; a fájl tartalmát nem hagyjuk el csendben.");
      continue;
    }
    const vertexNodes = children(children(mesh, "vertices")[0] || {}, "vertex");
    const triangleNodes = children(children(mesh, "triangles")[0] || {}, "triangle");
    assertLimit(vertexNodes.length, limits.maxVertices, "A 3MF objektum csúcsszáma");
    assertLimit(triangleNodes.length, limits.maxTriangles, "A 3MF objektum háromszögszáma");
    const vertices = vertexNodes.map((node, index) => ["x","y","z"].map(axis => {
      const raw = node.getAttribute(axis), value = Number(raw);
      if (raw === null || raw.trim() === "" || !Number.isFinite(value)) throw new Error(`Érvénytelen 3MF csúcskoordináta: objektum ${id}, csúcs ${index}.`);
      return value * unitScale;
    }));
    const triangles = triangleNodes.map((node, index) => {
      const ids = ["v1","v2","v3"].map(key => {
        const raw = node.getAttribute(key), value = Number(raw);
        if (raw === null || raw.trim() === "" || !Number.isInteger(value) || value < 0 || value >= vertices.length) throw new Error(`Érvénytelen 3MF háromszögindex: objektum ${id}, háromszög ${index}.`);
        return value;
      });
      const pid = node.getAttribute("pid"), p1 = node.getAttribute("p1");
      if (pid && p1 !== null && materialGroups.has(pid)) {
        const materialIndex = Number(p1);
        if (!Number.isInteger(materialIndex) || materialIndex < 0 || materialIndex >= materialGroups.get(pid).length) throw new Error("Érvénytelen 3MF anyagindex.");
      }
      return { ids, pid, p1: p1 === null ? null : Number(p1) };
    });
    objects.set(id, { vertices, triangles });
  }
  const positions = [], indices = [], triangleMaterials = [], materials = [];
  const materialLookup = new Map();
  for (const [groupId, group] of materialGroups) for (const item of group) {
    const key = groupId + ":" + item.id; materialLookup.set(key, materials.length); materials.push({ ...item, groupId });
  }
  const items = children(build, "item");
  if (!items.length) throw new Error("A 3MF build elem nem tartalmaz nyomtatható item elemet.");
  for (const item of items) {
    const objectId = item.getAttribute("objectid"), object = objects.get(objectId);
    if (!object) throw new Error("A 3MF build ismeretlen vagy nem támogatott objektumra hivatkozik: " + objectId);
    const matrix = parseTransform(item.getAttribute("transform"));
    const base = positions.length / 3;
    for (const vertex of object.vertices) positions.push(...transformPoint(vertex, matrix));
    const determinant = matrix[0] * (matrix[4] * matrix[8] - matrix[5] * matrix[7])
      - matrix[1] * (matrix[3] * matrix[8] - matrix[5] * matrix[6])
      + matrix[2] * (matrix[3] * matrix[7] - matrix[4] * matrix[6]);
    for (const face of object.triangles) {
      const [a, b, c] = face.ids;
      if (determinant < 0) indices.push(base + a, base + c, base + b);
      else indices.push(base + a, base + b, base + c);
      const materialKey = face.pid && face.p1 !== null ? face.pid + ":" + face.p1 : null;
      triangleMaterials.push(materialKey && materialLookup.has(materialKey) ? materialLookup.get(materialKey) : 0xffffffff);
    }
    assertLimit(positions.length / 3, limits.maxVertices, "A 3MF összesített csúcsszáma");
    assertLimit(indices.length / 3, limits.maxTriangles, "A 3MF összesített háromszögszáma");
  }
  return makeMesh(positions, indices, {
    ...metadata, format: "3mf", unit: "millimeter",
    materials, triangleMaterials: materials.length ? triangleMaterials : null,
    importWarnings: ["A 3MF import a build elemek közvetlen mesh objektumait olvassa be. Komponens-alapú objektumok jelenleg nem támogatottak.", ...(children(resources, "texture2dgroup").length ? ["A 3MF textúra-alapú anyagok importja még nem támogatott."] : [])]
  });
}

/** Fájlimport: { mesh, source, warnings }. A source az eredeti File/Blob referenciája. */
export async function import3DModel(file, options = {}) {
  const limits = { ...DEFAULT_LIMITS, ...(options.limits || {}) };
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

export const MESH_IMPORT_LIMITS = DEFAULT_LIMITS;
