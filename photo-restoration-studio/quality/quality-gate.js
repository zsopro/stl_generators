/** PHR-GATE-002 | Separates preservation, measured repair benefit and export safety. */
import {assertImage} from "../core/contracts.js";
import {evaluateRestoration} from "./restorationGate.js";

function pixelMask(mask,source,name){
 if(!mask)return null;
 if(mask.width!==source.width||mask.height!==source.height||!mask.data||mask.data.length!==source.width*source.height)throw new RangeError("Invalid "+name);
 return mask;
}
function regionError(a,b,mask,reference){
 let sum=0,count=0,changed=0;
 for(let p=0;p<a.width*a.height;p++){
  if(mask&&!mask.data[p])continue;
  const i=p*4;
  for(let c=0;c<3;c++){
   const d=Math.abs(b.data[i+c]-(reference?reference.data[i+c]:a.data[i+c]));
   sum+=d;count++;if(b.data[i+c]!==a.data[i+c])changed++;
  }
 }
 return {mae:count?sum/count:0,changedChannels:changed,channels:count};
}
export function evaluateQuality(source,result,options={}){
 assertImage(source);assertImage(result);
 if(source.width!==result.width||source.height!==result.height)return Object.freeze({accepted:false,preservationPassed:false,repairQualityMeasured:false,repairImproved:null,acceptedForExport:false,preservation:{accepted:false,reasons:["canvas-mismatch"]},repair:{measured:false,beforeMae:null,afterMae:null,improved:null,damagePixels:null},collateral:{measured:false,meanAbsoluteDelta:null,passed:false},score:null,reasons:["canvas-mismatch"],limitations:["A kimeneti vászon mérete eltér a forrástól."]});
 const damageMask=pixelMask(options.damageMask,source,"damageMask");
 const protectedMask=pixelMask(options.protectedMask,source,"protectedMask");
 const reference=options.referenceImage||null;
 if(reference)assertImage(reference);
 if(reference&&(reference.width!==source.width||reference.height!==source.height))throw new RangeError("Reference image dimensions must match source");
 const preservation=evaluateRestoration(source,result,{protectedMask,maxProtectedMeanDelta:0,maxProtectedChangedRatio:0,requireSameAlpha:true});
 const sameCanvas=preservation.geometry?.sameCanvas===true;
 const before=damageMask?regionError(source,source,damageMask,reference):null;
 const after=damageMask?regionError(source,result,damageMask,reference):null;
 const repairQualityMeasured=!!(damageMask&&reference);
 const repairImproved=repairQualityMeasured?after.mae+1e-9<before.mae:null;
 const outsideMask=damageMask?{width:source.width,height:source.height,data:Uint8Array.from(damageMask.data,v=>v?0:255)}:null;
 const collateral=outsideMask?regionError(source,result,outsideMask):null;
 const preservationPassed=preservation.accepted;
 const repairSafe= !collateral || collateral.mae <= (options.maxCollateralMae??8);
 const unchangedNoOp=source.data.every((v,i)=>v===result.data[i]);
 // A byte-identical result is a safe no-op even when a damage mask/reference exists.
 // It is explicitly reported as no improvement; it must not be mistaken for a successful repair.
 const qualityEvidencePassed=!unchangedNoOp&&(repairQualityMeasured?repairImproved===true:(options.humanApproved===true||options.allowUnverifiedExport===true));
 const acceptedForExport=preservationPassed&&repairSafe&&qualityEvidencePassed;
 const reasons=[...preservation.reasons];
 if(!repairSafe)reasons.push("collateral-change-limit-exceeded");
 if(!qualityEvidencePassed)reasons.push(unchangedNoOp?"no-op-no-restoration-improvement":repairQualityMeasured?"repair-did-not-improve-reference-error":"quality-unverified-human-review-required");
 
 return Object.freeze({
  accepted:acceptedForExport,preservationPassed,repairQualityMeasured,repairImproved,acceptedForExport,
  preservation,repair:{measured:repairQualityMeasured,beforeMae:before?.mae??null,afterMae:after?.mae??null,improved:repairImproved,damagePixels:damageMask?damageMask.data.reduce((n,v)=>n+(v>0),0):null},
  collateral:{measured:!!collateral,meanAbsoluteDelta:collateral?.mae??null,passed:repairSafe},
  score:repairQualityMeasured?Math.max(0,Math.min(100,100*(before.mae-after.mae)/Math.max(1,before.mae))):null,
  reasons,limitations:repairQualityMeasured?[]:["Nincs pixelpontos ground truth és jóváhagyott sérülésmaszk; automatikus exportjóváhagyás helyett emberi értékelés szükséges."]
 });
}
