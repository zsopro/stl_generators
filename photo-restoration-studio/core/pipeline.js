/** File-ID: PHR-PIPE-002 | Canonical automatic restoration orchestrator. */
import {analyzeImage,detectDamage} from "../analysis/diagnostics.js";
import {detectDamageClasses} from "../analysis/damageDetectors.js";
import {combineCandidateMasks} from "../processing/maskOps.js";
import {runClassicalRestoration} from "./classicalPipeline.js";
import {emitProgress,assertImage} from "./contracts.js";
import {evaluateQuality} from "../quality/quality-gate.js";
import {confidenceMap} from "../quality/preservation.js";\nimport {cloneImage} from "./contracts.js";\nimport {colorizeHeuristic} from "../processing/classical.js";\nimport {colorizeWithMasks} from "../colorization/semanticColorizer.js";

const VARIANTS=[
 {id:"A",label:"Konzervatív",description:"Részletmegőrző alapváltozat: zajszűrés nélkül, minimális élesítéssel.",toneStrength:0,denoiseStrength:0,sharpenAmount:.08},
 {id:"B",label:"Kiegyensúlyozott",description:"Bilateral zajcsökkentés és enyhe részletkiemelés.",toneStrength:.18,denoiseStrength:.45,sharpenAmount:.16},
 {id:"C",label:"Részletes",description:"Erősebb bilateral zajcsökkentés és határozottabb élkiemelés.",toneStrength:.3,denoiseStrength:.62,sharpenAmount:.24}
];
const changedPixels=(a,b)=>{let n=0;for(let p=0;p<a.width*a.height;p++){const i=p*4;if(a.data[i]!==b.data[i]||a.data[i+1]!==b.data[i+1]||a.data[i+2]!==b.data[i+2])n++;}return n;};

/** All automatic UI runs now pass through the classical pipeline. AI remains opt-in and separate. */
export async function runAutomaticRestoration(source,options={},hooks={}){
 assertImage(source);const started=performance.now();
 emitProgress(hooks.onProgress,"diagnostics",5,"running",{message:"Képdiagnosztika"});
 const diagnostics=analyzeImage(source),damage=detectDamage(source),damageClasses=detectDamageClasses(source,options.detectors||{});
 const candidateMask=combineCandidateMasks([damageClasses.scratch.mask,damageClasses.dust.mask,damageClasses.crease.mask],{threshold:options.candidateThreshold??160,cleanupRadius:options.cleanupRadius??0});
 if(hooks.signal?.aborted)throw new DOMException("Megszakítva","AbortError");
 emitProgress(hooks.onProgress,"diagnostics",20,"completed",{diagnostics});
 const variants=[];
 for(let index=0;index<VARIANTS.length;index++){
  const profile=VARIANTS[index];if(hooks.signal?.aborted)throw new DOMException("Megszakítva","AbortError");
  emitProgress(hooks.onProgress,"variant",25+index*20,"running",{variant:profile.id});
  const result=await runClassicalRestoration(source,{
   ...options,
   toneStrength:options.toneEnhance===true?profile.toneStrength:0,
   denoise:options.detail!==false&&profile.denoiseStrength>0,
   denoiseStrength:profile.denoiseStrength,
   sharpen:options.detail!==false,
   sharpenAmount:profile.sharpenAmount,
   approvedRepairMask:options.approvedRepairMask||(options.repair===true?candidateMask:null)
  },{signal:hooks.signal});
  const quality=evaluateQuality(source,result.image,{protectedMask:options.protectedMask||null,damageMask:options.approvedRepairMask||candidateMask,referenceImage:options.referenceImage||null,maxCollateralMae:options.maxCollateralMae??8});
  const changed=changedPixels(source,result.image);
  variants.push({id:profile.id,label:profile.label,description:profile.description,image:result.image,quality,accepted:quality.acceptedForExport,confidence:confidenceMap(source,result.image),repair:{attempted:!!options.approvedRepairMask,accepted:!!result.repair?.accepted,reason:result.repair?.reason||(!options.approvedRepairMask?"explicit-repair-mask-required":null),candidatePixels:candidateMask.data.reduce((n,v)=>n+(v>0),0),candidateRatio:candidateMask.data.reduce((n,v)=>n+(v>0),0)/(source.width*source.height),repairedPixels:result.repair?.reconstructedPixels??0},metrics:{changedPixels:changed,changedRatio:changed/(source.width*source.height),toneStrength:options.toneEnhance===true?profile.toneStrength:0,denoiseStrength:profile.denoiseStrength,sharpenAmount:profile.sharpenAmount},colorization:colorization||result.color||null,limitations:result.manifest.limitations});
 }
 emitProgress(hooks.onProgress,"variants",90,"completed",{count:variants.length});
 const manifest={schemaVersion:2,engine:"PHR-classical-canonical",engineVersion:"2.0.1",createdAt:new Date().toISOString(),source:{width:source.width,height:source.height},options:{repair:!!(options.approvedRepairMask||options.repair===true),detail:options.detail!==false,colorize:!!options.referenceImage,toneEnhance:options.toneEnhance===true,repairStrategy:"approved-mask-only",protectedPixelCount:options.protectedMask?.data?.reduce((n,v)=>n+(v>0),0)||0},diagnostics,durationMs:Math.round(performance.now()-started),qualitySummary:{allPreservationPassed:variants.every(v=>v.quality.preservationPassed),allRepairQualityMeasured:variants.every(v=>v.quality.repairQualityMeasured),acceptedForExport:variants.map(v=>({id:v.id,accepted:v.accepted,reasons:v.quality.reasons}))},limitations:["A sérülésmaszk automatikus jelölt, nem jóváhagyott javítási terület.","Destruktív javítás csak explicit approvedRepairMask megadásakor fut.","A javulás pixelpontosan csak ground-truth referenceImage mellett mérhető.","A színezés külön referencia-szín útvonalon végezhető; automatikus szemantikai színezés nem igazolt."]};
 emitProgress(hooks.onProgress,"quality-gate",97,"completed",{accepted:variants.filter(v=>v.accepted).length});
 emitProgress(hooks.onProgress,"complete",100,"completed");
 return {variants,diagnostics,damage,damageClasses,candidateMask,manifest};
}
