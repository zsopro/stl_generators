import test from "node:test";
import assert from "node:assert/strict";
import {createGenericAssetFromMesh} from "../js/genericAssetCore.js";
import * as core from "../model-splitting-studio/core/modelSplittingCore.js";

function quadMesh(){
 return {id:"quad",positions:[0,0,0,1,0,0,1,1,0,0,1,0],indices:[0,1,2,0,2,3],triangleMaterials:[0,1],materials:[{name:"red",color:"#ff0000"},{name:"blue",color:"#0000ff"}]};
}
test("topology analysis finds connected faces and boundary edges",()=>{
 const a=core.analyzeMeshStructure(quadMesh());assert.equal(a.faceCount,2);assert.equal(a.componentCount,1);assert.equal(a.boundaryEdgeCount,4);
});
test("color segmentation preserves per-face material regions",()=>{
 const r=core.segmentByMaterial(quadMesh());assert.equal(r.length,2);assert.deepEqual(r.map(x=>x.faces),[[0],[1]]);
});
test("geometry segmentation is deterministic and region growing respects angle",()=>{
 const m=quadMesh(),t=core.buildMeshTopology(m);assert.deepEqual(core.growFaceRegion(t,[0],{maxAngleDegrees:5,materialAware:false}).faces,[0,1]);assert.equal(core.segmentByGeometry(m).length,1);
});
test("selection supports add subtract replace and intersect",()=>{
 assert.deepEqual(core.editFaceSelection([1,2],[2,3],"add"),[1,2,3]);assert.deepEqual(core.editFaceSelection([1,2],[2,3],"subtract"),[1]);assert.deepEqual(core.editFaceSelection([1,2],[2,3],"intersect"),[2]);
});
test("submesh extraction retains materials and validates as Generic Asset",()=>{
 const m=quadMesh(),a=core.extractFaceSubmesh(m,[1],"Blue part");assert.equal(a.meshes[0].indices.length,3);assert.equal(a.meshes[0].triangleMaterials[0],1);assert.equal(a.meshes[0].materials[1].color,"#0000ff");
});
test("cut plane candidate is bounded and deterministic",()=>{
 const b={min:[0,0,0],max:[10,20,30],size:[10,20,30]};assert.equal(core.createCutPlaneCandidate(b,"z").offset,15);assert.throws(()=>core.createCutPlaneCandidate(b,"x",11));
});
test("joint planning separates male and female fit dimensions",()=>{
 const j=core.planJoint("round_pin",{diameter:5,clearance:0.2});assert.equal(j.male.diameter,4.6);assert.equal(j.female.diameter,5.4);
});
test("fit calibration returns correction model",()=>{
 const c=core.calibrateFit([{nominal:10,measured:9.8},{nominal:20,measured:19.6},{nominal:30,measured:29.4}]);assert.ok(Math.abs(c.slope-0.98)<1e-8);
});
test("exploded view transforms are progressive and clamped",()=>{
 assert.deepEqual(core.createExplodedTransforms([{id:"a",direction:[1,0,0]}],50,{distance:10})[0].translation,[5,0,0]);assert.equal(core.createExplodedTransforms([{id:"a"}],200)[0].progress,100);
});
test("manufacturing assessment reports open boundaries without claiming wall measurement",()=>{
 const r=core.assessPartManufacturability(quadMesh(),{minimumWallThickness:1});assert.equal(r.boundaryEdgeCount,4);assert.equal(r.wallThicknessMeasured,false);
});
test("split plan creates numbered and colored regions",()=>{
 const asset=createGenericAssetFromMesh({...quadMesh(),id:"mesh"});const p=core.buildSplitPlan(asset,{mode:"color"});assert.equal(p.meshes[0].regions.length,2);assert.equal(p.meshes[0].regions[0].number,1);
});

