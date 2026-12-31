/**
 * AMF (ISO/ASTM 52915) import a közös háló-adatmodellbe; sima XML és ZIP-be csomagolt fájlhoz.
 *
 * Megőrzi: mértékegység (mm-re váltva), objektumok, térfogatok, konstellációk, anyagok, színek, nevek.
 * Színprioritás a szabvány szerint: háromszög > csúcs > térfogat > objektum > anyag.
 * Nem támogatott, de jelzett: ívelt háromszögek, textúrák, képletes színek és összetett anyagok.
 */
import { MESH_IMPORT_LIMITS, assertLimit, boundsOf, makeMesh } from "./importedMesh.js";
import { bytesToHexColor, hexColorToBytes } from "./hexColor.js";
import { millimetersPerUnit } from "./lengthUnits.js";
import { IDENTITY_MATRIX4, composeMatrix4, matrixDeterminant3, multiplyMatrix4, transformPoint } from "./meshTransforms.js";
import { scanXml } from "./xmlScanner.js";
import { readZip } from "./zipReader.js";

const MAX_INSTANCES = 100_000, MAX_DEPTH = 128;
const DEFAULT_COLOR = "#E2E8F0";
const INSTANCE_FIELDS = new Set(["deltax","deltay","deltaz","rx","ry","rz","scale","scalex","scaley","scalez","mirrorx","mirrory","mirrorz"]);

const toNumber = raw => raw.trim() === "" ? NaN : Number(raw);

async function readAmfText(file, limits, tolerant) {
  let bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const entries = await readZip(file, limits, tolerant, "AMF");
    const names = [...entries.keys()].filter(name => /\.(amf|xml)$/i.test(name));
    const name = names.find(item => /\.amf$/i.test(item)) || names[0];
    if (!name) throw new Error("A tömörített AMF nem tartalmaz .amf modellfájlt.");
    bytes = entries.get(name);
  } else bytes = new Uint8Array(await file.arrayBuffer());
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : null;
  try { return new TextDecoder(utf16 || "utf-8", { fatal: !tolerant }).decode(bytes); }
  catch { throw new Error("Az AMF szövegkódolása hibás; UTF-8 vagy UTF-16 szükséges."); }
}

/** A szeletelők segédtérfogatai nem részei a nyomtatott testnek. */
function isHelperVolume(volume) {
  const kind = volume.meta["slic3r.volume_type"];
  return volume.type === "support" || volume.meta["slic3r.modifier"] === "1" || Boolean(kind && kind !== "ModelPart");
}

