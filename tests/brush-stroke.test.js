import test from "node:test";
import assert from "node:assert/strict";
import { interpolateStrokePoints, brushSpacing } from "../js/brushStroke.js";

test("stroke interpolation leaves no gap wider than the spacing and ends at the target", () => {
  const a = { x: 10, y: 20 }, b = { x: 310, y: 420 }, spacing = brushSpacing(24);
  const points = interpolateStrokePoints(a, b, spacing);
  let previous = a;
  for (const p of points) { assert.ok(Math.hypot(p.x - previous.x, p.y - previous.y) <= spacing + 1e-9); previous = p; }
  assert.deepEqual(points.at(-1), b);
});
test("a stationary stroke yields exactly one stamp", () => {
  assert.deepEqual(interpolateStrokePoints({ x: 5, y: 5 }, { x: 5, y: 5 }, 3), [{ x: 5, y: 5 }]);
});
test("invalid coordinates and spacing are rejected", () => {
  assert.throws(() => interpolateStrokePoints({ x: NaN, y: 0 }, { x: 1, y: 1 }, 1), TypeError);
  assert.throws(() => interpolateStrokePoints({ x: 0, y: 0 }, { x: 1, y: 1 }, 0), RangeError);
});
