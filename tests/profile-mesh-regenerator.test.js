import test from "node:test";
import assert from "node:assert/strict";
import { ProfileMeshRegenerator } from "../js/parametric3d/profileMeshRegenerator.js";

const document = (width = 10) => ({
  version: 9, name: "Profile", width: 100, height: 100, units: "mm",
  layers: [{ id: "layer-1", name: "Base", color: "#fff", visible: true, locked: false }],
  activeLayerId: "layer-1", nextId: 2, nextLayerId: 2, nextGroupId: 1,
  objects: [{ id: "profile-1", type: "rect", x: 0, y: 0, w: width, h: 8, rotation: 0, closed: true, layerId: "layer-1" }]
});
const meshBuilder = async (profile, parameters) => {
  assert.equal(profile.type, "compoundPath");
  assert.ok(parameters.heightMm > 0);
  return { positions: [0,0,0, 1,0,0, 0,1,0, 0,0,1], indices: [0,2,1, 0,1,3, 0,3,2, 1,2,3] };
};

test("M11 links the generated mesh to its original Vector Document object", async () => {
  const controller = new ProfileMeshRegenerator({ document: document(), objectId: "profile-1", buildMesh: meshBuilder });
  const result = await controller.regenerate();
  assert.equal(result.applied, true);
  assert.equal(controller.isOutOfDate, false);
  const object = controller.toParametricMeshObject();
  assert.equal(object.metadata.sourceObjectId, "profile-1");
  assert.equal(object.metadata.derivation, "vector-profile");
  assert.equal(object.metadata.meshSourceRevision, object.metadata.sourceRevision);
});

test("M11 2D edits mark the mesh stale and regeneration updates it", async () => {
  const controller = new ProfileMeshRegenerator({ document: document(), objectId: "profile-1", buildMesh: meshBuilder });
  await controller.regenerate();
  controller.updateSourceDocument(document(25));
  assert.equal(controller.isOutOfDate, true);
  assert.throws(() => controller.toParametricMeshObject(), /regenerate/);
  await controller.regenerate();
  assert.equal(controller.isOutOfDate, false);
  assert.equal(controller.getState().sourceProfile.rings[0].points[1].x, 25);
});

test("M11 3D parameter edits are validated, undoable and redoable", async () => {
  const controller = new ProfileMeshRegenerator({ document: document(), objectId: "profile-1", buildMesh: meshBuilder });
  await controller.regenerate();
  controller.updateParameters({ heightMm: 22 });
  assert.equal(controller.isOutOfDate, true);
  assert.equal(controller.getState().parameters.heightMm, 22);
  assert.equal(controller.undo(), true);
  assert.equal(controller.getState().parameters.heightMm, 10);
  assert.equal(controller.isOutOfDate, false);
  assert.equal(controller.redo(), true);
  assert.equal(controller.getState().parameters.heightMm, 22);
  assert.equal(controller.isOutOfDate, true);
  assert.throws(() => controller.updateParameters({ heightMm: -1 }), /positive finite/);
});

test("M11 failed mesh generation never replaces the previous valid mesh", async () => {
  let fail = false;
  const controller = new ProfileMeshRegenerator({ document: document(), objectId: "profile-1",
    buildMesh: async () => { if (fail) throw new Error("builder failed"); return { positions: [0,0,0, 1,0,0, 0,1,0, 0,0,1], indices: [0,2,1, 0,1,3, 0,3,2, 1,2,3] }; }
  });
  await controller.regenerate();
  const previous = controller.getState().mesh;
  controller.updateParameters({ heightMm: 12 });
  fail = true;
  await assert.rejects(controller.regenerate(), /builder failed/);
  assert.deepEqual(controller.getState().mesh, previous);
  assert.equal(controller.getState().status, "error");
  assert.equal(controller.isOutOfDate, true);
});

test("M11 ignores an older asynchronous generation after a newer source edit", async () => {
  let release;
  const controller = new ProfileMeshRegenerator({ document: document(), objectId: "profile-1",
    buildMesh: () => new Promise(resolve => { release = resolve; })
  });
  const pending = controller.regenerate();
  controller.updateSourceDocument(document(30));
  release({ positions: [0,0,0, 1,0,0, 0,1,0, 0,0,1], indices: [0,2,1, 0,1,3, 0,3,2, 1,2,3] });
  const result = await pending;
  assert.equal(result.stale, true);
  assert.equal(controller.isOutOfDate, true);
});

import { ParametricSceneController } from "../js/parametric3d/sceneController.js";

test("M11 inserts a regenerated source-linked mesh into the existing parametric scene", async () => {
  const regenerator = new ProfileMeshRegenerator({ document: document(), objectId: "profile-1", buildMesh: meshBuilder });
  await regenerator.regenerate();
  const scene = new ParametricSceneController();
  const id = scene.insertDerivedProfileMesh(regenerator, { id: "derived-profile-1", name: "Profil mesh" });
  const object = scene.getState().scene.objects.find(item => item.id === id);
  assert.equal(object.type, "mesh");
  assert.equal(object.metadata.sourceObjectId, "profile-1");
  assert.equal(scene.getState().selectedId, id);
  assert.equal(scene.undo(), true);
  assert.equal(scene.getState().scene.objects.length, 0);
});

