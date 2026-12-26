import test from "node:test";
import assert from "node:assert/strict";
import {validateToolpathArtifact} from "../js/manufacturing/toolpathArtifactValidator.js";

const base={
 schemaVersion:1,jobId:"job-1",source:{id:"source-1",hash:"a".repeat(64)},
 machineProfile:{type:"laser",supportedModes:["cut","line","fill","image"],maxSpeedMmPerMin:12000,maxPowerPercent:100,maxPasses:10,workAreaMm:{width:100,height:100}},
 materialProfile:{type:"laser-material"},
 operations:[{objectIds:["shape-1"],settings:{mode:"cut",speed:1000,power:30,passes:1,frequency:20000,lineInterval:.1}}],
 toolpaths:{paths:[{objectId:"shape-1",mode:"cut",pass:1,points:[{x:5,y:5},{x:20,y:5}],closed:false}],rasters:[]}
};
test("read-back validator accepts a valid exported toolpath JSON document",async()=>{
 const result=await validateToolpathArtifact(JSON.stringify(base));
 assert.equal(result.valid,true);assert.equal(result.jobId,"job-1");assert.equal(result.pathCount,1);
});
test("read-back validator blocks tampered paths, unknown objects and out-of-bounds geometry",async()=>{
 const bad=structuredClone(base);bad.toolpaths.paths[0].objectId="unknown";bad.toolpaths.paths[0].points[1].x=120;
 const result=await validateToolpathArtifact(bad);
 assert.equal(result.valid,false);
 assert.ok(result.errors.some(item=>item.code==="artifact.path-object-missing"));
 assert.ok(result.errors.some(item=>item.code==="artifact.out-of-bounds"));
});
test("read-back validator enforces machine power, speed and pass limits",async()=>{
 const bad=structuredClone(base);bad.operations[0].settings={mode:"cut",speed:13000,power:110,passes:11};
 const result=await validateToolpathArtifact(bad);
 assert.equal(result.valid,false);
 assert.ok(result.errors.some(item=>item.code==="artifact.speed-limit"));
 assert.ok(result.errors.some(item=>item.code==="artifact.power-limit"));
 assert.ok(result.errors.some(item=>item.code==="artifact.pass-limit"));
});
test("read-back validator rejects malformed JSON and oversized input",async()=>{
 assert.equal((await validateToolpathArtifact("{")).valid,false);
 assert.equal((await validateToolpathArtifact(JSON.stringify(base),{maxBytes:10})).valid,false);
});

test("read-back validator applies material power limits to raster payloads",async()=>{
 const raster=structuredClone(base);
 raster.materialProfile.maxPowerPercent=50;
 raster.operations[0].settings={mode:"image",speed:1000,power:60,passes:1,frequency:20000,lineInterval:.1};
 raster.toolpaths.paths=[];
 raster.toolpaths.rasters=[{objectId:"shape-1",width:32,height:16,dataUrl:"data:image/png;base64,AA==",x:5,y:5,w:20,h:10,speed:1000,power:60}];
 const result=await validateToolpathArtifact(raster);
 assert.equal(result.valid,false);
 assert.ok(result.errors.some(item=>item.code==="artifact.power-limit"));
 assert.ok(result.errors.some(item=>item.code==="artifact.raster-power-limit"));
});

test("read-back validator checks physical raster extents against machine work area",async()=>{
 const raster=structuredClone(base);
 raster.operations[0].settings={mode:"image",speed:1000,power:30,passes:1,frequency:20000,lineInterval:.1};
 raster.toolpaths.paths=[];
 raster.toolpaths.rasters=[{objectId:"shape-1",width:32,height:16,dataUrl:"data:image/png;base64,AA==",x:95,y:5,w:20,h:10,speed:1000,power:30}];
 const result=await validateToolpathArtifact(raster);
 assert.equal(result.valid,false);
 assert.ok(result.errors.some(item=>item.code==="artifact.raster-out-of-bounds"));
});
