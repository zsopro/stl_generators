import test from "node:test";
import assert from "node:assert/strict";
import {createVectorEngine,ENGINE_API_VERSION,ENGINE_CONTRACT} from "../js/vector/engine.js";

const square = (id="v1") => ({
  id,type:"compoundPath",x:0,y:0,w:10,h:10,rotation:0,closed:true,layerId:"l1",
  points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}],
  rings:[{id:"outer-1",role:"outer",parentRingId:null,points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]}],
  operation:{mode:"line",speed:1000,power:30,passes:1,frequency:20000,lineInterval:.1,direction:"both"}
});
const project = () => ({version:9,name:"Engine test",width:40,height:30,units:"mm",
  layers:[{id:"l1",name:"Base",color:"#60a5fa",visible:true,locked:false}],
  activeLayerId:"l1",nextId:2,nextLayerId:2,nextGroupId:1,objects:[square()]});

test("M07.1 contract: stable public API and millimetre document model",()=>{
  const engine=createVectorEngine();
  assert.equal(ENGINE_API_VERSION,1);
  assert.equal(ENGINE_CONTRACT.units,"mm");
  assert.equal(engine.getDocument().version,9);
  assert.equal(engine.getDocument().units,"mm");
  assert.equal(engine.validate().valid,true);
});

test("M07.2 normalizes incoming documents without changing the schema",()=>{
  const engine=createVectorEngine({document:project()});
  assert.equal(engine.getDocument().version,9);
  assert.equal(engine.getDocument().objects[0].id,"v1");
  assert.equal(engine.validate().valid,true);
});

test("object creation, update, duplication and removal use existing object services",()=>{
  const engine=createVectorEngine();
  const created=engine.createObject({type:"rect",x:2,y:3,w:8,h:6});
  assert.equal(created.id,"v1");
  assert.deepEqual(engine.getObjectBounds(created.id),{x:2,y:3,w:8,h:6});
  const duplicate=engine.duplicateObject(created.id,{dx:4,dy:5});
  assert.equal(duplicate.id,"v2");
  assert.equal(duplicate.x,6);
  assert.equal(engine.updateObject("v1",{fill:"#ff0000"}).fill,"#ff0000");
  assert.equal(engine.removeObject("v2"),true);
  assert.equal(engine.getDocument().objects.length,1);
});

test("transforms preserve compound ring coordinates and expose consistent bounds",()=>{
  const engine=createVectorEngine({document:project()});
  engine.translateObject("v1",5,4);
  assert.deepEqual(engine.getObjectBounds("v1"),{x:5,y:4,w:10,h:10});
  engine.resizeObject("v1",{x:0,y:0,w:20,h:10});
  assert.deepEqual(engine.getObjectBounds("v1"),{x:0,y:0,w:20,h:10});
  assert.equal(engine.getDocument().objects[0].rings[0].points[1].x,20);
});

test("layer operations and selection respect locked/hidden layers",()=>{
  const engine=createVectorEngine({document:project()});
  engine.setSelection(["v1"]);
  assert.deepEqual(engine.getSelection(),["v1"]);
  const layer=engine.addLayer({name:"Locked"});
  engine.updateLayer(layer.id,{locked:true});
  engine.moveObjectsToLayer(["v1"],layer.id);
  assert.equal(engine.getDocument().objects[0].layerId,"l1");
  engine.updateLayer("l1",{visible:false});
  assert.deepEqual(engine.setSelection(["v1"]),[]);
  assert.equal(engine.canEditObject("v1"),false);
});

test("transactions support undo/redo and roll back thrown mutations",()=>{
  const engine=createVectorEngine();
  engine.createObject({type:"rect",x:0,y:0,w:10,h:10});
  assert.equal(engine.canUndo,true);
  assert.equal(engine.undo(),true);
  assert.equal(engine.getDocument().objects.length,0);
  assert.equal(engine.redo(),true);
  assert.equal(engine.getDocument().objects.length,1);
  assert.throws(()=>engine.transact(doc=>{doc.name="corrupt";throw new Error("abort");}),/abort/);
  assert.notEqual(engine.getDocument().name,"corrupt");
});

test("compoundPath topology validation is surfaced through the engine",()=>{
  const engine=createVectorEngine({document:project()});
  assert.equal(engine.validate().valid,true);
  engine.getDocument().objects[0].rings[0].points[2].x=0;
  assert.equal(engine.validate().valid,false);
  assert.ok(engine.validate().errors.some(message=>message.includes("gyűrű hibás")||message.includes("önmetsző")));
});

test("project serialization and reload preserve compoundPath provenance and rings",()=>{
  const source=project();
  source.objects[0].analysisSource={kind:"m06-image-analysis",regionId:7,ringId:1,role:"outer",topologyValid:true};
  const engine=createVectorEngine({document:source});
  const restored=createVectorEngine();
  restored.loadProject(engine.serialize());
  assert.equal(restored.getDocument().objects[0].rings.length,1);
  assert.equal(restored.getDocument().objects[0].analysisSource.kind,"m06-image-analysis");
});

test("operation validation and planning delegate to the established operation model",()=>{
  const engine=createVectorEngine({document:project()});
  assert.equal(engine.validateOperation(engine.getDocument().objects[0].operation).valid,true);
  assert.equal(engine.buildOperationPlan().length,1);
});

test("selection is pruned when an object is removed or its layer becomes locked",()=>{
  const engine=createVectorEngine({document:project()});
  engine.setSelection(["v1"]);
  engine.removeObject("v1");
  assert.deepEqual(engine.getSelection(),[]);
});


test("profile-scoped undo and redo ignore unrelated VectorEngine history entries",()=>{
 const engine=createVectorEngine({document:project()});
 const unrelated=engine.createObject({id:"unrelated",type:"rect",x:20,y:20,w:5,h:5});
 assert.equal(engine.canUndoObject("v1"),false);
 assert.equal(engine.undo(),true);
 assert.equal(engine.canRedoObject("v1"),false);
 assert.equal(engine.redo(),true);
 engine.updateObject("v1",{w:18});
 assert.equal(engine.canUndoObject("v1"),true);
 assert.equal(engine.undo(),true);
 assert.equal(engine.canRedoObject("v1"),true);
 assert.equal(engine.canUndoObject("unrelated"),false);
 assert.equal(engine.redo(),true);
 assert.equal(engine.getDocument().objects.find(item=>item.id==="v1").w,18);
 assert.ok(unrelated);
});