import { createVectorEngine } from "../js/vector/engine.js";
import { ProfileMeshBinding } from "../js/parametric3d/profileMeshBinding.js";


test("M11 live binding follows VectorEngine edits, regeneration, scene sync and undo", async () => {
  const engine = createVectorEngine({ document: document() });
  const regenerator = new ProfileMeshRegenerator({ document: engine.getDocument(), objectId: "profile-1", buildMesh: meshBuilder });
  const scene = new ParametricSceneController();
  const binding = new ProfileMeshBinding({ engine, regenerator, sceneController: scene, meshId: "live-profile" });
  await binding.regenerate();
  const first = scene.getState().scene.objects.find(item => item.id === "live-profile");
  assert.equal(first.metadata.sourceObjectId, "profile-1");
  engine.updateObject("profile-1", { w: 24 });
  assert.equal(regenerator.isOutOfDate, true);
  await binding.regenerate();
  const refreshed = scene.getState().scene.objects.find(item => item.id === "live-profile");
  assert.ok(refreshed, "regeneration must preserve the original scene object");
  assert.equal(refreshed.id, first.id, "the linked mesh ID must remain stable");
  assert.equal(scene.getState().scene.objects.length, 1, "regeneration must not insert a duplicate scene object");
  assert.equal(refreshed.metadata.sourceRevision, regenerator.getState().sourceRevision);
  assert.equal(regenerator.isOutOfDate, false);
  assert.equal(engine.undo(), true);
  assert.equal(regenerator.isOutOfDate, true);
  await binding.regenerate();
  assert.equal(regenerator.getState().sourceProfile.rings[0].points[1].x, 10);
  binding.dispose();
});

test("M11 live binding marks a derived mesh orphaned when its source is deleted", async () => {
  const engine = createVectorEngine({ document: document() });
  const regenerator = new ProfileMeshRegenerator({ document: engine.getDocument(), objectId: "profile-1", buildMesh: meshBuilder });
  const scene = new ParametricSceneController();
  const binding = new ProfileMeshBinding({ engine, regenerator, sceneController: scene });
  await binding.regenerate();
  engine.removeObject("profile-1");
  assert.equal(regenerator.getState().status, "orphaned");
  assert.throws(() => regenerator.toParametricMeshObject(), /regenerate/);
  await assert.rejects(regenerator.regenerate(), /source profile is invalid/);
  binding.dispose();
});

test("M11 invalid source edits invalidate export and cannot regenerate the previous profile", async () => {
  const controller = new ProfileMeshRegenerator({ document: document(), objectId: "profile-1", buildMesh: meshBuilder });
  await controller.regenerate();
  const invalid = document();
  invalid.objects[0].w = 0;
  assert.throws(() => controller.updateSourceDocument(invalid), /szélessége/);
  assert.equal(controller.getState().sourceValid, false);
  assert.equal(controller.isOutOfDate, true);
  assert.throws(() => controller.toParametricMeshObject(), /regenerate/);
  await assert.rejects(controller.regenerate(), /source profile is invalid/);
});

test("M11 keeps multiple outer rings and their independently assigned holes through regeneration",async()=>{
 const source={...document(),objects:[{id:"profile-1",type:"compoundPath",name:"Two-region hollow profile",layerId:"layer-1",closed:true,
  rings:[
   {id:"outer-left",role:"outer",parentRingId:null,points:[{x:0,y:0},{x:20,y:0},{x:20,y:20},{x:0,y:20}]},
   {id:"hole-left",role:"hole",parentRingId:"outer-left",points:[{x:5,y:5},{x:5,y:10},{x:10,y:10},{x:10,y:5}]},
   {id:"outer-right",role:"outer",parentRingId:null,points:[{x:30,y:0},{x:50,y:0},{x:50,y:20},{x:30,y:20}]},
   {id:"hole-right",role:"hole",parentRingId:"outer-right",points:[{x:35,y:5},{x:35,y:10},{x:40,y:10},{x:40,y:5}]}
  ]}]};
 const controller=new ProfileMeshRegenerator({document:source,objectId:"profile-1",buildMesh:async(profile)=>{
  assert.equal(profile.rings.length,4);
  assert.deepEqual(profile.rings.map(ring=>ring.id),["outer-left","hole-left","outer-right","hole-right"]);
  assert.deepEqual(profile.rings.filter(ring=>ring.role==="hole").map(ring=>ring.parentRingId),["outer-left","outer-right"]);
  return meshBuilder(profile,{heightMm:10});
 }});
 await controller.regenerate();
 assert.equal(controller.getState().sourceProfile.rings.length,4);
 assert.equal(controller.getState().sourceProfile.rings.filter(ring=>ring.role==="outer").length,2);
 assert.equal(controller.getState().sourceProfile.rings.filter(ring=>ring.role==="hole").length,2);
 assert.equal(controller.isOutOfDate,false);
});
