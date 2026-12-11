import test from "node:test";
import assert from "node:assert/strict";
import { generateToolpaths } from "../js/vector/toolpathGenerator.js";
import { serializeProject, parseProject } from "../js/vector/projectIO.js";
import { bounds } from "../js/vector/objectModel.js";
import { translateObject, resizeObjectToBounds } from "../js/vector/transforms.js";

function sample(mode="line"){
  return {version:9,name:"compound",width:20,height:20,layers:[{id:"l1",name:"1. réteg",visible:true,locked:false}],activeLayerId:"l1",nextId:2,nextLayerId:2,nextGroupId:1,objects:[{
    id:"v1",type:"compoundPath",x:0,y:0,w:10,h:10,closed:true,fill:"#ffffff",stroke:"#111111",strokeWidth:.2,visible:true,layerId:"l1",
    operation:{mode,speed:1000,power:30,passes:1,lineInterval:2,direction:"horizontal"},
    points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}],
    rings:[
      {id:"outer-1",role:"outer",parentRingId:null,points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]},
      {id:"hole-1",role:"hole",parentRingId:"outer-1",points:[{x:3,y:3},{x:3,y:7},{x:7,y:7},{x:7,y:3}]}
    ]
  }]};
}

test("M06.12 compound path round-trip preserves outer and hole rings",()=>{
  const doc=parseProject(serializeProject(sample()));
  assert.equal(doc.version,9);
  assert.equal(doc.objects[0].type,"compoundPath");
  assert.equal(doc.objects[0].rings.length,2);
  assert.equal(doc.objects[0].rings[1].parentRingId,"outer-1");
});

test("M06.12 compound path bounds and transforms include all rings",()=>{
  const doc=parseProject(sample()),object=doc.objects[0];
  assert.deepEqual(bounds(object),{x:0,y:0,w:10,h:10});
  translateObject(object,5,4);
  assert.deepEqual(bounds(object),{x:5,y:4,w:10,h:10});
  resizeObjectToBounds(object,{x:0,y:0,w:20,h:10});
  assert.deepEqual(bounds(object),{x:0,y:0,w:20,h:10});
  assert.equal(object.rings[1].points[0].x,6);
});

test("M06.12 line toolpaths keep outer and hole contours separate",async()=>{
  const result=await generateToolpaths(sample().objects);
  assert.equal(result.paths.length,2);
  assert.deepEqual(result.paths.map(path=>path.ringRole),["outer","hole"]);
  assert.ok(result.paths.every(path=>path.closed));
});

test("M06.12 fill toolpaths apply even-odd scanline pairing across holes",async()=>{
  const result=await generateToolpaths(sample("fill").objects);
  const middle=result.paths.filter(path=>path.points.every(point=>point.y===5));
  assert.equal(middle.length,2);
  assert.deepEqual(middle.map(path=>path.points.map(point=>point.x)),[[0,3],[7,10]]);
});