test("color segmentation falls back to vertex colors when material IDs are absent",()=>{
 const m={positions:[0,0,0,1,0,0,0,1,0, 2,0,0,3,0,0,2,1,0],indices:[0,1,2,3,4,5],vertexColors:[255,0,0,255,0,0,255,0,0, 0,0,255,0,0,255,0,0,255]};
 const r=core.segmentByMaterial(m);assert.equal(r.length,2);assert.deepEqual(r.map(x=>x.faces),[[0],[1]]);
});
test("color segmentation keeps disconnected islands as separate regions even with identical colors",()=>{
 const m={positions:[0,0,0,1,0,0,0,1,0, 3,0,0,4,0,0,3,1,0],indices:[0,1,2,3,4,5],
  vertexColors:[255,0,0,255,0,0,255,0,0,255,0,0,255,0,0,255,0,0]};
 const regions=core.segmentByMaterial(m);
 assert.equal(regions.length,2);
 assert.deepEqual(regions.map(region=>region.faces),[[0],[1]]);
});
test("joint planning rejects impossible clearance",()=>{
 assert.throws(()=>core.planJoint("round_pin",{diameter:2,clearance:1.1}));
});
test("fit calibration rejects a zero-response sample set",()=>{
 assert.throws(()=>core.calibrateFit([{nominal:10,measured:5},{nominal:20,measured:5}]));
});

test("automatic cut candidates sample each requested axis",()=>{
 const m=quadMesh(),r=core.generateCutPlaneCandidates(m,{axes:["x","y"],fractions:[0.5]});assert.equal(r.length,2);assert.ok(r.every(x=>x.source==="bounds-sampling"));
});
test("color split plan blocks open surface regions instead of exporting false solids",()=>{
 const asset=createGenericAssetFromMesh({...quadMesh(),id:"mesh"}),plan=core.buildSplitPlan(asset,{mode:"color"});
 assert.throws(()=>core.extractSplitPlanParts(asset,plan),/nem zárt térfogati alkatrész/);
});
test("color split plan accepts a closed single-color solid shell",()=>{
 const source={...cubeMesh(),id:"closed-colored",vertexColors:Array.from({length:8},()=>[255,0,0]).flat()};
 const asset=createGenericAssetFromMesh(source),plan=core.buildSplitPlan(asset,{mode:"color"});
 const parts=core.extractSplitPlanParts(asset,plan);
 assert.equal(parts.length,1);assert.equal(parts[0].manufacturing.closed,true);
 assert.equal(parts[0].asset.meshes[0].metadata.manufacturing.closed,true);
});
test("assembly manifest validates unique parts and joint references",()=>{
 const source=createGenericAssetFromMesh({...quadMesh(),id:"source"}),parts=[{id:"a"},{id:"b"}],joints=[{partA:"a",partB:"b",type:"round_pin"}];const manifest=core.createAssemblyManifest(source,parts,joints);assert.equal(core.validateAssemblyManifest(manifest).jointCount,1);assert.throws(()=>core.createAssemblyManifest(source,parts,[{partA:"a",partB:"x"}]));
});

function cubeMesh(){
 return {id:"cube",positions:[0,0,0,1,0,0,1,1,0,0,1,0,0,0,1,1,0,1,1,1,1,0,1,1],
 indices:[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7]};
}
test("plane split caps both halves and validates watertight cube parts",()=>{
 const r=core.splitMeshByPlane(cubeMesh(),{normal:[1,0,0],offset:0.5});
 assert.ok(r.positive);assert.ok(r.negative);assert.equal(r.capRequired,false);assert.equal(r.watertight,true);
 assert.equal(core.assessPartManufacturability(r.positive.meshes[0]).boundaryEdgeCount,0);
 assert.equal(core.assessPartManufacturability(r.negative.meshes[0]).boundaryEdgeCount,0);
 assert.ok(r.positive.meshes[0].indices.length>18);assert.ok(r.negative.meshes[0].indices.length>18);
});
test("plane split rejects an open source contour rather than claiming printable caps",()=>{
 const m={id:"tri",positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2]};
 assert.throws(()=>core.splitMeshByPlane(m,{normal:[1,0,0],offset:0.5}),/kontúr|contour/i);
});

