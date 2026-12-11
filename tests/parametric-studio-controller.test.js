import test from "node:test";
import assert from "node:assert/strict";
import { ParametricSceneController } from "../js/parametric3d/sceneController.js";
import { createGenericAssetFromParametricScene } from "../js/parametric3d/assetAdapter.js";

test("adds, selects, duplicates and deletes parametric objects",()=>{
 const c=new ParametricSceneController();const id=c.add("box");assert.equal(c.getState().scene.objects.length,1);assert.equal(c.getState().selectedId,id);
 const duplicate=c.duplicateSelected();assert.equal(c.getState().scene.objects.length,2);assert.equal(c.getState().selectedId,duplicate);
 c.removeSelected();assert.equal(c.getState().scene.objects.length,1);
});
test("undo and redo restore complete scene snapshots",()=>{
 const c=new ParametricSceneController();c.add("sphere");assert.equal(c.getState().scene.objects.length,1);c.undo();assert.equal(c.getState().scene.objects.length,0);c.redo();assert.equal(c.getState().scene.objects.length,1);
});
test("preview transform is committed as one undoable operation",()=>{
 const c=new ParametricSceneController();const id=c.add("box");const before=c.getState().scene;c.previewTransform(id,{position:[4,5,6],rotationDeg:[0,0,0],scale:[1,1,1]});c.commitPreview(before);assert.deepEqual(c.getState().scene.objects[0].transform.position,[4,5,6]);c.undo();assert.deepEqual(c.getState().scene.objects[0].transform.position,[0,0,0]);
});
test("converts transformed visible scene objects into Generic Asset meshes",()=>{
 const c=new ParametricSceneController();c.add("box");const id=c.getState().selectedId;c.update(id,{transform:{position:[10,0,0],rotationDeg:[0,0,0],scale:[2,1,1]}});const asset=createGenericAssetFromParametricScene(c.getState().scene);assert.equal(asset.meshes.length,1);assert.equal(asset.meshes[0].positions.length/3,24);assert.equal(asset.meshes[0].indices.length/3,12);assert.ok(asset.meshes[0].positions.some(value=>value>10));
});
test("does not export an empty or fully hidden scene",()=>{
 const c=new ParametricSceneController();assert.throws(()=>createGenericAssetFromParametricScene(c.getState().scene),/Nincs exportálható/);c.add("cone");c.updateSelected({visible:false});assert.throws(()=>createGenericAssetFromParametricScene(c.getState().scene),/Nincs exportálható/);
});

test("replaces the scene on project load and clears stale history and selection",()=>{
 const c=new ParametricSceneController();c.add("box");const loaded={schemaVersion:1,id:"loaded-scene",name:"Betöltött terv",unit:"mm",objects:[]};c.replaceScene(loaded);
 assert.equal(c.getState().scene.id,"loaded-scene");assert.equal(c.getState().selectedId,null);assert.equal(c.getState().canUndo,false);assert.equal(c.getState().canRedo,false);
});
