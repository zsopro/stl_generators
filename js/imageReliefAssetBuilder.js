import {createGenericAsset} from "./genericAssetCore.js";
import {buildPortraitReliefMesh} from "../portrait-relief-studio/core/portraitReliefMeshBuilder.js";

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function validateRaster(raster){
 if(!raster||!Number.isInteger(raster.width)||!Number.isInteger(raster.height)||raster.width<2||raster.height<2)throw new TypeError("Image relief requires raster dimensions of at least 2×2.");
 if(!ArrayBuffer.isView(raster.rgba)||raster.rgba.length!==raster.width*raster.height*4)throw new TypeError("Image relief requires an RGBA buffer matching the raster dimensions.");
}
export function buildImageReliefAsset(raster,{
 id="image-relief",name="Image relief",widthMm=100,heightMm=null,baseThicknessMm=2,reliefDepthMm=3,
 invertRelief=false,backgroundMode="solid",alphaThreshold=16,maxGridSize=384
}={}){
 validateRaster(raster);
 if(!Number.isFinite(widthMm)||widthMm<=0||heightMm!=null&&(!Number.isFinite(heightMm)||heightMm<=0)||!Number.isFinite(baseThicknessMm)||baseThicknessMm<=0||!Number.isFinite(reliefDepthMm)||reliefDepthMm<0)throw new RangeError("Image relief dimensions and thickness must be finite and valid.");
 if(!["solid","transparent"].includes(backgroundMode))throw new RangeError("backgroundMode must be solid or transparent.");
 if(!Number.isInteger(alphaThreshold)||alphaThreshold<1||alphaThreshold>255)throw new RangeError("alphaThreshold must be an integer in [0,255].");
 const depth=new Uint8Array(raster.width*raster.height),cutout=backgroundMode==="transparent"?new Uint8Array(depth.length):null;
 for(let pixel=0;pixel<depth.length;pixel++){
  const offset=pixel*4,r=raster.rgba[offset],g=raster.rgba[offset+1],b=raster.rgba[offset+2],a=raster.rgba[offset+3];
  if(![r,g,b,a].every(Number.isFinite)||[r,g,b,a].some(value=>value<0||value>255))throw new RangeError("RGBA channels must be finite values in [0,255].");
  const luminance=.2126*r+.7152*g+.0722*b;
  depth[pixel]=Math.round(clamp(invertRelief?luminance:255-luminance,0,255));
  if(cutout)cutout[pixel]=a<alphaThreshold?255:0;
 }
 const relief=buildPortraitReliefMesh({width:raster.width,height:raster.height,depth},{
  widthMm,heightMm,baseThicknessMm,depthScaleMm:reliefDepthMm,maxGridSize,cutoutMask:cutout
 });
 const asset=createGenericAsset({
  id,name,unit:"mm",source:{type:"image-relief",rasterWidth:raster.width,rasterHeight:raster.height,backgroundMode},
  meshes:[{id:"image-relief-mesh",name,positions:relief.positions,indices:relief.indices,normals:relief.normals,uvs:relief.uvs,
   metadata:{generator:"image-relief-v1",depthRangeMm:relief.depthRangeMm,cutoutDiagnostics:relief.cutoutDiagnostics}}],
  metadata:{generator:"image-relief-v1",sourceDimensions:{width:raster.width,height:raster.height},widthMm:relief.widthMm,heightMm:relief.heightMm,
   baseThicknessMm,reliefDepthMm,invertRelief,backgroundMode,qualityValidation:relief.validation}
 });
 return Object.freeze({asset,mesh:relief,report:Object.freeze({status:relief.validation.valid?"pass":"blocked",vertexCount:relief.validation.vertexCount,
  triangleCount:relief.validation.triangleCount,gridWidth:relief.gridWidth,gridHeight:relief.gridHeight,depthRangeMm:relief.depthRangeMm,
  cutoutDiagnostics:relief.cutoutDiagnostics,validation:relief.validation})});
}

