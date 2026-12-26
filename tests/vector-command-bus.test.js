import test from "node:test";
import assert from "node:assert/strict";
import {createVectorEngine} from "../js/vector/engine.js";
import {createVectorCommandBus} from "../js/vector/commands.js";

function setup(){
  const engine=createVectorEngine(),a=engine.createObject({type:"rect",x:0,y:0,w:10,h:10}),b=engine.createObject({type:"rect",x:20,y:0,w:10,h:10});
  engine.clearHistory();engine.setSelection([a.id,b.id]);
  return {engine,bus:createVectorCommandBus(engine),a,b};
}
test("multi-object move is a single undoable command",()=>{
  const {engine,bus,a,b}=setup();
  const result=bus.dispatchShortcut({key:"ArrowRight"});
  assert.deepEqual(result.affectedIds,[a.id,b.id]);
  assert.equal(engine.getDocument().objects[0].x,1);
  assert.equal(engine.getDocument().objects[1].x,21);
  assert.equal(engine.undo(),true);
  assert.equal(engine.getDocument().objects[0].x,0);
  assert.equal(engine.getDocument().objects[1].x,20);
});
test("shift-arrow moves ten millimetres and delete removes selected objects",()=>{
  const {engine,bus}=setup();
  bus.dispatchShortcut({key:"ArrowDown",shiftKey:true});
  assert.equal(engine.getDocument().objects[0].y,10);
  bus.dispatchShortcut({key:"Delete"});
  assert.equal(engine.getDocument().objects.length,0);
  engine.undo();
  assert.equal(engine.getDocument().objects.length,2);
});
test("command bus rolls back invalid document mutations",()=>{
  const {engine,bus,a}=setup();
  assert.throws(()=>bus.dispatch("update",{id:a.id,patch:{x:Infinity}}),/érvénytelen dokumentumot/);
  assert.equal(engine.getDocument().objects[0].x,0);
  assert.equal(engine.canUndo,false);
});
test("command bus supports registered extension commands",()=>{
  const {engine,bus,a}=setup();
  bus.register("rename",({id,name})=>{engine.getDocument().objects.find(item=>item.id===id).name=name;return name;});
  assert.equal(bus.dispatch("rename",{id:a.id,name:"Custom"}),"Custom");
  assert.equal(engine.getDocument().objects[0].name,"Custom");
});
test("built-in commands never mutate objects on locked layers",()=>{
  const {engine,bus,a,b}=setup(),lockedLayer=engine.getDocument().layers[0];
  const editableLayer=engine.addLayer({name:"Editable"});
  engine.updateLayer(lockedLayer.id,{locked:true});
  engine.updateObject(b.id,{layerId:editableLayer.id});
  engine.clearHistory();
  assert.deepEqual(bus.dispatch("move",{ids:[a.id],dx:8,dy:0}).affectedIds,[]);
  assert.deepEqual(bus.dispatch("delete",{ids:[a.id]}).affectedIds,[]);
  assert.deepEqual(bus.dispatch("duplicate",{ids:[a.id]}).createdIds,[]);
  assert.equal(bus.dispatch("update",{id:a.id,patch:{x:99}}).updated,false);
  assert.equal(engine.getDocument().objects.length,2);
  assert.equal(engine.getDocument().objects.find(o=>o.id===a.id).x,0);
  assert.equal(engine.canUndo,false);
  assert.equal(engine.canEditObject(a.id),false);
  assert.equal(engine.canEditObject(b.id),true);
  assert.deepEqual(bus.dispatch("move",{ids:[a.id,b.id],dx:2,dy:0}).affectedIds,[b.id]);
  assert.equal(engine.getDocument().objects.find(o=>o.id===a.id).x,0);
  assert.equal(engine.getDocument().objects.find(o=>o.id===b.id).x,22);
});
test("built-in commands never mutate objects on hidden layers",()=>{
  const {engine,bus,a}=setup(),layer=engine.getDocument().layers[0];
  engine.updateLayer(layer.id,{visible:false});
  engine.clearHistory();
  assert.deepEqual(bus.dispatch("move",{ids:[a.id],dx:8,dy:0}).affectedIds,[]);
  assert.deepEqual(bus.dispatch("delete",{ids:[a.id]}).affectedIds,[]);
  assert.deepEqual(bus.dispatch("duplicate",{ids:[a.id]}).createdIds,[]);
  assert.equal(bus.dispatch("update",{id:a.id,patch:{x:99}}).updated,false);
  assert.equal(engine.getDocument().objects.length,2);
  assert.equal(engine.getDocument().objects[0].x,0);
  assert.equal(engine.canUndo,false);
});


