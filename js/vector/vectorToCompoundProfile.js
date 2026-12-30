/**
 * M10 – Convert supported closed Vector Document objects into validated
 * compoundPath profiles. Geometry remains in millimetres and source objects
 * are never mutated.
 */
import { flattenCubicBezier } from "./geometry.js";
import { validateCompoundPath } from "./compoundPathValidator.js";

const finite=(v,label)=>{if(!Number.isFinite(v))throw new TypeError("M10: "+label+" must be finite.");return v;};
function profileBounds(rings){
 const points=rings.flatMap(ring=>ring.points||[]);
 if(!points.length)throw new Error("M10: üres profil nem alakítható át.");
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 const minX=Math.min(...xs),minY=Math.min(...ys),maxX=Math.max(...xs),maxY=Math.max(...ys);
 return {x:minX,y:minY,w:maxX-minX,h:maxY-minY,rotation:0,closed:true};
}
const rotate=(points,angle,cx,cy)=>{
 const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return points.map(p=>{const x=p.x-cx,y=p.y-cy;return{x:cx+x*c-y*s,y:cy+x*s+y*c};});
};
function bezierPoints(object,tolerance){
 const source=object.points||[];if(source.length<3||!object.closed)throw new Error("M10: a Bézier-profilnak zártnak és legalább három pontúnak kell lennie.");
 const out=[];
 for(let i=0;i<source.length;i++){
  const a=source[i],b=source[(i+1)%source.length];
  const segment=a.out||b.in?flattenCubicBezier(a,a.out||a,b.in||b,b,{linear:tolerance}):[a,b];
  out.push(...segment.slice(0,-1).map(p=>({x:p.x,y:p.y})));
 }
 return out;
}
function roundedRectPoints(o){
 const r=Math.max(0,Math.min(Number(o.cornerRadius)||0,o.w/2,o.h/2));
 if(!r)return [{x:o.x,y:o.y},{x:o.x+o.w,y:o.y},{x:o.x+o.w,y:o.y+o.h},{x:o.x,y:o.y+o.h}];
 const points=[],corners=[
  [o.x+o.w-r,o.y+r,-90],[o.x+o.w-r,o.y+o.h-r,0],
  [o.x+r,o.y+o.h-r,90],[o.x+r,o.y+r,180]
 ];
 for(const [cx,cy,start] of corners)for(let i=0;i<=8;i++){const a=(start+i*90/8)*Math.PI/180;points.push({x:cx+Math.cos(a)*r,y:cy+Math.sin(a)*r});}
 return points;
}
function pointsFor(object,{ellipseSegments,tolerance}){
 const {x=0,y=0,w=0,h=0}=object;
 if(object.type==="compoundPath")return null;
 if(["rect","roundedRect"].includes(object.type)){
  if(!(w>0&&h>0))throw new Error("M10: a téglalap szélessége és magassága legyen pozitív.");
  return object.type==="rect"?[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]:roundedRectPoints(object);
 }
 if(object.type==="ellipse"){
  if(!(w>0&&h>0))throw new Error("M10: az ellipszis mérete legyen pozitív.");
  return Array.from({length:ellipseSegments},(_,i)=>({x:x+w/2+Math.cos(i*2*Math.PI/ellipseSegments)*w/2,y:y+h/2+Math.sin(i*2*Math.PI/ellipseSegments)*h/2}));
 }
 if(object.type==="polygon"||object.type==="star"){
  if(!object.closed||!Array.isArray(object.points)||object.points.length<3)throw new Error("M10: a sokszögprofil legyen zárt és legalább három pontú.");
  return object.points.map(p=>({x:finite(p.x,"x"),y:finite(p.y,"y")}));
 }
 if(object.type==="polyline"||object.type==="bezier"){
  if(!object.closed)throw new Error("M10: nyitott vonal nem alakítható zárt 3D profillá.");
  if(object.type==="bezier")return bezierPoints(object,tolerance);
  if(!Array.isArray(object.points)||object.points.length<3)throw new Error("M10: a zárt törtvonal legalább három pontot igényel.");
  return object.points.map(p=>({x:finite(p.x,"x"),y:finite(p.y,"y")}));
 }
 throw new Error("M10: nem támogatott vektorobjektum-típus: "+object.type);
}
export function convertVectorObjectsToCompoundProfiles(document,{objectIds=null,ellipseSegments=64,curveTolerance=.25}={}){
 if(!document||document.version!==9||!Array.isArray(document.objects))throw new TypeError("M10: Vector Document v9 szükséges.");
 if(!Number.isInteger(ellipseSegments)||ellipseSegments<12||ellipseSegments>512)throw new RangeError("M10: az ellipszis szegmensszáma 12–512 közötti egész legyen.");
 if(!Number.isFinite(curveTolerance)||curveTolerance<=0||curveTolerance>10)throw new RangeError("M10: a görbetolerancia 0 és 10 mm közötti pozitív érték legyen.");
 const requested=objectIds==null?null:new Set(Array.isArray(objectIds)?objectIds:[objectIds]);
 const source=document.objects.filter(o=>!requested||requested.has(o.id));
 if(requested&&source.length!==requested.size)throw new Error("M10: a kijelölt vektorobjektumok egy része nem található.");
 if(!source.length)throw new Error("M10: nincs kijelölt vektorobjektum.");
 const objects=source.map(object=>{
  if(object.type==="compoundPath"){
   const report=validateCompoundPath(object);if(!report.valid)throw new Error("M10: hibás compoundPath "+object.id+": "+report.errors.join(" "));
   const copy=JSON.parse(JSON.stringify(object));
   Object.assign(copy,profileBounds(copy.rings));
   return copy;
  }
  let points=pointsFor(object,{ellipseSegments,tolerance:curveTolerance});
  const cx=object.x+(object.w||0)/2,cy=object.y+(object.h||0)/2;
  if(object.rotation)points=rotate(points,finite(object.rotation,"rotation"),cx,cy);
  const rings=[{id:String(object.id)+"-outer",role:"outer",parentRingId:null,points}];
  const compound={id:object.id,type:"compoundPath",name:object.name??object.id,layerId:object.layerId??null,groupId:object.groupId??null,visible:object.visible??true,locked:object.locked??false,...profileBounds(rings),rings,analysisSource:object.analysisSource??null,sourceType:object.type};
  const report=validateCompoundPath(compound);if(!report.valid)throw new Error("M10: a(z) "+object.id+" profil nem érvényes: "+report.errors.join(" "));
  return compound;
 });
 return {schemaVersion:1,sourceDocumentVersion:document.version,sourceObjectIds:objects.map(o=>o.id),
  document:{...JSON.parse(JSON.stringify(document)),objects}};
}
