import {normalizeOperation} from "./operationModel.js";
const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
function sampleCurve(p0,p1,p2,p3,steps=16){const out=[];for(let i=1;i<=steps;i++){const t=i/steps,u=1-t;out.push({x:u*u*u*p0.x+3*u*u*t*p1.x+3*u*t*t*p2.x+t*t*t*p3.x,y:u*u*u*p0.y+3*u*u*t*p1.y+3*u*t*t*p2.y+t*t*t*p3.y});}return out;}
function objectContour(o){
 if(o.type==="roundedRect"){const radius=Math.max(0,Math.min(o.cornerRadius||4,Math.abs(o.w)/2,Math.abs(o.h)/2)),corners=[{cx:o.x+o.w-radius,cy:o.y+radius,start:-Math.PI/2},{cx:o.x+o.w-radius,cy:o.y+o.h-radius,start:0},{cx:o.x+radius,cy:o.y+o.h-radius,start:Math.PI/2},{cx:o.x+radius,cy:o.y+radius,start:Math.PI}];const points=[];for(const corner of corners)for(let i=0;i<=6;i++){const angle=corner.start+i*Math.PI/12;points.push({x:corner.cx+Math.cos(angle)*radius,y:corner.cy+Math.sin(angle)*radius});}return {points,closed:true};}
 if(o.type==="line")return {points:[{x:o.x,y:o.y},{x:o.x+o.w,y:o.y+o.h}],closed:false};
 if(o.type==="rect")return {points:[{x:o.x,y:o.y},{x:o.x+o.w,y:o.y},{x:o.x+o.w,y:o.y+o.h},{x:o.x,y:o.y+o.h}],closed:true};
 if(o.type==="ellipse"){const points=[];for(let i=0;i<64;i++){const a=i*Math.PI*2/64;points.push({x:o.x+o.w/2+Math.cos(a)*Math.abs(o.w/2),y:o.y+o.h/2+Math.sin(a)*Math.abs(o.h/2)});}return {points,closed:true};}
 const src=o.points||[],points=[];if(!src.length)return {points,closed:false};points.push({x:src[0].x,y:src[0].y});
 const segments=src.length-1+(o.closed||o.type==="polygon"?1:0);
 for(let i=0;i<segments;i++){const a=src[i%src.length],b=src[(i+1)%src.length];if(a.out||b.in)points.push(...sampleCurve(a,a.out||a,b.in||b,b));else points.push({x:b.x,y:b.y});}
 return {points,closed:o.closed||o.type==="polygon"};
}
function fillScanlines(input,interval,axis="horizontal"){
 const rings=Array.isArray(input?.[0])?input:[input],points=rings.flat(),horizontal=axis!=="vertical",ys=points.map(p=>horizontal?p.y:p.x),min=Math.min(...ys),max=Math.max(...ys),paths=[];
 for(let scan=min+interval/2;scan<max;scan+=interval){const hits=[];for(const ring of rings)for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],av=horizontal?a.y:a.x,bv=horizontal?b.y:b.x;if((av<=scan&&bv>scan)||(bv<=scan&&av>scan)){const t=(scan-av)/(bv-av),cross=horizontal?a.x+t*(b.x-a.x):a.y+t*(b.y-a.y);hits.push(cross);}}hits.sort((a,b)=>a-b);for(let i=0;i+1<hits.length;i+=2){const p1=horizontal?{x:hits[i],y:scan}:{x:scan,y:hits[i]},p2=horizontal?{x:hits[i+1],y:scan}:{x:scan,y:hits[i+1]};if(dist(p1,p2)>0)paths.push([p1,p2]);}}
 return paths;
}
async function rasterizeText(object){const scale=10,canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");if(!ctx)throw new Error("A szöveg raszterizálása nem támogatott ebben a böngészőben.");const fontSize=Math.max(1,object.fontSize||12)*scale;ctx.font=`${fontSize}px ${object.fontFamily||"Arial"}`;const measured=ctx.measureText(object.text||"").width;canvas.width=Math.min(4096,Math.max(1,Math.ceil(Math.max(object.w*scale,measured+8))));canvas.height=Math.min(4096,Math.max(1,Math.ceil(Math.max(object.h*scale,fontSize*1.4))));ctx.font=`${fontSize}px ${object.fontFamily||"Arial"}`;ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#000";ctx.textBaseline="top";ctx.fillText(object.text||"",0,0,canvas.width);return {dataUrl:canvas.toDataURL("image/png"),width:canvas.width,height:canvas.height};}
export async function generateToolpaths(objects){
 const paths=[],warnings=[],rasters=[];
 for(const o of objects||[]){if(o.visible===false)continue;const op=normalizeOperation(o.operation);
  if(o.type==="text"){const raster=await rasterizeText(o),vertical=op.direction==="vertical",sourceRows=vertical?raster.width:raster.height,physicalSpan=vertical?o.w:o.h,rows=Math.max(1,Math.min(sourceRows,Math.ceil(physicalSpan/op.lineInterval))),step=physicalSpan/rows;rasters.push({objectId:o.id,dataUrl:raster.dataUrl,width:raster.width,height:raster.height,x:o.x,y:o.y,w:o.w,h:o.h,passes:op.passes,speed:op.speed,power:op.power,lineInterval:op.lineInterval,direction:op.direction,sourceType:"text"});for(let pass=1;pass<=op.passes;pass++)for(let i=0;i<rows;i++){const pos=(vertical?o.x:o.y)+(i+.5)*step,reverse=op.direction==="both"&&i%2===1,a=vertical?{x:pos,y:o.y}:{x:o.x,y:pos},b=vertical?{x:pos,y:o.y+o.h}:{x:o.x+o.w,y:pos};paths.push({objectId:o.id,mode:"image",pass,points:reverse?[b,a]:[a,b],rasterRow:Math.floor(i*sourceRows/rows)});}continue;}
  if(o.type==="image"||op.mode==="image"){const vertical=op.direction==="vertical",sourceRows=Math.max(1,Math.round(vertical?o.rasterWidth:o.rasterHeight||o.h/op.lineInterval)),physicalSpan=vertical?o.w:o.h,rows=Math.max(1,Math.min(sourceRows,Math.ceil(physicalSpan/op.lineInterval))),step=physicalSpan/rows;rasters.push({objectId:o.id,dataUrl:o.imageData,width:o.rasterWidth,height:o.rasterHeight,x:o.x,y:o.y,w:o.w,h:o.h,passes:op.passes,speed:op.speed,power:op.power,lineInterval:op.lineInterval,direction:op.direction,sourceType:"image"});for(let pass=1;pass<=op.passes;pass++)for(let i=0;i<rows;i++){const pos=(vertical?o.x:o.y)+(i+.5)*step,reverse=op.direction==="both"&&i%2===1,a=vertical?{x:pos,y:o.y}:{x:o.x,y:pos},b=vertical?{x:pos,y:o.y+o.h}:{x:o.x+o.w,y:pos};paths.push({objectId:o.id,mode:"image",pass,points:reverse?[b,a]:[a,b],rasterRow:Math.floor(i*sourceRows/rows)});}continue;}
  if(o.type==="compoundPath"){
   const rings=(o.rings||[]).filter(ring=>Array.isArray(ring.points)&&ring.points.length>=3);
   if(!rings.length)continue;
   for(let pass=1;pass<=op.passes;pass++){
    if(op.mode==="fill"){const fills=fillScanlines(rings.map(ring=>ring.points),op.lineInterval,op.direction);for(let i=0;i<fills.length;i++)paths.push({objectId:o.id,mode:"fill",pass,points:op.direction==="both"&&i%2?[...fills[i]].reverse():fills[i],compoundPath:true});}
    else for(const ring of rings)paths.push({objectId:o.id,ringId:ring.id,ringRole:ring.role,mode:op.mode,pass,points:ring.points.map(point=>({x:point.x,y:point.y})),closed:true});
   }
   continue;
  }
  const contour=objectContour(o);if(contour.points.length<2)continue;
  for(let pass=1;pass<=op.passes;pass++){
   if(op.mode==="fill"&&contour.closed){const fills=fillScanlines(contour.points,op.lineInterval,op.direction);for(let i=0;i<fills.length;i++)paths.push({objectId:o.id,mode:"fill",pass,points:op.direction==="both"&&i%2?[...fills[i]].reverse():fills[i]});}
   else paths.push({objectId:o.id,mode:op.mode,pass,points:contour.points.map(p=>({...p})),closed:contour.closed});
  }
 }
 return {paths,rasters,warnings};
}
