import test from "node:test";
import assert from "node:assert/strict";
import {generateToolpaths} from "../js/vector/toolpathGenerator.js";

test("vector-only toolpath generation runs in Node without DOM globals",async()=>{
  const result=await generateToolpaths([{id:"rect-1",type:"rect",x:0,y:0,w:20,h:10,operation:{mode:"cut",passes:1}}]);
  assert.equal(result.paths.length,1);
  assert.equal(result.paths[0].closed,true);
  assert.equal(result.paths[0].points.length,4);
  assert.equal(result.rasters.length,0);
});
test("text toolpath generation uses an injected raster adapter",async()=>{
  const result=await generateToolpaths([{id:"text-1",type:"text",x:0,y:0,w:20,h:8,text:"TEST",operation:{mode:"image",lineInterval:1}}],{
    rasterizeText:async()=>({dataUrl:"data:image/png;base64,AA==",width:200,height:80})
  });
  assert.equal(result.rasters.length,1);
  assert.equal(result.rasters[0].sourceType,"text");
  assert.ok(result.paths.length>0);
});
test("Bezier toolpaths use adaptive flattening rather than fixed segment sampling",async()=>{
  const result=await generateToolpaths([{id:"curve",type:"bezier",points:[
    {x:0,y:0,out:{x:0,y:20}},{x:20,y:0,in:{x:20,y:20}}
  ],operation:{mode:"line"}}]);
  assert.ok(result.paths[0].points.length>16);
});
