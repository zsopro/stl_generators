/**
 * M13 – Solid sweep and loft mesh construction.
 * Cross-section topology is preserved between stations; earcut triangulates
 * end caps including holes. Every result is checked as a closed manifold mesh.
 */
import earcut from "../vendor/earcut.js";
import { validateClosedTriangleMesh } from "./geometryValidation.js";

const EPS=1e-9,clone=value=>JSON.parse(JSON.stringify(value));
const finite=(v,label)=>{if(!Number.isFinite(v))throw new TypeError(`M13: ${label} must be finite.`);return v;};
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>Math.hypot(...a),unit=(a,label)=>{const n=norm(a);if(n<EPS)throw new Error(`M13: ${label} is degenerate.`);return mul(a,1/n);};
function area(points){let value=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];value+=a[0]*b[1]-b[0]*a[1];}return value/2;}
function orient(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function onSegment(a,b,p){return Math.abs(orient(a,b,p))<EPS&&p[0]>=Math.min(a[0],b[0])-EPS&&p[0]<=Math.max(a[0],b[0])+EPS&&p[1]>=Math.min(a[1],b[1])-EPS&&p[1]<=Math.max(a[1],b[1])+EPS;}
function segmentsIntersect(a,b,c,d){
  const o1=orient(a,b,c),o2=orient(a,b,d),o3=orient(c,d,a),o4=orient(c,d,b);
  if(((o1>EPS&&o2< -EPS)||(o1< -EPS&&o2>EPS))&&((o3>EPS&&o4< -EPS)||(o3< -EPS&&o4>EPS)))return true;
  return onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b);
}
function ringSelfIntersects(points){
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
    if(j===i||j===(i+1)%points.length||i===(j+1)%points.length)continue;
    if(segmentsIntersect(points[i],points[(i+1)%points.length],points[j],points[(j+1)%points.length]))return true;
  }
  return false;
}
function ringsIntersect(a,b){
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)
    if(segmentsIntersect(a[i],a[(i+1)%a.length],b[j],b[(j+1)%b.length]))return true;
  return false;
}
function pointInRing(point,ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if(onSegment(a,b,point))return false;
    if((a[1]>point[1])!==(b[1]>point[1])&&point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
function simplifyRing(points){
  let result=points.slice(),changed=true;
  while(changed&&result.length>3){
    changed=false;
    for(let i=0;i<result.length;i++){
      const previous=result[(i+result.length-1)%result.length],current=result[i],next=result[(i+1)%result.length];
      const first=sub(current,previous),second=sub(next,current),scale=Math.max(1,norm(first)*norm(second));
      if(Math.abs(orient(previous,current,next))<=1e-10*scale&&dot([first[0],first[1]],[second[0],second[1]])>=-EPS){
        result.splice(i,1);changed=true;break;
      }
    }
  }
  return result;
}
function normalizeSection(section,label) {
  const rings=section?.rings;
  if(!Array.isArray(rings)||!rings.length)throw new TypeError(`M13: ${label} must contain rings.`);
  const outers=rings.filter(r=>r.role==="outer"),holes=rings.filter(r=>r.role==="hole");
  if(!outers.length||outers.length+holes.length!==rings.length)throw new Error("M13: every section requires at least one outer ring and zero or more assigned holes.");
  const outerIds=new Set(),normalized=[];
  for(let i=0;i<outers.length;i++){
    const ring=outers[i],id=String(ring.id??ring.ringId??`outer-${i+1}`);
    if(outerIds.has(id))throw new Error("M13: duplicate outer ring identifier.");
    outerIds.add(id);
    normalized.push({id,role:"outer",parentRingId:null,groupId:id,points:normalizeRingPoints(ring,i+1)});
  }
  for(let i=0;i<holes.length;i++){
    const ring=holes[i],parent=ring.parentRingId==null?(outers.length===1?normalized[0].id:null):String(ring.parentRingId);
    if(!parent||!outerIds.has(parent))throw new Error("M13: every hole must reference an existing outer ring through parentRingId.");
    normalized.push({id:String(ring.id??ring.ringId??`hole-${parent}-${i+1}`),role:"hole",parentRingId:parent,groupId:parent,points:normalizeRingPoints(ring,outers.length+i+1)});
  }
  const groups=normalized.filter(r=>r.role==="outer").map(outer=>({
    id:outer.id,ringIds:[outer.id,...normalized.filter(r=>r.role==="hole"&&r.parentRingId===outer.id).map(r=>r.id)]
  }));
  const allIds=new Set(normalized.map(r=>r.id));
  if(allIds.size!==normalized.length)throw new Error("M13: duplicate contour ring identifier.");
  const outerRings=normalized.filter(r=>r.role==="outer");
  for(let i=0;i<outerRings.length;i++)for(let j=0;j<i;j++){
    const a=outerRings[i].points,b=outerRings[j].points;
    if(ringsIntersect(a,b)||pointInRing(a[0],b)||pointInRing(b[0],a))
      throw new Error("M13: independent outer contours may not intersect or contain one another.");
  }
  for(const group of groups){
    const outer=normalized.find(r=>r.id===group.ringIds[0]).points;
    const groupHoles=group.ringIds.slice(1).map(id=>normalized.find(r=>r.id===id).points);
    for(const hole of groupHoles){
      if(ringsIntersect(outer,hole)||!pointInRing(hole[0],outer))throw new Error("M13: every hole must be strictly inside its parent outer contour.");
    }
    for(let i=0;i<groupHoles.length;i++)for(let j=0;j<i;j++)
      if(ringsIntersect(groupHoles[i],groupHoles[j])||pointInRing(groupHoles[i][0],groupHoles[j])||pointInRing(groupHoles[j][0],groupHoles[i]))
        throw new Error("M13: holes may not intersect or contain one another.");
  }
  const position=(section.position||[0,0,0]).map((v,i)=>finite(v,`${label} position ${i}`));
  if(position.length!==3)throw new TypeError("M13: section position must be XYZ.");
  const rotation=finite(section.rotationDeg??0,`${label} rotationDeg`);
  return {rings:normalized,groups,position,rotation};
}
function normalizeRingPoints(ring,index){
  if(!Array.isArray(ring.points)||ring.points.length<3)throw new Error(`M13: ring ${index} requires at least three points.`);
  let points=ring.points.map((p,i)=>Array.isArray(p)?[finite(p[0],`ring ${index} x`),finite(p[1],`ring ${index} y`)]:[finite(p.x,`ring ${index} x`),finite(p.y,`ring ${index} y`)]);
  if(points.length>3&&norm(sub(points[0],points.at(-1)))<EPS)points.pop();
  points=points.filter((point,i)=>norm(sub(point,points[(i+points.length-1)%points.length]))>=EPS);
  points=simplifyRing(points);
  if(new Set(points.map(p=>p.join(","))).size<3)throw new Error("M13: ring has fewer than three unique points.");
  if(ringSelfIntersects(points))throw new Error("M13: ring self-intersects.");
  const a=area(points);if(Math.abs(a)<EPS)throw new Error("M13: ring area must be non-zero.");
  const shouldPositive=ring.role==="outer";if((a>0)!==shouldPositive)points.reverse();
  return points;
}
function resample(points,count) {
  const lengths=points.map((p,i)=>norm(sub(points[(i+1)%points.length],p))),total=lengths.reduce((a,b)=>a+b,0);
  if(total<EPS)throw new Error("M13: zero perimeter ring.");
  const output=[];let edge=0,edgeStart=0;
  for(let k=0;k<count;k++){
    const target=total*k/count;
    while(edge<lengths.length-1&&edgeStart+lengths[edge]<target){edgeStart+=lengths[edge];edge++;}
    const t=(target-edgeStart)/lengths[edge],a=points[edge],b=points[(edge+1)%points.length];
    output.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
  }
  return output;
}
function matchSections(sections) {
  const normalized=sections.map((s,i)=>normalizeSection(s,`section ${i+1}`));
  const reference=normalized[0].rings.map(r=>({id:r.id,role:r.role,parentRingId:r.parentRingId}));
  for(const section of normalized){
    const map=new Map(section.rings.map(r=>[r.id,r]));
    if(map.size!==reference.length||reference.some(r=>!map.has(r.id)))throw new Error("M13: every station must contain the same number of contours and stable contour identifiers.");
    for(const expected of reference){const actual=map.get(expected.id);if(actual.role!==expected.role||actual.parentRingId!==expected.parentRingId)throw new Error("M13: contour roles and parent-ring assignments must match at every station.");}
    section.rings=reference.map(r=>map.get(r.id));
    section.groups=normalized[0].groups.map(group=>({id:group.id,ringIds:group.ringIds.slice()}));
  }
  const counts=reference.map(r=>Math.max(...normalized.map(s=>s.rings.find(item=>item.id===r.id).points.length)));
  if(counts.some(n=>n>2048))throw new RangeError("M13: contour resampling is limited to 2048 points per ring.");
  return normalized.map(section=>({...section,rings:section.rings.map((ring,r)=>({...ring,points:resample(ring.points,counts[r])}))}));
}
function capTriangles(rings,ringOffsets,reverse=false) {
  const flat=[],holeIndices=[],points=[];
  if(!Array.isArray(ringOffsets)||ringOffsets.length!==rings.length)throw new TypeError("M13: every cap ring requires its own global vertex offset.");
  for(const [i,ring] of rings.entries()){
    if(i>0)holeIndices.push(points.length);
    const ringPoints=Array.isArray(ring)?ring:ring.points;
    if(!Array.isArray(ringPoints))throw new TypeError("M13: cap ring points are required.");
    for(const point of ringPoints){flat.push(point[0],point[1]);points.push(point);}
  }
  const ringStarts=[];let cursor=0;
  for(const ring of rings){ringStarts.push(cursor);cursor+=(Array.isArray(ring)?ring:ring.points).length;}
  const locate=index=>{for(let i=0;i<ringStarts.length;i++){const count=(Array.isArray(rings[i])?rings[i]:rings[i].points).length;if(index<ringStarts[i]+count)return ringOffsets[i]+index-ringStarts[i];}throw new RangeError("M13: cap triangulator returned an out-of-range vertex.");};
  const triangles=earcut(flat,holeIndices,2),result=[];
  for(let i=0;i<triangles.length;i+=3){
    let a=triangles[i],b=triangles[i+1],c=triangles[i+2];
    const p=points[a],q=points[b],r=points[c],sign=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
    if((sign>0)===reverse)[b,c]=[c,b];
    result.push(locate(a),locate(b),locate(c));
  }
  return result;
}
function buildSolid(layers,metadata={}) {
  const ringCount=layers[0].rings.length,counts=layers[0].rings.map(r=>r.points.length),positions=[];
  for(const layer of layers)for(let r=0;r<ringCount;r++)for(const point of layer.rings[r].points)positions.push(...point);
  const indices=[],layerSize=counts.reduce((a,b)=>a+b,0);
  for(let layer=0;layer<layers.length-1;layer++){
    for(let r=0;r<ringCount;r++){
      const start=counts.slice(0,r).reduce((a,b)=>a+b,0),count=counts[r];
      for(let i=0;i<count;i++){
        const a=layer*layerSize+start+i,b=layer*layerSize+(start+(i+1)%count),c=b+layerSize,d=a+layerSize;
        indices.push(a,b,c,a,c,d);
      }
    }
  }
  const groups=layers[0].groups||[{ringIds:layers[0].rings.map((_,i)=>String(i))}];
  const ringIndex=new Map(layers[0].rings.map((ring,index)=>[ring.id??String(index),index]));
  for(const [layerIndex,reverse] of [[0,true],[layers.length-1,false]]){
    const base=layerIndex*layerSize;
    for(const group of groups){
      const ringIndices=group.ringIds.map(id=>ringIndex.get(id));
      if(ringIndices.some(index=>index===undefined))throw new Error("M13: cap group references a missing ring.");
      const capRings=ringIndices.map(index=>layers[layerIndex].rings[index]);
      const offsets=ringIndices.map(index=>base+counts.slice(0,index).reduce((a,b)=>a+b,0));
      indices.push(...capTriangles(capRings,offsets,reverse));
    }
  }
  const geometry={positions,indices};
  const validation=validateClosedTriangleMesh(geometry);
  return {...geometry,validation,triangleCount:validation.triangleCount,volumeMm3:validation.volumeMm3,...metadata};
}
function transformSectionPoint(point,section) {
  const a=section.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return [section.position[0]+point[0]*c-point[1]*s,section.position[1]+point[0]*s+point[1]*c,section.position[2]];
}
export function buildLoftMesh(sourceSections) {
  if(!Array.isArray(sourceSections)||sourceSections.length<2)throw new Error("M13: loft requires at least two profile sections.");
  const sections=matchSections(sourceSections);
  for(let i=1;i<sections.length;i++)if(norm(sub(sections[i].position,sections[i-1].position))<EPS&&sections[i].rotation===sections[i-1].rotation)
    throw new Error("M13: consecutive loft stations must differ in position or rotation.");
  const layers=sections.map(section=>({rings:section.rings.map(ring=>({...ring,points:ring.points.map(point=>transformSectionPoint(point,section))})),groups:section.groups}));
  return buildSolid(layers,{operation:"loft",stationCount:sections.length});
}
function rotateAround(vector,axis,angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return add(add(mul(vector,c),mul(cross(axis,vector),s)),mul(axis,dot(axis,vector)*(1-c)));
}
function clamp01(value){return Math.max(0,Math.min(1,value));}
function segmentDistanceSquared3D(p1,q1,p2,q2){
  const d1=sub(q1,p1),d2=sub(q2,p2),r=sub(p1,p2);
  const a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,r);
  let s=0,t=0;
  const squaredEpsilon=EPS*EPS;
  if(a<=squaredEpsilon&&e<=squaredEpsilon)return dot(r,r);
  if(a<=squaredEpsilon)t=clamp01(f/e);
  else{
    const c=dot(d1,r);
    if(e<=squaredEpsilon)s=clamp01(-c/a);
    else{
      const b=dot(d1,d2),denominator=a*e-b*b;
      s=denominator>Number.EPSILON*a*e?clamp01((b*f-c*e)/denominator):0;
      t=(b*s+f)/e;
      if(t<0){t=0;s=clamp01(-c/a);}
      else if(t>1){t=1;s=clamp01((b-c)/a);}
    }
  }
  const separation=add(r,sub(mul(d1,s),mul(d2,t)));
  return dot(separation,separation);
}
function assertSimpleSweepPath(path){
  for(let i=0;i<path.length-1;i++)for(let j=i+2;j<path.length-1;j++){
    const firstLength=norm(sub(path[i+1],path[i])),secondLength=norm(sub(path[j+1],path[j]));
    const tolerance=EPS*Math.max(1,firstLength,secondLength);
    if(segmentDistanceSquared3D(path[i],path[i+1],path[j],path[j+1])<=tolerance*tolerance)
      throw new Error("M13: sweep path self-intersects or touches a non-adjacent segment.");
  }
}
function pathFrames(path) {
  const tangents=path.map((point,i)=>{
    const direction=i===0?sub(path[1],point):i===path.length-1?sub(point,path[i-1]):add(unit(sub(point,path[i-1]),"path segment"),unit(sub(path[i+1],point),"path segment"));
    return unit(direction,"path tangent");
  });
  const reference=[1,0,0].map((v,i)=>v),axis=Math.abs(dot(tangents[0],reference))>.9?[0,1,0]:reference;
  let normal=unit(cross(tangents[0],axis),"initial sweep frame"),binormal=unit(cross(tangents[0],normal),"initial sweep frame");
  const frames=[{normal,binormal,tangent:tangents[0]}];
  for(let i=1;i<path.length;i++){
    const previous=tangents[i-1],next=tangents[i],rotationAxis=cross(previous,next),sine=norm(rotationAxis),cosine=Math.max(-1,Math.min(1,dot(previous,next)));
    if(sine<EPS&&cosine<0)throw new Error("M13: a 180-degree path reversal is not supported.");
    if(sine>=EPS){const axisNow=mul(rotationAxis,1/sine),angle=Math.atan2(sine,cosine);normal=unit(rotateAround(normal,axisNow,angle),"transported sweep frame");}
    binormal=unit(cross(next,normal),"transported sweep frame");normal=unit(cross(binormal,next),"transported sweep frame");
    frames.push({normal,binormal,tangent:next});
  }
  return frames;
}
export function buildSweepMesh(sourceProfile,pathPoints) {
  if(!Array.isArray(pathPoints)||pathPoints.length<2)throw new Error("M13: sweep requires at least two path points.");
  const path=pathPoints.map((point,i)=>{
    if(!Array.isArray(point)||point.length!==3)throw new TypeError(`M13: path point ${i+1} must be XYZ.`);
    return point.map((v,j)=>finite(v,`path ${i+1} coordinate ${j}`));
  });
  for(let i=1;i<path.length;i++)if(norm(sub(path[i],path[i-1]))<EPS)throw new Error("M13: path contains a zero-length segment.");
  assertSimpleSweepPath(path);
  const section=matchSections([sourceProfile,sourceProfile])[0],frames=pathFrames(path);
  const layers=path.map((origin,i)=>({rings:section.rings.map(ring=>({...ring,points:ring.points.map(([x,y])=>add(origin,add(mul(frames[i].normal,x),mul(frames[i].binormal,y))))})),groups:section.groups}));
  return buildSolid(layers,{operation:"sweep",pathPointCount:path.length});
}
