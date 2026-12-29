import test from "node:test";
import assert from "node:assert/strict";
import { buildLoftMesh, buildSweepMesh } from "../js/parametric3d/sweepLoft.js";
import { validateClosedTriangleMesh } from "../js/parametric3d/geometryValidation.js";
import { createVectorEngine } from "../js/vector/engine.js";

const square=(size=2)=>({rings:[{role:"outer",points:[[-size,-size],[size,-size],[size,size],[-size,size]]}]});
const withHole=()=>({rings:[
  {role:"outer",points:[[-3,-3],[3,-3],[3,3],[-3,3]]},
  {role:"hole",points:[[-1,-1],[-1,1],[1,1],[1,-1]]}
]});

test("M13 loft creates a closed solid and preserves constant-section volume",()=>{
  const mesh=buildLoftMesh([
    {...square(),position:[0,0,0]},
    {...square(),position:[0,0,10]}
  ]);
  assert.equal(mesh.operation,"loft");
  assert.equal(mesh.stationCount,2);
  assert.equal(mesh.validation.valid,true);
  assert.ok(Math.abs(mesh.volumeMm3-160)<1e-4);
  assert.equal(validateClosedTriangleMesh(mesh).valid,true);
});

test("M13 loft preserves internal holes across all stations",()=>{
  const mesh=buildLoftMesh([
    {...withHole(),position:[0,0,0]},
    {...withHole(),position:[0,0,5]}
  ]);
  assert.equal(mesh.validation.valid,true);
  assert.ok(Math.abs(mesh.volumeMm3-160)<1e-4);
});

test("M13 sweep rejects a self-intersecting non-adjacent centerline",()=>{
  const crossingPath=[[0,0,0],[4,0,0],[4,4,0],[0,4,0],[2,-1,0]];
  assert.throws(()=>buildSweepMesh(square(),crossingPath),/self-intersects or touches a non-adjacent segment/);
});

test("M13 sweep follows a 3D polyline and returns a closed manifold",()=>{
  const mesh=buildSweepMesh(square(),[[0,0,0],[0,0,5],[5,0,10]]);
  assert.equal(mesh.operation,"sweep");
  assert.equal(mesh.pathPointCount,3);
  assert.equal(mesh.validation.valid,true);
  assert.ok(mesh.volumeMm3>0);
});

test("M13 rejects incompatible loft topology and degenerate paths",()=>{
  const one=square(),two={rings:[...square().rings,{role:"hole",points:[[-.5,-.5],[-.5,.5],[.5,.5],[.5,-.5]]}]};
  assert.throws(()=>buildLoftMesh([{...one,position:[0,0,0]},{...two,position:[0,0,10]}]),/same number of contours/);
  assert.throws(()=>buildSweepMesh(one,[[0,0,0],[0,0,0]]),/zero-length/);
  assert.throws(()=>buildLoftMesh([{...one,position:[0,0,0]}]),/at least two/);
});

test("M13 rejects self-degenerate section data and non-finite path coordinates",()=>{
  assert.throws(()=>buildLoftMesh([
    {rings:[{role:"outer",points:[[0,0],[1,0],[2,0]]}],position:[0,0,0]},
    {rings:[{role:"outer",points:[[0,0],[1,0],[2,0]]}],position:[0,0,1]}
  ]),/area/);
  assert.throws(()=>buildSweepMesh(square(),[[0,0,0],[1,0,Infinity]]),/finite/);
});

import { sweepVectorProfileToScene, loftVectorProfilesToScene } from "../js/parametric3d/vectorGeometryIntegration.js";

test("M13 vector-profile sweep and loft produce validated Parametric Scenes",()=>{
  const engine=createVectorEngine({document:{
    version:9,name:"M13",width:100,height:100,units:"mm",
    layers:[{id:"layer-1",name:"Base",color:"#fff",visible:true,locked:false}],
    activeLayerId:"layer-1",nextId:2,nextLayerId:2,nextGroupId:1,
    objects:[{id:"profile-1",type:"rect",x:0,y:0,w:4,h:4,rotation:0,closed:true,layerId:"layer-1"}]
  }});
  const sweep=sweepVectorProfileToScene(engine,{objectIds:["profile-1"],pathPoints:[[0,0,0],[0,0,8]]});
  assert.equal(sweep.sceneValidation.valid,true);
  assert.equal(sweep.scene.objects[0].metadata.m13.operation,"sweep");
  const loft=loftVectorProfilesToScene([
    {documentOrEngine:engine,objectIds:["profile-1"],position:[0,0,0]},
    {documentOrEngine:engine,objectIds:["profile-1"],position:[0,0,8],transform:{scale:[1.5,1.5]}}
  ]);
  assert.equal(loft.sceneValidation.valid,true);
  assert.equal(loft.scene.objects[0].metadata.m13.operation,"loft");
});

