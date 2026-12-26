import test from "node:test";
import assert from "node:assert/strict";
import {
  createDimensionalCube, createTemperatureTower, createRetractionTower,
  createFlowWall, createBridgingTest
} from "../js/printerCalibrationModels.js";

function assertMesh(mesh) {
  assert.ok(mesh.positions instanceof Float32Array);
  assert.ok(mesh.indices instanceof Uint32Array);
  assert.ok(mesh.positions.length > 0 && mesh.indices.length > 0);
  assert.equal(mesh.positions.length % 3, 0);
  assert.equal(mesh.indices.length % 3, 0);
  for (const value of mesh.positions) assert.ok(Number.isFinite(value));
  for (const index of mesh.indices) assert.ok(index < mesh.positions.length / 3);
}
test("dimensional cube produces a bounded hollow coupon", () => {
  const mesh = createDimensionalCube();
  assertMesh(mesh);
  assert.equal(mesh.parameters.size, 20);
  assert.equal(mesh.type, "dimensional-cube");
});
test("temperature tower creates requested bands and records parameter steps", () => {
  const mesh = createTemperatureTower({ levels: 5, base: 220, step: 5 });
  assertMesh(mesh);
  assert.equal(mesh.parameters.levels, 5);
  assert.equal(mesh.parameters.totalHeight, 40);
});
test("retraction tower validates its band count", () => {
  assertMesh(createRetractionTower({ levels: 3 }));
  assert.throws(() => createRetractionTower({ levels: 1 }), /levels/);
});
test("flow and bridging coupons produce valid triangle meshes", () => {
  assertMesh(createFlowWall());
  assertMesh(createBridgingTest());
});
test("calibration generators reject unsafe dimensions", () => {
  assert.throws(() => createDimensionalCube({ size: 2, wall: 1 }), /half/);
  assert.throws(() => createFlowWall({ length: Infinity }), /finite positive/);
});
