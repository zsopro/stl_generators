import test from "node:test";
import assert from "node:assert/strict";
import { computeTriangleDelta } from "../js/intelligentMeshRepair/repairDelta.js";

function mesh(positions, indices) {
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}

test("triangle delta detects removed and added faces independent of vertex and winding order", () => {
  const source = mesh([
    0,0,0, 1,0,0, 0,1,0,
    0,0,1, 1,0,1, 0,1,1
  ], [0,1,2, 3,4,5]);
  const candidate = mesh([
    0,1,0, 1,0,0, 0,0,0,
    0,0,1, 1,0,1, 0,1,1,
    0,0,2, 1,0,2, 0,1,2
  ], [0,1,2, 3,4,5, 6,7,8]);
  const delta = computeTriangleDelta(source, candidate);
  assert.equal(delta.removedTriangleCount, 0);
  assert.equal(delta.addedTriangleCount, 1);
});

test("triangle delta preserves duplicate-face multiplicity", () => {
  const source = mesh([0,0,0, 1,0,0, 0,1,0], [0,1,2, 2,1,0]);
  const candidate = mesh([0,0,0, 1,0,0, 0,1,0], [0,1,2]);
  const delta = computeTriangleDelta(source, candidate);
  assert.equal(delta.removedTriangleCount, 1);
  assert.equal(delta.addedTriangleCount, 0);
});

test("triangle delta rejects invalid meshes and precision", () => {
  assert.throws(() => computeTriangleDelta({}, {}), /positions and triangle indices/);
  assert.throws(() => computeTriangleDelta(mesh([0,0,0], [0,1,2]), mesh([0,0,0], [0,0,0])), /invalid vertex index/);
  assert.throws(() => computeTriangleDelta(mesh([0,0,0], [0,0,0]), mesh([0,0,0], [0,0,0]), { precision: 0 }), /precision/);
});
