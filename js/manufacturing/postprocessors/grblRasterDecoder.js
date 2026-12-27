/** Decode raster toolpath image data into bounded RGBA pixels for a browser-side postprocessor. */
export async function decodeGrblRasterPayloads(toolpaths,{maxPixels=40000000,maxDataUrlChars=24*1024*1024}={}){
 if(!toolpaths||!Array.isArray(toolpaths.rasters))throw new TypeError("Raster toolpaths must be an array.");
 if(!toolpaths.rasters.length)return toolpaths;
 const rasters=[];
 for(const raster of toolpaths.rasters){
  const width=Number(raster.width),height=Number(raster.height),count=width*height;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||count>maxPixels)throw new RangeError("Raster dimensions exceed the supported pixel budget.");
  const supplied=raster.pixels??raster.data;
  if(supplied&&(ArrayBuffer.isView(supplied)||Array.isArray(supplied))){
   if(supplied.length!==count&&supplied.length!==count*4)throw new RangeError("Raster pixel buffer length does not match its dimensions.");
   rasters.push({...raster,pixels:supplied});continue;
  }
  const dataUrl=raster.dataUrl;
  if(typeof dataUrl!=="string"||dataUrl.length>maxDataUrlChars||!/^data:image\/(?:png|jpeg|webp);base64,/i.test(dataUrl))
   throw new TypeError("Raster decoding accepts only bounded embedded PNG/JPEG/WebP data URLs.");
  if(typeof createImageBitmap!=="function")throw new Error("This browser does not support createImageBitmap for raster G-code export.");
  const response=await fetch(dataUrl);
  if(!response.ok)throw new Error("Raster image data URL could not be decoded.");
  const blob=await response.blob(),bitmap=await createImageBitmap(blob);
  try{
   const canvas=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(width,height):document.createElement("canvas");
   canvas.width=width;canvas.height=height;
   const context=canvas.getContext("2d",{willReadFrequently:true});
   if(!context)throw new Error("A 2D canvas is required to decode raster toolpaths.");
   context.clearRect(0,0,width,height);context.drawImage(bitmap,0,0,width,height);
   const rgba=context.getImageData(0,0,width,height).data;
   rasters.push({...raster,pixels:new Uint8Array(rgba)});
  }finally{bitmap.close?.();}
 }
 return {...toolpaths,rasters};
}
