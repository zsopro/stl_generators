import test from "node:test";
import assert from "node:assert/strict";
import { analyzeImage } from "../js/imageAnalysis.js";
import { makeM05RingFixture } from "./m06-m05-fixtures.js";
import { createVectorDocumentFromAnalysis } from "../js/imageAnalysisVectorAdapter.js";
import { parseProject, serializeProject } from "../js/vector/projectIO.js";
import { generateToolpaths } from "../js/vector/toolpathGenerator.js";

test("M06.14 end-to-end: prepared raster → analysis → compound vector → project round-trip → toolpaths",async()=>{
 const prepared=makeM05RingFixture();
 const analysis=analyzeImage(prepared,{threshold:127,invert:true,minRegionArea:4,connectivity:4,contourSimplifyTolerance:.5});
 const converted=createVectorDocumentFromAnalysis(analysis,{pageWidthMm:100,pageHeightMm:100,artWidthMm:80,artHeightMm:80});
 assert.equal(converted.summary.validationPassed,true);
 assert.equal(converted.summary.regionCount,1);
 assert.equal(converted.summary.holeCount,1);
 const restored=parseProject(serializeProject(converted.document));
 const region=restored.objects[0];
 assert.equal(region.type,"compoundPath");
 assert.equal(region.rings.length,2);
 assert.equal(region.rings.find(r=>r.role==="hole").parentRingId,region.rings.find(r=>r.role==="outer").id);
 assert.equal(region.analysisSource.kind,"m06-image-analysis");
 const linePaths=await generateToolpaths(restored.objects);
 assert.equal(linePaths.paths.length,2);
 assert.deepEqual(linePaths.paths.map(path=>path.ringRole),["outer","hole"]);
 region.operation={mode:"fill",lineInterval:1,direction:"horizontal",passes:1};
 const fillPaths=await generateToolpaths(restored.objects);
 assert.ok(fillPaths.paths.length>0);
 assert.ok(fillPaths.paths.every(path=>path.points.length===2));
});
