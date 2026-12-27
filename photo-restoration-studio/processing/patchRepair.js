/** PHR-23 bounded exemplar patch repair for small, texture-repeated defects. */
import {cloneImage} from "../core/contracts.js";
export function repairWithSourcePatches(image,mask,{patchRadius=2,searchRadius=18,maxMaskedRatio=.015,maxMeanError=28}={}){
 const n=image.width*image.height;if(!image||image.data.length!==n*4||mask?.width!==image.width||mask?.height!==image.height||mask.data.length!==n)throw new TypeError("Image/mask mismatch");
 const marked=mask.data.reduce((s,v)=>s+(v>0),0),ratio=marked/n;if(ratio>maxMaskedRatio)return {image:cloneImage(image),accepted:false,reason:"masked-area-too-large",reconstructedPixels:0,aiUsed:false};
 const out=cloneImage(image),{width:w,height:h,data}=image;let reconstructedPixels=0;
 for(let p=0;p<n;p++){if(!mask.data[p])continue;const x=p%w,y=Math.floor(p/w);let best=null;
  for(let sy=Math.max(patchRadius,y-searchRadius);sy<=Math.min(h-patchRadius-1,y+searchRadius);sy+=2)for(let sx=Math.max(patchRadius,x-searchRadius);sx<=Math.min(w-patchRadius-1,x+searchRadius);sx+=2){const q=sy*w+sx;if(mask.data[q])continue;let error=0,count=0;for(let dy=-patchRadius;dy<=patchRadius;dy++)for(let dx=-patchRadius;dx<=patchRadius;dx++){const ax=x+dx,ay=y+dy,bx=sx+dx,by=sy+dy;if(ax<0||ay<0||ax>=w||ay>=h||mask.data[ay*w+ax])continue;const ai=(ay*w+ax)*4,bi=(by*w+bx)*4;for(let c=0;c<3;c++){error+=Math.abs(data[ai+c]-data[bi+c]);count++;}}const mean=error/Math.max(1,count);if(mean<=(best?.error??Infinity))best={x:sx,y:sy,error:mean};}
  if(best&&best.error<=maxMeanError){const i=p*4,j=(best.y*w+best.x)*4;out.data.set(data.subarray(j,j+4),i);reconstructedPixels++;}
 }
 return {image:out,accepted:reconstructedPixels>0,reason:reconstructedPixels?"patch-match-estimate":"no-safe-exemplar",reconstructedPixels,aiUsed:false,warning:"A forrásból vett hasonló részlet becslés; nagy vagy egyedi tartalom nem rekonstruálható hitelesen."};
}
