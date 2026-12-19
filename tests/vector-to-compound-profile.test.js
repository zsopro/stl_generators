import test from "node:test";
import assert from "node:assert/strict";
import {convertVectorObjectsToCompoundProfiles} from "../js/vector/vectorToCompoundProfile.js";
const doc=objects=>({version:9,name:"M10",width:100,height:100,objects});
test("M10 converts rectangle, rounded rectangle and ellipse into valid closed profiles",()=>{
 const result=convertVectorObjectsToCompoundProfiles(doc([
  {id:"r",type:"rect",x:1,y:2,w:10,h:8},
  {id:"rr",type:"roundedRect",x:20,y:2,w:10,h:8,cornerRadius:2},
  {id:"e",type:"ellipse",x:40,y:2,w:12,h:8}
 ]));
 assert.equal(result.document.objects.length,3);
 assert.deepEqual(result.document.objects.map(o=>o.rings[0].points.length),[4,36,64]);
});
test("M10 preserves existing compoundPath holes and source IDs",()=>{
 const source={id:"donut",type:"compoundPath",rings:[
  {id:"outer",role:"outer",parentRingId:null,points:[{x:0,y:0},{x:20,y:0},{x:20,y:20},{x:0,y:20}]},
  {id:"hole",role:"hole",parentRingId:"outer",points:[{x:5,y:5},{x:5,y:10},{x:10,y:10},{x:10,y:5}]}
 ]};
 const result=convertVectorObjectsToCompoundProfiles(doc([source]));
 assert.equal(result.document.objects[0].rings.length,2);
 assert.deepEqual(result.sourceObjectIds,["donut"]);
});
test("M10 converts closed polygon and rejects open paths and invalid selections",()=>{
 const result=convertVectorObjectsToCompoundProfiles(doc([{id:"p",type:"polygon",closed:true,points:[{x:0,y:0},{x:10,y:0},{x:5,y:10}]}]));
 assert.equal(result.document.objects[0].rings[0].points.length,3);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([{id:"line",type:"polyline",closed:false,points:[{x:0,y:0},{x:1,y:1}]}])),/zárt/);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([])),/nincs kijelölt/);
});
test("M10 flattens closed Bezier profiles within configured tolerance",()=>{
 const result=convertVectorObjectsToCompoundProfiles(doc([{id:"b",type:"bezier",closed:true,points:[
  {x:0,y:0,out:{x:0,y:10}},{x:10,y:10,in:{x:10,y:0}},{x:10,y:0},{x:0,y:0}
 ]}]),{curveTolerance:.5});
 assert.ok(result.document.objects[0].rings[0].points.length>=4);
});
