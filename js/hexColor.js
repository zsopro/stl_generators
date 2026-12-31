/** Közös színsegéd az anyagszínek egységes #RRGGBB kezeléséhez. */
const byte = value => Math.max(0, Math.min(255, Math.round(value)));

/** #RRGGBB vagy #RRGGBBAA -> #RRGGBB; érvénytelen bemenetnél a fallback. */
export function normalizeHexColor(value, fallback = null) {
  const match = /^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(String(value ?? "").trim());
  return match ? "#" + match[1].toUpperCase() : fallback;
}
/** Három 0..255 közötti csatorna -> #RRGGBB. */
export function bytesToHexColor(channels) {
  return "#" + channels.slice(0, 3).map(v => byte(v).toString(16).padStart(2, "0")).join("").toUpperCase();
}
/** #RRGGBB -> három 0..255 közötti csatorna. */
export function hexColorToBytes(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}
/** Lineáris (glTF) 0..1 csatorna -> sRGB 0..255. */
export function linearToSrgbByte(value) {
  const v = Math.max(0, Math.min(1, value));
  return byte(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
}
