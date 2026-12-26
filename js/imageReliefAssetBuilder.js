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