function buildColorHistogram(rgba,width,height,alphaThreshold){
 const histogram=new Map(),active=new Uint8Array(width*height);
 for(let p=0;p<active.length;p++){
  const at=p*4;if(rgba[at+3]<alphaThreshold)continue;
  active[p]=1;const r=rgba[at],g=rgba[at+1],b=rgba[at+2],key=((r>>3)<<10)|((g>>3)<<5)|(b>>3);
  let item=histogram.get(key);if(!item){item={r:0,g:0,b:0,count:0};histogram.set(key,item);}
  item.r+=r;item.g+=g;item.b+=b;item.count++;
 }
 return{colors:[...histogram.values()].map(item=>({r:item.r/item.count,g:item.g/item.count,b:item.b/item.count,count:item.count})),active};
}
function medianCutPalette(colors,maxColors){
 if(!colors.length)return[];
 const boxes=[colors];
 while(boxes.length<maxColors){
  let selected=-1,selectedScore=-1,channel=0;
  for(let i=0;i<boxes.length;i++){
   const box=boxes[i];if(box.length<2)continue;
   const ranges=["r","g","b"].map(key=>Math.max(...box.map(item=>item[key]))-Math.min(...box.map(item=>item[key])));
   const axis=ranges.indexOf(Math.max(...ranges)),score=ranges[axis]*box.reduce((sum,item)=>sum+item.count,0);
   if(score>selectedScore){selected=i;selectedScore=score;channel=axis;}
  }
  if(selected<0)break;
  const key=["r","g","b"][channel],box=boxes[selected].slice().sort((a,b)=>a[key]-b[key]);
  const total=box.reduce((sum,item)=>sum+item.count,0);let accumulated=0,split=1;
  for(let i=0;i<box.length-1;i++){accumulated+=box[i].count;if(accumulated>=total/2){split=i+1;break;}}
  boxes.splice(selected,1,box.slice(0,split),box.slice(split));
 }
 return boxes.map(box=>{
  const count=box.reduce((sum,item)=>sum+item.count,0);
  return{r:Math.round(box.reduce((sum,item)=>sum+item.r*item.count,0)/count),
   g:Math.round(box.reduce((sum,item)=>sum+item.g*item.count,0)/count),
   b:Math.round(box.reduce((sum,item)=>sum+item.b*item.count,0)/count),count};
 });
}
const toHex=value=>"#"+[value.r,value.g,value.b].map(channel=>channel.toString(16).padStart(2,"0")).join("").toUpperCase();
/** Quantized full-color raster → one base mesh plus closed, independently colored relief regions. */
export function buildColorImageReliefAsset(raster,{
 id="color-image-relief",name="Color image relief",widthMm=100,heightMm=null,baseThicknessMm=2,
 layerThicknessMm=.25,joinOverlapMm=.03,reliefDepthMm=1.2,invertRelief=false,
 backgroundMode="solid",alphaThreshold=16,maxColors=8,maxGridSize=384,maxPixels=1000000,
 minRegionPixels=4,baseMaterialColor="#FFFFFF"
}={}){
 validateRaster(raster);
 const pixelCount=raster.width*raster.height;
 if(!Number.isInteger(maxPixels)||maxPixels<1)throw new RangeError("maxPixels must be a positive integer.");
 if(pixelCount>maxPixels)throw new RangeError("Color relief raster exceeds the configured pixel budget.");
 for(let i=0;i<raster.rgba.length;i++){const value=Number(raster.rgba[i]);if(!Number.isFinite(value)||value<0||value>255)throw new RangeError("RGBA channels must be finite values in [0,255].");}
 if(!Number.isInteger(maxColors)||maxColors<2||maxColors>16)throw new RangeError("maxColors must be an integer in [2,16].");
 if(!Number.isInteger(alphaThreshold)||alphaThreshold<1||alphaThreshold>255)throw new RangeError("alphaThreshold must be an integer in [1,255].");
 if(!Number.isInteger(maxGridSize)||maxGridSize<16||maxGridSize>1024)throw new RangeError("maxGridSize must be in [16,1024].");
 if(!Number.isInteger(minRegionPixels)||minRegionPixels<1)throw new RangeError("minRegionPixels must be a positive integer.");
 if(!["solid","transparent"].includes(backgroundMode))throw new RangeError("backgroundMode must be solid or transparent.");
 if(!Number.isFinite(widthMm)||widthMm<=0||heightMm!=null&&(!Number.isFinite(heightMm)||heightMm<=0)||
  !Number.isFinite(baseThicknessMm)||baseThicknessMm<=0||!Number.isFinite(layerThicknessMm)||layerThicknessMm<=0||
  !Number.isFinite(joinOverlapMm)||joinOverlapMm<0||joinOverlapMm>=layerThicknessMm||
  !Number.isFinite(reliefDepthMm)||reliefDepthMm<0)throw new RangeError("Color relief dimensions, layer thickness and join overlap are invalid.");
 if(!/^#[0-9a-f]{6}$/i.test(baseMaterialColor))throw new TypeError("baseMaterialColor must be a six-digit hexadecimal color.");
 const {colors,active}=buildColorHistogram(raster.rgba,raster.width,raster.height,alphaThreshold);
 if(!colors.length)throw new RangeError("The image has no opaque pixels above the alpha threshold.");
 const palette=medianCutPalette(colors,maxColors),indices=new Uint8Array(pixelCount),pixelCounts=new Uint32Array(palette.length);
 for(let p=0;p<pixelCount;p++){
  const at=p*4;if(!active[p]){indices[p]=255;continue;}
  let best=0,bestDistance=Infinity;
  for(let i=0;i<palette.length;i++){const color=palette[i],dr=raster.rgba[at]-color.r,dg=raster.rgba[at+1]-color.g,db=raster.rgba[at+2]-color.b,distance=dr*dr+dg*dg+db*db;if(distance<bestDistance){bestDistance=distance;best=i;}}
  indices[p]=best;pixelCounts[best]++;
 }
 const cutout=backgroundMode==="transparent"?Uint8Array.from(active,value=>value?0:255):null;
 const base=buildPortraitReliefMesh({width:raster.width,height:raster.height,depth:new Uint8Array(pixelCount)},{
  widthMm,heightMm,baseThicknessMm,depthScaleMm:0,maxGridSize,cutoutMask:cutout
 });
 const meshes=[{id:"color-relief-base",name:"Base plate",positions:base.positions,indices:base.indices,normals:base.normals,uvs:base.uvs,
  materials:[{name:"Base",color:baseMaterialColor.toUpperCase()}],metadata:{role:"base",cutoutDiagnostics:base.cutoutDiagnostics}}];
 const warnings=[];let skippedRegions=0,totalTriangles=base.indices.length/3;
 const depth=new Uint8Array(pixelCount);
 for(let p=0;p<pixelCount;p++){const at=p*4,luma=.2126*raster.rgba[at]+.7152*raster.rgba[at+1]+.0722*raster.rgba[at+2];depth[p]=Math.round(clamp(invertRelief?luma:255-luma,0,255));}
 for(let colorIndex=0;colorIndex<palette.length;colorIndex++){
  if(pixelCounts[colorIndex]<minRegionPixels){skippedRegions++;continue;}
  const mask=new Uint8Array(pixelCount);
  for(let y=0;y<raster.height;y++)for(let x=0;x<raster.width;x++){
   const p=y*raster.width+x;if(!active[p]){mask[p]=255;continue;}
   let belongs=indices[p]===colorIndex;
   if(!belongs)for(let dy=-1;dy<=1&&!belongs;dy++)for(let dx=-1;dx<=1;dx++){
    const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<raster.width&&yy<raster.height&&active[yy*raster.width+xx]&&indices[yy*raster.width+xx]===colorIndex){belongs=true;break;}
   }
   mask[p]=belongs?0:255;
  }
  try{
   const relief=buildPortraitReliefMesh({width:raster.width,height:raster.height,depth},{
    widthMm,heightMm,baseThicknessMm:layerThicknessMm,depthScaleMm:reliefDepthMm,maxGridSize,cutoutMask:mask
   });
   const positions=Float32Array.from(relief.positions);
   for(let i=2;i<positions.length;i+=3)positions[i]+=baseThicknessMm-joinOverlapMm;
   const color=toHex(palette[colorIndex]);
   meshes.push({id:"color-relief-"+colorIndex,name:"Color region "+color,positions,indices:relief.indices,normals:relief.normals,uvs:relief.uvs,
    materials:[{name:"Color "+color,color}],metadata:{role:"color-region",paletteIndex:colorIndex,pixelCount:pixelCounts[colorIndex],joinOverlapMm,
     cutoutDiagnostics:relief.cutoutDiagnostics,depthRangeMm:relief.depthRangeMm}});
   totalTriangles+=relief.indices.length/3;
  }catch(error){skippedRegions++;warnings.push("A(z) "+toHex(palette[colorIndex])+" színrégió kimaradt: "+(error.message||String(error)));}
 }
 if(meshes.length===1)throw new Error("No color region produced a closed printable mesh.");
 if(skippedRegions)warnings.push(skippedRegions+" kis vagy nem zárható színrégió kimaradt.");
 const asset=createGenericAsset({id,name,unit:"mm",source:{type:"color-image-relief",rasterWidth:raster.width,rasterHeight:raster.height},
  meshes,metadata:{generator:"color-image-relief-v1",widthMm,heightMm,baseThicknessMm,layerThicknessMm,joinOverlapMm,reliefDepthMm,
   backgroundMode,alphaThreshold,palette:palette.map((color,index)=>({index,color:toHex(color),pixelCount:pixelCounts[index]})),totalTriangles,warnings}});
 return Object.freeze({asset,report:Object.freeze({status:"pass",meshCount:meshes.length,colorCount:meshes.length-1,
  palette:asset.metadata.palette,triangleCount:totalTriangles,skippedRegions,warnings:Object.freeze(warnings),
  limitations:Object.freeze(["Palette is median-cut quantized and limited to maxColors.", "One-pixel region expansion creates a small controlled material overlap at color boundaries.", "Transparent image pixels are omitted from color regions; the base plate follows backgroundMode."])})});
}

