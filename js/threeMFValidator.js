/**
 * js/threeMFValidator.js
 * A böngészőoldali 3MF-export ZIP-csomagjának és alapvető XML-szerkezetének ellenőrzése.
 * Nem helyettesíti a Bambu Studio / OrcaSlicer / PrusaSlicer kompatibilitási próbát.
 */

import { MAX_SLICER_FILAMENTS, decodeTrianglePaint, parseBambuModelSettings, readTrianglePaintAttribute } from "./slicerPaintEncoding.js";

const decoder = new TextDecoder();
const crcTable = (() => {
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
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * ZIP-központi könyvtár alapú 3MF beolvasás: STORE és DEFLATE, data descriptor,
 * UTF-8 fájlnevek, méret- és CRC-ellenőrzés. ZIP64 és titkosítás nem támogatott.
 */
export async function readThreeMFZipEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minEocd = Math.max(0, bytes.length - 22 - 65535);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= minEocd; i--) {
    if (i >= 0 && view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0 || eocd + 22 > bytes.length) throw new Error("Hiányzik vagy csonka a ZIP központi könyvtár lezáró rekordja.");
  const disk = view.getUint16(eocd + 4, true), centralDisk = view.getUint16(eocd + 6, true);
  const diskCount = view.getUint16(eocd + 8, true), totalCount = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true), centralOffset = view.getUint32(eocd + 16, true);
  const commentLength = view.getUint16(eocd + 20, true);
  if (disk !== 0 || centralDisk !== 0 || diskCount !== totalCount || totalCount === 0xffff ||
      centralOffset === 0xffffffff || centralSize === 0xffffffff) throw new Error("A ZIP lemezelosztása vagy ZIP64 szerkezete nem támogatott.");
  if (eocd + 22 + commentLength !== bytes.length || centralOffset + centralSize !== eocd) {
    throw new Error("A ZIP központi könyvtár mérete vagy pozíciója hibás.");
  }
  const records = [];
  let offset = centralOffset;
  for (let i = 0; i < totalCount; i++) {
    if (offset + 46 > eocd || view.getUint32(offset, true) !== 0x02014b50) throw new Error("Hibás ZIP központi könyvtár rekord.");
    const flags = view.getUint16(offset + 8, true), method = view.getUint16(offset + 10, true);
    const expectedCrc = view.getUint32(offset + 16, true), compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true), nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true), entryCommentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const end = offset + 46 + nameLength + extraLength + entryCommentLength;
    if (end > eocd || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localOffset === 0xffffffff) {
      throw new Error("Csonka vagy ZIP64 központi könyvtár bejegyzés.");
    }
    if ((flags & 0x0001) || (flags & 0x0040)) throw new Error("A 3MF ZIP titkosított bejegyzést tartalmaz.");
    if (flags & ~(0x0008 | 0x0800)) throw new Error("A 3MF ZIP nem támogatott általános célú jelzőt tartalmaz.");
    if (method !== 0 && method !== 8) throw new Error("Nem támogatott ZIP tömörítési mód: " + method);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (records.some(record => record.name === name)) throw new Error("Duplikált ZIP-bejegyzés: " + name);
    if (localOffset + 30 > centralOffset || view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("Érvénytelen ZIP helyi fejléc: " + name);
    const localFlags = view.getUint16(localOffset + 6, true), localMethod = view.getUint16(localOffset + 8, true);
    const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true);
    const localNameStart = localOffset + 30, dataStart = localNameStart + localNameLength + localExtraLength;
    const localName = decoder.decode(bytes.subarray(localNameStart, localNameStart + localNameLength));
    if (localFlags !== flags || localMethod !== method || localName !== name) throw new Error("A ZIP helyi és központi fejléce eltér: " + name);
    const dataEnd = dataStart + compressedSize;
    if (dataStart > centralOffset || dataEnd > centralOffset) throw new Error("A ZIP bejegyzés adata csonka: " + name);
    records.push({name,flags,method,expectedCrc,compressedSize,uncompressedSize,localOffset,dataStart,dataEnd});
    offset = end;
  }
  if (offset !== eocd) throw new Error("A ZIP központi könyvtár bejegyzései hiányosak vagy eltolódtak.");
  const entries = new Map();
  for (const record of records) {
    const compressed = bytes.subarray(record.dataStart, record.dataEnd);
    let data;
    if (record.method === 0) data = compressed.slice();
    else {
      if (typeof DecompressionStream !== "function") throw new Error("A böngésző nem támogatja a DEFLATE ZIP-kibontást.");
      try {
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        data = new Uint8Array(await new Response(stream).arrayBuffer());
      } catch (error) { throw new Error("A ZIP DEFLATE-bejegyzés nem bontható ki: " + record.name + " (" + (error.message || error) + ")"); }
    }
    if (data.length !== record.uncompressedSize) throw new Error("Hibás kibontott méret a ZIP-bejegyzésnél: " + record.name);
    if (crc32(data) !== record.expectedCrc) throw new Error("Hibás CRC-ellenőrzés a következő 3MF ZIP-bejegyzésnél: " + record.name);
    if (record.flags & 0x0008) {
      const descriptorOffset = record.dataEnd;
      if (descriptorOffset + 12 > centralOffset) throw new Error("A ZIP adatleíró rekord csonka: " + record.name);
      const hasSignature = view.getUint32(descriptorOffset, true) === 0x08074b50;
      const base = descriptorOffset + (hasSignature ? 4 : 0);
      if (base + 12 > centralOffset || view.getUint32(base, true) !== record.expectedCrc ||
          view.getUint32(base + 4, true) !== record.compressedSize || view.getUint32(base + 8, true) !== record.uncompressedSize) {
        throw new Error("A ZIP adatleíró rekord adatai hibásak: " + record.name);
      }
    } else {
      if (view.getUint32(record.localOffset + 14, true) !== record.expectedCrc ||
          view.getUint32(record.localOffset + 18, true) !== record.compressedSize ||
          view.getUint32(record.localOffset + 22, true) !== record.uncompressedSize) throw new Error("A ZIP helyi méret- vagy CRC-adata hibás: " + record.name);
    }
    entries.set(record.name, data);
  }
  if (!entries.size) throw new Error("A fájl nem tartalmaz olvasható ZIP-bejegyzéseket.");
  return entries;
}

