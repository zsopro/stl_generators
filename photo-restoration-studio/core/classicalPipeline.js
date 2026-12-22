/** File-ID: PHR-CLASSICAL-PIPE-019 | PHR-19 integrated AI-free restoration workflow. */
import {assertImage,cloneImage} from "./contracts.js";
import {analyzeImage} from "../analysis/diagnostics.js";
import {detectDamageClasses} from "../analysis/damageDetectors.js";
import {combineCandidateMasks,protectRegions} from "../processing/maskOps.js";
import {repairMaskedLocal} from "../processing/localRepair.js";
import {transferReferenceColor} from "../processing/referenceColor.js";
import {denoiseBilateral,stretchTone,sharpenEdgeAware,applyThroughMask} from "../processing/classicalAdvanced.js";
import {evaluateRestoration} from "../quality/restorationGate.js";
import {processTiled} from "../processing/tiles.js";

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
 let working=cloneImage(source),repair=null;
 if(options.approvedRepairMask){const approved=protectRegions(options.approvedRepairMask,protectedMask,{dilateProtection:options.protectionRadius??1});repair=repairMaskedLocal(working,approved,{radius:options.repairRadius??4,maxMaskedRatio:options.maxMaskedRatio??.08,protectedMask});if(repair.accepted)working=repair.image;}
 check();progress("tone",35);
 const toneOp=img=>stretchTone(img,options.toneStrength??.35);
 working=options.tileSize?await processTiled(working,toneOp,{tileSize:options.tileSize,overlap:options.tileOverlap??16,signal,onProgress:p=>hooks.onProgress?.({...p,stage:"tone-tiles"})}):toneOp(working);
 if(options.denoise){const denoise=img=>denoiseBilateral(img,options.denoiseRadius??2,1.6,options.rangeSigma??22,options.denoiseStrength??.5);working=options.tileSize?await processTiled(working,denoise,{tileSize:options.tileSize,overlap:Math.max(options.tileOverlap??16,options.denoiseRadius??2),signal}):denoise(working);}
 if(options.sharpen)working=sharpenEdgeAware(working,options.sharpenAmount??.2);
 let color=null;if(options.referenceImage){color=transferReferenceColor(working,options.referenceImage,{strength:options.colorStrength??.65,protectMask:protectedMask});working=color.image;}
 check();const quality=evaluateRestoration(source,working,{protectedMask,maxProtectedMeanDelta:0,maxProtectedChangedRatio:0,requireSameAlpha:true});
 const manifest={schemaVersion:1,engine:"PHR-classical",engineVersion:"1.2.0",aiUsed:false,createdAt:new Date().toISOString(),source:{width:source.width,height:source.height},options:{toneStrength:options.toneStrength??.35,denoise:!!options.denoise,sharpen:!!options.sharpen,referenceColor:!!options.referenceImage,repairRequested:!!options.approvedRepairMask},durationMs:Date.now()-started,limitations:["Damage masks are heuristic candidates, not verified damage labels.","Only explicitly approved repair masks are reconstructed.","Local interpolation cannot restore missing semantic content.","Reference color transfer is an estimate, not original-color recovery.","Semantic identity and face identity are not automatically verified."]};
 progress("quality-gate",95,{accepted:quality.accepted});
 progress("complete",100);
 return {image:working,diagnostics,damageClasses,candidateMask:candidates,safeCandidateMask:safeCandidates,repair,color,quality,manifest};
}
