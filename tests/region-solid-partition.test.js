import test from "node:test";
import assert from "node:assert/strict";
import {partitionMeshIntoSolids} from "../js/regionSolidPartition.js";
import {triangulateRings} from "../js/meshLoopCaps.js";
import {validateClosedTriangleMesh} from "../js/parametric3d/geometryValidation.js";
import {findFocusedIntersections} from "../quality_assessment_engine/adapters/meshSelfIntersectionAdapter.js";
import {createGenericAssetFromMesh} from "../js/genericAssetCore.js";
import * as core from "../model-splitting-studio/core/modelSplittingCore.js";

/** Rácsra osztott 10 mm-es kocka; a paint(centroid,normál) adja az anyagindexet. */
function box(n,paint,size=10){
 const positions=[],indices=[],mats=[];
 for(let axis=0;axis<3;axis++)for(const side of [0,1]){
  const u=(axis+1)%3,v=(axis+2)%3,at=(i,j)=>{const p=[0,0,0];p[axis]=side*size;p[u]=i*size/n;p[v]=j*size/n;return p;};
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
   const q=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)];
   for(const t of [[0,1,2],[0,2,3]]){const tri=(side?t:[t[0],t[2],t[1]]).map(k=>q[k]);
    for(const p of tri){indices.push(positions.length/3);positions.push(...p);}
    const c=[0,1,2].map(k=>(q[0][k]+q[2][k])/2);mats.push(paint(c,axis,side));}
  }}
 return {id:"box",positions,indices,triangleMaterials:mats,materials:["#ff0000","#0000ff","#00ff00","#ffffff"].map((color,i)=>({name:"m"+i,color}))};
}
function sphere(paint,r=10,rings=16,segs=24){
 const pt=(i,j)=>{const a=Math.PI*i/rings,b=2*Math.PI*(j%segs)/segs;return i===0?[0,0,r]:i===rings?[0,0,-r]:[r*Math.sin(a)*Math.cos(b),r*Math.sin(a)*Math.sin(b),r*Math.cos(a)];};
 const positions=[],indices=[],mats=[];
 const add=(...t)=>{const c=[0,1,2].map(k=>t.reduce((s,p)=>s+p[k],0)/3);for(const p of t){indices.push(positions.length/3);positions.push(...p);}mats.push(paint(c));};
 for(let i=0;i<rings;i++)for(let j=0;j<segs;j++){const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);if(i<rings-1)add(a,b,c);if(i>0)add(a,c,d);}
 return {id:"sphere",positions,indices,triangleMaterials:mats,materials:["#ff0000","#0000ff","#00ff00"].map((color,i)=>({name:"m"+i,color}))};
}
const split=(mesh,options)=>partitionMeshIntoSolids(mesh,core.segmentByMaterial(mesh),options);
const near=(a,b,e=1e-3)=>assert.ok(Math.abs(a-b)<=e,a+" != "+b);
function verify(result){
 for(const p of result.parts)assert.equal(validateClosedTriangleMesh(p).valid,true);
 near(result.parts.reduce((s,p)=>s+p.volumeMm3,0),result.sourceVolumeMm3,result.sourceVolumeMm3*1e-5);
}

