import test from "node:test";
import assert from "node:assert/strict";
import {runComparativeBenchmark} from "../photo-restoration-studio/benchmark/comparativeBenchmark.js";
import {evaluateQuality} from "../photo-restoration-studio/quality/quality-gate.js";
import {createGoldenFixture} from "../photo-restoration-studio/testing/goldenCorpus.js";

test("quality gate separates preservation from measured repair improvement",()=>{
 const f=createGoldenFixture({width:48,height:40,damage:"scratch"});
 const identity={width:f.clean.width,height:f.clean.height,data:new Uint8ClampedArray(f.damaged.data)};
 const q=evaluateQuality(f.damaged,identity,{damageMask:f.damageMask,referenceImage:f.clean});
 assert.equal(q.preservationPassed,true);
 assert.equal(q.repairQualityMeasured,true);
 assert.equal(q.repairImproved,false);
 assert.equal(q.acceptedForExport,false,"a byte-identical no-op must never be accepted as a repaired export");
 assert.ok(q.reasons.includes("no-op-no-restoration-improvement"));
});
test("quality gate refuses protected-pixel modifications",()=>{
 const f=createGoldenFixture({width:32,height:32,damage:"dust"});
 const out={width:f.damaged.width,height:f.damaged.height,data:new Uint8ClampedArray(f.damaged.data)};
 out.data[0]=out.data[0]===255?0:255;
 const protectedMask={width:32,height:32,data:new Uint8Array(32*32)};protectedMask.data[0]=255;
 const q=evaluateQuality(f.damaged,out,{protectedMask});
 assert.equal(q.preservationPassed,false);
 assert.equal(q.acceptedForExport,false);
});
test("benchmark compares deterministic classical candidates on known synthetic ground truth",()=>{
 const a=runComparativeBenchmark({width:64,height:48,seed:9,damage:"scratch"});
 const b=runComparativeBenchmark({width:64,height:48,seed:9,damage:"scratch"});
 assert.equal(a.syntheticOnly,true);assert.equal(a.methodCount,6);
 assert.deepEqual(a.results.map(x=>x.id),b.results.map(x=>x.id));
 assert.deepEqual(a.results.map(x=>[x.damageMaeBefore,x.damageMaeAfter,x.cleanRegionMae]),b.results.map(x=>[x.damageMaeBefore,x.damageMaeAfter,x.cleanRegionMae]));
 assert.equal(a.ranking.length,6);
 assert.ok(a.results.every(x=>x.canvasPreserved&&x.alphaPreserved));
});
test("benchmark rejects no data implicitly: each run reports limitations",()=>{
 const result=runComparativeBenchmark();
 assert.ok(result.limitations.length>=3);
 assert.ok(result.results.every(x=>Number.isFinite(x.durationMs)));
});
