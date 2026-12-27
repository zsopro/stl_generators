import test from "node:test";
import assert from "node:assert/strict";
import {createGenericAssetFromMesh} from "../js/genericAssetCore.js";
import {ModelSplittingController} from "../model-splitting-studio/core/ModelSplittingController.js";
const mesh={id:"m",positions:[0,0,0,1,0,0,1,1,0,0,1,0],indices:[0,1,2,0,2,3],triangleMaterials:[0,1],materials:[{color:"#ff0000"},{color:"#0000ff"}]};
const asset=createGenericAssetFromMesh(mesh);
test("controller shares geometry/color modes and manual tools",()=>{
 const c=new ModelSplittingController(asset);assert.equal(c.setMode("color"),"color");assert.equal(c.suggest().length,2);
 c.setMode("manual");const r=c.brush([0],{maxAngleDegrees:180,materialAware:false});assert.deepEqual(r.selection,[0,1]);
 const region=c.createRegionFromSelection("whole");assert.equal(c.extractRegion(region.id).meshes[0].indices.length,6);
});
test("controller undo and redo restore selections",()=>{
 const c=new ModelSplittingController(asset);c.selectFaces([0]);c.selectFaces([1],"add");assert.deepEqual(c.selection,[0,1]);assert.equal(c.undo(),true);assert.deepEqual(c.selection,[0]);assert.equal(c.redo(),true);assert.deepEqual(c.selection,[0,1]);
});
test("controller exploded view returns per-part transforms",()=>{
 const c=new ModelSplittingController(asset);c.setMode("color");c.suggest();c.setExplodedProgress(50);assert.equal(c.getExplodedTransforms({distance:10}).length,2);
});
test("controller blocks open color surfaces and creates a geometry assembly manifest",()=>{
 const c=new ModelSplittingController(asset);c.setMode("color");c.createPlan();
 assert.throws(()=>c.extractPlanParts(),/nem zárt térfogati alkatrész/);
 c.setMode("geometry");c.createPlan();const parts=c.extractPlanParts();assert.equal(parts.length,1);
 const manifest=c.createAssembly();assert.equal(c.validateAssembly(manifest).valid,true);
});
