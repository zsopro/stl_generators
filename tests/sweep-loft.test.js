import test from "node:test";
import assert from "node:assert/strict";
import { buildLoftMesh, buildSweepMesh } from "../js/parametric3d/sweepLoft.js";
import { validateClosedTriangleMesh } from "../js/parametric3d/geometryValidation.js";

const square=(size=2)=>({rings:[{role:"outer",points:[[-size,-size],[size,-size],[size,size],[-size,size]]}]});
const withHole=()=>({rings:[
  {role:"outer",points:[[-3,-3],[3,-3],[3,3],[-3,3]]},
  {role:"hole",points:[[-1,-1],[-1,1],[1,1],[1,-1]]}
]});

test("M13 loft creates a closed solid and preserves constant-section volume",()=>{
  const mesh=buildLoftMesh([
    {...square(),position:[0,0,0]},
    {...square(),position:[0,0,10]}
  ]);
  assert.equal(mesh.operation,"loft");
  assert.equal(mesh.stationCount,2);
  assert.equal(mesh.validation.valid,true);
  assert.ok(Math.abs(mesh.volumeMm3-40)<1e-4);
  assert.equal(validateClosedTriangleMesh(mesh).valid,true);
});

test("M13 loft preserves internal holes across all stations",()=>{
  const mesh=buildLoftMesh([
    {...withHole(),position:[0,0,0]},
    {...withHole(),position:[0,0,5]}
  ]);
  assert.equal(mesh.validation.valid,true);
  assert.ok(Math.abs(mesh.volumeMm3-160)<1e-4);
});

test("M13 sweep follows a 3D polyline and returns a closed manifold",()=>{
  const mesh=buildSweepMesh(square(),[[0,0,0],[0,0,5],[5,0,10]]);
  assert.equal(mesh.operation,"sweep");
  assert.equal(mesh.pathPointCount,3);
  assert.equal(mesh.validation.valid,true);
  assert.ok(mesh.volumeMm3>0);
});

test("M13 rejects incompatible loft topology and degenerate paths",()=>{
  const one=square(),two={rings:[...square().rings,{role:"hole",points:[[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5]]}]};
  assert.throws(()=>buildLoftMesh([{...one,position:[0,0,0]},{...two,position:[0,0,10]}]),/same number of contours/);
  assert.throws(()=>buildSweepMesh(one,[[0,0,0],[0,0,0]]),/zero-length/);
  assert.throws(()=>buildLoftMesh([{...one,position:[0,0,0]}]),/at least two/);
});

test("M13 rejects self-degenerate section data and non-finite path coordinates",()=>{
  assert.throws(()=>buildLoftMesh([
    {rings:[{role:"outer",points:[[0,0],[1,0],[2,0]]}],position:[0,0,0]},
    {rings:[{role:"outer",points:[[0,0],[1,0],[2,0]]}],position:[0,0,1]}
  ]),/area/);
  assert.throws(()=>buildSweepMesh(square(),[[0,0,0],[1,0,Infinity]]),/finite/);
});
