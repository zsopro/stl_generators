import test from "node:test";
import assert from "node:assert/strict";
import {createDocument,normalizeDocument} from "../js/vector/document.js";
import {addObject} from "../js/vector/objectModel.js";
import {normalizeOperation,validateOperation,buildOperationPlan} from "../js/vector/operationModel.js";
import {generateToolpaths} from "../js/vector/toolpathGenerator.js";

test("laser document v6 migrates older objects and preserves text/raster metadata",()=>{
 const doc=normalizeDocument({version:5,objects:[{id:"v1",type:"text",x:2,y:3,w:20,h:8,text:"TEST",fontSize:8},{id:"v2",type:"image",imageSource:"data:image/png;base64,AA==",imageData:"data:image/png;base64,AA==",rasterWidth:2,rasterHeight:3,rasterOptions:{brightness:20,dither:"bayer"}}]});
 assert.equal(doc.version,6);
 assert.equal(doc.objects[0].text,"TEST");
 assert.equal(doc.objects[1].rasterWidth,2);
 assert.equal(doc.objects[1].rasterOptions.dither,"bayer");
});

test("operation validation clamps no invalid values silently",()=>{
 const result=validateOperation({mode:"cut",speed:0,power:130,passes:1.5,frequency:0,lineInterval:0});
 assert.equal(result.valid,false);
 assert.ok(result.errors.length>=4);
 assert.equal(normalizeOperation({mode:"image"}).mode,"image");
});

test("multipass cut plan creates one entry per pass",()=>{
 const doc=createDocument();
 const cut=addObject(doc,{type:"rect",x:0,y:0,w:20,h:10,operation:{mode:"cut",speed:600,power:70,passes:3}});
 const plan=buildOperationPlan([cut]);
 assert.equal(plan.length,3);
 assert.deepEqual(plan.map(p=>p.pass),[1,2,3]);
});

test("closed polygon fill creates clipped scanline segments",async()=>{
 const polygon={id:"p1",type:"polygon",x:0,y:0,w:20,h:10,closed:true,visible:true,points:[{x:0,y:0},{x:20,y:0},{x:20,y:10},{x:0,y:10}],operation:{mode:"fill",speed:1000,power:30,passes:1,lineInterval:1}};
 const result=await generateToolpaths([polygon]);
 assert.equal(result.paths.length,10);
 assert.ok(result.paths.every(path=>path.points.length===2));
 assert.equal(result.rasters.length,0);
});

test("image scanline paths honor multiple passes and source mapping",async()=>{
 const image={id:"i1",type:"image",x:0,y:0,w:20,h:10,rasterWidth:40,rasterHeight:20,imageData:"data:image/png;base64,AA==",visible:true,operation:{mode:"image",speed:1000,power:20,passes:2,lineInterval:.5}};
 const result=await generateToolpaths([image]);
 assert.equal(result.paths.length,40);
 assert.equal(result.rasters.length,1);
 assert.equal(result.paths.at(-1).pass,2);
});
