/** SVG filled-contour extrusion into a watertight, material-colored Generic Asset.
 * Curves are flattened with a bounded tolerance; strokes, gradients, filters and raster images are not extruded.
 */
import earcut from "./vendor/earcut.js";
import {parseSvgToVectorObjects} from "./vector/svgImport.js";
import {flattenCubicBezier} from "./vector/geometry.js";
import {createGenericAsset} from "./genericAssetCore.js";
import {validateClosedTriangleMesh} from "./parametric3d/geometryValidation.js";
const finite=Number.isFinite;
function flattenRing(points,tolerance){
 const out=[];
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],p0={x:a.x,y:a.y},p3={x:b.x,y:b.y};
  if(a.out||b.in){const segment=flattenCubicBezier(p0,a.out||p0,b.in||p3,p3,{linear:tolerance});out.push(...segment.slice(0,-1));}
  else out.push(p0);
 }
 const clean=[];
 for(const p of out)if(finite(p.x)&&finite(p.y)&&(!clean.length||Math.hypot(p.x-clean.at(-1).x,p.y-clean.at(-1).y)>1e-8))clean.push(p);
 if(clean.length>2&&Math.hypot(clean[0].x-clean.at(-1).x,clean[0].y-clean.at(-1).y)<1e-8)clean.pop();
 if(clean.length<3)throw new Error("SVG extrusion contour needs at least three distinct points.");
 if(clean.length>100000)throw new RangeError("SVG extrusion contour exceeds the 100,000-point safety limit.");
 return clean;
}
function color(value){
 const raw=String(value||"#B8C0CC");
 const short=raw.match(/^#([0-9a-f]{3})$/i);
 if(short)return "#"+short[1].split("").map(x=>x+x).join("").toUpperCase();
 const full=raw.match(/^#([0-9a-f]{6})$/i);
 return full?"#"+full[1].toUpperCase():"#B8C0CC";
}
/**
 * Egyenesbe eső (kollineáris) közbenső pontok elhagyása. Az earcut a nulla
 * területű füleket kihagyhatja, ezért a fedőlap és az oldalfal kontúrja
 * eltérhetne; az egységes, tisztított kontúr garantálja a zárt hálót.
 */
function removeCollinear(points,epsilon=1e-9){
 if(points.length<4)return points;
 const kept=[];
 for(let i=0;i<points.length;i++){
  const previous=kept.length?kept[kept.length-1]:points[(i-1+points.length)%points.length];
  const current=points[i],next=points[(i+1)%points.length];
  const ux=current.x-previous.x,uy=current.y-previous.y,vx=next.x-current.x,vy=next.y-current.y;
  const cross=Math.abs(ux*vy-uy*vx),scale=Math.max(1,Math.hypot(ux,uy)*Math.hypot(vx,vy));
  if(cross>epsilon*scale)kept.push(current);
 }
 return kept.length>=3?kept:points;
}
function signedArea(ring){
 let total=0;
 for(let i=0;i<ring.length;i++){const p=ring[i],q=ring[(i+1)%ring.length];total+=p.x*q.y-q.x*p.y;}
 return total/2;
}
function appendSolid(meshes,contours,{id,name,thicknessMm,colorHex}){
 // A bemeneti kontúrok körüljárása tetszőleges lehet (SVG nonzero/evenodd,
 // képelemző kontúrkövetés), ezért itt normalizáljuk: a külső kontúr CCW,
 // a lyukak CW irányúak lesznek. Így a fedőlapok és az oldalfalak egységes
 // képlettel, kifelé néző normálokkal készülnek.
 const rings=contours.map((ring,index)=>{
  const points=removeCollinear(flattenRing(ring.points,ring.tolerance??.15));
  const area=signedArea(points);
  if(!finite(area)||Math.abs(area)<=1e-12)throw new Error("SVG extrusion contour has zero area after flattening.");
  const wantNegative=contours[index]?.role==="hole";
  return (area<0)===wantNegative?points:points.slice().reverse();
 });
 if(rings.reduce((sum,ring)=>sum+ring.length,0)>200000)throw new RangeError("Flattened SVG extrusion exceeds the 200,000-point safety limit.");
 const outerRings=contours.map((ring,index)=>({ring,index})).filter(item=>item.ring.role!=="hole");
 if(outerRings.length!==1)throw new Error("Each SVG extrusion solid must contain exactly one outer contour.");
 const outerIndex=outerRings[0].index;
 const ordered=[outerIndex,...contours.map((_,i)=>i).filter(i=>i!==outerIndex)];
 const flat=[],holes=[];
 ordered.forEach((index,order)=>{if(order>0)holes.push(flat.length/2);for(const p of rings[index])flat.push(p.x,p.y);});
 const triangles=earcut(flat,holes,2);
 if(!triangles.length)throw new Error("SVG contour triangulation produced no faces.");
 const count=flat.length/2,positions=[],indices=[],triangleMaterials=[];
 for(let i=0;i<count;i++)positions.push(flat[i*2],flat[i*2+1],thicknessMm);
 for(let i=0;i<count;i++)positions.push(flat[i*2],flat[i*2+1],0);
 for(let i=0;i<triangles.length;i+=3){
  const a=triangles[i],b=triangles[i+1],c=triangles[i+2];
  indices.push(a,b,c,count+c,count+b,count+a);triangleMaterials.push(0,0);
 }
 let offset=0;
 for(let orderedIndex=0;orderedIndex<ordered.length;orderedIndex++){
  const ring=rings[ordered[orderedIndex]];
  for(let i=0;i<ring.length;i++){
   // A normalizált körüljárás miatt a külső és a lyukkontúr fala azonos
   // képlettel kap kifelé (a lyuknál az üreg felé) néző háromszögeket.
   const a=offset+i,b=offset+(i+1)%ring.length;
   indices.push(a,count+a,b,b,count+a,count+b);
   triangleMaterials.push(0,0);
  }
  offset+=ring.length;
 }
 meshes.push({id,name,positions,indices,materials:[{name,color:color(colorHex)}],triangleMaterials,metadata:{generator:"svg-contour-extrusion-v1",contourCount:contours.length,curveToleranceMm:.15}});
}
export function buildSvgContourExtrusionAsset(contours,{id="svg-extrusion",name="SVG contour extrusion",thicknessMm=2,colorHex="#B8C0CC"}={}){
 if(!Array.isArray(contours)||!contours.length||contours.length>1000)throw new TypeError("SVG extrusion requires 1..1000 contour groups.");
 const inputPointCount=contours.reduce((sum,group)=>sum+(group.rings||[]).reduce((ringSum,ring)=>ringSum+(ring.points?.length||0),0),0);
 if(inputPointCount>200000)throw new RangeError("SVG extrusion input exceeds the 200,000-point safety limit.");
 if(!finite(thicknessMm)||thicknessMm<=0||thicknessMm>100)throw new RangeError("Extrusion thickness must be in (0,100] mm.");
 const meshes=[];
 contours.forEach((group,index)=>{
  if(!Array.isArray(group.rings)||!group.rings.length)throw new TypeError("Each extrusion group needs rings.");
  appendSolid(meshes,group.rings,{id:"svg-solid-"+(index+1),name:group.name||("SVG solid "+(index+1)),thicknessMm,colorHex:group.color||colorHex});
 });
 const validations=meshes.map(mesh=>validateClosedTriangleMesh(mesh));
 const asset=createGenericAsset({id,name,source:{type:"svg-contour-extrusion",version:1},unit:"mm",meshes,
  metadata:{generator:"svg-contour-extrusion-v1",thicknessMm,colorHex:color(colorHex),solidCount:meshes.length,curveFlatteningToleranceMm:.15,meshValidation:validations}});
 return Object.freeze({asset,report:Object.freeze({status:"pass",solidCount:meshes.length,meshCount:meshes.length,vertexCount:meshes.reduce((n,m)=>n+m.positions.length/3,0),triangleCount:meshes.reduce((n,m)=>n+m.indices.length/3,0),thicknessMm,meshValidation:validations})});
}
export function buildSvgExtrusionAsset(svgText,{thicknessMm=2,id="svg-extrusion",name="SVG contour extrusion",curveToleranceMm=.15,maxBytes=5*1024*1024}={}){
 if(typeof svgText!=="string"||!svgText.trim()||svgText.length>maxBytes)throw new TypeError("SVG extrusion source must be non-empty and within the configured size limit.");
 if(!finite(curveToleranceMm)||curveToleranceMm<.01||curveToleranceMm>2)throw new RangeError("SVG curve tolerance must be between 0.01 and 2 mm.");
 if(/<!DOCTYPE|<!ENTITY|<\s*(script|foreignObject|iframe|object|embed|image)\b|\son[a-z]+\s*=|(?:href|xlink:href)\s*=\s*["'](?!#)/i.test(svgText))throw new Error("SVG extrusion rejected active content or external resources.");
 if(/url\s*\(|@import|javascript:/i.test(svgText))throw new Error("SVG extrusion does not accept external paint resources.");
 const parsed=parseSvgToVectorObjects(svgText,{layerId:"svg-extrusion"});
 if(parsed.objects.length>5000)throw new RangeError("SVG extrusion contains too many vector objects.");
 const groups=[];
 for(const object of parsed.objects){
  if(object.fill==="none"||object.opacity===0||object.fillOpacity===0)continue;
  if(object.type==="compoundPath"){
   const outers=object.rings.filter(r=>r.role==="outer");
   for(const outer of outers){
    const rings=[outer,...object.rings.filter(r=>r.role==="hole"&&r.parentRingId===outer.id).map(r=>({...r,role:"hole",tolerance:curveToleranceMm}))];
    groups.push({name:object.id||"SVG path",color:object.fill,rings:rings.map(r=>({...r,tolerance:curveToleranceMm}))});
   }
  }else if((object.type==="polygon"||object.type==="bezier")&&object.closed&&object.points?.length>=3){
   groups.push({name:object.id||"SVG contour",color:object.fill,rings:[{role:"outer",points:object.points,tolerance:curveToleranceMm}]});
  }else if(object.type==="polyline"&&object.closed&&object.points?.length>=3){
   groups.push({name:object.id||"SVG contour",color:object.fill,rings:[{role:"outer",points:object.points,tolerance:curveToleranceMm}]});
  }
 }
 if(!groups.length)throw new Error("SVG contains no filled, closed contours supported for extrusion.");
 return buildSvgContourExtrusionAsset(groups,{id,name,thicknessMm,colorHex:"#B8C0CC"});
}