function parseDocument(xml, limits, tolerant) {
  const doc = { unit: "millimeter", meta: {}, materials: new Map(), objects: new Map(), constellations: new Map(), roots: [],
    flags: { curves: false, textures: false, formulas: false, composites: false }, error: null };
  const path = [], current = {};
  let text = "", triangleTotal = 0, vertexTotal = 0;
  const parent = () => path[path.length - 2];
  const register = (map, item, label) => {
    if (!item.id) throw new Error(`Az AMF ${label} azonosítója hiányzik.`);
    if (doc.objects.has(item.id) || doc.constellations.has(item.id)) throw new Error("Az AMF ismétlődő azonosítót tartalmaz: " + item.id);
    map.set(item.id, item); doc.roots.push(item.id);
  };
  const holder = name => ({ amf: doc, material: current.material, object: current.object, volume: current.volume,
    vertex: current.vertex, triangle: current.triangle, constellation: current.constellation })[name];

  const handlers = {
    open(name, attributes) {
      if (!path.length) {
        if (name !== "amf") throw new Error("Az AMF gyökéreleme nem amf.");
        doc.unit = attributes.unit || "millimeter";
      }
      path.push(name); text = "";
      switch (name) {
        case "material":
          if (parent() === "amf") current.material = { id: attributes.id, meta: {}, color: null };
          break;
        case "object": current.object = { id: attributes.id, meta: {}, color: null, vertices: [], vertexColors: new Map(), volumes: [] }; break;
        case "vertex": current.vertex = { point: [NaN, NaN, NaN], color: null }; break;
        case "volume": current.volume = { materialId: attributes.materialid ?? null, type: attributes.type || "object", meta: {}, color: null, triangles: [], triangleColors: new Map() }; break;
        case "triangle": current.triangle = { v: [NaN, NaN, NaN], color: null }; break;
        case "color": current.color = { r: NaN, g: NaN, b: NaN, a: 1 }; break;
        case "constellation": current.constellation = { id: attributes.id, meta: {}, instances: [] }; break;
        case "instance": current.instance = { objectId: attributes.objectid }; break;
        case "metadata": current.metadataType = attributes.type || ""; break;
        case "edge": case "normal": doc.flags.curves = true; break;
        case "texture": case "texmap": case "map": doc.flags.textures = true; break;
        case "composite": doc.flags.composites = true; break;
      }
    },
    text(value) { text += value; },
    close(name) {
      const owner = parent();
      if (owner === "coordinates" && current.vertex) {
        const axis = ["x", "y", "z"].indexOf(name);
        if (axis >= 0) current.vertex.point[axis] = toNumber(text);
      } else if (owner === "triangle" && /^v[123]$/.test(name)) current.triangle.v[Number(name[1]) - 1] = toNumber(text);
      else if (owner === "color" && /^[rgba]$/.test(name)) current.color[name] = toNumber(text);
      else if (owner === "instance" && INSTANCE_FIELDS.has(name)) {
        const value = toNumber(text);
        if (!Number.isFinite(value)) throw new Error("Az AMF instance eleme hibás " + name + " értéket tartalmaz.");
        current.instance[name] = value;
      } else if (name === "metadata") {
        const target = holder(owner);
        if (target?.meta) target.meta[current.metadataType.toLowerCase() === "name" ? "name" : current.metadataType] = text.trim();
      } else if (name === "color") {
        const { r, g, b, a } = current.color, target = holder(owner);
        if (![r, g, b].every(Number.isFinite)) doc.flags.formulas = true;
        else if (target) target.color = { hex: bytesToHexColor([r, g, b].map(v => v * 255)), opacity: Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1 };
      } else if (name === "vertex" && current.object) {
        const { object, vertex } = current, valid = vertex.point.every(Number.isFinite);
        if (!valid && !tolerant) throw new Error(`Érvénytelen AMF csúcskoordináta: objektum ${object.id}, csúcs ${object.vertices.length}.`);
        if (vertex.color) object.vertexColors.set(object.vertices.length, vertex.color);
        object.vertices.push(valid ? vertex.point : null);
        assertLimit(++vertexTotal, limits.maxVertices, "Az AMF csúcsszáma");
      } else if (name === "triangle" && current.volume) {
        const { volume, triangle } = current;
        if (triangle.color) volume.triangleColors.set(volume.triangles.length, triangle.color);
        volume.triangles.push(triangle.v);
        assertLimit(++triangleTotal, limits.maxTriangles, "Az AMF háromszögszáma");
      } else if (name === "volume" && current.object) { current.object.volumes.push(current.volume); current.volume = null; }
      else if (name === "object") { register(doc.objects, current.object, "objektum"); current.object = null; }
      else if (name === "constellation") { register(doc.constellations, current.constellation, "konstelláció"); current.constellation = null; }
      else if (name === "instance" && current.constellation) current.constellation.instances.push(current.instance);
      else if (name === "material" && owner === "amf") { doc.materials.set(String(current.material.id), current.material); current.material = null; }
      path.pop(); text = "";
    }
  };
  try { scanXml(xml, handlers); }
  catch (error) {
    if (!tolerant) throw error;
    doc.error = error;
    // Csonka fájl: a megszakadásig teljesen beolvasott csúcsok és háromszögek megmaradnak.
    if (current.volume && current.object) current.object.volumes.push(current.volume);
    if (current.object?.id && !doc.objects.has(current.object.id)) { doc.objects.set(current.object.id, current.object); doc.roots.push(current.object.id); }
  }
  return doc;
}

function instanceMatrix(instance, unitScale, slicerDialect) {
  // A szabvány fokot ír elő; a PrusaSlicer/Slic3r PE radiánt, skálát és tükrözést ment.
  const angle = slicerDialect ? 1 : Math.PI / 180, get = (key, fallback) => instance[key] ?? fallback;
  const uniform = get("scale", 1);
  return composeMatrix4({
    translation: ["deltax", "deltay", "deltaz"].map(key => get(key, 0) * unitScale),
    rotation: ["rx", "ry", "rz"].map(key => get(key, 0) * angle),
    scale: ["x", "y", "z"].map(axis => get("scale" + axis, uniform) * get("mirror" + axis, 1))
  });
}

