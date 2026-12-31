/**
 * js/slicerPaintEncoding.js
 *
 * Szeletelő-specifikus, háromszögenkénti többanyagú festés kódolása 3MF-hez.
 *
 * A Bambu Studio (`paint_color`) és a PrusaSlicer (`slic3rpe:mmu_segmentation`)
 * ugyanazt a TriangleSelector bitfolyamot használja: háromszögenként egy
 * hexadecimális sztring, amelynek nibble-jei fordított sorrendben tárolják a
 * bitfolyamot (minden nibble 0. bitje a bitfolyam korábbi bitje).
 *
 *   levél, állapot < 3:  [split=00][state 2 bit]
 *   levél, állapot >= 3: [split=00][11][state-3 4 bit]
 *   osztott háromszög:   [split 2 bit][special side 2 bit][gyerekek az utolsótól]
 *
 * Az állapot (state) 0 = festetlen (az objektum alap-extruderét örökli),
 * 1..16 = az adott sorszámú filament / extruder.
 *
 * FONTOS: a kódolás kompatibilitását csak a valós Bambu Studio / PrusaSlicer
 * import igazolja; ez a modul a fájlszerkezetet állítja elő és ellenőrzi.
 */

export const MAX_SLICER_FILAMENTS = 16;
export const PRUSA_SLIC3R_NAMESPACE = "http://schemas.slic3r.org/3mf/2017/06";
export const SLICER_PAINT_TARGETS = Object.freeze(["bambu", "prusa", "generic"]);

const HEX = "0123456789ABCDEF";

function bitsToHex(bits) {
  let out = "";
  for (let offset = 0; offset < bits.length; offset += 4) {
    let nibble = 0;
    for (let bit = 0; bit < 4 && offset + bit < bits.length; bit++) if (bits[offset + bit]) nibble |= 1 << bit;
    out = HEX[nibble] + out;
  }
  return out;
}

function pushStateBits(bits, state) {
  bits.push(false, false); // nincs osztás
  if (state >= 3) {
    bits.push(true, true);
    const rest = state - 3;
    for (let bit = 0; bit < 4; bit++) bits.push(Boolean(rest & (1 << bit)));
  } else {
    bits.push(Boolean(state & 1), Boolean(state & 2));
  }
}

/**
 * Egy teljes (nem osztott) háromszög festését kódolja.
 * @param {number} state 0..16; 0 esetén üres sztring (festetlen).
 */
export function encodeTrianglePaintState(state) {
  if (!Number.isInteger(state) || state < 0 || state > MAX_SLICER_FILAMENTS) {
    throw new RangeError("A szeletelő festési állapota 0 és " + MAX_SLICER_FILAMENTS + " közötti egész szám lehet: " + state);
  }
  if (state === 0) return "";
  const bits = [];
  pushStateBits(bits, state);
  return bitsToHex(bits);
}

/**
 * Osztott festési fa kódolása (tesztekhez és finomított festéshez).
 * node: {state} levél, vagy {split:1..3, specialSide:0..3, children:[...]}
 * ahol children hossza split+1; a gyerekeket a TriangleSelectorhoz hasonlóan
 * az utolsótól az elsőig írjuk.
 */
export function encodeTrianglePaintTree(node) {
  const bits = [];
  const walk = (item, depth) => {
    if (depth > 32) throw new RangeError("Túl mély festési fa.");
    const split = Number(item?.split || 0);
    if (split > 0) {
      if (!Number.isInteger(split) || split > 3 || !Array.isArray(item.children) || item.children.length !== split + 1) {
        throw new RangeError("Érvénytelen osztott festési csomópont.");
      }
      const side = Number(item.specialSide || 0) & 3;
      bits.push(Boolean(split & 1), Boolean(split & 2), Boolean(side & 1), Boolean(side & 2));
      for (let child = split; child >= 0; child--) walk(item.children[child], depth + 1);
      return;
    }
    const state = Number(item?.state || 0);
    if (!Number.isInteger(state) || state < 0 || state > MAX_SLICER_FILAMENTS) throw new RangeError("Érvénytelen festési állapot: " + state);
    pushStateBits(bits, state);
  };
  walk(node, 0);
  const text = bitsToHex(bits);
  return /^0+$/.test(text) ? "" : text;
}

/**
 * Hex festési sztring visszafejtése. Osztott (részben festett) háromszögnél
 * a levelek becsült területarányát is visszaadja.
 * @returns {{leaves:Array<{state:number,weight:number,depth:number}>,dominantState:number,subdivided:boolean}}
 */
export function decodeTrianglePaint(raw) {
  const text = String(raw ?? "").trim().toUpperCase();
  if (!text) return { leaves: [{ state: 0, weight: 1, depth: 0 }], dominantState: 0, subdivided: false };
  if (!/^[0-9A-F]+$/.test(text)) throw new Error("Érvénytelen szeletelő festési sztring: " + raw);
  const bits = [];
  for (let index = text.length - 1; index >= 0; index--) {
    const nibble = HEX.indexOf(text[index]);
    for (let bit = 0; bit < 4; bit++) bits.push(Boolean(nibble & (1 << bit)));
  }
  let cursor = 0;
  const read = count => {
    let value = 0;
    for (let bit = 0; bit < count; bit++) {
      if (cursor >= bits.length) throw new Error("Csonka szeletelő festési sztring: " + raw);
      if (bits[cursor++]) value |= 1 << bit;
    }
    return value;
  };
  const leaves = [];
  const walk = (weight, depth) => {
    if (depth > 32) throw new Error("Túl mély szeletelő festési fa: " + raw);
    const split = read(2);
    if (split > 0) {
      read(2); // special side
      const childCount = split + 1;
      for (let child = 0; child < childCount; child++) walk(weight / childCount, depth + 1);
      return;
    }
    let state = read(2);
    if (state === 3) state = 3 + read(4);
    leaves.push({ state, weight, depth });
  };
  walk(1, 0);
  // A maradék biteknek (nibble-kitöltés) nullának kell lenniük.
  for (; cursor < bits.length; cursor++) if (bits[cursor]) throw new Error("A szeletelő festési sztring a fa után nem nulla biteket tartalmaz: " + raw);
  const totals = new Map();
  for (const leaf of leaves) totals.set(leaf.state, (totals.get(leaf.state) || 0) + leaf.weight);
  let dominantState = 0, best = -1;
  for (const [state, weight] of totals) if (weight > best + 1e-12 || (Math.abs(weight - best) <= 1e-12 && state < dominantState)) { best = weight; dominantState = state; }
  return { leaves, dominantState, subdivided: leaves.length > 1 };
}

