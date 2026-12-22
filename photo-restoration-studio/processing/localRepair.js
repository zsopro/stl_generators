/** File-ID: PHR-REPAIR-022 | PHR-22 symmetric, bounded local reconstruction. */
import {assertImage,cloneImage} from "../core/contracts.js";

/**
 * Reconstructs only masked pixels from the nearest valid samples distributed
 * around the target. Sampling is distance-ranked (not scan-order dependent).
 * This is suitable for tiny defects; it does not invent semantic content.
 */
export function repairMaskedLocal(image,mask,{radius=4,maxMaskedRatio=.12,protectedMask=null,maxSamples=24}={}){
 assertImage(image);
 if(!mask||mask.width!==image.width||mask.height!==image.height||mask.data?.length!==image.width*image.height)throw new RangeError("Repair mask dimensions mismatch");
 if(!Number.isInteger(radius)||radius<1||radius>12||maxMaskedRatio<=0||maxMaskedRatio>.5||!Number.isInteger(maxSamples)||maxSamples<4||maxSamples>64)throw new RangeError("Invalid reconstruction settings");
 if(protectedMask&&(protectedMask.width!==image.width||protectedMask.height!==image.height||protectedMask.data.length!==mask.data.length))throw new RangeError("Protected mask dimensions mismatch");
 const n=mask.data.length,marked=mask.data.reduce((s,v)=>s+(v>0),0),ratio=marked/n;
 if(ratio>maxMaskedRatio)return {image:cloneImage(image),accepted:false,reason:"masked-area-too-large",maskedRatio:ratio,uncertainty:null,aiUsed:false};
 const out=cloneImage(image),uncertainty=new Uint8Array(n),{width:w,height:h,data}=image;
 for(let p=0;p<n;p++){
  if(!mask.data[p]||protectedMask?.data[p]>0)continue;
  const x=p%w,y=Math.floor(p/w),samples=[];
  for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
   if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;
   const q=yy*w+xx;if(mask.data[q]||protectedMask?.data[q])continue;
   samples.push({q,dist2:dx*dx+dy*dy});
  }
  samples.sort((a,b)=>a.dist2-b.dist2);
  const selected=samples.slice(0,maxSamples);
  if(selected.length<4){uncertainty[p]=255;continue;}
  for(let c=0;c<3;c++){
   let sum=0,weight=0;
   for(const s of selected){const wt=1/Math.max(1,s.dist2);sum+=data[s.q*4+c]*wt;weight+=wt;}
   out.data[p*4+c]=Math.round(sum/weight);
  }
  uncertainty[p]=Math.max(24,255-selected.length*8);
 }
 return {image:out,accepted:true,reason:null,maskedRatio:ratio,uncertainty:{width:w,height:h,data:uncertainty,kind:"reconstruction-uncertainty"},aiUsed:false,limitations:["Szimmetrikus lokális interpoláció: textúrát vagy hiányzó tárgyat nem rekonstruál hitelesen.","Nagyobb vagy strukturált hiányokhoz patch-alapú javítás és ellenőrzés szükséges."]};
}
