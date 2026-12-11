import test from "node:test";
import assert from "node:assert/strict";
import {createDocument,normalizeDocument} from "../js/vector/document.js";
import {addObject} from "../js/vector/objectModel.js";
import {normalizeOperation,validateOperation,buildOperationPlan} from "../js/vector/operationModel.js";
import {generateToolpaths} from "../js/vector/toolpathGenerator.js";

test("laser document v8 migrates older objects and preserves text/raster metadata",()=>{
 const doc=normalizeDocument({version:5,objects:[{id:"v1",type:"text",x:2,y:3,w:20,h:8,text:"TEST",fontSize:8},{id:"v2",type:"image",imageSource:"data:image/png;base64,AA==",imageData:"data:image/png;base64,AA==",rasterWidth:2,rasterHeight:3,rasterOptions:{brightness:20,dither:"bayer"}}]});
 assert.equal(doc.version,8);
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

import {optimizeToolpaths} from "../js/vector/routeOptimizer.js";

test("route optimizer orders inner cut contours before outer contours",()=>{
 const objects=[{id:"outer",operation:{speed:1000}},{id:"inner",operation:{speed:1000}}];
 const outer={objectId:"outer",mode:"cut",pass:1,closed:true,points:[{x:0,y:0},{x:20,y:0},{x:20,y:20},{x:0,y:20}]};
 const inner={objectId:"inner",mode:"cut",pass:1,closed:true,points:[{x:5,y:5},{x:10,y:5},{x:10,y:10},{x:5,y:10}]};
 const result=optimizeToolpaths(objects,{paths:[outer,inner]},{width:30,height:30});
 assert.equal(result.paths[0].objectId,"inner");
 assert.equal(result.stats.outOfBoundsCount,0);
});

test("route optimizer removes exact duplicate paths and reports them",()=>{
 const path={objectId:"a",mode:"line",pass:1,points:[{x:1,y:1},{x:9,y:1}]};
 const duplicate={...path,objectId:"b",points:[{x:9,y:1},{x:1,y:1}]};
 const result=optimizeToolpaths([{id:"a"},{id:"b"}],{paths:[path,duplicate]},{width:20,height:20});
 assert.equal(result.paths.length,1);
 assert.equal(result.stats.duplicateCount,1);
});

test("route optimizer detects work-area overflow and estimates travel",()=>{
 const paths=[{objectId:"a",mode:"line",pass:1,points:[{x:2,y:2},{x:12,y:2}]}];
 const result=optimizeToolpaths([{id:"a",operation:{speed:600}}],{paths},{width:10,height:10});
 assert.equal(result.stats.outOfBoundsCount,1);
 assert.ok(result.stats.travelMm>0);
 assert.ok(result.stats.estimatedSeconds>0);
});

test("route optimizer preserves duplicate geometry with different laser settings",()=>{
 const paths=[{objectId:"low",mode:"cut",pass:1,closed:true,points:[{x:1,y:1},{x:8,y:1},{x:8,y:8},{x:1,y:8}]},{objectId:"high",mode:"cut",pass:1,closed:true,points:[{x:8,y:8},{x:8,y:1},{x:1,y:1},{x:1,y:8}]}];
 const objects=[{id:"low",operation:{speed:500,power:20}},{id:"high",operation:{speed:500,power:80}}];
 const result=optimizeToolpaths(objects,{paths},{width:20,height:20});
 assert.equal(result.paths.length,2);
 assert.equal(result.stats.duplicateCount,0);
});

test("route optimizer checks full object bounds, not only generated scanlines",()=>{
 const object={id:"edge",type:"rect",x:-2,y:2,w:8,h:8,operation:{speed:1000}};
 const result=optimizeToolpaths([object],{paths:[{objectId:"edge",mode:"fill",pass:1,points:[{x:1,y:3},{x:5,y:3}]}]},{width:20,height:20});
 assert.equal(result.stats.outOfBoundsCount,1);
 assert.equal(result.outOfBounds[0].objectId,"edge");
});

test("route optimizer never merges raster rows from separate image sources",()=>{
 const paths=[{objectId:"photoA",mode:"image",pass:1,rasterRow:0,points:[{x:0,y:2},{x:10,y:2}]},{objectId:"photoB",mode:"image",pass:1,rasterRow:0,points:[{x:10,y:2},{x:0,y:2}]}];
 const objects=[{id:"photoA",type:"image",operation:{mode:"image",speed:1000,power:30}},{id:"photoB",type:"image",operation:{mode:"image",speed:1000,power:30}}];
 const result=optimizeToolpaths(objects,{paths},{width:20,height:20});
 assert.equal(result.paths.length,2);
 assert.equal(result.stats.duplicateCount,0);
});


test("route optimizer resumes from the start of a closed contour",()=>{
 const paths=[
  {objectId:"closed",mode:"line",pass:1,closed:true,points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]},
  {objectId:"nearStart",mode:"line",pass:1,points:[{x:0,y:1},{x:2,y:1}]},
  {objectId:"nearEnd",mode:"line",pass:1,points:[{x:0,y:9},{x:2,y:9}]}
 ];
 const result=optimizeToolpaths(paths.map(p=>({id:p.objectId,operation:{speed:1000}})),{paths},{width:20,height:20});
 assert.equal(result.paths[1].objectId,"nearStart");
});

test("route optimizer completes all inner cut passes before outer contour passes",()=>{
 const outer=[{x:0,y:0},{x:20,y:0},{x:20,y:20},{x:0,y:20}],inner=[{x:5,y:5},{x:10,y:5},{x:10,y:10},{x:5,y:10}];
 const paths=[
  {objectId:"outer",mode:"cut",pass:1,closed:true,points:outer},
  {objectId:"inner",mode:"cut",pass:1,closed:true,points:inner},
  {objectId:"outer",mode:"cut",pass:2,closed:true,points:outer},
  {objectId:"inner",mode:"cut",pass:2,closed:true,points:inner}
 ];
 const result=optimizeToolpaths([{id:"outer",operation:{speed:500}},{id:"inner",operation:{speed:500}}],{paths},{width:30,height:30});
 assert.deepEqual(result.paths.map(p=>p.objectId+":"+p.pass),["inner:1","inner:2","outer:1","outer:2"]);
});

test("route optimizer keeps identical geometry when direction settings differ",()=>{
 const path={objectId:"horizontal",mode:"fill",pass:1,points:[{x:1,y:1},{x:9,y:1}]};
 const duplicate={...path,objectId:"vertical"};
 const objects=[{id:"horizontal",operation:{speed:1000,power:30,direction:"horizontal"}},{id:"vertical",operation:{speed:1000,power:30,direction:"vertical"}}];
 const result=optimizeToolpaths(objects,{paths:[path,duplicate]},{width:20,height:20});
 assert.equal(result.paths.length,2);
 assert.equal(result.stats.duplicateCount,0);
});

test("route optimizer reports and excludes non-finite path coordinates",()=>{
 const paths=[{objectId:"bad",mode:"line",pass:1,points:[{x:0,y:0},{x:NaN,y:2}]},{objectId:"good",mode:"line",pass:1,points:[{x:1,y:1},{x:2,y:2}]}];
 const result=optimizeToolpaths([{id:"bad"},{id:"good"}],{paths},{width:10,height:10});
 assert.equal(result.stats.invalidCoordinateCount,1);
 assert.equal(result.paths.length,1);
 assert.equal(result.paths[0].objectId,"good");
});

import {normalizeImageOptions,rotatedImageDimensions,fitImageToBounds} from "../js/image/imagePipeline.js";
import {getRotatedBounds,getSelectionHandles} from "../js/interaction/selectionHandles.js";

test("image pipeline normalizes rotation, crop, tone and dithering options",()=>{
 const options=normalizeImageOptions({rotation:91,brightness:140,contrast:-140,gamma:9,threshold:300,dither:"unknown",colorMode:"color",flipX:1,crop:{x:2,y:-1,width:0,height:.5}});
 assert.equal(options.rotation,90);
 assert.equal(options.brightness,100);
 assert.equal(options.contrast,-100);
 assert.equal(options.gamma,4);
 assert.equal(options.threshold,255);
 assert.equal(options.dither,"floyd-steinberg");
 assert.equal(options.colorMode,"color");
 assert.equal(options.flipX,false);
 assert.deepEqual(options.crop,{x:.999,y:0,width:.001,height:.5});
});

test("image pipeline calculates rotated raster dimensions without resampling",()=>{
 assert.deepEqual(rotatedImageDimensions(120,80,90),{width:80,height:120});
 assert.deepEqual(rotatedImageDimensions(120,80,180),{width:120,height:80});
 assert.deepEqual(rotatedImageDimensions(120,80,270),{width:80,height:120});
});

test("image pipeline fits imported artwork inside bounds without distorting aspect ratio",()=>{
 const fit=fitImageToBounds(1600,800,120,100);
 assert.equal(fit.width,120);
 assert.equal(fit.height,60);
 assert.equal(fit.scale,.075);
});


test("image pipeline document migration preserves transform and crop options",()=>{
 const doc=normalizeDocument({objects:[{id:"i1",type:"image",w:20,h:10,rasterOptions:{colorMode:"color",rotation:90,flipX:true,flipY:true,crop:{x:.1,y:.2,width:.5,height:.4}}}]});
 const options=doc.objects[0].rasterOptions;
 assert.equal(doc.version,8);assert.equal(options.colorMode,"color");assert.equal(options.rotation,90);assert.equal(options.flipX,true);assert.equal(options.flipY,true);
 assert.deepEqual(options.crop,{x:.1,y:.2,width:.5,height:.4});
 const legacy=normalizeDocument({objects:[{id:"old",type:"image",rasterOptions:{brightness:12}}]}).objects[0].rasterOptions;
 assert.equal(legacy.colorMode,"grayscale");assert.equal(legacy.rotation,0);assert.deepEqual(legacy.crop,{x:0,y:0,width:1,height:1});
 const edge=normalizeDocument({objects:[{id:"edge",type:"image",rasterOptions:{crop:{x:.99,y:.99,width:1,height:1}}}]}).objects[0].rasterOptions.crop;
 assert.equal(edge.x,.99);assert.equal(edge.y,.99);assert.ok(Math.abs(edge.width-.01)<1e-12);assert.ok(Math.abs(edge.height-.01)<1e-12);
});

test("laser document preserves an object's rotation with backward-compatible zero default",()=>{
 const rotated=normalizeDocument({objects:[{id:"r1",type:"rect",rotation:45}]});
 assert.equal(rotated.objects[0].rotation,45);
 const legacy=normalizeDocument({objects:[{id:"r2",type:"rect"}]});
 assert.equal(legacy.objects[0].rotation,0);
});
test("selection handle bounds include object rotation",()=>{
 const b=getRotatedBounds({x:0,y:0,w:100,h:50},90);
 assert.ok(Math.abs(b.x-25)<1e-9);assert.ok(Math.abs(b.y+25)<1e-9);
 assert.ok(Math.abs(b.w-50)<1e-9);assert.ok(Math.abs(b.h-100)<1e-9);
 const handles=getSelectionHandles(b,{zoom:2});
 assert.equal(handles.find(h=>h.name==="rotate").kind,"rotate");
});
