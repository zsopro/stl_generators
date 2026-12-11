import test from "node:test";
import assert from "node:assert/strict";
import { createParametricScene, addParametricObject, updateParametricObject, removeParametricObject, validateParametricScene } from "../js/parametric3d/sceneDocument.js";
import { buildPrimitiveGeometry } from "../js/parametric3d/primitiveGeometry.js";

test("scene document creates, adds, updates and removes parameterized objects", () => {
  let scene = createParametricScene({ id: "scene-test" });
  scene = addParametricObject(scene, { id: "box-1", type: "box", name: "Base", parameters: { widthMm: 40 } });
  assert.equal(scene.objects[0].parameters.widthMm, 40);
  scene = updateParametricObject(scene, "box-1", { parameters: { heightMm: 8 }, transform: { position: [1, 2, 3] } });
  assert.equal(scene.objects[0].parameters.heightMm, 8);
  assert.deepEqual(scene.objects[0].transform.position, [1, 2, 3]);
  scene = removeParametricObject(scene, "box-1");
  assert.equal(validateParametricScene(scene).objectCount, 0);
});

test("scene validation rejects duplicate ids, bad dimensions and non-finite transforms", () => {
  const base = { id: "x", type: "box" };
  assert.throws(() => createParametricScene({ objects: [base, base] }), /duplicate object id/);
  assert.throws(() => createParametricScene({ objects: [{ id: "bad", type: "box", parameters: { widthMm: -1 } }] }), /widthMm/);
  assert.throws(() => createParametricScene({ objects: [{ id: "bad", type: "box", transform: { position: [0, Infinity, 0], rotationDeg: [0,0,0], scale: [1,1,1] } }] }), /finite XYZ/);
});

test("all four primitive builders return finite indexed triangle meshes", () => {
  for (const [type, parameters] of [
    ["box", { widthMm: 20, depthMm: 30, heightMm: 5 }],
    ["cylinder", { radiusTopMm: 8, radiusBottomMm: 10, heightMm: 12, radialSegments: 12 }],
    ["sphere", { radiusMm: 7, widthSegments: 12, heightSegments: 8 }],
    ["cone", { radiusMm: 9, heightMm: 15, radialSegments: 12 }]
  ]) {
    const geometry = buildPrimitiveGeometry(type, parameters);
    assert.ok(geometry.vertexCount >= 4);
    assert.ok(geometry.triangleCount > 0);
    assert.equal(geometry.indices.length % 3, 0);
    assert.ok([...geometry.positions].every(Number.isFinite));
    assert.ok([...geometry.indices].every(index => index < geometry.vertexCount));
  }
});

test("primitive builders reject invalid dimensions and unsupported types", () => {
  assert.throws(() => buildPrimitiveGeometry("box", { widthMm: 0 }), /positive/);
  assert.throws(() => buildPrimitiveGeometry("sphere", { radiusMm: -1 }), /positive/);
  assert.throws(() => buildPrimitiveGeometry("torus"), /unsupported/);
});
