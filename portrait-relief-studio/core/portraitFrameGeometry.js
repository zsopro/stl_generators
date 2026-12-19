/**
 * M6 – parametrikus, zárt portrékeret-geometria.
 * A customContour XY pontokkal megadott, középre normalizált sokszög.
 */
import { computeVertexNormals, calculateBounds, validatePortraitMesh } from "./portraitReliefMeshBuilder.js";
const finite=(v,k)=>{if(!Number.isFinite(v))throw new TypeError(k+" csak véges szám lehet.");return v;};
function roundedRect(width,height,radius,segments=8){
 const r=Math.max(0,Math.min(radius,width/2,height/2)),corners=[
  [width/2-r,height/2-r,0],[-width/2+r,height/2-r,90],[-width/2+r,-height/2+r,180],[width/2-r,-height/2+r,270]
 ],pts=[];
 for(const [cx,cy,start] of corners)for(let i=0;i<segments;i++){const a=(start+i*90/segments)*Math.PI/180;pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}
 return pts;
}
function polygonArea(points){let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a[0]*b[1]-b[0]*a[1];}return area/2;}
function orientation(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function intersects(a,b,c,d){
 const o1=orientation(a,b,c),o2=orientation(a,b,d),o3=orientation(c,d,a),o4=orientation(c,d,b);
 return o1*o2<0&&o3*o4<0;
}
function normalizeCustom(points,width,height,scale=1){
 if(!Array.isArray(points)||points.length<3||points.length>512||points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))throw new TypeError("Az egyedi kontúr legalább 3, legfeljebb 512 véges XY pontból álljon.");
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
  const i2=(i+1)%points.length,j2=(j+1)%points.length;
  if(i===j||i2===j||j2===i)continue;
  if(intersects(points[i],points[i2],points[j],points[j2]))throw new TypeError("Az egyedi keretkontúr önmetsző.");
 }
 if(Math.abs(polygonArea(points))<1e-6)throw new TypeError("Az egyedi keretkontúr területe nulla.");
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 if(maxX-minX<=0||maxY-minY<=0)throw new TypeError("Az egyedi keretkontúr mérete hibás.");
 const cx=(minX+maxX)/2,cy=(minY+maxY)/2;
 return points.map(([x,y])=>[((x-cx)/(maxX-minX)*width)*scale,((y-cy)/(maxY-minY)*height)*scale]);
}
function contour(shape,width,height,radius,segments,customContour,scale=1){
 if(shape==="custom")return normalizeCustom(customContour,width,height,scale);
 if(shape==="oval"){const pts=[];for(let i=0;i<segments*4;i++){const a=i/(segments*4)*Math.PI*2;pts.push([width/2*Math.cos(a),height/2*Math.sin(a)]);}return pts;}
 if(shape==="rounded-rect")return roundedRect(width*scale,height*scale,radius*scale,segments);
 if(shape==="rect")return [[-width/2*scale,-height/2*scale],[width/2*scale,-height/2*scale],[width/2*scale,height/2*scale],[-width/2*scale,height/2*scale]];
 throw new TypeError("Nem támogatott keretforma: "+shape);
}
export function buildPortraitFrameMesh({shape="rounded-rect",widthMm=110,heightMm=140,borderMm=5,thicknessMm=3,cornerRadiusMm=8,baseZMm=0,segments=8,customContour=null}={}){
 [widthMm,heightMm,borderMm,thicknessMm,cornerRadiusMm,baseZMm].forEach((v,i)=>finite(v,["widthMm","heightMm","borderMm","thicknessMm","cornerRadiusMm","baseZMm"][i]));
 if(widthMm<=0||heightMm<=0||borderMm<=0||thicknessMm<=0||borderMm*2>=Math.min(widthMm,heightMm))throw new RangeError("A keret méretei vagy peremszélessége érvénytelen.");
 const iw=widthMm-2*borderMm,ih=heightMm-2*borderMm;
 const outer=contour(shape,widthMm,heightMm,cornerRadiusMm,segments,customContour,1);
 const inner=contour(shape,iw,ih,Math.max(0,cornerRadiusMm-borderMm),segments,customContour,shape==="custom"?Math.min(iw/widthMm,ih/heightMm):1);
 if(outer.length!==inner.length)throw new Error("A keretkontúrok mintaszáma nem egyezik.");
 if(polygonArea(outer)*polygonArea(inner)<=0)throw new Error("A keretkontúr iránya vagy területe hibás.");
 const n=outer.length,positions=new Float32Array(n*4*3),uvs=new Float32Array(n*4*2);
 for(let i=0;i<n;i++){
  const loops=[outer[i],inner[i],outer[i],inner[i]],zs=[baseZMm+thicknessMm,baseZMm+thicknessMm,baseZMm,baseZMm];
  for(let l=0;l<4;l++){const p=(l*n+i)*3;positions[p]=loops[l][0];positions[p+1]=loops[l][1];positions[p+2]=zs[l];const q=(l*n+i)*2;uvs[q]=i/n;uvs[q+1]=l%2;}
 }
 const indices=[],tri=(a,b,c)=>indices.push(a,b,c),OT=0,IT=n,OB=2*n,IB=3*n;
 for(let i=0;i<n;i++){const j=(i+1)%n;
  tri(OT+i,OT+j,IT+i);tri(OT+j,IT+j,IT+i);
  tri(OB+i,IB+i,OB+j);tri(OB+j,IB+i,IB+j);
  tri(OT+i,OB+i,OT+j);tri(OT+j,OB+i,OB+j);
  tri(IT+i,IT+j,IB+i);tri(IT+j,IB+j,IB+i);
 }
 const mesh={positions,indices:Uint32Array.from(indices),uvs,shape,widthMm,heightMm,borderMm,thicknessMm,cornerRadiusMm,baseZMm};
 mesh.normals=computeVertexNormals(positions,mesh.indices);mesh.bounds=calculateBounds(positions);mesh.validation=validatePortraitMesh(mesh);
 if(!mesh.validation.valid)throw new Error("A keretháló nem zárt: "+mesh.validation.errors.join("; "));
 return mesh;
}
export function buildPortraitFrameMeshes(options={}){
 const frameMesh=buildPortraitFrameMesh(options);
 const style=options.profileStyle||"none";
 if(style==="none")return {frameMesh,profileMesh:null,meshes:[frameMesh]};
 if(style!=="raised")throw new TypeError("Nem támogatott díszítőprofil: "+style);
 const profileWidthMm=finite(options.profileWidthMm??1.5,"profileWidthMm");
 const profileHeightMm=finite(options.profileHeightMm??0.8,"profileHeightMm");
 const insetMm=finite(options.profileInsetMm??0.5,"profileInsetMm");
 if(profileWidthMm<=0||profileHeightMm<=0||insetMm<0||frameMesh.widthMm-2*insetMm<=2*profileWidthMm||frameMesh.heightMm-2*insetMm<=2*profileWidthMm)throw new RangeError("A díszítőprofil méretei érvénytelenek.");
 const profileMesh=buildPortraitFrameMesh({...options,shape:options.shape||"rounded-rect",
  widthMm:frameMesh.widthMm-2*insetMm,heightMm:frameMesh.heightMm-2*insetMm,
  borderMm:profileWidthMm,thicknessMm:profileHeightMm,baseZMm:frameMesh.baseZMm+frameMesh.thicknessMm,
  profileStyle:"none"});
 return {frameMesh,profileMesh,meshes:[frameMesh,profileMesh]};
}
export function assessPortraitFrameFit({artWidthMm,artHeightMm,frameWidthMm,frameHeightMm,borderMm,clearanceMm=0,overlapMm=0,toleranceMm=.5}={}){
 for(const [k,v] of Object.entries({artWidthMm,artHeightMm,frameWidthMm,frameHeightMm,borderMm,clearanceMm,overlapMm,toleranceMm}))finite(v,k);
 if([artWidthMm,artHeightMm,frameWidthMm,frameHeightMm,borderMm].some(v=>v<=0)||clearanceMm<0||overlapMm<0||toleranceMm<0)throw new RangeError("Érvénytelen keretillesztési paraméter.");
 const innerWidth=frameWidthMm-2*borderMm,innerHeight=frameHeightMm-2*borderMm;
 const deltaW=innerWidth-artWidthMm,deltaH=innerHeight-artHeightMm,expected=clearanceMm-overlapMm;
 return {innerWidthMm:innerWidth,innerHeightMm:innerHeight,widthDeltaMm:deltaW,heightDeltaMm:deltaH,
  status:innerWidth<=0||innerHeight<=0?"invalid":deltaW<expected-toleranceMm||deltaH<expected-toleranceMm?"interference":
   deltaW>expected+toleranceMm||deltaH>expected+toleranceMm?"excessive-gap":"fit",
  clearanceMm,overlapMm,toleranceMm};
}