test("node command bus inserts a Bezier node with exact de Casteljau handles and supports undo",()=>{
 const engine=createVectorEngine(),curve=engine.createObject({type:"bezier",points:[{x:0,y:0,out:{x:0,y:10}},{x:10,y:0,in:{x:10,y:10}}]});
 engine.clearHistory();const bus=createVectorCommandBus(engine);
 const result=bus.dispatch("addNode",{id:curve.id,index:0}),updated=engine.getDocument().objects[0];
 assert.equal(result.added,true);assert.equal(updated.points.length,3);
 assert.deepEqual(updated.points[1],{x:5,y:7.5,in:{x:2.5,y:7.5},out:{x:7.5,y:7.5},mode:"smooth"});
 assert.equal(engine.undo(),true);assert.equal(engine.getDocument().objects[0].points.length,2);
});
test("node command bus supports midpoint insertion, deletion and minimum point guard",()=>{
 const engine=createVectorEngine(),path=engine.createObject({type:"polyline",points:[{x:0,y:0},{x:10,y:0},{x:10,y:10}]});
 const bus=createVectorCommandBus(engine);engine.clearHistory();
 assert.deepEqual(bus.dispatch("addNode",{id:path.id,index:0}),{added:true,id:path.id,index:1});
 assert.deepEqual(engine.getDocument().objects[0].points[1],{x:5,y:0,in:null,out:null,mode:"corner"});
 assert.equal(bus.dispatch("deleteNode",{id:path.id,index:1}).deleted,true);
 assert.equal(bus.dispatch("deleteNode",{id:path.id,index:0}).deleted,true);
 assert.equal(bus.dispatch("deleteNode",{id:path.id,index:0}).deleted,false);
 assert.equal(engine.getDocument().objects[0].points.length,2);
});
test("node command bus applies corner and symmetric modes and toggles path closure",()=>{
 const engine=createVectorEngine(),path=engine.createObject({type:"bezier",points:[{x:0,y:0},{x:10,y:0},{x:10,y:10}]});
 const bus=createVectorCommandBus(engine);engine.clearHistory();
 bus.dispatch("setNodeMode",{id:path.id,index:1,mode:"symmetric"});
 const point=engine.getDocument().objects[0].points[1];
 assert.deepEqual(point.in,{x:6,y:0});assert.deepEqual(point.out,{x:14,y:0});
 bus.dispatch("setNodeMode",{id:path.id,index:1,mode:"corner"});
 assert.equal(engine.getDocument().objects[0].points[1].in,null);
 assert.equal(bus.dispatch("toggleClosed",{id:path.id}).closed,true);
 assert.equal(bus.dispatch("toggleClosed",{id:path.id}).closed,false);
});
test("node commands cannot edit locked or hidden layer objects",()=>{
 const engine=createVectorEngine(),path=engine.createObject({type:"bezier",points:[{x:0,y:0},{x:10,y:0},{x:10,y:10}]});
 const layer=engine.getDocument().layers[0],bus=createVectorCommandBus(engine);
 engine.updateLayer(layer.id,{locked:true});engine.clearHistory();
 assert.equal(bus.dispatch("addNode",{id:path.id,index:0}).added,false);
 assert.equal(bus.dispatch("deleteNode",{id:path.id,index:0}).deleted,false);
 assert.equal(bus.dispatch("setNodeMode",{id:path.id,index:0,mode:"smooth"}).updated,false);
 assert.equal(bus.dispatch("toggleClosed",{id:path.id}).updated,false);
 assert.equal(engine.getDocument().objects[0].points.length,3);
 assert.equal(engine.canUndo,false);
});
