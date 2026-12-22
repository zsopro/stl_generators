/** File-ID: PHR-PROC-ADV-001 | PHR-12/13 deterministic classical operators. */
import { assertImage, cloneImage } from "../core/contracts.js";

const clamp8 = value => Math.max(0, Math.min(255, Math.round(value)));
const clamp01 = value => Math.max(0, Math.min(1, value));
const validateStrength = (value, name, min=0, max=1) => {
  if (!Number.isFinite(value) || value < min || value > max) throw new RangeError(name+" must be in ["+min+", "+max+"]");
};
const luminance = (r,g,b) => .2126*r + .7152*g + .0722*b;

/** Gamma correction in linearized display-value space; alpha is copied unchanged. */
export function correctGamma(image, gamma=1) {
  assertImage(image); validateStrength(gamma,"gamma",.1,5);
  const out=cloneImage(image), inv=1/gamma;
  for(let p=0;p<out.data.length;p+=4) for(let c=0;c<3;c++)
    out.data[p+c]=clamp8(255*Math.pow(out.data[p+c]/255,inv));
  return out;
}

/** Blend percentile stretch with the source to avoid an unnecessarily aggressive look. */
export function stretchTone(image, strength=.65, lowPercentile=.008, highPercentile=.992) {
  assertImage(image); validateStrength(strength,"strength"); validateStrength(lowPercentile,"lowPercentile",0,.25);
  validateStrength(highPercentile,"highPercentile",.75,1);
  if(lowPercentile>=highPercentile) throw new RangeError("Invalid percentile interval");
  const hist=new Uint32Array(256), n=image.width*image.height;
  for(let p=0;p<image.data.length;p+=4) hist[clamp8(luminance(image.data[p],image.data[p+1],image.data[p+2]))]++;
  const quantile=q=>{let sum=0;for(let i=0;i<256;i++){sum+=hist[i];if(sum>=n*q)return i;}return 255;};
  const lo=quantile(lowPercentile), hi=Math.max(lo+1,quantile(highPercentile)), out=cloneImage(image);
  for(let p=0;p<out.data.length;p+=4) for(let c=0;c<3;c++){
    const v=image.data[p+c], stretched=clamp8((v-lo)*255/(hi-lo));
    out.data[p+c]=clamp8(v*(1-strength)+stretched*strength);
  }
  return out;
}

/** Edge-aware bilateral denoising. Spatial and range weights are deterministic. */
export function denoiseBilateral(image, radius=2, spatialSigma=1.6, rangeSigma=24, strength=1) {
  assertImage(image);
  if(!Number.isInteger(radius)||radius<1||radius>5) throw new RangeError("radius must be an integer from 1 to 5");
  validateStrength(spatialSigma,"spatialSigma",.1,10); validateStrength(rangeSigma,"rangeSigma",1,100); validateStrength(strength,"strength");
  const {width,height,data}=image, out=cloneImage(image), spatial=[];
  for(let dy=-radius;dy<=radius;dy++) for(let dx=-radius;dx<=radius;dx++)
    spatial.push({dx,dy,w:Math.exp(-(dx*dx+dy*dy)/(2*spatialSigma*spatialSigma))});
  const rangeDen=2*rangeSigma*rangeSigma;
  for(let y=0;y<height;y++) for(let x=0;x<width;x++){
    const i=(y*width+x)*4, center=luminance(data[i],data[i+1],data[i+2]), sums=[0,0,0], weights=[0,0,0];
    for(const k of spatial){const xx=x+k.dx,yy=y+k.dy;if(xx<0||yy<0||xx>=width||yy>=height)continue;
      const j=(yy*width+xx)*4, delta=luminance(data[j],data[j+1],data[j+2])-center;
      const w=k.w*Math.exp(-(delta*delta)/rangeDen);
      for(let c=0;c<3;c++){sums[c]+=data[j+c]*w;weights[c]+=w;}
    }
    for(let c=0;c<3;c++){const filtered=sums[c]/Math.max(1e-12,weights[c]);out.data[i+c]=clamp8(data[i+c]*(1-strength)+filtered*strength);}
  }
  return out;
}

/** Conservative unsharp mask; suppresses sharpening in flat/noisy regions. */
export function sharpenEdgeAware(image, amount=.35, threshold=5, radius=1) {
  assertImage(image); validateStrength(amount,"amount",0,1.5); validateStrength(threshold,"threshold",0,80);
  if(!Number.isInteger(radius)||radius<1||radius>2) throw new RangeError("radius must be 1 or 2");
  const {width,height,data}=image,out=cloneImage(image);
  for(let y=radius;y<height-radius;y++) for(let x=radius;x<width-radius;x++){
    const i=(y*width+x)*4;
    for(let c=0;c<3;c++){
      let sum=0,count=0;
      for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++)if(dx||dy){sum+=data[((y+dy)*width+x+dx)*4+c];count++;}
      const blur=sum/count, detail=data[i+c]-blur, gate=clamp01(Math.abs(detail)/Math.max(1,threshold));
      out.data[i+c]=clamp8(data[i+c]+detail*amount*gate);
    }
  }
  return out;
}

/** Blend an operator through a grayscale mask. Zero protects the source pixel; 255 applies fully. */
export function applyThroughMask(source, processed, mask, strength=1) {
  assertImage(source); assertImage(processed); validateStrength(strength,"strength");
  if(source.width!==processed.width||source.height!==processed.height||mask.width!==source.width||mask.height!==source.height||mask.data.length!==source.width*source.height)
    throw new RangeError("Image and mask dimensions must match");
  const out=cloneImage(source);
  for(let p=0;p<mask.data.length;p++){const alpha=clamp01(mask.data[p]/255*strength),i=p*4;
    for(let c=0;c<3;c++)out.data[i+c]=clamp8(source.data[i+c]*(1-alpha)+processed.data[i+c]*alpha);
  }
  return out;
}
