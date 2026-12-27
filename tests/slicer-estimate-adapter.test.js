import test from "node:test";
import assert from "node:assert/strict";
import {normalizeSlicerEstimate,parseSlicerEstimateJSON} from "../js/manufacturing/slicerEstimateAdapter.js";
const hash="a".repeat(64);
const report={schemaVersion:1,source:"PrusaSlicer 2.8",sourceHash:hash,timeSeconds:1234,filamentMassG:5.2,filamentLengthMm:1750,materialVolumeMm3:4200,layerCount:120};
test("M09 slicer adapter normalizes an externally reported estimate",()=>{
 const value=normalizeSlicerEstimate(report,{expectedSourceHash:hash});
 assert.equal(value.source,"PrusaSlicer 2.8");assert.equal(value.timeSeconds,1234);assert.equal(value.filamentMassG,5.2);assert.equal(value.layerCount,120);
});
test("M09 slicer adapter parses JSON and rejects a different source model",()=>{
 assert.equal(parseSlicerEstimateJSON(JSON.stringify(report)).sourceHash,hash);
 assert.throws(()=>normalizeSlicerEstimate(report,{expectedSourceHash:"b".repeat(64)}),/SHA-256 hash nem egyezik/);
});
test("M09 slicer adapter rejects missing provenance and unsafe numeric values",()=>{
 assert.throws(()=>normalizeSlicerEstimate({...report,sourceHash:"bad"}),/SHA-256/);
 assert.throws(()=>normalizeSlicerEstimate({...report,timeSeconds:0}),/pozitív/);
 assert.throws(()=>normalizeSlicerEstimate({...report,filamentMassG:-1}),/nemnegatív/);
 assert.throws(()=>normalizeSlicerEstimate({...report,layerCount:1.5}),/pozitív egész/);
 assert.throws(()=>parseSlicerEstimateJSON("{bad"),/nem olvasható/);
});