function parseXml(entries, path) {
  const bytes = entries.get(path);
  if (!bytes) throw new Error("Hiányzó 3MF-fájl: " + path);
  const xml = decoder.decode(bytes);
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("Hibás XML a 3MF-csomagban: " + path);
  return doc;
}

function localChildren(node, name) {
  return Array.from(node.children).filter(child => child.localName === name);
}

/**
 * ZIP CRC-k, kötelező 3MF csomagfájlok, XML-szerkezet, hálóindexek és anyagindexek ellenőrzése.
 * Siker esetén összefoglalót ad vissza; hiba esetén Error kivételt dob.
 */
export async function validateThreeMFBlob(blob) {
  if (!(blob instanceof Blob)) throw new Error("A 3MF ellenőrzéshez Blob szükséges.");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const entries = await readThreeMFZipEntries(bytes);
  const required = ["[Content_Types].xml", "_rels/.rels", "3D/3dmodel.model"];
  for (const path of required) {
    if (!entries.has(path)) throw new Error("Hiányzó kötelező 3MF csomagelem: " + path);
  }

  const typesDoc = parseXml(entries, "[Content_Types].xml");
  const relsDoc = parseXml(entries, "_rels/.rels");
  const modelDoc = parseXml(entries, "3D/3dmodel.model");
  const model = modelDoc.documentElement;

  if (model.localName !== "model") throw new Error("A 3MF modell XML gyökéreleme nem <model>.");
  if (model.getAttribute("unit") !== "millimeter") throw new Error("A 3MF modell mértékegysége nem milliméter.");

  const contentTypes = Array.from(typesDoc.documentElement.children);
  if (!contentTypes.some(node => node.localName === "Default" &&
      node.getAttribute("Extension") === "model" &&
      node.getAttribute("ContentType") === "application/vnd.ms-package.3dmanufacturing-3dmodel+xml")) {
    throw new Error("A 3MF Content_Types XML nem deklarálja a .model tartalomtípust.");
  }

  const relationships = Array.from(relsDoc.documentElement.children);
  if (!relationships.some(node => node.localName === "Relationship" &&
      /3dmodel$/i.test(node.getAttribute("Type") || "") &&
      (node.getAttribute("Target") || "").replace(/^\//, "") === "3D/3dmodel.model")) {
    throw new Error("A 3MF gyökérkapcsolat nem hivatkozik a 3D/3dmodel.model fájlra.");
  }

  const resources = localChildren(model, "resources")[0];
  const build = localChildren(model, "build")[0];
  if (!resources || !build) throw new Error("A 3MF modellből hiányzik a resources vagy build elem.");
  const resourceNodes = Array.from(resources.children);
  const objects = localChildren(resources, "object");
  const buildItems = localChildren(build, "item");
  if (!objects.length) throw new Error("A 3MF resources nem tartalmaz objektumot.");
  if (!buildItems.length) throw new Error("A 3MF build nem tartalmaz elhelyezett objektumot.");

  const resourceIds = new Set();
  for (const resource of resourceNodes) {
    const id = resource.getAttribute("id");
    if (id !== null) {
      if (!/^\d+$/.test(id) || Number(id) <= 0 || resourceIds.has(id)) {
        throw new Error("Érvénytelen vagy duplikált 3MF erőforrás-azonosító: " + id);
      }
      resourceIds.add(id);
    }
  }
  const objectById = new Map();
  for (const object of objects) {
    const id = object.getAttribute("id");
    if (!id || objectById.has(id)) throw new Error("Hiányzó vagy duplikált 3MF objektumazonosító: " + id);
    objectById.set(id, object);
  }
  for (const item of buildItems) {
    const objectId = item.getAttribute("objectid");
    if (!objectById.has(objectId)) throw new Error("A build egy nem létező objektumra hivatkozik: " + objectId);
  }
  // Összeillesztett export: egy objektum komponensekként hivatkozhat a többire. A 3MF Core
  // szerint a hivatkozott objektumnak előbb kell szerepelnie, és a hivatkozás nem lehet körkörös.
  const definedObjectIds = new Set();
  let componentCount = 0, assemblyObjectCount = 0;
  for (const object of objects) {
    const objectId = object.getAttribute("id");
    const components = localChildren(object, "components")[0];
    const hasMesh = localChildren(object, "mesh").length > 0;
    const references = components ? localChildren(components, "component") : [];
    if (components && !references.length) throw new Error("Üres komponenslista a 3MF objektumban: " + objectId);
    if (!hasMesh && !references.length) throw new Error("A 3MF objektum sem hálót, sem komponenst nem tartalmaz: " + objectId);
    for (const reference of references) {
      const target = reference.getAttribute("objectid");
      if (!objectById.has(target)) throw new Error("A 3MF komponens nem létező objektumra hivatkozik: " + target);
      if (target === objectId) throw new Error("A 3MF komponens önmagára hivatkozik: " + objectId);
      if (!definedObjectIds.has(target)) throw new Error("A 3MF komponens későbbi objektumra hivatkozik: " + target);
      componentCount++;
    }
    if (references.length) assemblyObjectCount++;
    definedObjectIds.add(objectId);
  }
  const materialResources = new Map();
  for (const palette of localChildren(resources, "basematerials")) {
    const id = palette.getAttribute("id");
    materialResources.set(id, localChildren(palette, "base").length);
  }

  // Szeletelő-specifikus festés (Bambu paint_color / Prusa mmu_segmentation):
  // a festés dekódolható, legfeljebb 16 filamentet használ, és ugyanaz az
  // anyagindex mindig ugyanarra a filamentre képeződik le.
  const modelSettings = entries.has("Metadata/model_settings.config")
    ? parseBambuModelSettings(decoder.decode(entries.get("Metadata/model_settings.config"))) : new Map();
  const usesSlicerPaint = modelSettings.size > 0 || /\s(?:paint_color|(?:slic3rpe:)?mmu_segmentation)=/.test(decoder.decode(entries.get("3D/3dmodel.model")));
  const paintByMaterial = new Map();
  let paintedTriangles = 0, subdividedPaintTriangles = 0, maxFilament = 0;

  let totalVertices = 0, totalTriangles = 0, totalMaterials = 0;
  for (const object of objects) {
    const objectId = object.getAttribute("id");
    const objectExtruder = modelSettings.get(objectId)?.extruder || 1;
    const mesh = localChildren(object, "mesh")[0];
    if (!mesh) continue;
    const vertexContainer = localChildren(mesh, "vertices")[0];
    const triangleContainer = localChildren(mesh, "triangles")[0];
    const vertices = vertexContainer ? localChildren(vertexContainer, "vertex") : [];
    const triangles = triangleContainer ? localChildren(triangleContainer, "triangle") : [];
    if (!vertices.length || !triangles.length) throw new Error("Üres 3MF háló az objektumban: " + objectId);

    const vertexPositions = [];
    for (const [index, vertex] of vertices.entries()) {
      const point = [];
      for (const axis of ["x", "y", "z"]) {
        const rawValue = vertex.getAttribute(axis);
        if (rawValue === null || rawValue.trim() === "" || !Number.isFinite(Number(rawValue))) {
          throw new Error("Érvénytelen csúcskoordináta a(z) " + index + ". csúcsnál, objektum: " + objectId);
        }
        point.push(Number(rawValue));
      }
      vertexPositions.push(point);
    }
    // STL commonly duplicates each triangle's vertices. The assembly exporter
    // preserves those source indices, so topology must be evaluated on welded
    // coordinates at the same precision used by the 3MF writer (5 decimals).
    const weldedVertexIds = new Map();
    const topologyVertexIds = vertexPositions.map(point => {
      const key = point.map(value => value.toFixed(5)).join(",");
      if (!weldedVertexIds.has(key)) weldedVertexIds.set(key, weldedVertexIds.size);
      return weldedVertexIds.get(key);
    });

    const edgeUse = new Map();
    for (const [index, triangle] of triangles.entries()) {
      const ids = ["v1", "v2", "v3"].map(key => {
        const rawIndex = triangle.getAttribute(key);
        const vertexIndex = Number(rawIndex);
        if (rawIndex === null || rawIndex.trim() === "" || !Number.isInteger(vertexIndex) || vertexIndex < 0 || vertexIndex >= vertices.length) {
          throw new Error("Érvénytelen " + key + " csúcsindex a(z) " + index + ". háromszögnél, objektum: " + objectId);
        }
        return vertexIndex;
      });
      const [a, b, c] = ids.map(id => vertexPositions[id]);
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      const area2 = cx * cx + cy * cy + cz * cz;
      if (!Number.isFinite(area2) || area2 <= 1e-16) {
        throw new Error("Degenerált háromszög a(z) " + index + ". háromszögnél, objektum: " + objectId);
      }
      const topologyIds = ids.map(id => topologyVertexIds[id]);
      if (new Set(topologyIds).size !== 3) {
        throw new Error("A háromszög a 3MF pontosságán összeomlik, objektum: " + objectId);
      }
      for (let edge = 0; edge < 3; edge++) {
        const from = topologyIds[edge], to = topologyIds[(edge + 1) % 3];
        const key = from < to ? from + ":" + to : to + ":" + from;
        const direction = from < to ? 1 : -1;
        const use = edgeUse.get(key) || { count: 0, direction: 0 };
        use.count++;
        use.direction += direction;
        edgeUse.set(key, use);
      }
      const pid = triangle.getAttribute("pid");
      const materialIndexRaw = triangle.getAttribute("p1");
      if (pid !== null || materialIndexRaw !== null) {
        const materialCount = materialResources.get(pid);
        const materialIndex = materialIndexRaw === null || materialIndexRaw.trim() === "" ? 0 : Number(materialIndexRaw);
        if (!materialCount || !Number.isInteger(materialIndex) || materialIndex < 0 || materialIndex >= materialCount) {
          throw new Error("Érvénytelen háromszög-anyaghivatkozás a(z) " + index + ". háromszögnél, objektum: " + objectId);
        }
      }
      const paintRaw = readTrianglePaintAttribute(triangle);
      let filament = objectExtruder, decoded = null;
      if (paintRaw !== null && paintRaw !== "") {
        try { decoded = decodeTrianglePaint(paintRaw); }
        catch (error) { throw new Error("Érvénytelen szeletelő festés a(z) " + index + ". háromszögnél, objektum: " + objectId + " (" + error.message + ")"); }
        if (decoded.leaves.some(leaf => leaf.state > MAX_SLICER_FILAMENTS)) throw new Error("A szeletelő festés több mint " + MAX_SLICER_FILAMENTS + " filamentre hivatkozik, objektum: " + objectId);
        paintedTriangles++;
        if (decoded.subdivided) subdividedPaintTriangles++;
        if (decoded.dominantState > 0) filament = decoded.dominantState;
      }
      maxFilament = Math.max(maxFilament, filament);
      if (usesSlicerPaint && materialIndexRaw !== null && !decoded?.subdivided) {
        const key = pid + ":" + (materialIndexRaw.trim() === "" ? 0 : Number(materialIndexRaw));
        const known = paintByMaterial.get(key);
        if (known !== undefined && known !== filament) {
          throw new Error("A szeletelő festés nem egyezik az anyag-hozzárendeléssel: a(z) " + key + " anyag egyszer a(z) " + known + ", máskor a(z) " + filament + ". filamentre kerül (objektum: " + objectId + ").");
        }
        paintByMaterial.set(key, filament);
      }
    }
    for (const [edge, use] of edgeUse) {
      if (use.count !== 2 || use.direction !== 0) {
        throw new Error("A 3MF háló nem zárt vagy nem konzisztens élirányú; objektum: " + objectId + ", él: " + edge);
      }
    }
    totalVertices += vertices.length;
    totalTriangles += triangles.length;
  }
  if (!totalTriangles) throw new Error("A 3MF csomag nem tartalmaz exportálható mesh háromszögeket.");
  totalMaterials = [...materialResources.values()].reduce((sum, count) => sum + count, 0);

  return {
    valid: true,
    entryCount: entries.size,
    objectCount: objects.length,
    buildItemCount: buildItems.length,
    componentCount,
    assemblyObjectCount,
    vertexCount: totalVertices,
    triangleCount: totalTriangles,
    materialCount: totalMaterials,
    manifold: true,
    degenerateTriangleCount: 0,
    slicerPaint: {
      paintedTriangles,
      subdividedPaintTriangles,
      maxFilament: usesSlicerPaint ? maxFilament : 0,
      objectSettings: modelSettings.size,
      materialFilamentMap: Object.fromEntries(paintByMaterial)
    }
  };
}
