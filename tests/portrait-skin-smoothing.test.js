import test from "node:test";
import assert from "node:assert/strict";
import {buildPortraitSkinMask,smoothPortraitSkin} from "../portrait-relief-studio/core/portraitSkinSmoothing.js";
function portrait(){
 const width=40,height=40,data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;
  const inside=(x-20)**2+(y-20)**2<14**2;
  const texture=(x+y)%2?18:-18;
  data[i]=inside?190+texture:25;data[i+1]=inside?132+texture:25;data[i+2]=inside?100+texture:25;data[i+3]=255;
 }
 return {width,height,data};
}
test("M10.5: segments a continuous skin-like region and rejects background",()=>{
 const image=portrait(),mask=buildPortraitSkinMask(image);
 assert.ok(mask[20*40+20]>0);assert.equal(mask[0],0);
});
test("M10.5: adaptive smoothing changes skin pixels but not non-skin background",()=>{
 const image=portrait(),mask=buildPortraitSkinMask(image);
 const result=smoothPortraitSkin(image,{skinMask:mask,strength:80,radius:2});
 assert.ok(result.changedPixels>0);
 assert.deepEqual(Array.from(result.data.slice(0,4)),Array.from(image.data.slice(0,4)));
});
test("M10.5: feature/manual protection gates smoothing and zero strength is identity",()=>{
 const image=portrait(),mask=buildPortraitSkinMask(image),feature=new Uint8Array(mask.length);
 feature.fill(255);
 const protectedResult=smoothPortraitSkin(image,{skinMask:mask,featureProtectionMap:feature,strength:100});
 assert.equal(protectedResult.changedPixels,0);assert.deepEqual(protectedResult.data,image.data);
 const identity=smoothPortraitSkin(image,{skinMask:mask,strength:0});
 assert.deepEqual(identity.data,image.data);
});
test("M10.5: rejects mismatched masks",()=>{
 const image=portrait();
 assert.throws(()=>smoothPortraitSkin(image,{skinMask:new Uint8Array(2)}),TypeError);
});
