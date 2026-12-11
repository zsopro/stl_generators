import test from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { analyzeImage } from "../js/imageAnalysis.js";

function makeFixture(size) {
  const data=new Uint8ClampedArray(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    const inside=((x-size/2)**2+(y-size/2)**2)<(size*0.34)**2;
    const value=inside?24:232;
    data[i]=value;data[i+1]=value;data[i+2]=value;data[i+3]=255;
  }
  return {width:size,height:size,data};
}

for(const size of [256,512]){
  test(`M06 image analysis performance smoke test — ${size}×${size}`,()=>{
    const image=makeFixture(size),started=performance.now();
    const result=analyzeImage(image,{invert:true,minRegionArea:4,maxContourPoints:100000,contourSimplifyTolerance:0.75});
    const durationMs=performance.now()-started;
    assert.equal(result.source.width,size);
    assert.ok(result.segmentation.regions.length>=1);
    assert.ok(result.segmentation.mask instanceof Uint8Array);
    assert.ok(Number.isFinite(durationMs)&&durationMs>0);
    console.info(`[M06 perf] ${size}×${size}: ${durationMs.toFixed(1)} ms; regions=${result.statistics.detectedRegions}`);
  });
}

test("M06.6 worker construction failure falls back to the main thread",async()=>{
 const original=globalThis.Worker;
 globalThis.Worker=class{constructor(){throw new Error("Worker blocked by policy");}};
 try{
  const {runImageAnalysis}=await import("../js/imageAnalysisWorkerClient.js?worker-fallback-test");
  const data=new Uint8ClampedArray([0,0,0,255,255,255,255,255]);
  const result=await runImageAnalysis({width:2,height:1,data},{threshold:127});
  assert.equal(result.workerUsed,false);
  assert.equal(result.result.source.width,2);
 }finally{if(original===undefined)delete globalThis.Worker;else globalThis.Worker=original;}
});
