/** File-ID: PHR-VARIANTS-002 | PHR-02/14/16/19: visible, mask-based restoration variants. */
import { cloneImage } from "../core/contracts.js";
import { normalizeTone, colorizeHeuristic } from "../processing/classical.js";
import { denoiseBilateral, sharpenEdgeAware } from "../processing/classicalAdvanced.js";
import { enhanceLocalContrast } from "../processing/localContrast.js";
import { detectDamageClasses } from "../analysis/damageDetectors.js";
import { repairMaskedLocal } from "../processing/localRepair.js";
import { protectRegions } from "../processing/maskOps.js";
import { evaluateQuality } from "../quality/quality-gate.js";
import { confidenceMap } from "../quality/preservation.js";
import { colorizeWithMasks } from "../colorization/semanticColorizer.js";
import { repairWithSourcePatches } from "../processing/patchRepair.js";
import { filterDamageComponents } from "../analysis/damageComponents.js";

const PROFILES = [
  { id:"A", label:"Konzervatív", description:"Csak erős, vékony karc- és porsérülés-jelöltek; minimális beavatkozás.", threshold:160, radius:2, maxMaskedRatio:.02, denoise:.38, denoiseRadius:2, sharpen:.2, localContrast:.16, tone:.42, includeCreases:false },
  { id:"B", label:"Kiegyensúlyozott", description:"Erősebb karc- és foltjelöltek óvatos helyi javítása, enyhe zajcsökkentéssel.", threshold:118, radius:3, maxMaskedRatio:.025, denoise:.55, denoiseRadius:2, sharpen:.32, localContrast:.28, tone:.58, includeCreases:false },
  { id:"C", label:"Részletes", description:"Érzékenyebb sérülésjelölés és erősebb, de területkorlátos helyi javítás.", threshold:82, radius:4, maxMaskedRatio:.04, denoise:.68, denoiseRadius:3, sharpen:.42, localContrast:.4, tone:.72, includeCreases:true }
];

function countMask(mask){let n=0;for(const v of mask.data)if(v>0)n++;return n;}
export function buildRepairMask(damage,profile,protectedMask=null){
  const scratch=filterDamageComponents(damage.scratch.mask,{confidence:damage.scratch.confidence,minArea:2,maxArea:Math.ceil(damage.source.width*damage.source.height*.25),minAspect:1.2});
  const dust=filterDamageComponents(damage.dust.mask,{confidence:damage.dust.confidence,minArea:1,maxArea:8,maxAspect:3});
  const maps=[scratch.mask,dust.mask];
  if(profile.includeCreases){const crease=filterDamageComponents(damage.crease.mask,{confidence:damage.crease.confidence,minArea:4,maxArea:Math.ceil(damage.source.width*damage.source.height*.008),minAspect:1.8});maps.push(crease.mask);}
  const data=new Uint8Array(damage.source.width*damage.source.height);
  for(let p=0;p<data.length;p++){
    let score=0;for(const map of maps)if(map.data[p]>score)score=map.data[p];
    if(score>=profile.threshold)data[p]=255;
  }
  const candidate={width:damage.source.width,height:damage.source.height,data,kind:"automatic-damage-candidate"};
  return protectedMask?protectRegions(candidate,protectedMask,{dilateProtection:2}):candidate;
}
function restoreProtected(source,processed,mask){if(!mask)return processed;const out=cloneImage(processed);for(let p=0;p<mask.data.length;p++)if(mask.data[p]>0){const i=p*4;out.data.set(source.data.subarray(i,i+4),i);}return out;}
function blend(a,b,amount){
  const out=cloneImage(a);
  for(let i=0;i<out.data.length;i+=4)for(let c=0;c<3;c++)
    out.data[i+c]=Math.max(0,Math.min(255,Math.round(a.data[i+c]*(1-amount)+b.data[i+c]*amount)));
  return out;
}

/**
 * Produces three genuinely different, deterministic strategies. Heuristic detections
 * are candidates, not proof: each repair is bounded by a strict per-profile area cap.
 * No geometry, crop, pixel grid or alpha changes are permitted.
 */
