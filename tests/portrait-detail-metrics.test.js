import test from "node:test";
import assert from "node:assert/strict";
import {comparePortraitProcessing} from "../portrait-relief-studio/core/portraitDetailMetrics.js";
function image(offset=0){const width=12,height=12,data=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4,v=Math.max(0,Math.min(255,80+x*8+y*3+offset));data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;}return{width,height,data};}
test("M10.6: unchanged reference has zero error and unit retention",()=>{
 const a=image(),m=comparePortraitProcessing(a,a);
 assert.equal(m.meanAbsoluteLuminanceError,0);assert.equal(m.rootMeanSquareError,0);
 assert.equal(m.retention.contrast,1);assert.equal(m.retention.edgeStrength,1);
});
test("M10.6: detects changes and computes deterministic local-region metrics",()=>{
 const a=image(),b=image(12),mask=new Uint8Array(144);mask.fill(255);
 const x=comparePortraitProcessing(a,b,{regionMask:mask}),y=comparePortraitProcessing(a,b,{regionMask:mask});
 assert.ok(x.changedPixelRatio>0);assert.ok(x.meanAbsoluteLuminanceError>0);
 assert.deepEqual(x,y);assert.equal(x.analyzedPixels,144);
});
test("M10.6: validates dimensions and masks",()=>{
 assert.throws(()=>comparePortraitProcessing(image(),image().data),TypeError);
 assert.throws(()=>comparePortraitProcessing(image(),image(1),{regionMask:new Uint8Array(3)}),TypeError);
 assert.throws(()=>comparePortraitProcessing(image(),{...image(),width:11,data:new Uint8ClampedArray(11*12*4)}),RangeError);
});
test("M10.6: dimension mismatch takes precedence over a stale pixel buffer",()=>{
 const a=image(),b={...image(),width:11,data:new Uint8ClampedArray(11*12*4)};
 assert.throws(()=>comparePortraitProcessing(a,b),RangeError);
 assert.throws(()=>comparePortraitProcessing(a,{...image(),data:new Uint8Array(8)}),TypeError);
});
