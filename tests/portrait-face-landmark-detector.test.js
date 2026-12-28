import test from "node:test";
import assert from "node:assert/strict";
import { detectPortraitFacialLandmarks } from "../portrait-relief-studio/core/portraitFaceLandmarkDetector.js";

function fixture(face=true) {
  const width=120,height=140,data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const i=(y*width+x)*4;
    data[i]=face?35:220; data[i+1]=face?35:220; data[i+2]=face?35:220; data[i+3]=255;
    if(face && ((x-60)**2/34**2+(y-68)**2/49**2)<1) {
      data[i]=190;data[i+1]=132;data[i+2]=100;
    }
  }
  if(face) for(const [cx,cy,rx,ry] of [[49,54,5,3],[71,54,5,3],[60,77,3,7],[60,94,10,2]])
    for(let y=cy-ry;y<=cy+ry;y++) for(let x=cx-rx;x<=cx+rx;x++) {
      const i=(y*width+x)*4;data[i]=35;data[i+1]=25;data[i+2]=22;
    }
  return {width,height,data};
}

test("M10.3: finds a high-contrast synthetic face-like component deterministically",()=>{
  const a=detectPortraitFacialLandmarks(fixture());
  const b=detectPortraitFacialLandmarks(fixture());
  assert.ok(a.candidates.length>0);
  assert.deepEqual(a,b);
  assert.equal(a.candidates[0].method,"skin-component+symmetry+contrast-heuristic");
  assert.ok(a.candidates[0].landmarks.leftEye.x<a.candidates[0].landmarks.rightEye.x);
});
test("M10.3: rejects a non-skin image instead of inventing facial landmarks",()=>{
  assert.equal(detectPortraitFacialLandmarks(fixture(false)).candidates.length,0);
});
test("M10.3: validates dimensions and RGBA payload",()=>{
  assert.throws(()=>detectPortraitFacialLandmarks({width:4,height:4,data:new Uint8Array(64)}),TypeError);
});
