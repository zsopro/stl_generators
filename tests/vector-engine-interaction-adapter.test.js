import test from "node:test";
import assert from "node:assert/strict";
import {createVectorEngine} from "../js/vector/engine.js";
import {InteractionCore} from "../js/interaction/interactionCore.js";
import {createVectorEngineInteractionAdapter} from "../js/interaction/adapters/vectorEngine.js";

function setup(){
  const engine=createVectorEngine(),object=engine.createObject({type:"rect",x:10,y:20,w:30,h:40});
  engine.clearHistory();engine.setSelection([object.id]);
  const adapter=createVectorEngineInteractionAdapter(engine,{screenToWorld:p=>p});
  return {engine,object,core:new InteractionCore(adapter)};
}
test("a completed pointer gesture becomes exactly one engine undo step",()=>{
  const {engine,object,core}=setup();
  assert.equal(core.begin("move",{x:0,y:0}),true);
  core.update({x:5,y:-3});core.update({x:8,y:4});core.end();
  assert.deepEqual({x:object.x,y:object.y},{x:18,y:24});
  assert.equal(engine.canUndo,true);
  assert.equal(engine.undo(),true);
  assert.deepEqual({x:engine.getDocument().objects[0].x,y:engine.getDocument().objects[0].y},{x:10,y:20});
});
test("cancelled pointer gesture restores the complete engine snapshot without history",()=>{
  const {engine,object,core}=setup();
  const before=engine.snapshot();
  core.begin("move",{x:0,y:0});core.update({x:50,y:50});core.cancel();
  assert.deepEqual(engine.snapshot(),before);
  assert.equal(engine.canUndo,false);
});
test("engine adapter ignores missing hit targets and preserves selection contract",()=>{
  const {engine,object,core}=setup();
  assert.equal(core.selectAt({x:0,y:0}),null);
  assert.deepEqual(engine.getSelection(),[]);
});
