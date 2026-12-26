import test from "node:test";
import assert from "node:assert/strict";
import { assessVectorGeometry } from "../quality_assessment_engine/adapters/vectorGeometryAssessmentAdapter.js";

const ring=(id,role,parentRingId,points)=>({id,role,parentRingId,points:points.map(([x,y])=>({x,y}))});
const document=()=>({version:9,name:"QA vector",width:30,height:30,objects:[{
 id:"donut",type:"compoundPath",rings:[
  ring("outer","outer",null,[[0,0],[20,0],[20,20],[0,20]]),
  ring("hole","hole","outer",[[5,5],[5,10],[10,10],[10,5]])
 ]
}]});

test("S3 validates M07 compound topology through the M08 profile bridge",()=>{
 const doc=document(),before=JSON.stringify(doc),result=assessVectorGeometry(doc);
 assert.equal(result.status,"pass");
 assert.equal(result.metrics.outerRingCount,1);
 assert.equal(result.metrics.holeRingCount,1);
 assert.equal(result.metrics.sourceDocumentVersion,9);
 assert.equal(JSON.stringify(doc),before,"QAE must not mutate the source Vector Document");
});

test("S3 rejects invalid and missing vector profiles as incomplete",()=>{
 const bad=document();bad.objects[0].rings[0].points=[{x:0,y:0},{x:20,y:20},{x:0,y:20},{x:20,y:0}];
 assert.equal(assessVectorGeometry(bad).status,"incomplete");
 assert.equal(assessVectorGeometry({version:9,objects:[]}).status,"incomplete");
});
