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
  const {engine,bus,a,b}=setup();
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
