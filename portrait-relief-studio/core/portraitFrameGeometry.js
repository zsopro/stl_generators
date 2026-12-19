/**
 * M6 – parametrikus, zárt portrékeret-geometria.
 */
import { computeVertexNormals, calculateBounds, validatePortraitMesh } from "./portraitReliefMeshBuilder.js";
const finite=(v,k)=>{if(!Number.isFinite(v))throw new TypeError(k+" csak véges szám lehet.");return v;};
function roundedRect(width,height,radius,segments=8){
 const r=Math.max(0,Math.min(radius,width/2,height/2)),corners=[
  [width/2-r,height/2-r,0],[-width/2+r,height/2-r,90],[-width/2+r,-height/2+r,180],[width/2-r,-height/2+r,270]
 ],pts=[];
 for(const [cx,cy,start] of corners)for(let i=0;i<=segments;i++){const a=(start+i*90/segments)*Math.PI/180;pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}
 return pts;
}
function contour(shape,width,height,radius,segments){
 if(shape==="oval"){const pts=[];for(let i=0;i<segments*4;i++){const a=i/(segments*4)*Math.PI*2;pts.push([width/2*Math.cos(a),height/2*Math.sin(a)]);}return pts;}
 if(shape==="rounded-rect")return roundedRect(width,height,radius,segments);
 if(shape==="rect")return [[-width/2,-height/2],[width/2,-height/2],[width/2,height/2],[-width/2,height/2]];
 throw new TypeError("Nem támogatott keretforma: "+shape);
}
export function buildPortraitFrameMesh({shape="rounded-rect",widthMm=110,heightMm=140,borderMm=5,thicknessMm=3,cornerRadiusMm=8,baseZMm=0,segments=8}={}){
 [widthMm,heightMm,borderMm,thicknessMm,cornerRadiusMm,baseZMm].forEach((v,i)=>finite(v,["widthMm","heightMm","borderMm","thicknessMm","cornerRadiusMm","baseZMm"][i]));
 if(widthMm<=0||heightMm<=0||borderMm<=0||thicknessMm<=0||borderMm*2>=Math.min(widthMm,heightMm))throw new RangeError("A keret méretei vagy peremszélessége érvénytelen.");
 const iw=widthMm-2*borderMm,ih=heightMm-2*borderMm;
 const outer=contour(shape,widthMm,heightMm,cornerRadiusMm,segments);
 const inner=contour(shape,iw,ih,Math.max(0,cornerRadiusMm-borderMm),segments);
 if(outer.length!==inner.length)throw new Error("A keretkontúrok mintaszáma nem egyezik.");
 const n=outer.length,positions=new Float32Array(n*4*3),uvs=new Float32Array(n*4*2);
 for(let i=0;i<n;i++){
  const loops=[outer[i],inner[i],outer[i],inner[i]],zs=[baseZMm+thicknessMm,baseZMm+thicknessMm,baseZMm,baseZMm];
  for(let l=0;l<4;l++){const p=(l*n+i)*3;positions[p]=loops[l][0];positions[p+1]=loops[l][1];positions[p+2]=zs[l];const q=(l*n+i)*2;uvs[q]=i/n;uvs[q+1]=l%2;}
 }
 const indices=[],tri=(a,b,c)=>indices.push(a,b,c);
 const OT=0,IT=n,OB=2*n,IB=3*n;
 for(let i=0;i<n;i++){const j=(i+1)%n;
  // top annulus, bottom annulus
  tri(OT+i,OT+j,IT+i);tri(OT+j,IT+j,IT+i);
  tri(OB+i,IB+i,OB+j);tri(OB+j,IB+i,IB+j);
  // outer wall and inner wall
  tri(OT+i,OB+i,OT+j);tri(OT+j,OB+i,OB+j);
  tri(IT+i,IT+j,IB+i);tri(IT+j,IB+j,IB+i);
 }
 const mesh={positions,indices:Uint32Array.from(indices),uvs,shape,widthMm,heightMm,borderMm,thicknessMm,cornerRadiusMm,baseZMm};
 mesh.normals=computeVertexNormals(positions,mesh.indices);mesh.bounds=calculateBounds(positions);mesh.validation=validatePortraitMesh(mesh);
 if(!mesh.validation.valid)throw new Error("A keretháló nem zárt: "+mesh.validation.errors.join("; "));
 return mesh;
}
export function assessPortraitFrameFit({artWidthMm,artHeightMm,frameWidthMm,frameHeightMm,borderMm,clearanceMm=0,overlapMm=0}={}){
 for(const [k,v] of Object.entries({artWidthMm,artHeightMm,frameWidthMm,frameHeightMm,borderMm,clearanceMm,overlapMm}))finite(v,k);
 if([artWidthMm,artHeightMm,frameWidthMm,frameHeightMm,borderMm].some(v=>v<=0)||clearanceMm<0||overlapMm<0)throw new RangeError("Érvénytelen keretillesztési paraméter.");
 const innerWidth=frameWidthMm-2*borderMm,innerHeight=frameHeightMm-2*borderMm;
 const deltaW=innerWidth-artWidthMm,deltaH=innerHeight-artHeightMm;
 const required=clearanceMm-overlapMm;
 return {innerWidthMm:innerWidth,innerHeightMm:innerHeight,widthDeltaMm:deltaW,heightDeltaMm:deltaH,
  status:innerWidth<=0||innerHeight<=0?"invalid":deltaW<required||deltaH<required?"interference":deltaW>required*2+2||deltaH>required*2+2?"excessive-gap":"fit",
  clearanceMm,overlapMm};
}
