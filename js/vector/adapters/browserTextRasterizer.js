/**
 * Browser-only text-to-raster adapter for laser image toolpaths.
 * Keep this DOM/canvas dependency outside the geometry/toolpath core.
 */
export async function rasterizeTextInBrowser(object){
  if(typeof document==="undefined")throw new Error("A szöveg raszterizálásához böngészős adapter szükséges.");
  const scale=10,canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  if(!ctx)throw new Error("A szöveg raszterizálása nem támogatott ebben a böngészőben.");
  const fontSize=Math.max(1,object.fontSize||12)*scale;
  ctx.font=`${fontSize}px ${object.fontFamily||"Arial"}`;
  const measured=ctx.measureText(object.text||"").width;
  canvas.width=Math.min(4096,Math.max(1,Math.ceil(Math.max(object.w*scale,measured+8))));
  canvas.height=Math.min(4096,Math.max(1,Math.ceil(Math.max(object.h*scale,fontSize*1.4))));
  ctx.font=`${fontSize}px ${object.fontFamily||"Arial"}`;
  ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle="#000";ctx.textBaseline="top";ctx.fillText(object.text||"",0,0,canvas.width);
  return{dataUrl:canvas.toDataURL("image/png"),width:canvas.width,height:canvas.height};
}
