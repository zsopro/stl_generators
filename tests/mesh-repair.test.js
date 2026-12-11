import test from "node:test";
import assert from "node:assert/strict";
import { repairMeshConservatively } from "../js/meshRepair.js";

function openTriangle(){
  return {
    positions:new Float32Array([0,0,0, 1,0,0, 0,1,0]),
    indices:new Uint32Array([0,1,2]), vertexCount:3, triangleCount:1,
    vertexColors:new Float32Array([1,0,0, 0,1,0, 0,0,1]),
    uvs:new Float32Array([0,0, 1,0, 0,1]),
    normals:new Float32Array([0,0,1, 0,0,1, 0,0,1]),
    triangleMaterials:new Uint32Array([7])
  };
}

test("repair validates mesh counts and attribute cardinality before mutation",()=>{
  const mesh=openTriangle();
  mesh.vertexColors=new Float32Array([1,0]);
  assert.throws(()=>repairMeshConservatively(mesh),/vertexColors/);
  const mismatch=openTriangle();mismatch.triangleCount=2;
  assert.throws(()=>repairMeshConservatively(mismatch),/háromszögszám/);
  const invalid=openTriangle();invalid.indices[2]=99;
  assert.throws(()=>repairMeshConservatively(invalid),/Érvénytelen hálóindex/);
});

test("planar boundary cap interpolates vertex colors and UVs and normalizes normals",()=>{
  const result=repairMeshConservatively(openTriangle());
  assert.equal(result.changes.filledLoops,1);
  assert.equal(result.changes.filledTriangles,3);
  assert.equal(result.mesh.vertexCount,4);
  assert.equal(result.mesh.triangleCount,4);
  for(const value of result.mesh.vertexColors.slice(9,12))assert.ok(Math.abs(value-1/3)<1e-6);
  for(const value of result.mesh.uvs.slice(6,8))assert.ok(Math.abs(value-1/3)<1e-6);
  const normal=Array.from(result.mesh.normals.slice(9,12));
  assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-6);
  assert.equal(result.mesh.triangleMaterials.length,result.mesh.triangleCount);
  assert.equal(result.mesh.triangleMaterials[0],7);
  assert.deepEqual(Array.from(result.mesh.triangleMaterials.slice(1)),[0xffffffff,0xffffffff,0xffffffff]);
});

test("repair does not mutate the source mesh or its typed arrays",()=>{
  const mesh=openTriangle();
  const before={positions:Array.from(mesh.positions),indices:Array.from(mesh.indices),colors:Array.from(mesh.vertexColors),materials:Array.from(mesh.triangleMaterials)};
  repairMeshConservatively(mesh);
  assert.deepEqual(Array.from(mesh.positions),before.positions);
  assert.deepEqual(Array.from(mesh.indices),before.indices);
  assert.deepEqual(Array.from(mesh.vertexColors),before.colors);
  assert.deepEqual(Array.from(mesh.triangleMaterials),before.materials);
});

test("closed tetrahedron remains unchanged and is not capped",()=>{
  const mesh={
    positions:new Float32Array([0,0,0, 1,0,0, 0,1,0, 0,0,1]),
    indices:new Uint32Array([0,2,1, 0,1,3, 1,2,3, 2,0,3]),
    vertexCount:4,triangleCount:4
  };
  const result=repairMeshConservatively(mesh);
  assert.equal(result.changes.filledLoops,0);
  assert.equal(result.changes.filledTriangles,0);
  assert.equal(result.changed,false);
  assert.equal(result.mesh.triangleCount,4);
});