export function createVariants(source,options={}){
  const damage=detectDamageClasses(source,options.detectors||{});
  const protectedMask=options.protectedMask||null;
  const variants=PROFILES.map(profile=>{
    let image=cloneImage(source),repair=null;
    const candidateMask=buildRepairMask(damage,profile,protectedMask);
    const candidatePixels=countMask(candidateMask),candidateRatio=candidatePixels/(source.width*source.height);
    if(options.repair!==false&&candidatePixels){
      repair=options.repairStrategy==="patch"&&profile.id==="C"&&candidatePixels<=1200
        ?repairWithSourcePatches(image,candidateMask,{patchRadius:1,searchRadius:10,maxMaskedRatio:Math.min(profile.maxMaskedRatio,.002),maxMeanError:24})
        :repairMaskedLocal(image,candidateMask,{radius:profile.radius,maxMaskedRatio:profile.maxMaskedRatio,protectedMask});
      if(repair.accepted)image=repair.image;
    }
    const operationMetrics={repairChangedPixels:repair?.accepted?countChangedPixels(source,repair.image):0,detailChangedPixels:0,toneChangedPixels:0,colorChangedPixels:0};
    if(options.detail!==false){
      const beforeDetail=image;
      const filtered=denoiseBilateral(image,profile.denoiseRadius,1.55,32,profile.denoise);
      image=blend(image,filtered,.82);
      image=enhanceLocalContrast(image,{radius:6,amount:profile.localContrast,limit:30});
      if(profile.sharpen>0)image=sharpenEdgeAware(image,profile.sharpen,5,2);
      operationMetrics.detailChangedPixels=countChangedPixels(beforeDetail,image);
    }
    // Global tonal stretch plus local contrast are separate, deterministic operators.
    if(options.toneEnhance===true&&profile.tone>0){const beforeTone=image;image=blend(image,normalizeTone(image,profile.tone),.82);operationMetrics.toneChangedPixels=countChangedPixels(beforeTone,image);}
    let colorization=null;
    if(options.colorize&&options.colorMasks){const beforeColor=image;colorization=colorizeWithMasks(image,{masks:options.colorMasks,palette:options.palette,strength:options.colorStrength??.35});image=colorization.image;operationMetrics.colorChangedPixels=countChangedPixels(beforeColor,image);}
    else if(options.colorize){const beforeColor=image;image=colorizeHeuristic(image,options.colorStrength??.28);operationMetrics.colorChangedPixels=countChangedPixels(beforeColor,image);colorization={isEstimate:true,mode:"global-heuristic",warning:"Globális tónusbecslés, nem objektumszintű színezés."};}
    const repairedPixels=repair?.accepted?(repair.reconstructedPixels??(repair.uncertainty?repair.uncertainty.data.reduce((n,v,p)=>n+(candidateMask.data[p]>0&&v<255?1:0),0):0)):0;
    image=restoreProtected(source,image,protectedMask);
    const quality=evaluateQuality(source,image,{protectedMask,damageMask:candidateMask,referenceImage:options.referenceImage||null,maxCollateralMae:options.maxCollateralMae??8});
    const changedPixels=countChangedPixels(source,image);
    const operationMetrics={repairChangedPixels:repair?.accepted?countChangedPixels(source,repair.image):0,detailChangedPixels:0,toneChangedPixels:0,colorChangedPixels:0};
    return {
      id:profile.id,label:profile.label,description:profile.description,image,quality,
      confidence:confidenceMap(source,image),accepted:quality.accepted,
      repair:{attempted:!!(options.repair!==false&&candidatePixels),accepted:!!repair?.accepted,
        reason:repair?.reason||(options.repair===false?"repair-disabled":(!candidatePixels?"no-candidates":null)),candidatePixels,
        candidateRatio:Number(candidateRatio.toFixed(5)),repairedPixels,
        uncertainty:repair?.uncertainty||null},
      metrics:{...operationMetrics,changedPixels,changedRatio:Number((changedPixels/(source.width*source.height)).toFixed(5)),reconstructedPixels:repairedPixels,denoisedAndTonePixels:operationMetrics.detailChangedPixels+operationMetrics.toneChangedPixels},colorization,
      limitations:["A sérülésjelölés heurisztikus; a javítás nem garantáltan talál el minden karcot.","A lokális interpoláció nem rekonstruál hiányzó tárgyat vagy hiteles textúrát.","A C változat érzékenyebb, ezért több valódi képi részletet is módosíthat."]
    };
  });
  return variants;
}
function countChangedPixels(a,b){let n=0;for(let p=0;p<a.width*a.height;p++){const i=p*4;if(a.data[i]!==b.data[i]||a.data[i+1]!==b.data[i+1]||a.data[i+2]!==b.data[i+2])n++;}return n;}
