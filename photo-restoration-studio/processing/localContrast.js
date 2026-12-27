/** File-ID: PHR-PROC-LOCAL-CONTRAST-001 | deterministic local contrast enhancement. */
import {assertImage,cloneImage} from "../core/contracts.js";
const clamp=v=>Math.max(0,Math.min(255,Math.round(v)));
/** Integral-image local luminance contrast; preserves alpha and image geometry. */
export function enhanceLocalContrast(image,{radius=5,amount=.28,limit=32}={}){
 assertImage(image);
 if(!Number.isInteger(radius)||radius<2||radius>24||!Number.isFinite(amount)||amount<0||amount>.8||!Number.isFinite(limit)||limit<4||limit>80)throw new RangeError("Invalid local-contrast settings");
 const {width:w,height:h,data}=image,n=(w+1)*(h+1),sum=new Float64Array(n),sq=new Float64Array(n);
 for(let y=1;y<=h;y++){let row=0,rowSq=0;for(let x=1;x<=w;x++){const i=((y-1)*w+x-1)*4,l=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];row+=l;rowSq+=l*l;const p=y*(w+1)+x;sum[p]=sum[p-(w+1)]+row;sq[p]=sq[p-(w+1)]+rowSq;}}
 const rect=(a,x0,y0,x1,y1)=>a[y1*(w+1)+x1]-a[y0*(w+1)+x1]-a[y1*(w+1)+x0]+a[y0*(w+1)+x0],out=cloneImage(image);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const x0=Math.max(0,x-radius),y0=Math.max(0,y-radius),x1=Math.min(w,x+radius+1),y1=Math.min(h,y+radius+1),count=(x1-x0)*(y1-y0);
  const mean=rect(sum,x0,y0,x1,y1)/count,variance=Math.max(0,rect(sq,x0,y0,x1,y1)/count-mean*mean),sigma=Math.sqrt(variance);
  const p=(y*w+x)*4,l=.2126*data[p]+.7152*data[p+1]+.0722*data[p+2],gain=amount*Math.min(1,limit/Math.max(1,sigma));
  const target=clamp(mean+(l-mean)*(1+gain)),scale=l>1?target/l:1;
  for(let c=0;c<3;c++)out.data[p+c]=clamp(data[p+c]*scale);
 }
 return out;
}
