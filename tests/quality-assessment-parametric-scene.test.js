import test from "node:test";
import assert from "node:assert/strict";
import { createParametricScene } from "../js/parametric3d/sceneDocument.js";
import { assessParametricSceneGeometry } from "../quality_assessment_engine/adapters/parametricSceneAssessmentAdapter.js";

const tetra={positions:[0,0,0,1,0,0,0,1,0,0,0,1],indices:[0,2,1,0,1,3,0,3,2,1,2,3]};

test("S9 audits Parametric Scene meshes through the existing asset and mesh QA adapters",()=>{
 const scene=createParametricScene({id:"qae-scene",objects:[{id:"tetra",type:"mesh",meshData:tetra}]});
 const before=JSON.stringify(scene),result=assessParametricSceneGeometry(scene);
 assert.equal(result.domain,"geometry.parametric-scene");
 assert.equal(result.metrics.meshCount,1);
 assert.equal(result.metrics.objects[0].objectId,"tetra");
 assert.equal(result.coverage.complete,true);
 assert.equal(result.score,null);
 assert.equal(JSON.stringify(scene),before);
});

test("S9 rejects invalid scene contracts without reporting a pass",()=>{
 const result=assessParametricSceneGeometry({schemaVersion:99,id:"bad",unit:"mm",objects:[]});
 assert.equal(result.status,"incomplete");
 assert.equal(result.coverage.complete,false);
});

test("S9 treats an empty scene as incomplete rather than a successful geometry check",()=>{
 const scene=createParametricScene({id:"empty-scene",objects:[]});
 const result=assessParametricSceneGeometry(scene);
 assert.equal(result.status,"incomplete");
 assert.equal(result.coverage.complete,false);
});
