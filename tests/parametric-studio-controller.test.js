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

test("group membership survives scene cloning, loading, undo and ungrouping",()=>{
 const c=new ParametricSceneController();const a=c.add("box"),b=c.add("cylinder");c.selectMany([a,b]);const groupId=c.groupSelected("Tartó");
 const saved=c.getState().scene;assert.equal(saved.groups[0].id,groupId);assert.deepEqual(saved.objects.map(o=>o.groupId),[groupId,groupId]);
 c.replaceScene(saved);assert.equal(c.getState().scene.groups[0].name,"Tartó");assert.deepEqual(c.getState().scene.objects.map(o=>o.groupId),[groupId,groupId]);
 c.selectMany([a,b]);assert.equal(c.ungroupSelected(),true);assert.equal(c.getState().scene.groups.length,0);c.undo();assert.equal(c.getState().scene.groups.length,1);
});
test("alignment uses transformed geometric bounds rather than object origins",()=>{
 const c=new ParametricSceneController();const a=c.add("box");const b=c.add("box");
 c.update(a,{parameters:{widthMm:20},transform:{position:[0,0,0]}});
 c.update(b,{parameters:{widthMm:10},transform:{position:[30,0,0]}});
 c.selectMany([a,b]);c.alignSelected("x","min");
 const objects=c.getState().scene.objects;
 assert.equal(objects[0].transform.position[0],0);
 assert.equal(objects[1].transform.position[0],-5);
});
test("Boolean result becomes an editable derived mesh and undo restores operands",()=>{
 const c=new ParametricSceneController();const a=c.add("box"),b=c.add("sphere");c.selectMany([a,b]);
 const id=c.replaceSelectionWithMesh({positions:[0,0,0,10,0,0,0,10,0,0,0,10],indices:[0,1,2,0,2,3]},{operation:"union"});
 assert.equal(c.getState().scene.objects.length,1);assert.equal(c.getState().scene.objects[0].type,"mesh");assert.equal(c.getState().scene.objects[0].metadata.operation,"union");assert.equal(c.getState().selectedId,id);
 const asset=createGenericAssetFromParametricScene(c.getState().scene);assert.equal(asset.meshes.length,1);assert.equal(asset.meshes[0].indices.length,6);
 c.undo();assert.equal(c.getState().scene.objects.length,2);
});
test("invalid object edits do not create an undo checkpoint",()=>{
 const c=new ParametricSceneController();c.add("box");const before=c.getState().canUndo;
 assert.throws(()=>c.updateSelected({parameters:{widthMm:-5}}),/positive/);
 assert.equal(c.getState().canUndo,before);
});

test("preserves per-object color through the Generic Asset export adapter",()=>{
 const c=new ParametricSceneController();const id=c.add("box");c.update(id,{color:"#123456"});
 const asset=createGenericAssetFromParametricScene(c.getState().scene);
 assert.equal(asset.meshes[0].materials[0].color,"#123456");
});

test("exports multiple visible scene objects with independent colors and world transforms",()=>{
 const c=new ParametricSceneController();const first=c.add("box");c.update(first,{color:"#112233",transform:{position:[5,0,0]}});
 const second=c.add("cylinder");c.update(second,{color:"#AABBCC",visible:true,transform:{position:[0,8,0]}});
 const hidden=c.add("sphere");c.update(hidden,{visible:false});
 const asset=createGenericAssetFromParametricScene(c.getState().scene);
 assert.equal(asset.meshes.length,2);
 assert.deepEqual(asset.meshes.map(mesh=>mesh.materials[0].color),["#112233","#AABBCC"]);
 assert.ok(asset.meshes[0].positions.some(value=>value>5));
 assert.ok(asset.meshes[1].positions.some(value=>value>8));
});

import {createComponentDefinition} from "../js/parametric3d/componentLibrary.js";
test("inserts reusable components as one undoable grouped operation",()=>{
 const definition=createComponentDefinition({schemaVersion:1,id:"mount",name:"Tartó",parameters:[{key:"widthMm",default:30,min:10,max:100}],objects:[{id:"base",type:"box",parameters:{widthMm:{param:"widthMm"},depthMm:8,heightMm:3}},{id:"wall",type:"box",parameters:{widthMm:{param:"widthMm"},depthMm:3,heightMm:20},transform:{position:[0,0,3]}}]});
 const c=new ParametricSceneController();const ids=c.insertComponent(definition,{widthMm:40});
 assert.equal(ids.length,2);assert.equal(c.getState().scene.groups.length,1);assert.deepEqual(c.getState().scene.objects.map(o=>o.groupId),[c.getState().scene.groups[0].id,c.getState().scene.groups[0].id]);
 c.undo();assert.equal(c.getState().scene.objects.length,0);assert.equal(c.getState().scene.groups.length,0);
});
test("controller mirror and linear pattern create copies and preserve original objects",()=>{
 const c=new ParametricSceneController();const id=c.add("box");c.update(id,{transform:{position:[10,0,0]}});
 c.mirrorSelected({axis:"x"});assert.equal(c.getState().scene.objects.length,2);assert.equal(c.getState().scene.objects[1].transform.position[0],-10);
 c.undo();assert.equal(c.getState().scene.objects.length,1);
 c.select(id);c.createPatternSelected("linear",{count:3,spacingMm:[5,0,0]});assert.equal(c.getState().scene.objects.length,3);
});