test("two-color cube is cut through and both halves keep every subdivided border vertex",()=>{
 const r=split(box(4,c=>c[2]>5?1:0));verify(r);
 assert.equal(r.strategy,"cut");assert.deepEqual(r.parts.map(p=>Math.round(p.volumeMm3)),[500,500]);
});
test("stripe around a body gets a separate cut surface at each of its two borders",()=>{
 const r=split(box(5,c=>c[0]>4&&c[0]<8?1:0));verify(r);
 assert.equal(r.parts.length,3);assert.deepEqual(r.parts.map(p=>Math.round(p.volumeMm3)).sort((a,b)=>a-b),[200,400,400]);
});
test("flat logo has no volume of its own, so auto mode makes an inlay with exact depth",()=>{
 const mesh=box(5,(c,a,s)=>a===2&&s===1&&c[0]>2&&c[0]<8&&c[1]>2&&c[1]<8?1:0);
 const r=split(mesh,{inlayDepthMm:1.5});verify(r);assert.equal(r.strategy,"inlay");
 near(r.parts.find(p=>p.region.material===1).volumeMm3,36*1.5);
 assert.throws(()=>split(mesh,{strategy:"cut"}));
});
test("small patch on a curved surface becomes an inlay instead of a paper-thin lens",()=>{
 const r=split(sphere(c=>c[2]>9.3?1:0),{inlayDepthMm:1});verify(r);
 assert.equal(r.strategy,"inlay");
});
test("three colors meeting at one point are partitioned with shared walls",()=>{
 const r=split(sphere(c=>{const a=Math.atan2(c[1],c[0]);return a<-2.09?0:a<0?1:a<2.09?2:0;}),{inlayDepthMm:2});
 verify(r);assert.equal(r.strategy,"inlay");assert.equal(r.parts.length,3);
});
test("ring inlay keeps the island inside it as part of the base",()=>{
 const mesh=box(5,(c,a,s)=>a===2&&s===1&&Math.max(Math.abs(c[0]-5),Math.abs(c[1]-5))>1&&Math.max(Math.abs(c[0]-5),Math.abs(c[1]-5))<4?1:0);
 const r=split(mesh,{inlayDepthMm:1});verify(r);
 near(r.parts.find(p=>p.region.material===1).volumeMm3,32);
});
test("cut through a tube uses an annular surface and leaves the bore open",()=>{
 const n=12,positions=[],indices=[],mats=[];
 const p=(r,j,z)=>[r*Math.cos(2*Math.PI*(j%n)/n),r*Math.sin(2*Math.PI*(j%n)/n),z];
 const quad=(m,...q)=>{for(const t of [[0,1,2],[0,2,3]]){for(const k of t){indices.push(positions.length/3);positions.push(...q[k]);}mats.push(m);}};
 for(let j=0;j<n;j++){for(const z of [0,5]){const m=z?1:0;quad(m,p(6,j,z),p(6,j+1,z),p(6,j+1,z+5),p(6,j,z+5));quad(m,p(3,j+1,z),p(3,j,z),p(3,j,z+5),p(3,j+1,z+5));}
  quad(0,p(3,j,0),p(3,j+1,0),p(6,j+1,0),p(6,j,0));quad(1,p(6,j,10),p(6,j+1,10),p(3,j+1,10),p(3,j,10));}
 const r=split({positions,indices,triangleMaterials:mats},{strategy:"cut"});verify(r);
 near(r.parts[0].volumeMm3,r.parts[1].volumeMm3);
});
test("hollow body: inlay works inside the wall and is blocked when deeper than the wall",()=>{
 const paint=(c,a,s)=>a===2&&s===1&&c[0]>2&&c[0]<8&&c[1]>2&&c[1]<8?1:0,outer=box(5,paint),inner=box(5,()=>0,6),base=outer.positions.length/3;
 for(let i=0;i<inner.indices.length;i+=3)outer.indices.push(base+inner.indices[i],base+inner.indices[i+2],base+inner.indices[i+1]);
 outer.positions.push(...inner.positions.map(v=>v+2.05));outer.triangleMaterials.push(...inner.triangleMaterials);
 const r=split(outer,{inlayDepthMm:1});verify(r);assert.equal(r.parts.length,2);assert.equal(r.warnings.length,1);
 assert.throws(()=>split(outer,{inlayDepthMm:3}),/metszi/);
});
test("excessive depth, open source and overlapping regions are rejected",()=>{
 assert.throws(()=>split(sphere(c=>c[2]>5?1:0),{strategy:"inlay",inlayDepthMm:15}));
 const open=box(2,c=>c[2]>5?1:0);open.indices=open.indices.slice(3);open.triangleMaterials=open.triangleMaterials.slice(1);
 assert.throws(()=>split(open),/nem zárt térfogati test/);
 assert.throws(()=>partitionMeshIntoSolids(box(1,()=>0),[{id:"a",faces:[0]},{id:"b",faces:[0]}]),/több régióhoz/);
});
test("uncovered faces form a remainder body",()=>{
 const mesh=box(4,c=>c[2]>5?1:0),r=partitionMeshIntoSolids(mesh,[core.segmentByMaterial(mesh)[0]]);
 verify(r);assert.equal(r.parts[1].region.id,"region-rest");
});
test("focused intersection check qualifies crossing, coplanar overlap and plain contact",()=>{
 const tri=[0,0,0,4,0,0,0,4,0],run=(b)=>findFocusedIntersections({positions:[...tri,...b],indices:[0,1,2,3,4,5]},[1]).intersections;
 assert.equal(run([1,1,-1,1,1,1,2,1,1]),1);assert.equal(run([1,1,0,2,1,0,1,2,0]),1);assert.equal(run([4,4,0,4,0,0,0,4,0]),0);
});
test("ring triangulation keeps collinear points on borders and holes",()=>{
 const outer=[[0,0],[1,0],[2,0],[4,0],[4,4],[2,4],[0,4],[0,1]],hole=[[1,1],[1,2],[1,3],[3,3],[3,1]];
 assert.equal(new Set(triangulateRings([outer,hole])).size,13);
});
test("split plan returns closed, correctly colored solids from one connected color shell",()=>{
 const asset=createGenericAssetFromMesh(box(4,c=>c[2]>5?1:0)),plan=core.buildSplitPlan(asset,{mode:"color"}),parts=core.extractSplitPlanParts(asset,plan);
 assert.equal(parts.length,2);
 for(const p of parts){
  assert.equal(p.manufacturing.closed,true);assert.equal(p.manufacturing.partition.strategy,"cut");
  const m=p.asset.meshes[0];assert.equal(new Set(m.triangleMaterials).size,1);
 }
 assert.deepEqual(parts.map(p=>p.asset.meshes[0].materials[p.asset.meshes[0].triangleMaterials[0]].color).sort(),["#0000ff","#ff0000"]);
});
test("vertex-colored shells keep their real color on the new internal faces",()=>{
 const mesh=box(4,c=>c[2]>5?1:0);mesh.vertexColors=mesh.triangleMaterials.flatMap(m=>Array(3).fill(m?[0,0,255]:[255,128,0]).flat());delete mesh.materials;delete mesh.triangleMaterials;
 const asset=createGenericAssetFromMesh(mesh),parts=core.extractSplitPlanParts(asset,core.buildSplitPlan(asset,{mode:"color"}));
 assert.deepEqual(parts.map(p=>p.asset.meshes[0].materials[0].color).sort(),["#0000FF","#FF8000"]);
});
