import test from "node:test";
import assert from "node:assert/strict";
import { analyzeImage } from "../js/imageAnalysis.js";
import { makeM05RingFixture } from "./m06-m05-fixtures.js";
import { createVectorDocumentFromAnalysis } from "../js/imageAnalysisVectorAdapter.js";
import { parseProject, serializeProject } from "../js/vector/projectIO.js";

function ringAnalysis(){
  return analyzeImage(makeM05RingFixture(),{threshold:127,invert:true,minRegionArea:4,connectivity:4,contourSimplifyTolerance:0.5});
}

test("M06.9 adapter maps outer and hole contours into editable millimeter vector paths",()=>{
  const result=ringAnalysis(),adapted=createVectorDocumentFromAnalysis(result,{pageWidthMm:100,pageHeightMm:80,artWidthMm:60,artHeightMm:60});
  const doc=adapted.document;
  assert.equal(doc.version,9);
  assert.equal(doc.width,100);assert.equal(doc.height,80);
  assert.equal(doc.objects.length,1);
  const compound=doc.objects[0];
  assert.equal(compound.type,"compoundPath");
  assert.equal(compound.closed,true);
  const outer=compound.rings.find(ring=>ring.role==="outer");
  const hole=compound.rings.find(ring=>ring.role==="hole");
  assert.ok(outer&&hole);
  assert.equal(hole.parentRingId,outer.id);
  assert.equal(hole.analysisSource.parentRingId,Number(outer.id));
  assert.equal(hole.analysisSource.regionId,compound.analysisSource.regionId);
  assert.ok(outer.points.every(point=>point.x>=0&&point.x<=100&&point.y>=0&&point.y<=80));
  assert.equal(adapted.summary.holeCount,1);
  assert.equal(adapted.summary.regionCount,1);
  assert.equal(adapted.warnings.length,0);
});

test("M06.9 Vector Document serialization retains M06 provenance and hole relationships",()=>{
  const adapted=createVectorDocumentFromAnalysis(ringAnalysis());
  const restored=parseProject(serializeProject(adapted.document));
  const compound=restored.objects.find(object=>object.type==="compoundPath");
  assert.equal(restored.version,9);
  assert.ok(compound);
  const hole=compound.rings.find(ring=>ring.role==="hole"),outer=compound.rings.find(ring=>ring.role==="outer");
  assert.ok(hole&&outer);
  assert.equal(hole.parentRingId,outer.id);
  assert.equal(hole.analysisSource.engineVersion,"m06.5");
  assert.ok(hole.points.length>=3);
});

test("M06.9 adapter rejects invalid or truncated topology instead of exporting partial paths",()=>{
  const result=ringAnalysis();
  result.segmentation.regions[0].topology.isValid=false;
  assert.throws(()=>createVectorDocumentFromAnalysis(result),/topológiája hiányos/);
});

test("M06.9 adapter rejects invalid page dimensions",()=>{
  assert.throws(()=>createVectorDocumentFromAnalysis(ringAnalysis(),{pageWidthMm:5}),/mérete érvénytelen/);
});

test("M06.11 adapter imports only explicitly selected regions",()=>{
  const result=ringAnalysis();
  const second=structuredClone(result.segmentation.regions[0]);
  second.id=2;
  second.geometry.rings=second.geometry.rings.map(ring=>({...ring,id:ring.id+100,parentRingId:ring.parentRingId?ring.parentRingId+100:null}));
  result.segmentation.regions.push(second);
  const adapted=createVectorDocumentFromAnalysis(result,{regionIds:[2]});
  assert.equal(adapted.summary.regionCount,1);
  assert.equal(adapted.summary.skippedRegionCount,1);
  assert.ok(adapted.document.objects.every(object=>object.analysisSource.regionId===2));
  assert.throws(()=>createVectorDocumentFromAnalysis(result,{regionIds:[999999]}),/nem található/);
});

test("M06.11 adapter imports multiple selected regions and rejects partial unknown selections",()=>{
 const result=ringAnalysis(),second=structuredClone(result.segmentation.regions[0]);
 second.id=2;second.geometry.rings=second.geometry.rings.map(ring=>({...ring,id:ring.id+100,parentRingId:ring.parentRingId?ring.parentRingId+100:null}));
 result.segmentation.regions.push(second);
 const adapted=createVectorDocumentFromAnalysis(result,{regionIds:[1,2]});
 assert.equal(adapted.summary.regionCount,2);
 assert.equal(adapted.summary.objectCount,2);
 assert.equal(adapted.summary.skippedRegionCount,0);
 assert.deepEqual(adapted.document.objects.map(object=>object.analysisSource.regionId),[1,2]);
 assert.throws(()=>createVectorDocumentFromAnalysis(result,{regionIds:[1,999]}),/egyike nem található/);
});
