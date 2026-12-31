/** Textúrakép színmintázása UV alapján, kicsinyített másolatból (böngésző és Worker). */
export async function createTextureSampler(blob,{maxSize=256,uvOrigin="bottom-left"}={}) {
  const bitmap=await createImageBitmap(blob);
  const scale=Math.min(1,maxSize/Math.max(bitmap.width,bitmap.height));
  const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
  const canvas=typeof OffscreenCanvas==="function"?new OffscreenCanvas(width,height):Object.assign(document.createElement("canvas"),{width,height});
  const context=canvas.getContext("2d",{willReadFrequently:true});
  context.drawImage(bitmap,0,0,width,height);bitmap.close?.();
  return createPixelSampler(context.getImageData(0,0,width,height),{uvOrigin});
}
/** Tiszta mintavevő ImageData-szerű objektumhoz; az UV ismétlődik (repeat). */
export function createPixelSampler({data,width,height},{uvOrigin="bottom-left"}={}) {
  const wrap=value=>value-Math.floor(value);
  return (u,v)=>{
    const x=Math.min(width-1,Math.floor(wrap(u)*width)),t=uvOrigin==="bottom-left"?1-wrap(v):wrap(v);
    const y=Math.min(height-1,Math.floor(t*height)),i=(y*width+x)*4;
    return [data[i],data[i+1],data[i+2],data[i+3]];
  };
}