import { ParametricSceneController } from "../js/parametric3d/sceneController.js";

test("M13 generated sweep/loft meshes can be inserted as one undoable Parametric Scene operation",()=>{
  const geometry=buildLoftMesh([{...square(),position:[0,0,0]},{...square(),position:[0,0,6]}]);
  const scene=new ParametricSceneController();
  const id=scene.insertGeneratedMesh(geometry,{id:"loft-1",name:"Loft solid",metadata:{m13:{operation:"loft"}}});
  const object=scene.getState().scene.objects.find(item=>item.id===id);
  assert.equal(object.type,"mesh");
  assert.equal(object.metadata.m13.operation,"loft");
  assert.equal(scene.undo(),true);
  assert.equal(scene.getState().scene.objects.length,0);
});

test("M13 loft resamples corresponding contour rings with different vertex counts",()=>{
  const mesh=buildLoftMesh([
    {...square(),position:[0,0,0]},
    {rings:[{role:"outer",points:[[-2,-2],[2,-2],[3,0],[2,2],[-2,2]]}],position:[0,0,8]}
  ]);
  assert.equal(mesh.validation.valid,true);
  assert.ok(mesh.volumeMm3>0);
});

test("M13 rejects self-intersecting outer contours and holes outside the profile",()=>{
  const bowtie={rings:[{role:"outer",points:[[0,0],[4,4],[0,4],[4,0]]}]};
  const outsideHole={rings:[
    {role:"outer",points:[[0,0],[4,0],[4,4],[0,4]]},
    {role:"hole",points:[[5,5],[5,6],[6,6],[6,5]]}
  ]};
  assert.throws(()=>buildSweepMesh(bowtie,[[0,0,0],[0,0,5]]),/self-intersects/);
  assert.throws(()=>buildLoftMesh([{...outsideHole,position:[0,0,0]},{...outsideHole,position:[0,0,5]}]),/strictly inside/);
});

test("M13 loft integration accepts a different source profile at each station",()=>{
 const engine=createVectorEngine();
 const first=engine.createObject({id:"loft-a",type:"rect",name:"Large section",x:0,y:0,w:20,h:20,rotation:0,closed:true});
 const second=engine.createObject({id:"loft-b",type:"rect",name:"Small section",x:0,y:0,w:10,h:10,rotation:0,closed:true});
 const document=engine.getDocument();
 const result=loftVectorProfilesToScene([
  {documentOrEngine:document,objectIds:[first.id],position:[0,0,0]},
  {documentOrEngine:document,objectIds:[second.id],position:[0,0,15]}
 ]);
 assert.equal(result.geometry.stationCount,2);
 assert.deepEqual(result.scene.objects.at(-1).metadata.m13.sourceObjectIdsByStation,[[first.id],[second.id]]);
 assert.equal(result.scene.objects.at(-1).metadata.m13.stationTransforms.length,2);
 assert.equal(result.sceneValidation.valid,true);
 assert.ok(result.geometry.volumeMm3>0);
});


test("M13 loft supports multiple independent outer contours and parented holes",()=>{
  const section=(z,scale=1)=>({position:[0,0,z],rings:[
    {id:"outer-left",role:"outer",points:[[-6*scale,-2*scale],[-2*scale,-2*scale],[-2*scale,2*scale],[-6*scale,2*scale]]},
    {id:"outer-right",role:"outer",points:[[2*scale,-2*scale],[6*scale,-2*scale],[6*scale,2*scale],[2*scale,2*scale]]},
    {id:"hole-left",role:"hole",parentRingId:"outer-left",points:[[-5*scale,-1*scale],[-5*scale,1*scale],[-3*scale,1*scale],[-3*scale,-1*scale]]},
    {id:"hole-right",role:"hole",parentRingId:"outer-right",points:[[3*scale,-1*scale],[3*scale,1*scale],[5*scale,1*scale],[5*scale,-1*scale]]}
  ]});
  const mesh=buildLoftMesh([section(0),{...section(8,1.25),rings:section(8,1.25).rings.slice().reverse()}]);
  assert.equal(mesh.validation.valid,true);
  assert.ok(mesh.volumeMm3>0);
  assert.ok(Math.abs(mesh.volumeMm3-244)<1e-4,`both outer regions and both holes must be capped in their own ring groups; got ${mesh.volumeMm3} mm3`);
  assert.equal(validateClosedTriangleMesh(mesh).valid,true);
});