export function rasterizeTextToRgba(text,{fontFamily="sans-serif",fontSizePx=160,fontWeight="700",paddingPx=24,lineHeight=1.2,maxSide=2048,documentRef=globalThis.document}={}){
 if(typeof text!=="string"||!text.trim())throw new TypeError("Text relief requires non-empty text.");
 if(!Number.isFinite(fontSizePx)||fontSizePx<8||fontSizePx>1024||!Number.isFinite(paddingPx)||paddingPx<0||paddingPx>512||!Number.isFinite(lineHeight)||lineHeight<.8||lineHeight>3)throw new RangeError("Text raster dimensions are invalid.");
 const canvas=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(2,2):documentRef?.createElement?.("canvas");
 if(!canvas)throw new Error("Canvas is unavailable for text rasterization.");
 const context=canvas.getContext("2d",{willReadFrequently:true});if(!context)throw new Error("2D canvas context is unavailable.");
 const lines=text.split(/\r?\n/),font=String(fontWeight)+" "+fontSizePx+"px "+String(fontFamily);
 context.font=font;
 const measured=lines.map(line=>context.measureText(line||" ").width),rawWidth=Math.ceil(Math.max(1,...measured)+paddingPx*2),rawHeight=Math.ceil(lines.length*fontSizePx*lineHeight+paddingPx*2);
 const scale=Math.min(1,maxSide/Math.max(rawWidth,rawHeight)),width=Math.max(2,Math.round(rawWidth*scale)),height=Math.max(2,Math.round(rawHeight*scale));
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.clearRect(0,0,width,height);ctx.fillStyle="#fff";ctx.textBaseline="top";ctx.textAlign="left";ctx.font=String(fontWeight)+" "+(fontSizePx*scale)+"px "+String(fontFamily);
 const x=paddingPx*scale,y=paddingPx*scale;
 lines.forEach((line,index)=>ctx.fillText(line,x,y+index*fontSizePx*lineHeight*scale));
 const image=ctx.getImageData(0,0,width,height);
 return Object.freeze({width,height,rgba:new Uint8ClampedArray(image.data)});
}
export function buildTextReliefAsset(text,options={}){
 const raster=rasterizeTextToRgba(text,options);
 return buildImageReliefAsset(raster,{...options,id:options.id||"text-relief",name:options.name||"Text relief",
  invertRelief:true,backgroundMode:"transparent"});
}


