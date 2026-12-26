/**
 * js/threeMFValidator.js
 * A böngészőoldali 3MF-export ZIP-csomagjának és alapvető XML-szerkezetének ellenőrzése.
 * Nem helyettesíti a Bambu Studio / OrcaSlicer / PrusaSlicer kompatibilitási próbát.
 */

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

function readZipEntries(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries = new Map();
  let offset = 0;

  while (offset + 4 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    if (offset + 30 > bytes.length) throw new Error("A 3MF ZIP helyi fejléce csonka.");
    const flags = view.getUint16(offset + 6, true);
    const method = view.getUint16(offset + 8, true);
    const expectedCrc = view.getUint32(offset + 14, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const uncompressedSize = view.getUint32(offset + 22, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const dataEnd = dataStart + compressedSize;

    if (flags & 0x0001) throw new Error("A 3MF ZIP titkosított bejegyzést tartalmaz.");
    if (flags & 0x0008) throw new Error("A 3MF ZIP adatleíró jelzője nem támogatott az ellenőrzőben.");
    if (method !== 0) throw new Error("A 3MF ZIP jelenlegi ellenőrzője csak tömörítetlen bejegyzést támogat.");
    if (compressedSize !== uncompressedSize) throw new Error("A 3MF ZIP bejegyzés méretadatai eltérnek.");
    if (dataEnd > bytes.length) throw new Error("A 3MF ZIP bejegyzés adata csonka.");

    const name = decoder.decode(bytes.subarray(nameStart, nameStart + nameLength));
    const data = bytes.subarray(dataStart, dataEnd);
    if (crc32(data) !== expectedCrc) throw new Error("Hibás CRC-ellenőrzés a következő 3MF ZIP-bejegyzésnél: " + name);
    if (entries.has(name)) throw new Error("Duplikált ZIP-bejegyzés: " + name);
    entries.set(name, data);
    offset = dataEnd;
  }

  if (entries.size === 0) throw new Error("A fájl nem tartalmaz olvasható ZIP-bejegyzéseket.");
  return entries;
}

function validateCentralDirectory(bytes, entries) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minEocd = Math.max(0, bytes.length - 22 - 65535);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= minEocd; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0 || eocd + 22 > bytes.length) throw new Error("Hiányzik vagy csonka a ZIP központi könyvtár lezáró rekordja.");
  const disk = view.getUint16(eocd + 4, true);
  const centralDisk = view.getUint16(eocd + 6, true);
  const diskCount = view.getUint16(eocd + 8, true);
  const totalCount = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  const commentLength = view.getUint16(eocd + 20, true);
  if (disk !== 0 || centralDisk !== 0 || diskCount !== totalCount || totalCount !== entries.size) {
    throw new Error("A ZIP központi könyvtár lemez- vagy bejegyzésszáma érvénytelen.");
  }
  if (eocd + 22 + commentLength !== bytes.length || centralOffset + centralSize !== eocd) {
    throw new Error("A ZIP központi könyvtár mérete vagy pozíciója hibás.");
  }
  let offset = centralOffset;
  const seen = new Set();
  for (let i = 0; i < totalCount; i++) {
    if (offset + 46 > eocd || view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error("Hibás ZIP központi könyvtár rekord.");
    }
    const flags = view.getUint16(offset + 8, true);
    const method = view.getUint16(offset + 10, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const end = offset + 46 + nameLength + extraLength + commentLen;
    if (end > eocd || localOffset + 4 > centralOffset || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error("Érvénytelen ZIP központi könyvtár hivatkozás.");
    }
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (flags & 0x0001 || method !== 0 || !entries.has(name) || seen.has(name)) {
      throw new Error("A ZIP központi könyvtár bejegyzése nem egyezik a helyi fejléccel: " + name);
    }
    seen.add(name);
    offset = end;
  }
  if (offset !== eocd || seen.size !== entries.size) throw new Error("A ZIP központi könyvtár bejegyzései hiányosak vagy eltolódtak.");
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
  const entries = readZipEntries(bytes);
  validateCentralDirectory(bytes, entries);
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
  const materialResources = new Map();
  for (const palette of localChildren(resources, "basematerials")) {
    const id = palette.getAttribute("id");
    materialResources.set(id, localChildren(palette, "base").length);
  }

  let totalVertices = 0, totalTriangles = 0, totalMaterials = 0;
  for (const object of objects) {
    const objectId = object.getAttribute("id");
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
        const materialIndex = Number(materialIndexRaw);
        if (!materialCount || materialIndexRaw === null || materialIndexRaw.trim() === "" ||
            !Number.isInteger(materialIndex) || materialIndex < 0 || materialIndex >= materialCount) {
          throw new Error("Érvénytelen háromszög-anyaghivatkozás a(z) " + index + ". háromszögnél, objektum: " + objectId);
        }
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
    vertexCount: totalVertices,
    triangleCount: totalTriangles,
    materialCount: totalMaterials,
    manifold: true,
    degenerateTriangleCount: 0
  };
}
