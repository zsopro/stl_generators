import test from "node:test";
import assert from "node:assert/strict";
import {detectDamageClasses} from "../photo-restoration-studio/analysis/damageDetectors.js";
import {dilateMask,erodeMask,protectRegions,combineCandidateMasks} from "../photo-restoration-studio/processing/maskOps.js";
import {repairMaskedLocal} from "../photo-restoration-studio/processing/localRepair.js";
import {transferReferenceColor} from "../photo-restoration-studio/processing/referenceColor.js";
import {evaluateRestoration} from "../photo-restoration-studio/quality/restorationGate.js";
import {runClassicalRestoration} from "../photo-restoration-studio/core/classicalPipeline.js";
function fixture(w=18,h=14,offset=0){const data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,v=Math.max(0,Math.min(255,45+x*6+y*3+offset));data[i]=v;data[i+1]=v;data[i+2]=v;data[i+3]=255;}return {width:w,height:h,data};}
test("PHR-14 detector outputs three deterministic, dimension-matched candidate maps",()=>{const im=fixture(),a=detectDamageClasses(im),b=detectDamageClasses(im);for(const k of ["scratch","dust","crease"]){assert.equal(a[k].mask.data.length,im.width*im.height);assert.deepEqual(a[k].mask.data,b[k].mask.data);assert.ok(a[k].confidence instanceof Float32Array);}});
test("PHR-15 morphology and protected region exclusion behave predictably",()=>{const m={width:5,height:5,data:new Uint8Array(25)};m.data[12]=255;assert.ok(dilateMask(m,1).data.reduce((s,v)=>s+(v>0),0)>1);assert.equal(erodeMask(m,1).data.reduce((s,v)=>s+v,0),0);const protectedMask={...m,data:new Uint8Array(25)};protectedMask.data[12]=255;assert.equal(protectRegions(m,protectedMask,{dilateProtection:0}).data[12],0);});
test("PHR-16 local repair never modifies unmasked pixels and rejects large missing areas",()=>{const im=fixture(),mask={width:im.width,height:im.height,data:new Uint8Array(im.width*im.height)};mask.data[30]=255;const r=repairMaskedLocal(im,mask);assert.equal(r.accepted,true);for(let p=0;p<mask.data.length;p++)if(p!==30)assert.deepEqual([...r.image.data.slice(p*4,p*4+4)],[...im.data.slice(p*4,p*4+4)]);const huge={...mask,data:new Uint8Array(mask.data.length).fill(255)};assert.equal(repairMaskedLocal(im,huge).accepted,false);});
test("PHR-17 Lab reference transfer is deterministic and alpha-safe",()=>{const src=fixture(),ref=fixture(9,8,35),a=transferReferenceColor(src,ref),b=transferReferenceColor(src,ref);assert.deepEqual(a.image.data,b.image.data);for(let i=3;i<src.data.length;i+=4)assert.equal(a.image.data[i],src.data[i]);assert.equal(a.isEstimate,true);});
test("PHR-18 rejects any changed protected pixel and canvas mismatch",()=>{const src=fixture(),out={...src,data:new Uint8ClampedArray(src.data)},mask={width:src.width,height:src.height,data:new Uint8Array(src.width*src.height)};mask.data[0]=255;out.data[0]++;assert.equal(evaluateRestoration(src,out,{protectedMask:mask}).accepted,false);const smaller=fixture(2,14);assert.equal(evaluateRestoration(src,smaller).accepted,false);});
test("PHR-19 integrated pipeline is AI-free, keeps geometry and protects approved regions",async()=>{const src=fixture(),protectedMask={width:src.width,height:src.height,data:new Uint8Array(src.width*src.height)};protectedMask.data[0]=255;const approved={width:src.width,height:src.height,data:new Uint8Array(src.width*src.height)};approved.data[1]=255;const r=await runClassicalRestoration(src,{protectedMask,approvedRepairMask:approved,denoise:true,sharpen:true});assert.equal(r.manifest.aiUsed,false);assert.equal(r.image.width,src.width);assert.equal(r.image.height,src.height);assert.equal(r.quality.accepted,true);assert.equal(r.image.data[0],src.data[0]);});

test("PHR-20 detects thin bright and dark scratches with width-aware ridge contrast",()=>{
 const w=40,h=30,data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,v=120;data[i]=v;data[i+1]=v;data[i+2]=v;data[i+3]=255;}
 for(let y=4;y<26;y++){let i=(y*w+10)*4;data[i]=20;data[i+1]=20;data[i+2]=20;i=(y*w+25)*4;data[i]=235;data[i+1]=235;data[i+2]=235;}
 const im={width:w,height:h,data},d=detectDamageClasses(im,{scratch:{threshold:18,maxWidth:2}});
 assert.ok(d.scratch.mask.data[12*w+10]>0,"dark vertical scratch should be detected");
 assert.ok(d.scratch.mask.data[12*w+25]>0,"bright vertical scratch should be detected");
 assert.equal(d.scratch.settings.maxWidth,2,"maxWidth must be an active detector parameter");
});