/** Safely rasterize self-contained SVG geometry; external resources and active content are rejected. */
export async function rasterizeSvgToRgba(svgText,{maxSide=2048,documentRef=globalThis.document}={}){
 if(typeof svgText!=="string"||!svgText.trim()||svgText.length>5*1024*1024)throw new TypeError("SVG relief requires a non-empty SVG under 5 MB.");
 if(/<!DOCTYPE|<!ENTITY/i.test(svgText))throw new Error("SVG DTD and entity declarations are not allowed.");
 const Parser=documentRef?.defaultView?.DOMParser||globalThis.DOMParser;
 if(!Parser)throw new Error("SVG parsing is unavailable in this browser.");
 const parsed=new Parser().parseFromString(svgText,"image/svg+xml"),root=parsed.documentElement;
 if(root?.localName!=="svg"||parsed.querySelector("parsererror"))throw new TypeError("The source is not a valid SVG document.");
 const forbidden=parsed.querySelector("script,foreignObject,iframe,object,embed,image,video,audio");
 if(forbidden)throw new Error("SVG relief does not allow scripts, embedded documents, embedded images or active media.");
 const styleText=[...parsed.querySelectorAll("style")].map(node=>node.textContent||"").join("\\n");
 if(/@import|url\s*\(|expression\s*\(|javascript:/i.test(styleText))throw new Error("SVG stylesheet contains an external or active resource reference.");
 for(const element of parsed.querySelectorAll("*")){
  for(const attribute of [...element.attributes]){
   const name=attribute.name.toLowerCase(),value=attribute.value.trim();
   if(name.startsWith("on"))throw new Error("SVG event-handler attributes are not allowed.");
   if(name==="href"||name==="xlink:href"){
    if(value&&!value.startsWith("#"))throw new Error("SVG external image and resource references are not allowed.");
   }
   if((name==="style"||name==="fill"||name==="stroke"||name==="filter"||name==="clip-path"||name==="mask")&&/(url\s*\(|@import|javascript:)/i.test(value))
    throw new Error("SVG external CSS and URL references are not allowed.");
  }
 }
 const parseLength=value=>{const match=String(value||"").trim().match(/^([0-9]+(?:\.[0-9]+)?)(?:px)?$/i);return match?Number(match[1]):null;};
 const viewBox=String(root.getAttribute("viewBox")||"").trim().split(/[ ,]+/).map(Number);
 const vbValid=viewBox.length===4&&viewBox.every(Number.isFinite)&&viewBox[2]>0&&viewBox[3]>0;
 const sourceWidth=parseLength(root.getAttribute("width"))||(vbValid?viewBox[2]:null);
 const sourceHeight=parseLength(root.getAttribute("height"))||(vbValid?viewBox[3]:null);
 if(!sourceWidth||!sourceHeight||sourceWidth<=0||sourceHeight<=0)throw new Error("SVG must provide positive width/height or a valid viewBox.");
 if(!Number.isInteger(maxSide)||maxSide<16||maxSide>4096)throw new RangeError("maxSide must be an integer in [16,4096].");
 const scale=Math.min(1,maxSide/Math.max(sourceWidth,sourceHeight));
 const width=Math.max(2,Math.round(sourceWidth*scale)),height=Math.max(2,Math.round(sourceHeight*scale));
 root.setAttribute("width",String(width));root.setAttribute("height",String(height));
 if(!vbValid)root.setAttribute("viewBox",`0 0 ${sourceWidth} ${sourceHeight}`);
 root.setAttribute("xmlns","http://www.w3.org/2000/svg");
 const serialized=new (documentRef?.defaultView?.XMLSerializer||globalThis.XMLSerializer)().serializeToString(root);
 const blob=new Blob([serialized],{type:"image/svg+xml"}),url=URL.createObjectURL(blob);
 let image=null,bitmap=null;
 try{
  if(typeof globalThis.createImageBitmap==="function"){
   try{bitmap=await globalThis.createImageBitmap(blob);}catch(_){bitmap=null;}
  }
  if(!bitmap){
   const ImageCtor=documentRef?.defaultView?.Image||globalThis.Image;
   if(!ImageCtor)throw new Error("SVG image decoding is unavailable.");
   image=new ImageCtor();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error("SVG rasterization failed."));image.src=url;});
  }
  const canvas=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(width,height):documentRef?.createElement?.("canvas");
  if(!canvas)throw new Error("Canvas is unavailable for SVG rasterization.");
  canvas.width=width;canvas.height=height;
  const context=canvas.getContext("2d",{willReadFrequently:true});if(!context)throw new Error("2D canvas context is unavailable.");
  context.clearRect(0,0,width,height);context.drawImage(bitmap||image,0,0,width,height);
  const rgba=context.getImageData(0,0,width,height).data;
  return Object.freeze({width,height,rgba:new Uint8ClampedArray(rgba),sourceWidth,sourceHeight,format:"svg"});
 }finally{bitmap?.close?.();URL.revokeObjectURL(url);}
}
export async function buildSvgReliefAsset(svgText,options={}){
 const raster=await rasterizeSvgToRgba(svgText,options);
 return buildImageReliefAsset(raster,{...options,id:options.id||"svg-relief",name:options.name||"SVG relief",
  backgroundMode:"transparent",alphaThreshold:options.alphaThreshold??16});
}
