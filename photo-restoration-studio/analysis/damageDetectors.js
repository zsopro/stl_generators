/** File-ID: PHR-DAMAGE-020 | PHR-20 multi-cue, width-aware damage candidates. */
import {assertImage} from "../core/contracts.js";

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lum=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
const blank=(w,h)=>({width:w,height:h,data:new Uint8Array(w*h)});
function at(data,w,x,y){return lum(data,(y*w+x)*4);}
function median(values){values.sort((a,b)=>a-b);return values[values.length>>1];}

/**
 * Detect narrow ridges/valleys by comparing a candidate line with samples on
 * both sides, then require continuity along the line. maxWidth is applied by
 * testing several cross-line offsets instead of being metadata only.
 */
export function detectScratchCandidates(image,{threshold=18,maxWidth=3,continuity=0.48}={}){
 assertImage(image);
 if(threshold<1||threshold>150||!Number.isInteger(maxWidth)||maxWidth<1||maxWidth>4||continuity<0||continuity>1)throw new RangeError("Invalid scratch detector settings");
 const {width:w,height:h,data}=image,mask=blank(w,h),confidence=new Float32Array(w*h);
 const directions=[{dx:0,dy:1},{dx:1,dy:0},{dx:1,dy:1},{dx:1,dy:-1}];
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  const p=y*w+x,c=at(data,w,x,y);let best=0;
  for(const {dx,dy} of directions){
   for(let r=1;r<=maxWidth;r++){
    const lx=x-dy*r,ly=y+dx*r,rx=x+dy*r,ry=y-dx*r;
    const side=(at(data,w,lx,ly)+at(data,w,rx,ry))/2;
    const contrast=Math.abs(c-side);
    if(contrast<threshold)continue;
    const prev=at(data,w,x-dx,y-dy),next=at(data,w,x+dx,y+dy);
    const continuityScore=1-Math.min(1,Math.abs(prev-next)/Math.max(18,contrast*1.5));
    const ridgeScore=clamp((contrast-threshold)/72,0,1)*continuityScore;
    if(continuityScore>=continuity&&ridgeScore>best)best=ridgeScore;
   }
  }
  if(best>0){confidence[p]=best;mask.data[p]=Math.round(best*255);}
 }
 return {mask,confidence,kind:"scratch-ridge-candidates",warning:"A vonalas képi részletek is sérülésjelöltként jelenhetnek meg; a jelölés nem bizonyíték.",settings:{threshold,maxWidth,continuity}};
}

/** Detect isolated bright/dark impulse defects against a local median. */
export function detectDustCandidates(image,{radius=2,threshold=38,maxComponentRadius=4}={}){
 assertImage(image);
 if(!Number.isInteger(radius)||radius<1||radius>4||threshold<1||threshold>150||maxComponentRadius<1||maxComponentRadius>8)throw new RangeError("Invalid dust detector settings");
 const {width:w,height:h,data}=image,mask=blank(w,h),confidence=new Float32Array(w*h);
 for(let y=radius;y<h-radius;y++)for(let x=radius;x<w-radius;x++){
  const values=[];for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)if(dx||dy)values.push(at(data,w,x+dx,y+dy));
  const delta=Math.abs(at(data,w,x,y)-median(values));
  if(delta>threshold){const score=clamp((delta-threshold)/100,0,1);confidence[y*w+x]=score;mask.data[y*w+x]=Math.round(score*255);}
 }
 return {mask,confidence,kind:"dust-impulse-candidates",warning:"A kis, nagy kontrasztú valódi részletek is porjelöltként jelenhetnek meg.",settings:{radius,threshold,maxComponentRadius}};
}

/** Detect long crease candidates from paired gradients and directional continuity. */
export function detectCreaseCandidates(image,{threshold=20,continuity=0.35}={}){
 assertImage(image);if(threshold<1||threshold>150||continuity<0||continuity>1)throw new RangeError("Invalid crease detector settings");
 const {width:w,height:h,data}=image,mask=blank(w,h),confidence=new Float32Array(w*h);
 for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
  const gx=Math.abs(at(data,w,x+1,y)-at(data,w,x-1,y)),gy=Math.abs(at(data,w,x,y+1)-at(data,w,x,y-1));
  const diag1=Math.abs(at(data,w,x+1,y+1)-at(data,w,x-1,y-1)),diag2=Math.abs(at(data,w,x+1,y-1)-at(data,w,x-1,y+1));
  const gradients=[gx,gy,diag1,diag2];let best=0;
  for(let k=0;k<4;k++){const g=gradients[k];if(g<threshold)continue;const along=k===0?[at(data,w,x,y-1),at(data,w,x,y+1)]:k===1?[at(data,w,x-1,y),at(data,w,x+1)]:k===2?[at(data,w,x-1,y-1),at(data,w,x+1,y+1)]:[at(data,w,x-1,y+1),at(data,w,x+1,y-1)];const c=1-Math.min(1,Math.abs(along[0]-along[1])/Math.max(20,g*2));if(c>=continuity)best=Math.max(best,clamp((g-threshold)/100,0,1)*c);}
  const p=y*w+x;if(best){confidence[p]=best;mask.data[p]=Math.round(best*255);}
 }
 return {mask,confidence,kind:"crease-continuity-candidates",warning:"A gyűrődés/repedés csak képi jelölt, nem szemantikai bizonyosság."};
}
export function detectDamageClasses(image,options={}){
 return {scratch:detectScratchCandidates(image,options.scratch),dust:detectDustCandidates(image,options.dust),crease:detectCreaseCandidates(image,options.crease),source:{width:image.width,height:image.height},aiUsed:false,detectorVersion:"2.0.0"};
}
