/** File-ID: PHR-CLASSICAL-PIPE-019 | PHR-19 integrated AI-free restoration workflow. */
import {assertImage,cloneImage} from "./contracts.js";
import {analyzeImage} from "../analysis/diagnostics.js";
import {detectDamageClasses} from "../analysis/damageDetectors.js";
import {combineCandidateMasks,protectRegions} from "../processing/maskOps.js";
import {repairMaskedLocal} from "../processing/localRepair.js";
import {repairWithSourcePatches} from "../processing/patchRepair.js";
import {transferReferenceColor} from "../processing/referenceColor.js";
import {denoiseBilateral,stretchTone,sharpenEdgeAware,applyThroughMask} from "../processing/classicalAdvanced.js";
import {evaluateRestoration} from "../quality/restorationGate.js";
import {processTiled} from "../processing/tiles.js";
function countChangedPixels(a,b){let n=0;for(let p=0;p<a.width*a.height;p++){const i=p*4;if(a.data[i]!==b.data[i]||a.data[i+1]!==b.data[i+1]||a.data[i+2]!==b.data[i+2])n++;}return n;}
function restoreProtected(source,processed,mask){if(!mask)return processed;const out=cloneImage(processed);for(let p=0;p<mask.data.length;p++)if(mask.data[p]>0){const i=p*4;out.data.set(source.data.subarray(i,i+4),i);}return out;}

/**
 * Candidate detection is advisory. Destructive repair only runs when caller supplies
 * an explicit approvedRepairMask. protectedMask always wins over repair candidates.
 */
export async function runClassicalRestoration(source,options={},hooks={}){
 assertImage(source);const started=Date.now(),signal=hooks.signal;
 const check=()=>{if(signal?.aborted)throw new DOMException("Megszakítva","AbortError");};
 const progress=(stage,value,details={})=>hooks.onProgress?.({stage,progress:value,status:"completed",...details});
 progress("diagnostics",5);const diagnostics=analyzeImage(source),damageClasses=detectDamageClasses(source,options.detectors||{});check();
 const candidates=combineCandidateMasks([damageClasses.scratch.mask,damageClasses.dust.mask,damageClasses.crease.mask],{threshold:options.candidateThreshold??160,cleanupRadius:options.cleanupRadius??0});
 const protectedMask=options.protectedMask||{width:source.width,height:source.height,data:new Uint8Array(source.width*source.height)};
 const safeCandidates=protectRegions(candidates,protectedMask,{dilateProtection:options.protectionRadius??1});
 let working=cloneImage(source),repair=null;const operationMetrics={repairChangedPixels:0,toneChangedPixels:0,denoiseChangedPixels:0,sharpenChangedPixels:0,referenceColorChangedPixels:0};
 if(options.approvedRepairMask){const approved=protectRegions(options.approvedRepairMask,protectedMask,{dilateProtection:options.protectionRadius??1});repair=options.repairStrategy==="patch"?repairWithSourcePatches(working,approved,{patchRadius:options.patchRadius??1,searchRadius:options.searchRadius??10,maxMaskedRatio:options.maxMaskedRatio??.015,maxMeanError:options.maxMeanError??24}):repairMaskedLocal(working,approved,{radius:options.repairRadius??4,maxMaskedRatio:options.maxMaskedRatio??.08,protectedMask});if(repair.accepted){operationMetrics.repairChangedPixels=countChangedPixels(working,repair.image);working=repair.image;}}
 check();progress("tone",35);
 const toneOp=img=>stretchTone(img,options.toneStrength??.35);
 {const before=working;const toned=options.tileSize?await processTiled(before,toneOp,{tileSize:options.tileSize,overlap:options.tileOverlap??16,signal,onProgress:p=>hooks.onProgress?.({...p,stage:"tone-tiles"})}):toneOp(before);working=restoreProtected(before,toned,protectedMask);operationMetrics.toneChangedPixels=countChangedPixels(before,working);}
 if(options.denoise){const denoise=img=>denoiseBilateral(img,options.denoiseRadius??2,1.6,options.rangeSigma??22,options.denoiseStrength??.5);{const before=working;const filtered=options.tileSize?await processTiled(before,denoise,{tileSize:options.tileSize,overlap:Math.max(options.tileOverlap??16,options.denoiseRadius??2),signal}):denoise(before);working=restoreProtected(before,filtered,protectedMask);operationMetrics.denoiseChangedPixels=countChangedPixels(before,working);}}
 if(options.sharpen){const before=working;working=restoreProtected(before,sharpenEdgeAware(before,options.sharpenAmount??.2),protectedMask);operationMetrics.sharpenChangedPixels=countChangedPixels(before,working);}
 let color=null;if(options.referenceImage){const before=working;color=transferReferenceColor(working,options.referenceImage,{strength:options.colorStrength??.65,protectMask:protectedMask});working=color.image;operationMetrics.referenceColorChangedPixels=countChangedPixels(before,working);}
 check();const quality=evaluateRestoration(source,working,{protectedMask,maxProtectedMeanDelta:0,maxProtectedChangedRatio:0,requireSameAlpha:true});
 const manifest={schemaVersion:1,engine:"PHR-classical",engineVersion:"1.2.0",aiUsed:false,createdAt:new Date().toISOString(),source:{width:source.width,height:source.height},options:{toneStrength:options.toneStrength??.35,denoise:!!options.denoise,sharpen:!!options.sharpen,referenceColor:!!options.referenceImage,repairRequested:!!options.approvedRepairMask,repairStrategy:options.repairStrategy||"local"},durationMs:Date.now()-started,limitations:["Damage masks are heuristic candidates, not verified damage labels.","Only explicitly approved repair masks are reconstructed.","Local interpolation cannot restore missing semantic content.","Reference color transfer is an estimate, not original-color recovery.","Semantic identity and face identity are not automatically verified."]};
 progress("quality-gate",95,{accepted:quality.accepted});
 progress("complete",100);
 manifest.operationMetrics=operationMetrics;
 return {image:working,diagnostics,damageClasses,candidateMask:candidates,safeCandidateMask:safeCandidates,repair,color,quality,metrics:operationMetrics,manifest};
}
