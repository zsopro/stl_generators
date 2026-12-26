import test from "node:test";
import assert from "node:assert/strict";
import {createVectorProfile,extrudeVectorProfileToScene,revolveVectorProfileToScene,addParametricBooleanResult} from "../js/parametric3d/vectorGeometryIntegration.js";
import {createManifoldKernel} from "../js/parametric3d/manifoldKernel.js";
import {createParametricScene,addParametricObject} from "../js/parametric3d/sceneDocument.js";

const ring=(id,role,parentRingId,points)=>({id,role,parentRingId,points:points.map(([x,y])=>({x,y}))});
const documentWithHole=()=>({version:9,name:"Donut profile",width:30,height:30,objects:[{
  id:"donut",type:"compoundPath",rings:[
    ring("outer","outer",null,[[0,0],[20,0],[20,20],[0,20]]),
    ring("hole","hole","outer",[[5,5],[5,10],[10,10],[10,5]])
  ],analysisSource:{kind:"m06-image-analysis",regionId:7}
}]});
const documentWithTwoProfiles=()=>({version:9,name:"Two profiles",width:40,height:30,objects:[
  ...documentWithHole().objects,
  {id:"island",type:"compoundPath",rings:[ring("island-outer","outer",null,[[15,0],[30,0],[30,15],[15,15]])]}
]});

class FakeManifold {
  constructor(){this.deleted=false;}
  status(){return 0;}
  isEmpty(){return false;}
  translate(){return new FakeManifold();}
  getMesh(){return {numProp:3,vertProperties:new Float32Array([0,0,0,1,0,0,0,1,0,0,0,1]),triVerts:new Uint32Array([0,2,1,0,1,3,0,3,2,1,2,3])};}
  boundingBox(){return {min:[0,0,0],max:[1,1,1]};}
  volume(){return 1/6;}
  delete(){this.deleted=true;}
}
function fakeKernelModule(seen){
  class FakeCrossSection {
    constructor(contours){this.contours=contours;seen.sections=(seen.sections||[]).concat([contours]);}
    isEmpty(){return false;}
    area(){return 375;}
    add(other){seen.unionCalls=(seen.unionCalls||0)+1;return new FakeCrossSection([...this.contours,...other.contours]);}
    extrude(height,nDivisions,twist,scaleTop,center){seen.extrude={height,nDivisions,twist,scaleTop,center};return new FakeManifold();}
    revolve(quality,degrees){seen.revolve={quality,degrees};return new FakeManifold();}
    delete(){seen.crossSectionDeleted=(seen.crossSectionDeleted||0)+1;}
    static evenOdd(contours){return new FakeCrossSection(contours);}
  }
  return {setup(){seen.setup=(seen.setup||0)+1;},CrossSection:FakeCrossSection,ErrorStatus:{NoError:0}};
}

test("M08 profile adapter preserves compound holes, provenance and explicit XY transform",()=>{
  const profile=createVectorProfile(documentWithHole(),{transform:{scale:[2,1],rotationDeg:90,positionMm:[10,20,3]}});
  assert.equal(profile.schemaVersion,1);
  assert.equal(profile.contours.length,2);
  assert.equal(profile.contourGroups.length,1);
  assert.equal(profile.ringMap[1].role,"hole");
  assert.equal(profile.ringMap[1].parentRingId,"outer");
  assert.deepEqual(profile.contours[0][0],[10,20]);
  assert.equal(profile.transform.positionMm[2],3);
  assert.equal(profile.provenance.sources[0].objectId,"donut");
});

test("M08 rejects self-intersecting or missing compound profile input",()=>{
  const invalid=documentWithHole();
  invalid.objects[0].rings[0].points=[{x:0,y:0},{x:20,y:20},{x:0,y:20},{x:20,y:0}];
  assert.throws(()=>createVectorProfile(invalid),/hibás compoundPath/);
  assert.throws(()=>createVectorProfile({version:9,objects:[]}),/nincs kiválasztott/);
});

test("M08 keeps separate source profiles as independent fill groups",()=>{
  const profile=createVectorProfile(documentWithTwoProfiles());
  assert.equal(profile.contourGroups.length,2);
  assert.deepEqual(profile.contourGroups.map(group=>group.objectId),["donut","island"]);
});

test("shared Manifold kernel extrudes even-odd contours and releases WASM objects",async()=>{
  const seen={},kernel=createManifoldKernel({moduleFactory:async()=>fakeKernelModule(seen)});
  const profile=createVectorProfile(documentWithHole());
  const result=await kernel.extrudeProfile(profile,{heightMm:4,zOffsetMm:2});
  assert.equal(seen.setup,1);
  assert.equal(seen.sections.length,1);
  assert.equal(seen.sections[0].length,2);
  assert.deepEqual(seen.extrude,{height:4,nDivisions:0,twist:0,scaleTop:[1,1],center:false});
  assert.equal(result.heightMm,4);
  assert.equal(result.profileAreaMm2,375);
  assert.equal(result.triangleCount,4);
  assert.equal(seen.crossSectionDeleted,1);
  await assert.rejects(()=>kernel.extrudeProfile(profile,{heightMm:0}),/pozitív/);
});

