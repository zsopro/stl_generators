/** File-ID: PHR-VARIANTS-002 | PHR-02/14/16/19: visible, mask-based restoration variants. */
import { cloneImage } from "../core/contracts.js";
import { normalizeTone } from "../processing/classical.js";
import { denoiseBilateral, sharpenEdgeAware } from "../processing/classicalAdvanced.js";
import { detectDamageClasses } from "../analysis/damageDetectors.js";
import { repairMaskedLocal } from "../processing/localRepair.js";
import { protectRegions, thresholdMask } from "../processing/maskOps.js";
import { evaluateQuality } from "../quality/quality-gate.js";
import { confidenceMap } from "../quality/preservation.js";

const PROFILES = [
  { id:"A", label:"Konzervatív", description:"Csak erős, vékony karc- és porsérülés-jelöltek; minimális beavatkozás.", threshold:224, radius:2, maxMaskedRatio:.012, denoise:.12, sharpen:.08, tone:.12, includeCreases:false },
  { id:"B", label:"Kiegyensúlyozott", description:"Erősebb karc- és foltjelöltek óvatos helyi javítása, enyhe zajcsökkentéssel.", threshold:176, radius:3, maxMaskedRatio:.025, denoise:.24, sharpen:.12, tone:.16, includeCreases:false },
  { id:"C", label:"Részletes", description:"Érzékenyebb sérülésjelölés és erősebb, de területkorlátos helyi javítás.", threshold:136, radius:4, maxMaskedRatio:.04, denoise:.32, sharpen:.18, tone:.18, includeCreases:true }
];

function countMask(mask){let n=0;for(const v of mask.data)if(v>0)n++;return n;}
function buildRepairMask(damage,profile,protectedMask){
  const maps=[damage.scratch.mask,damage.dust.mask];
  if(profile.includeCreases)maps.push(damage.crease.mask);
  const data=new Uint8Array(damage.source.width*damage.source.height);
  for(let p=0;p<data.length;p++){
    let score=0;for(const map of maps)if(map.data[p]>score)score=map.data[p];
    if(score>=profile.threshold)data[p]=255;
  }
  const candidate={width:damage.source.width,height:damage.source.height,data,kind:"automatic-damage-candidate"};
  return protectedMask?protectRegions(candidate,protectedMask,{dilateProtection:2}):candidate;
}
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
      repair=repairMaskedLocal(image,candidateMask,{
        radius:profile.radius,
        maxMaskedRatio:profile.maxMaskedRatio,
        protectedMask
      });
      if(repair.accepted)image=repair.image;
    }
    if(options.detail!==false){
      const filtered=denoiseBilateral(image,1,1.25,28,profile.denoise);
      image=blend(image,filtered,.72);
      if(profile.sharpen>0)image=sharpenEdgeAware(image,profile.sharpen,7,1);
    }
    // A restrained tonal adjustment is secondary; it is never the claimed repair.
    if(profile.tone>0)image=blend(image,normalizeTone(image,profile.tone),.45);
    if(options.colorize) {
      // Preserve compatibility with the legacy opt-in estimate, but do not describe it as restoration.
      const {colorizeHeuristic}=awaitlessColorize();
      image=colorizeHeuristic(image,.12);
    }
    const quality=evaluateQuality(source,image);
    const changedPixels=countChangedPixels(source,image);
    return {
      id:profile.id,label:profile.label,description:profile.description,image,quality,
      confidence:confidenceMap(source,image),accepted:quality.accepted,
      repair:{attempted:!!(options.repair!==false&&candidatePixels),accepted:!!repair?.accepted,
        reason:repair?.reason||(!candidatePixels?"no-candidates":null),candidatePixels,
        candidateRatio:Number(candidateRatio.toFixed(5)),repairedPixels:repair?.accepted?candidatePixels:0,
        uncertainty:repair?.uncertainty||null},
      metrics:{changedPixels,changedRatio:Number((changedPixels/(source.width*source.height)).toFixed(5))},
      limitations:["A sérülésjelölés heurisztikus; a javítás nem garantáltan talál el minden karcot.","A lokális interpoláció nem rekonstruál hiányzó tárgyat vagy hiteles textúrát.","A C változat érzékenyebb, ezért több valódi képi részletet is módosíthat."]
    };
  });
  return variants;
}
function countChangedPixels(a,b){let n=0;for(let p=0;p<a.width*a.height;p++){const i=p*4;if(a.data[i]!==b.data[i]||a.data[i+1]!==b.data[i+1]||a.data[i+2]!==b.data[i+2])n++;}return n;}
// Kept as a tiny lazy boundary so the optional legacy color estimator stays opt-in.
function awaitlessColorize(){return {colorizeHeuristic:(image,strength)=>{const out=cloneImage(image);for(let p=0;p<image.data.length;p+=4){const d=image.data,y=.2126*d[p]+.7152*d[p+1]+.0722*d[p+2];out.data[p]=Math.min(255,Math.round(y*(1+strength*.12)));out.data[p+1]=Math.min(255,Math.round(y*(1+strength*.035)));out.data[p+2]=Math.max(0,Math.round(y*(1-strength*.10)));}return out;}};}
