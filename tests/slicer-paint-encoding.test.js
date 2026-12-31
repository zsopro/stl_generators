import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_FILAMENT_COLOURS, MAX_SLICER_FILAMENTS, buildBambuModelSettings,
  decodeTrianglePaint, encodeTrianglePaintState, encodeTrianglePaintTree,
  normalizeSlicerTarget, parseBambuFilamentColours, parseBambuModelSettings,
  planFilamentMapping, readTrianglePaintAttribute, slicerPaintAttributeName
} from "../js/slicerPaintEncoding.js";

test("minden filament állapot oda-vissza kódolható", () => {
  for (let state = 0; state <= MAX_SLICER_FILAMENTS; state++) {
    const encoded = encodeTrianglePaintState(state);
    const decoded = decodeTrianglePaint(encoded);
    assert.equal(decoded.dominantState, state, "állapot " + state);
    assert.equal(decoded.subdivided, false);
    assert.equal(decoded.leaves.length, 1);
  }
  assert.equal(encodeTrianglePaintState(0), "");
  assert.notEqual(encodeTrianglePaintState(1), encodeTrianglePaintState(2));
});

test("a kódoló elutasítja a tartományon kívüli állapotot", () => {
  assert.throws(() => encodeTrianglePaintState(17), /0 és 16/);
  assert.throws(() => encodeTrianglePaintState(-1), /0 és 16/);
  assert.throws(() => encodeTrianglePaintState(1.5), /0 és 16/);
});

test("osztott festési fa kódolása és visszafejtése megtartja a súlyokat", () => {
  const encoded = encodeTrianglePaintTree({
    split: 3, specialSide: 0,
    children: [{ state: 1 }, { state: 2 }, { state: 2 }, { state: 0 }]
  });
  const decoded = decodeTrianglePaint(encoded);
  assert.equal(decoded.subdivided, true);
  assert.equal(decoded.leaves.length, 4);
  assert.equal(decoded.dominantState, 2);
  const total = decoded.leaves.reduce((sum, leaf) => sum + leaf.weight, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
});

test("beágyazott osztott fa mélységét és állapotait megőrzi", () => {
  const encoded = encodeTrianglePaintTree({
    split: 1, specialSide: 2,
    children: [{ state: 5 }, { split: 1, specialSide: 0, children: [{ state: 9 }, { state: 16 }] }]
  });
  const decoded = decodeTrianglePaint(encoded);
  assert.deepEqual(decoded.leaves.map(leaf => leaf.state).sort((a, b) => a - b), [5, 9, 16]);
  assert.equal(Math.max(...decoded.leaves.map(leaf => leaf.depth)), 2);
});

test("hibás festési sztringet elutasít", () => {
  assert.throws(() => decodeTrianglePaint("ZZ"), /Érvénytelen/);
  assert.throws(() => decodeTrianglePaint("1"), /Csonka|nem nulla/);
  assert.equal(decodeTrianglePaint("").dominantState, 0);
  assert.equal(decodeTrianglePaint(null).dominantState, 0);
});

test("célszeletelő attribútumnevek és normalizálás", () => {
  assert.equal(slicerPaintAttributeName("bambu"), "paint_color");
  assert.equal(slicerPaintAttributeName("prusa"), "slic3rpe:mmu_segmentation");
  assert.equal(slicerPaintAttributeName("generic"), null);
  assert.equal(normalizeSlicerTarget("bambu"), "bambu");
  assert.equal(normalizeSlicerTarget("orca"), "generic");
});

test("a festési attribútum mindkét szeletelő jelöléséből kiolvasható", () => {
  const node = attributes => ({ getAttribute: key => (key in attributes ? attributes[key] : null) });
  assert.equal(readTrianglePaintAttribute(node({ paint_color: "4" })), "4");
  assert.equal(readTrianglePaintAttribute(node({ "slic3rpe:mmu_segmentation": "8" })), "8");
  assert.equal(readTrianglePaintAttribute(node({ mmu_segmentation: "0C" })), "0C");
  assert.equal(readTrianglePaintAttribute(node({})), null);
});

test("Bambu model_settings.config írása és visszaolvasása", () => {
  const xml = buildBambuModelSettings([
    { id: 1, name: "Első & fő elem", extruder: 2 },
    { id: 3, name: "Második", extruder: 99 }
  ]);
  const parsed = parseBambuModelSettings(xml);
  assert.equal(parsed.get("1").extruder, 2);
  assert.equal(parsed.get("1").name, "Első &amp; fő elem");
  assert.equal(parsed.get("3").extruder, MAX_SLICER_FILAMENTS, "a túl nagy extruder a maximumra korlátozódik");
  assert.equal(parsed.size, 2);
});

test("filament-színek beolvasása project_settings.config-ból", () => {
  assert.deepEqual(parseBambuFilamentColours('{"filament_colour":["#FF0000","00FF00","oops"]}'),
    ["#FF0000", "#00FF00", null]);
  assert.deepEqual(parseBambuFilamentColours("not json"), []);
  assert.deepEqual(parseBambuFilamentColours('{"other":1}'), []);
});

test("a filament-terv 16 felett a legközelebbi színhez von össze", () => {
  const colors = [];
  for (let index = 0; index < MAX_SLICER_FILAMENTS; index++) colors.push(DEFAULT_FILAMENT_COLOURS[index]);
  const plain = planFilamentMapping(colors);
  assert.deepEqual(plain.warnings, []);
  assert.equal(plain.filamentCount, MAX_SLICER_FILAMENTS);
  assert.deepEqual(plain.mapping.slice(0, 3), [1, 2, 3]);

  const overflow = planFilamentMapping([...colors, "#FE0000", "#111827"]);
  assert.equal(overflow.warnings.length, 1);
  assert.match(overflow.warnings[0], /legfeljebb 16/);
  assert.equal(overflow.mapping.length, MAX_SLICER_FILAMENTS + 2);
  assert.equal(overflow.mapping[MAX_SLICER_FILAMENTS], 3, "a piros a piros filamenthez kerül");
  assert.equal(overflow.mapping[MAX_SLICER_FILAMENTS + 1], 2, "a sötét szín a feketéhez kerül");
  assert.ok(overflow.mapping.every(value => value >= 1 && value <= MAX_SLICER_FILAMENTS));
});
