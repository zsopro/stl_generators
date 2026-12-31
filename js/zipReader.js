/**
 * Közös, szigorú ZIP-olvasó a ZIP-alapú 3D-formátumokhoz (3MF, tömörített AMF).
 * Ellenőrzi a központi könyvtárat, a méreteket, a CRC32-t, az útvonalakat és a kibontott méret korlátját.
 */
import { assertLimit } from "./importedMesh.js";

const textDecoder = new TextDecoder("utf-8", { fatal: true });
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

async function inflateRaw(bytes, expectedSize, label) {
  if (typeof DecompressionStream !== "function") throw new Error("A böngésző nem támogatja a ZIP deflate-raw kibontását; ehhez korszerű böngésző szükséges.");
  let stream;
  try { stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")); }
  catch { throw new Error(`A böngésző nem tudta elindítani a(z) ${label} ZIP tömörített adatának kibontását.`); }
  const reader = stream.getReader(), chunks = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > expectedSize) { await reader.cancel(); throw new Error(`A(z) ${label} kibontott bejegyzése nagyobb a ZIP fejlécben megadott méretnél.`); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  if (total !== expectedSize) throw new Error(`A(z) ${label} ZIP kibontott mérete nem egyezik a fejlécben megadott értékkel.`);
  const result = new Uint8Array(total); let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
  return result;
}
async function readZipStrict(blob, limits, label) {
  const buffer = await blob.arrayBuffer(), bytes = new Uint8Array(buffer), view = new DataView(buffer);
  const minEocd = Math.max(0, bytes.length - 22 - 65535);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= minEocd; i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0 || eocd + 22 > bytes.length) throw new Error(`A(z) ${label} fájlból hiányzik a ZIP lezáró rekord.`);
  const disk = view.getUint16(eocd + 4, true), centralDisk = view.getUint16(eocd + 6, true);
  const diskCount = view.getUint16(eocd + 8, true), count = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true), centralOffset = view.getUint32(eocd + 16, true);
  const commentLength = view.getUint16(eocd + 20, true);
  if (disk || centralDisk || diskCount !== count || eocd + 22 + commentLength !== bytes.length || centralOffset + centralSize !== eocd) {
    throw new Error(`A(z) ${label} ZIP többkötetes, csonka vagy hibás központi könyvtárat tartalmaz.`);
  }
  if (count === 0 || count === 0xffff || centralOffset === 0xffffffff) throw new Error(`Üres vagy ZIP64 ${label} csomag jelenleg nem támogatott.`);
  const entries = new Map(); let offset = centralOffset, expandedTotal = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > eocd || view.getUint32(offset, true) !== 0x02014b50) throw new Error(`Hibás ${label} ZIP központi könyvtár rekord.`);
    const flags = view.getUint16(offset + 8, true), method = view.getUint16(offset + 10, true);
    const crc = view.getUint32(offset + 16, true), compressed = view.getUint32(offset + 20, true), expanded = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true), extraLength = view.getUint16(offset + 30, true), commentLen = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true), end = offset + 46 + nameLength + extraLength + commentLen;
    if (end > eocd || (flags & 0x0001) || (flags & 0x0040) || (flags & 0x2000) || ![0, 8].includes(method) || localOffset + 30 > centralOffset || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error(`A(z) ${label} ZIP bejegyzése titkosított, nem támogatott ZIP-funkciót használ, vagy hibás.`);
    }
    const name = textDecoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    if (name.startsWith("/") || name.split("/").includes("..") || entries.has(name)) throw new Error(`A(z) ${label} ZIP veszélyes vagy duplikált fájlútvonalat tartalmaz.`);
    const localNameLength = view.getUint16(localOffset + 26, true), localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength, dataEnd = dataStart + compressed;
    if (dataEnd > centralOffset) throw new Error(`A(z) ${label} ZIP bejegyzés adata átfed a központi könyvtárral.`);
    const localName = textDecoder.decode(bytes.subarray(localOffset + 30, localOffset + 30 + localNameLength));
    const localFlags = view.getUint16(localOffset + 6, true);
    if (localName !== name || view.getUint16(localOffset + 8, true) !== method || localFlags !== flags) throw new Error(`A(z) ${label} ZIP helyi és központi fejléce eltér.`);
    expandedTotal += expanded; assertLimit(expandedTotal, limits.maxExpandedBytes, `A(z) ${label} kibontott mérete`);
    const compressedBytes = bytes.subarray(dataStart, dataEnd);
    const data = method === 0 ? compressedBytes.slice() : await inflateRaw(compressedBytes, expanded, label);
    if (data.length !== expanded || crc32(data) !== crc) throw new Error(`Hibás méret vagy CRC32 a(z) ${label} ZIP bejegyzésben: ` + name);
    if (flags & 0x0008) {
      let descriptorOffset = dataEnd;
      if (descriptorOffset + 4 <= centralOffset && view.getUint32(descriptorOffset, true) === 0x08074b50) descriptorOffset += 4;
      if (descriptorOffset + 12 > centralOffset ||
          view.getUint32(descriptorOffset, true) !== crc ||
          view.getUint32(descriptorOffset + 4, true) !== compressed ||
          view.getUint32(descriptorOffset + 8, true) !== expanded) {
        throw new Error(`A(z) ${label} ZIP adatleíró rekordja hiányos vagy nem egyezik a központi könyvtárral: ` + name);
      }
    } else if (!(flags & 0x0008)) {
      // ZIP data-descriptor mode (bit 3) legitimately leaves CRC and sizes
      // zero in the local header; the central directory + descriptor are
      // authoritative and have already been validated above.
      const localCrc = view.getUint32(localOffset + 14, true);
      const localCompressed = view.getUint32(localOffset + 18, true);
      const localExpanded = view.getUint32(localOffset + 22, true);
      if (localCrc !== crc || localCompressed !== compressed || localExpanded !== expanded) {
        throw new Error(`A(z) ${label} ZIP helyi méret- vagy CRC-adata eltér a központi könyvtártól: ` + name);
      }
    }
    entries.set(name, data);
    offset = end;
  }
  if (offset !== eocd) throw new Error(`A(z) ${label} ZIP központi könyvtár mérete hibás.`);
  return entries;
}

/** ZIP-bejegyzések beolvasása; tolerant módban a sérült archívumból is kimenti az ép fájlokat. */
export async function readZip(blob, limits, tolerant = false, label = "3MF") {
  try { return await readZipStrict(blob, limits, label); }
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
      try { data = method === 0 ? bytes.slice(dataStart, dataEnd) : await inflateRaw(bytes.subarray(dataStart, dataEnd), size, label); } catch { offset++; continue; }
      if (data.length !== size || crc32(data) !== view.getUint32(offset + 14, true)) { offset++; continue; }
      expanded += size; assertLimit(expanded, limits.maxExpandedBytes, `A(z) ${label} kibontott mérete`);
      entries.set(name, data); offset = dataEnd;
    }
    if (!entries.size) throw strictError;
    return entries;
  }
}
