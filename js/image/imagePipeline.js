/**
 * Közös képfeldolgozó pipeline.
 * Böngészőoldali dekódolás, biztonságos méretezés, kivágás, forgatás,
 * tükrözés, tónuskorrekció és raszteres dithering.
 */
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const finite=(value,fallback)=>Number.isFinite(Number(value))?Number(value):fallback;
const ALLOWED_IMAGE_TYPES=/^image\/(png|jpeg|webp|gif|bmp)$/i;
const DITHER_MODES=new Set(["none","threshold","floyd-steinberg","bayer"]);

export function normalizeImageOptions(options={}){
 const rotation=((Math.round(finite(options.rotation,0)/90)*90)%360+360)%360;
 return {
  maxSide:clamp(Math.round(finite(options.maxSide,1800)),64,4096),
  brightness:clamp(finite(options.brightness,0),-100,100),
  contrast:clamp(finite(options.contrast,0),-100,100),
  gamma:clamp(finite(options.gamma,1),.1,4),
  threshold:clamp(finite(options.threshold,128),0,255),
  dither:DITHER_MODES.has(options.dither)?options.dither:"floyd-steinberg",
  colorMode:options.colorMode==="color"?"color":"grayscale",
  rotation,
  flipX:options.flipX===true,
  flipY:options.flipY===true,
  crop:{
   x:clamp(finite(options.crop?.x,0),0,.999),
   y:clamp(finite(options.crop?.y,0),0,.999),
   width:clamp(finite(options.crop?.width,1),.001,1),
   height:clamp(finite(options.crop?.height,1),.001,1)
  }
 };
}

export function rotatedImageDimensions(width,height,rotation=0){
 const w=Math.max(1,finite(width,1)),h=Math.max(1,finite(height,1));
 const angle=((Math.round(finite(rotation,0)/90)*90)%360+360)%360;
 return angle===90||angle===270?{width:h,height:w}:{width:w,height:h};
}

export function fitImageToBounds(sourceWidth,sourceHeight,maxWidth,maxHeight){
 const sw=Math.max(1,finite(sourceWidth,1)),sh=Math.max(1,finite(sourceHeight,1));
 const mw=Math.max(.1,finite(maxWidth,.1)),mh=Math.max(.1,finite(maxHeight,.1));
 const scale=Math.min(mw/sw,mh/sh);
 return {width:sw*scale,height:sh*scale,scale};
}

export async function fileToDataUrl(file){
 if(!file||!ALLOWED_IMAGE_TYPES.test(file.type||""))throw new Error("Támogatott képformátumok: PNG, JPG, WEBP, GIF és BMP.");
 if(!Number.isFinite(file.size)||file.size<=0)throw new Error("A kiválasztott képfájl üres vagy érvénytelen.");
 if(file.size>20*1024*1024)throw new Error("A kép legfeljebb 20 MB lehet.");
 return await new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>typeof reader.result==="string"?resolve(reader.result):reject(new Error("A kép beolvasása sikertelen."));
  reader.onerror=()=>reject(new Error("A kép beolvasása sikertelen."));
  reader.readAsDataURL(file);
 });
}

function loadImage(source){
 return new Promise((resolve,reject)=>{
  if(typeof source!=="string"||!source.trim()){reject(new Error("Hiányzó képforrás."));return;}
  const image=new Image();
  image.onload=()=>image.naturalWidth>0&&image.naturalHeight>0?resolve(image):reject(new Error("A kép mérete érvénytelen."));
  image.onerror=()=>reject(new Error("A kép nem olvasható be."));
  image.src=source;
 });
}