test("Manifold unions separate Vector Document profiles instead of XOR-filling overlaps",async()=>{
  const seen={},kernel=createManifoldKernel({moduleFactory:async()=>fakeKernelModule(seen)});
  const profile=createVectorProfile(documentWithTwoProfiles());
  await kernel.extrudeProfile(profile,{heightMm:3});
  assert.equal(seen.unionCalls,1);
  assert.equal(seen.sections.length,3);
  assert.equal(seen.crossSectionDeleted,3);
});

test("M11 extrudes multiple outer regions with independently assigned holes through the Manifold adapter",async()=>{
 const seen={},kernel=createManifoldKernel({moduleFactory:async()=>fakeKernelModule(seen)});
 const document={version:9,name:"Two hollow regions",width:60,height:30,objects:[{
  id:"multi-region",type:"compoundPath",rings:[
   ring("outer-left","outer",null,[[0,0],[20,0],[20,20],[0,20]]),
   ring("hole-left","hole","outer-left",[[5,5],[5,10],[10,10],[10,5]]),
   ring("outer-right","outer",null,[[30,0],[50,0],[50,20],[30,20]]),
   ring("hole-right","hole","outer-right",[[35,5],[35,10],[40,10],[40,5]])
  ]
 }]};
 const profile=createVectorProfile(document);
 assert.equal(profile.contourGroups.length,1);
 assert.equal(profile.contourGroups[0].contours.length,4);
 assert.deepEqual(profile.contourGroups[0].ringRoles,["outer","hole","outer","hole"]);
 const result=await extrudeVectorProfileToScene(document,{heightMm:8,kernel});
 assert.equal(seen.sections[0].length,4,"the Manifold CrossSection must receive both outer rings and both holes");
 assert.equal(result.sceneValidation.valid,true);
 assert.equal(result.scene.objects[0].metadata.m08.sourceObjectIds[0],"multi-region");
 assert.equal(result.geometry.heightMm,8);
});
test("M08 creates a validated Parametric Scene mesh and generic asset from a vector profile",async()=>{
  const seen={},kernel=createManifoldKernel({moduleFactory:async()=>fakeKernelModule(seen)});
  const result=await extrudeVectorProfileToScene(documentWithHole(),{heightMm:4,transform:{positionMm:[0,0,2]},kernel});
  assert.equal(result.scene.schemaVersion,1);
  assert.equal(result.scene.objects.length,1);
  assert.equal(result.scene.objects[0].type,"mesh");
  assert.equal(result.scene.objects[0].metadata.m08.sourceObjectIds[0],"donut");
  assert.equal(result.sceneValidation.valid,true);
  assert.equal(result.asset.meshes.length,1);
});

test("M08 Boolean result is added as a derived mesh without mutating source scene",async()=>{
  let called=false;
  const scene=addParametricObject(addParametricObject(createParametricScene({id:"scene"}),{id:"a",type:"box"}),{id:"b",type:"box",transform:{position:[2,0,0],rotationDeg:[0,0,0],scale:[1,1,1]}});
  const kernel={async booleanOperation(objects,operation){called=true;assert.equal(objects.length,2);assert.equal(operation,"subtract");return {positions:[0,0,0,1,0,0,0,1,0,0,0,1],indices:[0,2,1,0,1,3,0,3,2,1,2,3]};}};
  const result=await addParametricBooleanResult(scene,["a","b"],"subtract",{kernel});
  assert.equal(called,true);
  assert.equal(scene.objects.length,2);
  assert.equal(result.scene.objects.length,3);
  assert.equal(result.scene.objects[2].metadata.m08.derived,true);
});

test("M09 twist extrusion forwards validated profile controls to Manifold",async()=>{
 const seen={},kernel=createManifoldKernel({moduleFactory:async()=>fakeKernelModule(seen)});
 const profile=createVectorProfile(documentWithHole());
 const result=await kernel.extrudeProfile(profile,{heightMm:12,nDivisions:8,twistDegrees:180,scaleTop:[0.8,0.9]});
 assert.deepEqual(seen.extrude,{height:12,nDivisions:8,twist:180,scaleTop:[0.8,0.9],center:false});
 assert.equal(result.heightMm,12);
 await assert.rejects(()=>kernel.extrudeProfile(profile,{heightMm:12,nDivisions:300}),/osztások/);
});
test("M09 revolves vector profiles and creates a derived parametric mesh",async()=>{
 const seen={},kernel=createManifoldKernel({moduleFactory:async()=>fakeKernelModule(seen)});
 const doc={version:9,name:"Revolve",width:20,height:30,objects:[{id:"profile",type:"compoundPath",rings:[ring("outer","outer",null,[[2,0],[8,0],[8,20],[2,20]])]}]};
 const result=await revolveVectorProfileToScene(doc,{revolveDegrees:270,quality:64,kernel});
 assert.deepEqual(seen.revolve,{quality:64,degrees:270});
 assert.equal(result.scene.objects[0].metadata.m09.operation,"revolve");
 assert.equal(result.sceneValidation.valid,true);
 assert.equal(result.asset.meshes.length,1);
});
test("M09 rejects profiles crossing the negative radial half-plane",async()=>{
 const seen={},kernel=createManifoldKernel({moduleFactory:async()=>fakeKernelModule(seen)});
 const profile=createVectorProfile({version:9,name:"Bad",width:20,height:20,objects:[{id:"p",type:"compoundPath",rings:[ring("r","outer",null,[[-2,0],[4,0],[4,8],[-2,8]])]}]});
 await assert.rejects(()=>kernel.revolveProfile(profile),/negatív sugarú/);
});
