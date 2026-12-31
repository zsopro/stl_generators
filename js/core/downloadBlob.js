/**
 * Közös böngészős fájlletöltés. A horgony a DOM-ba kerül, mert több mobilböngésző
 * a leválasztott elem kattintását figyelmen kívül hagyja; az URL késleltetve szabadul fel.
 */
export function downloadBlob(blob, filename = "letoltes", { documentImpl = globalThis.document, urlImpl = globalThis.URL, revokeAfterMs = 4000 } = {}) {
  if (!(blob instanceof Blob)) throw new TypeError("Az exportáló nem adott vissza letölthető Blob objektumot.");
  const url = urlImpl.createObjectURL(blob), anchor = documentImpl.createElement("a");
  anchor.href = url; anchor.download = filename; anchor.hidden = true;
  documentImpl.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => urlImpl.revokeObjectURL(url), revokeAfterMs);
}
