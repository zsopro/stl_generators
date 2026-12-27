import test from "node:test";
import assert from "node:assert/strict";
import {filterDamageComponents} from "../photo-restoration-studio/analysis/damageComponents.js";
import {createProtectionMask} from "../photo-restoration-studio/analysis/contentProtection.js";
import {repairWithSourcePatches} from "../photo-restoration-studio/processing/patchRepair.js";
import {evaluateRepairMetrics} from "../photo-restoration-studio/quality/repairMetrics.js";
import {colorizeWithMasks} from "../photo-restoration-studio/colorization/semanticColorizer.js";
import {createVariants} from "../photo-restoration-studio/variants/planner.js";
import {runAutomaticRestoration} from "../photo-restoration-studio/core/pipeline.js";
function image(w=20,h=16,fn=(x,y)=>100){const data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,v=fn(x,y);data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;}return {width:w,height:h,data};}
test("PHR-21 labels 8-connected components and filters isolated candidates",()=>{const mask={width:6,height:5,data:new Uint8Array(30)};mask.data[0]=255;mask.data[7]=255;mask.data[20]=255;const r=filterDamageComponents(mask,{minArea:2});assert.equal(r.componentCount,2);assert.equal(r.acceptedCount,1);assert.equal(r.mask.data[0],255);assert.equal(r.mask.data[20],0);});
test("PHR-24 explicit rectangle/polygon protection masks are bounded",()=>{const m=createProtectionMask(10,8,{rectangles:[{x:2,y:2,width:3,height:2}]});assert.equal(m.data[2*10+2],255);assert.equal(m.data[0],0);assert.equal(m.automaticFaceDetection,false);});
test("PHR-23 patch repair respects area cap and alpha",()=>{const src=image(20,16,(x,y)=>((x%4)*25+60)),mask={width:20,height:16,data:new Uint8Array(320)};mask.data[8*20+8]=255;const r=repairWithSourcePatches(src,mask,{maxMeanError:80});assert.equal(r.accepted,true);for(let p=0;p<320;p++)assert.equal(r.image.data[p*4+3],255);const huge={...mask,data:new Uint8Array(320).fill(255)};assert.equal(repairWithSourcePatches(src,huge).accepted,false);});
test("PHR-26 metrics distinguish damaged-region improvement from clean-region drift",()=>{const truth=image(),damaged=image(20,16,(x,y)=>x===5&&y===5?0:100),fixed=image(20,16);const mask={width:20,height:16,data:new Uint8Array(320)};mask.data[105]=255;const m=evaluateRepairMetrics(damaged,fixed,truth,mask);assert.ok(m.damageImprovement>0);assert.equal(m.cleanMeanAbsoluteChange,0);});
test("PHR-25 colorization requires explicit masks and preserves luminance/alpha contract",()=>{const src=image(),mask={width:20,height:16,data:new Uint8Array(320)};mask.data[0]=255;const r=colorizeWithMasks(src,{masks:{skin:mask},strength:.5});assert.equal(r.isEstimate,true);assert.equal(r.image.data[3],255);assert.equal(r.image.data[4],100);});

test("PHR-24 A/B/C pipeline preserves manually protected pixels through every operator",()=>{const src=image(20,16,(x,y)=>80+x*2+y),mask={width:20,height:16,data:new Uint8Array(320)};for(let y=4;y<9;y++)for(let x=5;x<12;x++)mask.data[y*20+x]=255;const variants=createVariants(src,{protectedMask:mask,repair:true,detail:true,colorize:true});for(const v of variants)for(let p=0;p<mask.data.length;p++)if(mask.data[p]){const i=p*4;assert.deepEqual([...v.image.data.slice(i,i+4)],[...src.data.slice(i,i+4)]);}});

test("PHR-27 pipeline forwards optional restoration strategy and records reproducible manifest options",async()=>{const src=image(20,16,(x,y)=>80+x*2+y);const result=await runAutomaticRestoration(src,{repair:true,detail:false,toneEnhance:true,repairStrategy:"patch",colorStrength:.2});assert.equal(result.manifest.options.toneEnhance,true);assert.equal(result.manifest.options.repairStrategy,"patch");assert.equal(result.manifest.options.colorStrength,.2);assert.equal(result.variants.length,3);});

test("PHR-25 manual semantic masks are forwarded through the full pipeline and recorded",async()=>{const src=image(20,16,(x,y)=>80+x*2+y),mask={width:20,height:16,data:new Uint8Array(320)};mask.data.fill(255,0,20);const result=await runAutomaticRestoration(src,{repair:false,detail:false,colorize:true,colorMasks:{skin:mask}});assert.deepEqual(result.manifest.options.colorMaskClasses,["skin"]);assert.equal(result.variants.length,3);for(const v of result.variants){assert.equal(v.colorization.isEstimate,true);assert.deepEqual(v.colorization.classes,["skin"]);}});

test("PHR-23 patch repair does not report success when no exemplar passes calibration",()=>{const src=image(20,16,(x,y)=>x*7+y*11),mask={width:20,height:16,data:new Uint8Array(320)};mask.data[8*20+8]=255;const r=repairWithSourcePatches(src,mask,{maxMeanError:-1});assert.equal(r.accepted,false);assert.equal(r.reason,"no-safe-exemplar");assert.equal(r.reconstructedPixels,0);});

import {enhanceLocalContrast} from "../photo-restoration-studio/processing/localContrast.js";
test("PHR classical local contrast improves a low-contrast gradient while preserving alpha and dimensions",()=>{const src=image(32,24,(x,y)=>110+Math.round(x/8)+Math.round(y/12));const out=enhanceLocalContrast(src,{radius:5,amount:.55,limit:30});assert.equal(out.width,src.width);assert.equal(out.height,src.height);assert.ok(out.data.some((v,i)=>i%4!==3&&v!==src.data[i]));for(let p=0;p<src.width*src.height;p++)assert.equal(out.data[p*4+3],src.data[p*4+3]);assert.throws(()=>enhanceLocalContrast(src,{radius:1}),RangeError);});


test("PHR classical A/B/C detail pipeline uses supported sharpening parameters",()=>{const src=image(20,16,(x,y)=>80+x*3+y*2);const variants=createVariants(src,{repair:false,detail:true,toneEnhance:false});assert.equal(variants.length,3);for(const v of variants){assert.equal(v.image.data.length,src.data.length);for(let p=0;p<src.width*src.height;p++)assert.equal(v.image.data[p*4+3],src.data[p*4+3]);}});


test("PHR classical repair mask never bypasses component rejection for scratches",async()=>{const {buildRepairMask}=await import("../photo-restoration-studio/variants/planner.js");const w=8,h=8,empty={width:w,height:h,data:new Uint8Array(w*h)},raw={width:w,height:h,data:new Uint8Array(w*h).fill(255)};const damage={source:{width:w,height:h},scratch:{mask:raw,confidence:new Float32Array(w*h).fill(1)},dust:{mask:empty,confidence:new Float32Array(w*h)},crease:{mask:empty,confidence:new Float32Array(w*h)}};const mask=buildRepairMask(damage,{threshold:1,includeCreases:false});assert.equal(mask.data.reduce((n,v)=>n+(v>0),0),0);});
