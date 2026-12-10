const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function loadImage(source){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error("A kép nem olvasható be."));image.src=source;});}
export async function fileToDataUrl(file){if(!file||!/^image\/(png|jpeg|webp|gif|bmp)$/i.test(file.type))throw new Error("Támogatott képformátumok: PNG, JPG, WEBP, GIF és BMP.");if(file.size>20*1024*1024)throw new Error("A kép legfeljebb 20 MB lehet.");return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("A kép beolvasása sikertelen."));reader.readAsDataURL(file);});}
export async function processRasterImage(source,options={}){
 const image=await loadImage(source),maxSide=clamp(Math.round(+options.maxSide||1800),64,4096),scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
 const width=Math.max(1,Math.round(image.naturalWidth*scale)),height=Math.max(1,Math.round(image.naturalHeight*scale));
 const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw new Error("A böngésző nem támogatja a képfeldolgozást.");
 ctx.drawImage(image,0,0,width,height);const frame=ctx.getImageData(0,0,width,height),data=frame.data;
 const brightness=clamp(+options.brightness||0,-100,100),contrast=clamp(+options.contrast||0,-100,100),gamma=clamp(+options.gamma||1,.1,4),threshold=clamp(Number.isFinite(+options.threshold)?+options.threshold:128,0,255);
 const factor=(259*(contrast+255))/(255*(259-contrast)),gray=new Float32Array(width*height);
 for(let i=0,p=0;i<data.length;i+=4,p++){const alpha=data[i+3]/255;let lum=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];lum=clamp(factor*(lum-128)+128+brightness*2.55,0,255);lum=255*Math.pow(lum/255,1/gamma);gray[p]=lum*alpha+255*(1-alpha);}
 const mode=["none","threshold","floyd-steinberg","bayer"].includes(options.dither)?options.dither:"floyd-steinberg";
 if(mode==="floyd-steinberg"){for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=y*width+x,old=gray[i],next=old<threshold?0:255,error=old-next;gray[i]=next;if(x+1<width)gray[i+1]+=error*7/16;if(y+1<height){if(x>0)gray[i+width-1]+=error*3/16;gray[i+width]+=error*5/16;if(x+1<width)gray[i+width+1]+=error/16;}}}
 else if(mode==="bayer"){const matrix=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=y*width+x,cut=(matrix[y%4][x%4]+.5)*16;gray[i]=gray[i]<cut?0:255;}}
 else if(mode==="threshold")for(let i=0;i<gray.length;i++)gray[i]=gray[i]<threshold?0:255;
 for(let p=0,i=0;p<data.length;p+=4,i++){const value=clamp(Math.round(gray[i]),0,255);data[p]=data[p+1]=data[p+2]=value;data[p+3]=255;}
 ctx.putImageData(frame,0,0);
 return {dataUrl:canvas.toDataURL("image/png"),width,height,sourceWidth:image.naturalWidth,sourceHeight:image.naturalHeight,grayscale:true,dither:mode,brightness,contrast,gamma,threshold};
}
