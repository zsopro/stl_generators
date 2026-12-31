/**
 * js/zipStore.js
 * Tömörítés nélküli (STORE) ZIP-írás böngészőben, külső függőség nélkül.
 * A 3MF-export és a csomagoló tesztek közös útvonala.
 */
const encoder = new TextEncoder();

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

export function zipCrc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const u16 = value => [value & 255, (value >>> 8) & 255];
const u32 = value => [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255];

/**
 * @param {Array<{name:string,data:string|Uint8Array}>} files
 * @param {string} [mimeType]
 * @returns {Blob}
 */
export function zipStore(files, mimeType = "application/zip") {
  const local = [], central = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = typeof file.data === "string" ? encoder.encode(file.data) : file.data;
    const crc = zipCrc32(data);
    const header = new Uint8Array([
      0x50, 0x4b, 0x03, 0x04, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ...u32(crc), ...u32(data.length), ...u32(data.length),
      ...u16(name.length), 0, 0, ...name
    ]);
    local.push(header, data);
    central.push(new Uint8Array([
      0x50, 0x4b, 0x01, 0x02, 20, 0, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ...u32(crc), ...u32(data.length), ...u32(data.length),
      ...u16(name.length), 0, 0, 0, 0, 0, 0, 0, 0, ...u32(0), ...u32(offset), ...name
    ]));
    offset += header.length + data.length;
  }
  const centralSize = central.reduce((sum, entry) => sum + entry.length, 0);
  const end = new Uint8Array([
    0x50, 0x4b, 0x05, 0x06, 0, 0, 0, 0,
    ...u16(files.length), ...u16(files.length), ...u32(centralSize), ...u32(offset), 0, 0
  ]);
  return new Blob([...local, ...central, end], { type: mimeType });
}

export const THREE_MF_MIME = "application/vnd.ms-package.3dmanufacturing-3dmodel+zip";
