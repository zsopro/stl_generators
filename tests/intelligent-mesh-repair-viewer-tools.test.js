import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRepairSurfaceAnchor } from "../js/intelligentMeshRepair/repairViewerTools.js";

test("surface anchor records face index and barycentric coordinates in source mesh space", () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([
    0,0,0, 2,0,0, 0,2,0
  ], 3));
  geometry.setIndex([0,1,2]);
  const object = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  object.position.set(-1,-1,0);
  object.updateMatrixWorld(true);
  const local = new THREE.Vector3(0.5,0.5,0);
  const intersection = {
    faceIndex: 0,
    face: { a: 0, b: 1, c: 2 },
    point: object.localToWorld(local.clone())
  };
  const anchor = createRepairSurfaceAnchor(THREE, object, intersection);
  assert.equal(anchor.faceIndex, 0);
  assert.ok(Math.abs(anchor.barycentric[0] - 0.5) < 1e-6);
  assert.ok(Math.abs(anchor.barycentric[1] - 0.25) < 1e-6);
  assert.ok(Math.abs(anchor.barycentric[2] - 0.25) < 1e-6);
});