function applyDither(gray,width,height,options){
 const {dither,threshold}=options;
 if(dither==="floyd-steinberg"){
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=y*width+x,old=gray[i],next=old<threshold?0:255,error=old-next;
   gray[i]=next;
   if(x+1<width)gray[i+1]+=error*7/16;
   if(y+1<height){
    if(x>0)gray[i+width-1]+=error*3/16;
    gray[i+width]+=error*5/16;
    if(x+1<width)gray[i+width+1]+=error/16;
   }
  }
 }else if(dither==="bayer"){
  const matrix=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const i=y*width+x,cut=(matrix[y%4][x%4]+.5)*16;
   gray[i]=gray[i]<cut?0:255;
  }
 }else if(dither==="threshold"){
  for(let i=0;i<gray.length;i++)gray[i]=gray[i]<threshold?0:255;
 }
}

export async function processImage(source,rawOptions={}){
 const image=await loadImage(source),options=normalizeImageOptions(rawOptions),crop=options.crop;
 const sx=Math.min(image.naturalWidth-1,Math.floor(crop.x*image.naturalWidth));
 const sy=Math.min(image.naturalHeight-1,Math.floor(crop.y*image.naturalHeight));
 const sw=Math.max(1,Math.min(image.naturalWidth-sx,Math.round(crop.width*image.naturalWidth)));
 const sh=Math.max(1,Math.min(image.naturalHeight-sy,Math.round(crop.height*image.naturalHeight)));
 const rotated=rotatedImageDimensions(sw,sh,options.rotation);
 const scale=Math.min(1,options.maxSide/Math.max(rotated.width,rotated.height));
 const width=Math.max(1,Math.round(rotated.width*scale)),height=Math.max(1,Math.round(rotated.height*scale));
 const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});
 if(!ctx)throw new Error("A böngésző nem támogatja a képfeldolgozást.");
 ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);
 ctx.save();ctx.translate(width/2,height/2);ctx.rotate(options.rotation*Math.PI/180);
 ctx.scale(scale*(options.flipX?-1:1),scale*(options.flipY?-1:1));
 ctx.drawImage(image,sx,sy,sw,sh,-sw/2,-sh/2,sw,sh);ctx.restore();
 const frame=ctx.getImageData(0,0,width,height),data=frame.data;
 const factor=(259*(options.contrast+255))/(255*(259-options.contrast));
 const gray=options.colorMode==="grayscale"?new Float32Array(width*height):null;
 for(let p=0,i=0;p<data.length;p+=4,i++){
  const alpha=data[p+3]/255;
  if(gray){
   let lum=.2126*data[p]+.7152*data[p+1]+.0722*data[p+2];
   lum=clamp(factor*(lum-128)+128+options.brightness*2.55,0,255);
   gray[i]=255*Math.pow(lum/255,1/options.gamma)*alpha+255*(1-alpha);
  }else{
   for(let c=0;c<3;c++){
    const adjusted=clamp(factor*(data[p+c]-128)+128+options.brightness*2.55,0,255);
    data[p+c]=Math.round(255*Math.pow(adjusted/255,1/options.gamma)*alpha+255*(1-alpha));
   }
   data[p+3]=255;
  }
 }
 if(gray){
  if(options.dither!=="none")applyDither(gray,width,height,options);
  for(let p=0,i=0;p<data.length;p+=4,i++){
   const value=clamp(Math.round(gray[i]),0,255);
   data[p]=data[p+1]=data[p+2]=value;data[p+3]=255;
  }
 }
 ctx.putImageData(frame,0,0);
 return {
  dataUrl:canvas.toDataURL("image/png"),width,height,
  sourceWidth:image.naturalWidth,sourceHeight:image.naturalHeight,
  crop:{x:sx,y:sy,width:sw,height:sh},rotation:options.rotation,
  grayscale:options.colorMode==="grayscale",colorMode:options.colorMode,
  dither:options.colorMode==="grayscale"?options.dither:"none",
  brightness:options.brightness,contrast:options.contrast,gamma:options.gamma,threshold:options.threshold
 };
}

// Visszafelé kompatibilis név a korábbi rasztermodul fogyasztóinak.
export const processRasterImage=processImage;
