import test from "node:test";
import assert from "node:assert/strict";
import { createGenericAsset } from "../js/genericAssetCore.js";
import { optimizeGenericAsset, decimateGenericAsset } from "../js/meshOptimization.js";

function sampleAsset() {
  return createGenericAsset({
    id:"cleanup-source",name:"Cleanup source",source:{type:"test"},
    meshes:[{
      id:"mesh-a",name:"Colored mesh",
      positions:[0,0,0, 1,0,0, 0,1,0, 0,0,0, 5,5,5],
      indices:[0,1,2, 3,1,2, 0,0,1, 4,4,4],
      normals:[0,0,1, 0,0,1, 0,0,1, 0,0,1, 0,0,1],
      uvs:[0,0, 1,0, 0,1, 0,0, .5,.5],
      vertexColors:[255,0,0,255, 0,255,0,255, 0,0,255,255, 255,0,0,255, 1,1,1,255],
      materials:[{name:"Red",color:"#ff0000"}],
      triangleMaterials:[0,0,0,0]
    }]
  });
}

test("conservative cleanup welds identical attributed vertices and removes duplicate/degenerate faces",()=>{
  const source=sampleAsset(),beforePositions=Array.from(source.meshes[0].positions),beforeIndices=Array.from(source.meshes[0].indices);
  const result=optimizeGenericAsset(source);
  assert.equal(result.changed,true);
  assert.deepEqual(result.report,{meshCount:1,beforeVertices:5,afterVertices:3,beforeTriangles:4,afterTriangles:1,weldedVertices:1,removedDegenerateFaces:2,removedDuplicateFaces:1,removedUnusedVertices:1});
  const mesh=result.asset.meshes[0];
  assert.equal(mesh.positions.length,9);
  assert.equal(mesh.indices.length,3);
  assert.equal(mesh.normals.length,9);
  assert.equal(mesh.uvs.length,6);
  assert.equal(mesh.vertexColors.length,12);
  assert.deepEqual(Array.from(mesh.triangleMaterials),[0]);
  assert.deepEqual(Array.from(source.meshes[0].positions),beforePositions);
  assert.deepEqual(Array.from(source.meshes[0].indices),beforeIndices);
});

test("cleanup does not weld vertices when UV or normal attributes differ",()=>{
  const asset=createGenericAsset({id:"seams",meshes:[{
    positions:[0,0,0,1,0,0,0,1,0,0,0,0],
    indices:[0,1,2,3,2,1],
    uvs:[0,0,1,0,0,1,.5,.5]
  }]});
  const result=optimizeGenericAsset(asset);
  assert.equal(result.report.weldedVertices,0);
  assert.equal(result.report.afterVertices,4);
  assert.equal(result.report.afterTriangles,2);
});

test("cleanup preserves opposite face winding instead of treating it as a duplicate",()=>{
  const asset=createGenericAsset({id:"winding",meshes:[{
    positions:[0,0,0,1,0,0,0,1,0],
    indices:[0,1,2,0,2,1]
  }]});
  const result=optimizeGenericAsset(asset);
  assert.equal(result.report.removedDuplicateFaces,0);
  assert.equal(result.report.afterTriangles,2);
});

test("cleanup rejects invalid tolerances and refuses to return an empty mesh",()=>{
  const asset=sampleAsset();
  assert.throws(()=>optimizeGenericAsset(asset,{weldToleranceMm:-1}),/tűrés/);
  const degenerate=createGenericAsset({id:"all-degenerate",meshes:[{
    positions:[0,0,0,1,0,0,2,0,0],indices:[0,1,2]
  }]});
  assert.throws(()=>optimizeGenericAsset(degenerate),/minden háromszöget eltávolítana/);
});

test("bounded decimation reduces coincident vertices without crossing UV/material semantics",()=>{
 const asset=createGenericAsset({id:"decimate-seams",unit:"mm",meshes:[{
  positions:[0,0,0,.001,0,0,1,0,0,0,1,0],
  indices:[0,2,3,1,3,2],uvs:[0,0,0,0,1,0,0,1],
  triangleMaterials:[0,1],materials:[{name:"A"},{name:"B"}]
 }]});
 const result=decimateGenericAsset(asset,{maxErrorMm:.01,targetRatio:.5});
 assert.equal(result.report.collapsedVertices,1);
 assert.equal(result.report.afterVertices,3);
 assert.equal(result.report.afterTriangles,2);
 assert.deepEqual(Array.from(result.asset.meshes[0].triangleMaterials),[0,1]);
 assert.ok(result.report.maxObservedVertexDisplacementMm<=.01);
});
test("bounded decimation refuses invalid error bounds and does not mutate source",()=>{
 const asset=sampleAsset(),before=Array.from(asset.meshes[0].positions);
 assert.throws(()=>decimateGenericAsset(asset,{maxErrorMm:0}),/maxErrorMm/);
 const result=decimateGenericAsset(asset,{maxErrorMm:.01});
 assert.deepEqual(Array.from(asset.meshes[0].positions),before);
 assert.equal(result.report.errorBoundVerified,true);
});

test("cleanup and decimation report incremental progress for large meshes",()=>{
 const asset=sampleAsset(),cleanup=[],decimation=[];
 optimizeGenericAsset(asset,{onProgress:message=>cleanup.push(message)});
 decimateGenericAsset(asset,{maxErrorMm:.01,onProgress:message=>decimation.push(message)});
 for(const reports of [cleanup,decimation]){
  assert.ok(reports.length>=2);
  assert.ok(reports.some(item=>item.progress>=5&&item.progress<=60));
  assert.ok(reports.some(item=>item.progress>=60&&item.progress<=90));
  assert.ok(reports.every(item=>Number.isFinite(item.progress)&&item.progress>=0&&item.progress<=99));
 }
});
