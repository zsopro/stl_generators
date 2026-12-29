/**
 * M10.5 – klasszikus bőrfelület-szegmentálás és adaptív, élmegőrző simítás.
 * A bőrtónus-maszk csak javasolt régió; a szem/száj/haj védelme külön maszkkal
 * vagy M10.2 élvédelmi térképpel történik. Nem használ tanított modellt.
 */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(Number(v))?Number(v):a));
const lum=(r,g,b)=>.2126*r+.7152*g+.0722*b;
function valid(image){
 if(!image||!Number.isInteger(image.width)||!Number.isInteger(image.height)||image.width<1||image.height<1||
    !ArrayBuffer.isView(image.data)||image.data.length!==image.width*image.height*4) throw new TypeError("Érvénytelen RGBA kép.");
}
export function buildPortraitSkinMask(image,options={}){
 valid(image);
 const {width,height,data}=image, mask=new Uint8Array(width*height);
 const minCr=clamp(options.minCr??132,100,180),maxCr=clamp(options.maxCr??180,130,220);
 const minCb=clamp(options.minCb??70,40,130),maxCb=clamp(options.maxCb??135,90,180);
 const minL=clamp(options.minimumLuminance??38,0,180), softness=clamp(options.softness??10,0,40);
 for(let p=0,i=0;p<mask.length;p++,i+=4){
  const r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];
  if(a<32||lum(r,g,b)<minL||r<g*.82)continue;
  const cb=128-.168736*r-.331264*g+.5*b,cr=128+.5*r-.418688*g-.081312*b;
  const c=Math.min((cr-minCr+softness)/(softness*2+1),(maxCr-cr+softness)/(softness*2+1),
                   (cb-minCb+softness)/(softness*2+1),(maxCb-cb+softness)/(softness*2+1));
  mask[p]=Math.round(clamp(c,0,1)*255);
 }
 // Remove isolated single-pixel detections; retain continuous facial regions.
 const filtered=new Uint8Array(mask);
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
  const p=y*width+x;if(mask[p]===0)continue;
  let neighbors=0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(dx||dy)if(mask[(y+dy)*width+x+dx]>64)neighbors++;
  if(neighbors<2)filtered[p]=0;
 }
 return filtered;
}

export function smoothPortraitSkin(image,options={}){
 valid(image);
 const {width,height,data}=image,n=width*height;
 const skinMask=options.skinMask??buildPortraitSkinMask(image,options);
 const feature=options.featureProtectionMap, manual=options.manualProtectionMask;
 for(const [name,map] of [["skinMask",skinMask],["featureProtectionMap",feature],["manualProtectionMask",manual]])
  if(map&&map.length!==n)throw new TypeError(name+" mérete nem egyezik a képpel.");
 const strength=clamp(options.strength??35,0,100)/100;
 const radius=Math.round(clamp(options.radius??2,1,5));
 const rangeSigma=clamp(options.rangeSigma??24,4,80);
 const output=new Uint8ClampedArray(data);
 if(!strength)return {width,height,data:output,skinMask:new Uint8Array(skinMask),changedPixels:0};
 const gray=new Float32Array(n);
 for(let p=0,i=0;p<n;p++,i+=4)gray[p]=lum(data[i],data[i+1],data[i+2]);
 let changedPixels=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const p=y*width+x,weight=(skinMask[p]??0)/255;
  if(weight<.05||data[p*4+3]<32)continue;
  let sum=0,weights=0;
  for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
   const nx=x+dx,ny=y+dy;if(nx<0||nx>=width||ny<0||ny>=height)continue;
   const q=ny*width+nx;if((skinMask[q]??0)<32)continue;
   const diff=gray[q]-gray[p],spatial=Math.exp(-(dx*dx+dy*dy)/(2*radius*radius));
   const range=Math.exp(-(diff*diff)/(2*rangeSigma*rangeSigma)),w=spatial*range;
   sum+=gray[q]*w;weights+=w;
  }
  if(!weights)continue;
  const filtered=sum/weights;
  const edgeProtection=Math.max((feature?.[p]??0)/255,(manual?.[p]??0)/255);
  const localAmount=strength*weight*(1-edgeProtection);
  const delta=(filtered-gray[p])*localAmount;
  if(Math.abs(delta)<.05)continue;
  const i=p*4;
  for(let c=0;c<3;c++)output[i+c]=clamp(data[i+c]+delta,0,255);
  changedPixels++;
 }
 return {width,height,data:output,skinMask:new Uint8Array(skinMask),changedPixels};
}