export async function readAMF(file, options = {}) {
  const limits = { ...MESH_IMPORT_LIMITS, ...(options.limits || {}) }, tolerant = options.tolerant === true;
  const doc = parseDocument(await readAmfText(file, limits, tolerant), limits, tolerant);
  const unitScale = millimetersPerUnit(doc.unit);
  if (unitScale === null) throw new Error("Az AMF nem támogatott vagy ismeretlen mértékegységet használ: " + doc.unit);
  const slicerDialect = "slic3rpe_amf_version" in doc.meta;
  const warnings = [];
  let skippedTriangles = 0, skippedVertices = 0, skippedInstances = 0, helperVolumes = 0;

  const materials = [], materialKeys = new Map();
  const materialIndex = (materialId, color) => {
    const material = doc.materials.get(materialId), effective = color || material?.color;
    const hex = effective?.hex || DEFAULT_COLOR, opacity = effective?.opacity ?? 1;
    const key = [material ? materialId : "", hex, opacity].join("|");
    if (!materialKeys.has(key)) {
      const index = materials.length;
      materialKeys.set(key, index);
      materials.push({ id: String(index), name: material?.meta.name || (material ? "Anyag " + materialId : effective ? hex : "Default"),
        color: hex, opacity, sourceMaterialId: material ? materialId : null });
    }
    return materialKeys.get(key);
  };

  // Objektumonként egyszer, helyi koordinátákban készül el a geometria; a példányok ezt használják újra.
  const buildObject = object => {
    if (object.parts) return object.parts;
    const { vertices, vertexColors } = object;
    skippedVertices += vertices.filter(vertex => !vertex).length;
    const volumes = object.volumes.filter(volume => { const helper = isHelperVolume(volume); if (helper) helperVolumes++; return !helper; });
    object.parts = volumes.map((volume, volumeIndex) => {
      const positions = [], indices = [], triangleMaterials = [], local = new Map();
      volume.triangles.forEach((face, faceIndex) => {
        if (face.some(v => !Number.isInteger(v) || v < 0 || v >= vertices.length || !vertices[v])) {
          if (!tolerant) throw new Error(`Érvénytelen AMF háromszögindex: objektum ${object.id}, háromszög ${faceIndex}.`);
          skippedTriangles++; return;
        }
        for (const v of face) {
          if (!local.has(v)) { local.set(v, positions.length / 3); positions.push(...vertices[v].map(value => value * unitScale)); }
          indices.push(local.get(v));
        }
        let color = volume.triangleColors.get(faceIndex);
        if (!color && vertexColors.size && face.every(v => vertexColors.has(v))) {
          const corners = face.map(v => vertexColors.get(v)), rgb = corners.map(c => hexColorToBytes(c.hex));
          color = { hex: bytesToHexColor([0, 1, 2].map(k => (rgb[0][k] + rgb[1][k] + rgb[2][k]) / 3)), opacity: (corners[0].opacity + corners[1].opacity + corners[2].opacity) / 3 };
        }
        triangleMaterials.push(materialIndex(volume.materialId, color || volume.color || object.color));
      });
      const objectName = object.meta.name || "Object " + object.id;
      return { name: volume.meta.name || (volumes.length > 1 ? `${objectName} / ${volumeIndex + 1}` : objectName), positions, indices, triangleMaterials };
    }).filter(part => part.indices.length);
    return object.parts;
  };

  const positions = [], indices = [], triangleMaterials = [], assemblyParts = [];
  let sequence = 0;
  const addPart = part => {
    if (++sequence > MAX_INSTANCES) throw new Error("Az AMF túl sok példányt tartalmaz.");
    assemblyParts.push({ id: "amf-instance-" + sequence, ...part });
    return "amf-instance-" + sequence;
  };
  const addGroup = (name, parentId, localMatrix, worldMatrix, sourceId) => addPart({ name, kind: "group", parentId,
    transform: { localMatrix: [...localMatrix], worldMatrix: [...worldMatrix] }, bounds: boundsOf([]),
    triangleCount: 0, vertexCount: 0, selectable: false, sourceRef: { objectId: sourceId } });
  const append = (id, localMatrix, worldMatrix, parentId, ancestry) => {
    if (ancestry.includes(id)) throw new Error("Az AMF konstelláció körkörös hivatkozást tartalmaz: " + [...ancestry, id].join(" → "));
    if (ancestry.length >= MAX_DEPTH) throw new Error("Az AMF konstelláció túl mélyen egymásba ágyazott.");
    const constellation = doc.constellations.get(id);
    if (constellation) {
      const groupId = addGroup(constellation.meta.name || "Constellation " + id, parentId, localMatrix, worldMatrix, id);
      for (const instance of constellation.instances) {
        const matrix = instanceMatrix(instance, unitScale, slicerDialect);
        append(instance.objectId, matrix, multiplyMatrix4(worldMatrix, matrix), groupId, [...ancestry, id]);
      }
      return;
    }
    const object = doc.objects.get(id);
    if (!object) {
      if (!tolerant) throw new Error("Az AMF konstelláció ismeretlen objektumra hivatkozik: " + id);
      skippedInstances++; return;
    }
    const parts = buildObject(object), grouped = parts.length > 1;
    const owner = grouped ? addGroup(object.meta.name || "Object " + id, parentId, localMatrix, worldMatrix, id) : parentId;
    const mirrored = matrixDeterminant3(worldMatrix) < 0;
    for (const part of parts) {
      addPart({ name: part.name, kind: "mesh", parentId: owner,
        transform: { localMatrix: [...(grouped ? IDENTITY_MATRIX4 : localMatrix)], worldMatrix: [...worldMatrix] },
        geometry: { positions: Float32Array.from(part.positions), indices: Uint32Array.from(part.indices) },
        bounds: boundsOf(part.positions), triangleCount: part.indices.length / 3, vertexCount: part.positions.length / 3,
        materialIds: [...new Set(part.triangleMaterials)].map(String), selectable: true, sourceRef: { objectId: id },
        metadata: { triangleMaterialIndices: [...part.triangleMaterials] } });
      const base = positions.length / 3;
      for (let i = 0; i < part.positions.length; i += 3) positions.push(...transformPoint(part.positions.slice(i, i + 3), worldMatrix));
      for (let i = 0; i < part.indices.length; i += 3) {
        const [a, b, c] = [part.indices[i], part.indices[i + 1], part.indices[i + 2]];
        indices.push(base + a, base + (mirrored ? c : b), base + (mirrored ? b : c));
      }
      for (const index of part.triangleMaterials) triangleMaterials.push(index);
      assertLimit(positions.length / 3, limits.maxVertices, "Az AMF összesített csúcsszáma");
      assertLimit(indices.length / 3, limits.maxTriangles, "Az AMF összesített háromszögszáma");
    }
  };

  // Ami egy konstellációban szerepel, az csak azon keresztül kerül a jelenetbe, így nem duplázódik.
  const referenced = new Set([...doc.constellations.values()].flatMap(item => item.instances.map(instance => instance.objectId)));
  const roots = doc.roots.filter(id => !referenced.has(id));
  if (!roots.length && doc.constellations.size) throw new Error("Az AMF konstelláció körkörös hivatkozást tartalmaz.");
  for (const id of roots) append(id, IDENTITY_MATRIX4, IDENTITY_MATRIX4, null, []);

  if (doc.error) warnings.push("Részleges AMF-helyreállítás: a fájl sérült vagy csonka (" + doc.error.message + ")");
  if (skippedVertices || skippedTriangles || skippedInstances) warnings.push(`Részleges AMF-import: ${skippedVertices} hibás csúcs, ${skippedTriangles} hibás háromszög és ${skippedInstances} ismeretlen példány kimaradt.`);
  const partial = warnings.length > 0;
  if (helperVolumes) warnings.push(`${helperVolumes} szeletelő-segédtérfogat (módosító vagy támasz) kimaradt, mert nem része a nyomtatott testnek.`);
  if (doc.flags.curves) warnings.push("Az AMF ívelt háromszögeket vagy normálokat tartalmaz; a felület sík háromszögekkel lett beolvasva.");
  if (doc.flags.textures) warnings.push("Az AMF textúrái még nem támogatottak; a geometria beolvasásra került.");
  if (doc.flags.formulas) warnings.push("Az AMF képlettel megadott vagy hiányos színei kimaradtak.");
  if (doc.flags.composites) warnings.push("Az AMF összetett (kevert vagy rácsos) anyagai egyszerű anyagként lettek beolvasva.");
  return makeMesh(positions, indices, { format: "amf", unit: "millimeter", sourceName: file.name,
    coordinateSystem: "right-handed", upAxis: "Z", handedness: "right",
    materials, triangleMaterials, assemblyParts, partial, importWarnings: warnings }, limits);
}
