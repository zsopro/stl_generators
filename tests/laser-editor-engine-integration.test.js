import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createVectorEngine} from "../js/vector/engine.js";

test("laser editor delegates document lifecycle and history to the shared VectorEngine",async()=>{
  const source=await readFile(new URL("../js/vector/editor.js",import.meta.url),"utf8");
  assert.match(source,/const engine=createVectorEngine\(\)/);
  assert.match(source,/const history=engine\.history/);
  assert.match(source,/engine\.serialize\(\)/);
  assert.match(source,/engine\.loadProject\(/);
  assert.match(source,/engine\.undo\(\)/);
  assert.match(source,/engine\.redo\(\)/);
  assert.match(source,/engine\.updateObject\(/);
  assert.match(source,/engine\.updateLayer\(/);
  assert.match(source,/engine\.addLayer\(/);
  assert.match(source,/engine\.removeLayer\(/);
  assert.match(source,/engine\.moveObjectsToLayer\(/);
  assert.match(source,/engine\.transact\(/);
  assert.match(source,/engine\.createObject\(/);
  assert.match(source,/engine\.recordExternalMutation\(/);
  assert.doesNotMatch(source,/snapshot\(\);const o=addObject\(doc/);
  assert.match(source,/commandBus\.dispatch\("duplicate"/);
  assert.doesNotMatch(source,/new SnapshotHistory/);
});
test("shared engine owns document identity across undo and redo",()=>{
  const engine=createVectorEngine(),created=engine.createObject({type:"rect",x:1,y:2,w:3,h:4});
  engine.clearHistory();
  engine.updateObject(created.id,{x:10});
  assert.equal(engine.getDocument().objects[0].x,10);
  assert.equal(engine.undo(),true);
  assert.equal(engine.getDocument().objects[0].x,1);
  assert.equal(engine.redo(),true);
  assert.equal(engine.getDocument().objects[0].x,10);
});


test("laser editor routes toolbar, keyboard and node editing through the transactional command bus",async()=>{
 const source=await readFile(new URL("../js/vector/editor.js",import.meta.url),"utf8");
 assert.match(source,/commandBus\.dispatch\("delete"/);
 assert.match(source,/commandBus\.dispatch\("duplicate"/);
 assert.match(source,/commandBus\.dispatch\("addNode"/);
 assert.match(source,/commandBus\.dispatch\("deleteNode"/);
 assert.match(source,/commandBus\.dispatch\("setNodeMode"/);
 assert.match(source,/commandBus\.dispatch\("toggleClosed"/);
 assert.match(source,/commandBus\.dispatchShortcut\(\{key:e\.key,ctrlKey:e\.ctrlKey/);
});
