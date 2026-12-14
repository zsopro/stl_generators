import test from "node:test";
import assert from "node:assert/strict";
import { createInitialStudioState } from "../js/studioState.js";
import { buildLithophaneHeightData } from "../js/generators/lithophane/model.js";

test("lithophane starts with requested color and tone defaults", () => {
  const state = createInitialStudioState();
  assert.equal(state.paletteCount, 16);
  assert.equal(state.paletteDither, false);
  assert.equal(state.toneCurvePreset, "matte");
});

test("lithophane polarity inversion swaps bright and dark thickness mapping", () => {
  const lumGrid = new Float32Array([0, 0.25, 0.75, 1]);
  const normal = buildLithophaneHeightData({ lumGrid, minThicknessMm: 0.8, maxThicknessMm: 3.2 });
  const inverted = buildLithophaneHeightData({ lumGrid, minThicknessMm: 0.8, maxThicknessMm: 3.2, invertRelief: true });
  assert.ok(normal.thicknessGrid[0] > normal.thicknessGrid[3]);
  assert.ok(inverted.thicknessGrid[0] < inverted.thicknessGrid[3]);
  assert.equal(normal.thicknessGrid[0], inverted.thicknessGrid[3]);
  assert.equal(normal.thicknessGrid[3], inverted.thicknessGrid[0]);
});
