/** PHR-24 explicit, deterministic protected-region masks. Not an automatic face detector. */
export function createProtectionMask(width,height,{rectangles=[],polygons=[],dilate=0}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1)throw new RangeError("Invalid canvas");
 const data=new Uint8Array(width*height);
 for(const r of rectangles){const x0=Math.max(0,Math.floor(r.x)),y0=Math.max(0,Math.floor(r.y)),x1=Math.min(width,Math.ceil(r.x+r.width)),y1=Math.min(height,Math.ceil(r.y+r.height));for(let y=y0;y<y1;y++)data.fill(255,y*width+x0,y*width+x1);}
 for(const poly of polygons){if(!Array.isArray(poly)||poly.length<3)continue;let minY=height,maxY=0;for(const p of poly){minY=Math.min(minY,Math.floor(p.y));maxY=Math.max(maxY,Math.ceil(p.y));}for(let y=Math.max(0,minY);y<Math.min(height,maxY);y++)for(let x=0;x<width;x++){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(((a.y>y)!==(b.y>y))&&(x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x))inside=!inside;}if(inside)data[y*width+x]=255;}}
 if(dilate>0){const src=new Uint8Array(data);for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(src[y*width+x])for(let dy=-dilate;dy<=dilate;dy++)for(let dx=-dilate;dx<=dilate;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<width&&yy<height)data[yy*width+xx]=255;}}
 return {width,height,data,kind:"explicit-user-protection-mask",automaticFaceDetection:false};
}