/** A háromszög festési attribútuma a 3MF XML csomópontról (DOM vagy egyszerű parser). */
export function readTrianglePaintAttribute(node) {
  if (!node?.getAttribute) return null;
  return node.getAttribute("paint_color") ?? node.getAttribute("slic3rpe:mmu_segmentation") ?? node.getAttribute("mmu_segmentation");
}

/** Attribútumnév a célszeletelőhöz; generikus célnál null. */
export function slicerPaintAttributeName(target) {
  if (target === "bambu") return "paint_color";
  if (target === "prusa") return "slic3rpe:mmu_segmentation";
  return null;
}

export function normalizeSlicerTarget(target) {
  return SLICER_PAINT_TARGETS.includes(target) ? target : "generic";
}

function xmlEscape(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

/**
 * Bambu Studio `Metadata/model_settings.config`: objektumonkénti név és
 * alap-extruder. objects: [{id, name, extruder}]
 */
export function buildBambuModelSettings(objects) {
  const body = objects.map(object => {
    const extruder = Math.max(1, Math.min(MAX_SLICER_FILAMENTS, Math.round(Number(object.extruder) || 1)));
    return `  <object id="${xmlEscape(object.id)}">\n    <metadata key="name" value="${xmlEscape(object.name)}"/>\n    <metadata key="extruder" value="${extruder}"/>\n  </object>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${body}\n</config>\n`;
}

/** model_settings.config visszaolvasása: Map<objectId, {name, extruder}> */
export function parseBambuModelSettings(xml) {
  const result = new Map();
  const text = String(xml || "");
  const objectRe = /<object\s+id="([^"]+)"\s*>([\s\S]*?)<\/object>/g;
  let match;
  while ((match = objectRe.exec(text))) {
    const id = match[1], inner = match[2].replace(/<part[\s\S]*?<\/part>/g, "");
    const meta = {};
    for (const item of inner.matchAll(/<metadata\s+key="([^"]+)"\s+value="([^"]*)"\s*\/>/g)) meta[item[1]] = item[2];
    const extruder = Number(meta.extruder);
    result.set(id, { name: meta.name ?? null, extruder: Number.isInteger(extruder) && extruder >= 1 ? extruder : null });
  }
  return result;
}

/** Bambu project_settings.config (JSON) filament színei, ha jelen vannak. */
export function parseBambuFilamentColours(text) {
  try {
    const json = JSON.parse(String(text || ""));
    const colours = json?.filament_colour;
    if (!Array.isArray(colours)) return [];
    return colours.map(value => /^#?[0-9a-f]{6}([0-9a-f]{2})?$/i.test(String(value)) ? "#" + String(value).replace("#", "").slice(0, 6).toUpperCase() : null);
  } catch { return []; }
}

/** Alapértelmezett filament-paletta, ha a csomag nem ad színt. */
export const DEFAULT_FILAMENT_COLOURS = Object.freeze([
  "#E2E8F0", "#111827", "#DC2626", "#2563EB", "#16A34A", "#EAB308", "#9333EA", "#EA580C",
  "#0891B2", "#DB2777", "#65A30D", "#78716C", "#F5F5F4", "#1E3A8A", "#7C2D12", "#0F766E"
]);

/**
 * Exportterv: anyagindexek → filament-sorszámok. A 16-nál több anyagot
 * nem lehet natívan festeni; ilyenkor a többletet a legközelebbi színhez
 * vonjuk össze és figyelmeztetést adunk.
 * colors: ["#RRGGBB"...]
 */
export function planFilamentMapping(colors) {
  const list = colors.map(value => String(value || "#BFC7D5").replace("#", "").slice(0, 6).toUpperCase());
  const warnings = [];
  const mapping = list.map((_, index) => index + 1);
  if (list.length > MAX_SLICER_FILAMENTS) {
    const rgb = hex => [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16) || 0);
    for (let index = MAX_SLICER_FILAMENTS; index < list.length; index++) {
      const [r, g, b] = rgb(list[index]);
      let best = 0, bestDistance = Infinity;
      for (let candidate = 0; candidate < MAX_SLICER_FILAMENTS; candidate++) {
        const [cr, cg, cb] = rgb(list[candidate]);
        const distance = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
        if (distance < bestDistance) { bestDistance = distance; best = candidate; }
      }
      mapping[index] = best + 1;
    }
    warnings.push(`A modell ${list.length} anyagot tartalmaz, a szeletelő legfeljebb ${MAX_SLICER_FILAMENTS} filamentet fest; a többlet a legközelebbi színhez lett rendelve.`);
  }
  return { mapping, warnings, filamentCount: Math.min(list.length, MAX_SLICER_FILAMENTS) };
}