test("vertex-color boundary stops intelligent growth across duplicated seam vertices",()=>{
 const m={positions:[0,0,0,1,0,0,0,1,0, 1,0,0,1,1,0,0,1,0],indices:[0,1,2,3,4,5],vertexColors:[255,0,0,255,0,0,255,0,0, 0,0,255,0,0,255,0,0,255]};
 const topology=core.buildMeshTopology(m);assert.deepEqual(topology.neighbors,[[1],[0]]);
 const result=core.growFaceRegion(topology,[0],{maxAngleDegrees:180,materialAware:false,colorAware:true});
 assert.deepEqual(result.faces,[0]);assert.ok(result.stopReasons.colorBoundary>0);
});
test("brush geodesic radius bounds the selected region",()=>{
 const topology=core.buildMeshTopology(quadMesh());
 assert.deepEqual(core.growFaceRegion(topology,[0],{maxAngleDegrees:180,materialAware:false,maxGeodesicDistance:0.1}).faces,[0]);
});

test("heap-based region growing handles a larger connected grid deterministically",()=>{
 const positions=[],indices=[],n=18;
 for(let y=0;y<=n;y++)for(let x=0;x<=n;x++)positions.push(x,y,0);
 const stride=n+1;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=y*stride+x,b=a+1,c=a+stride,d=c+1;indices.push(a,b,d,a,d,c);}
 const topology=core.buildMeshTopology({positions,indices});
 const result=core.growFaceRegion(topology,[0],{maxAngleDegrees:1,materialAware:false});
 assert.equal(result.faces.length,n*n*2);
});

test("joint planner applies independent pin and hole compensation",()=>{
 const j=core.planJoint("round_pin",{diameter:6,clearance:0.2,maleCompensation:0.1,femaleCompensation:0.25});
 assert.ok(Math.abs(j.male.diameter-5.5)<1e-9);assert.ok(Math.abs(j.female.diameter-6.65)<1e-9);
 assert.throws(()=>core.planJoint("round_pin",{diameter:2,clearance:0.2,maleCompensation:1.7}));
});

test("plane split generates a real round pin and blind female socket as watertight solids",()=>{
 const joint=core.planJoint("round_pin",{diameter:0.5,clearance:0.02,depth:0.3});
 const result=core.splitMeshByPlane(cubeMesh(),{normal:[1,0,0],offset:0.5,joint});
 assert.equal(result.watertight,true);
 assert.equal(result.jointGeometry.type,"round_pin");
 assert.equal(result.jointGeometry.depth,0.3);
 assert.equal(core.assessPartManufacturability(result.positive.meshes[0]).boundaryEdgeCount,0);
 assert.equal(core.assessPartManufacturability(result.negative.meshes[0]).boundaryEdgeCount,0);
});

function hollowBoxMesh(){
 const outer=[[-2,-2],[2,-2],[2,2],[-2,2]],inner=[[-1,-1],[1,-1],[1,1],[-1,1]],positions=[];
 for(const x of [0,10])for(const ring of [outer,inner])for(const [y,z] of ring)positions.push(x,y,z);
 const indices=[];
 const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d);
 for(let i=0;i<4;i++){const n=(i+1)%4;
  quad(i,n,8+n,8+i);
  quad(4+i,12+i,12+n,4+n);
  quad(i,4+i,4+n,n);
  quad(8+i,8+n,12+n,12+i);
 }
 return {id:"hollow-box",positions,indices};
}
test("plane cap triangulation preserves an inner void contour",()=>{
 const r=core.splitMeshByPlane(hollowBoxMesh(),{normal:[1,0,0],offset:5});
 assert.equal(r.watertight,true);
 assert.equal(core.assessPartManufacturability(r.positive.meshes[0]).boundaryEdgeCount,0);
 assert.equal(core.assessPartManufacturability(r.negative.meshes[0]).boundaryEdgeCount,0);
});
