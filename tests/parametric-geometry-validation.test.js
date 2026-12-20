import test from "node:test";
import assert from "node:assert/strict";
import { validateClosedTriangleMesh } from "../js/parametric3d/geometryValidation.js";
import {createParametricScene} from "../js/parametric3d/sceneDocument.js";
import {createGenericAssetFromParametricScene} from "../js/parametric3d/assetAdapter.js";

const tetra={positions:[0,0,0,1,0,0,0,1,0,0,0,1],indices:[0,2,1,0,1,3,0,3,2,1,2,3]};
test("accepts a closed, consistently oriented tetrahedron",()=>{
 const result=validateClosedTriangleMesh(tetra);
 assert.equal(result.valid,true);assert.equal(result.boundaryEdges,0);assert.equal(result.nonManifoldEdges,0);
 assert.ok(Math.abs(result.volumeMm3-1/6)<1e-9);
});
test("rejects open boundaries",()=>{
 assert.throws(()=>validateClosedTriangleMesh({positions:tetra.positions,indices:[0,2,1]}),/Nyitott él/);
});
test("rejects invalid indices and non-finite coordinates",()=>{
 assert.throws(()=>validateClosedTriangleMesh({...tetra,indices:[0,1,9]}),/Érvénytelen csúcsindex/);
 assert.throws(()=>validateClosedTriangleMesh({...tetra,positions:[NaN,...tetra.positions.slice(1)]}),/Nem véges koordináta/);
});
test("rejects duplicate and degenerate triangles",()=>{
 assert.throws(()=>validateClosedTriangleMesh({...tetra,indices:[...tetra.indices,0,2,1]}),/Duplikált háromszög/);
 assert.throws(()=>validateClosedTriangleMesh({positions:[0,0,0,1,0,0,2,0,0,0,1,0],indices:[0,1,2,0,2,3]}),/Degenerált háromszög/);
});


test("Parametric primitive assets are welded into closed indexed meshes for manufacturing preflight",()=>{
 for(const type of ["box","cylinder","sphere","cone"]){
  const scene=createParametricScene({name:type,objects:[{id:"primitive-1",name:type,type,parameters:{}}]});
  const asset=createGenericAssetFromParametricScene(scene);
  const mesh=asset.meshes[0];
  const result=validateClosedTriangleMesh(mesh);
  assert.equal(result.valid,true,type+" must be a closed manifold primitive");
  assert.equal(result.boundaryEdges,0,type+" must not contain boundary edges");
  assert.equal(result.nonManifoldEdges,0,type+" must not contain non-manifold edges");
 }
});

test("Parametric Asset adapter does not silently weld or repair user-supplied mesh objects",()=>{
 const scene=createParametricScene({objects:[{id:"imported-open",type:"mesh",meshData:{positions:[0,0,0,1,0,0,0,1,0,0,0,1],indices:[0,1,2,0,2,3]}}]});
 const asset=createGenericAssetFromParametricScene(scene);
 assert.throws(()=>validateClosedTriangleMesh(asset.meshes[0]),/Nyitott él/);
});