test("M13 loft rejects missing or mismatched parent contour identities",()=>{
  const first={position:[0,0,0],rings:[
    {id:"outer-a",role:"outer",points:[[0,0],[4,0],[4,4],[0,4]]},
    {id:"hole-a",role:"hole",parentRingId:"outer-a",points:[[1,1],[1,2],[2,2],[2,1]]}
  ]};
  const second={position:[0,0,5],rings:[
    {id:"outer-b",role:"outer",points:[[0,0],[4,0],[4,4],[0,4]]},
    {id:"hole-b",role:"hole",parentRingId:"outer-b",points:[[1,1],[1,2],[2,2],[2,1]]}
  ]};
  assert.throws(()=>buildLoftMesh([first,second]),/stable contour identifiers/);
  const invalid=structuredClone(first);invalid.rings[1].parentRingId="missing";
  assert.throws(()=>buildLoftMesh([invalid,{...invalid,position:[0,0,5]}]),/existing outer ring/);
});

test("M13 sweep rejects non-adjacent 3D path segments that cross or touch",()=>{
  const crossing=[[0,0,0],[10,10,0],[0,10,0],[10,0,0]];
  const touching=[[0,0,0],[4,0,0],[4,4,0],[0,0,0]];
  const collinearOverlap=[[0,0,0],[5,0,0],[4,0,0],[1,0,0]];
  const tinyCrossing=[[0,0,0],[1e-6,1e-6,0],[0,1e-6,0],[1e-6,0,0]];
  assert.throws(()=>buildSweepMesh(square(),crossing),/self-intersects or touches/);
  assert.throws(()=>buildSweepMesh(square(),touching),/self-intersects or touches/);
  assert.throws(()=>buildSweepMesh(square(),collinearOverlap),/self-intersects or touches/);
  assert.throws(()=>buildSweepMesh(square(1e-4),tinyCrossing),/self-intersects or touches/);
});

test("M13 sweep accepts spatially separated non-adjacent path segments",()=>{
  const path=[[0,0,0],[0,0,5],[5,0,10],[5,5,15],[10,5,20]];
  const mesh=buildSweepMesh(square(0.5),path);
  assert.equal(mesh.validation.valid,true);
  assert.equal(mesh.pathPointCount,path.length);
});

test("M13 sweep preserves an internal hole through a straight 3D path",()=>{
 const mesh=buildSweepMesh(withHole(),[[0,0,0],[0,0,5]]);
 assert.equal(mesh.validation.valid,true);
 assert.ok(Math.abs(mesh.volumeMm3-160)<1e-4);
 assert.equal(validateClosedTriangleMesh(mesh).valid,true);
});

test("M13 sweep preserves multiple independent outer contours and their assigned holes",()=>{
 const profile={rings:[
  {id:"outer-left",role:"outer",points:[[-6,-2],[-2,-2],[-2,2],[-6,2]]},
  {id:"outer-right",role:"outer",points:[[2,-2],[6,-2],[6,2],[2,2]]},
  {id:"hole-left",role:"hole",parentRingId:"outer-left",points:[[-5,-1],[-5,1],[-3,1],[-3,-1]]},
  {id:"hole-right",role:"hole",parentRingId:"outer-right",points:[[3,-1],[3,1],[5,1],[5,-1]]}
 ]};
 const mesh=buildSweepMesh(profile,[[0,0,0],[0,0,8]]);
 assert.equal(mesh.validation.valid,true);
 assert.ok(Math.abs(mesh.volumeMm3-192)<1e-4);
 assert.equal(validateClosedTriangleMesh(mesh).valid,true);
});

test("M13 sweep rejects intersecting or nested independent outer contours",()=>{
 const invalid={rings:[
  {id:"outer-a",role:"outer",points:[[0,0],[4,0],[4,4],[0,4]]},
  {id:"outer-b",role:"outer",points:[[2,2],[6,2],[6,6],[2,6]]}
 ]};
 assert.throws(()=>buildSweepMesh(invalid,[[0,0,0],[0,0,5]]),/independent outer contours/);
});
