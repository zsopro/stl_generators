import test from "node:test";
import assert from "node:assert/strict";
import {createViewportTransform,worldToScreen,screenToWorld,panViewport,zoomViewportAt,fitBounds} from "../js/vector/viewport.js";

test("world and screen coordinates round-trip",()=>{
  const viewport={x:120,y:-35,scale:2.5},world={x:12.4,y:-8.2};
  const screen=worldToScreen(world,viewport);
  assert.deepEqual(screenToWorld(screen,viewport),world);
  assert.deepEqual(createViewportTransform(viewport).worldToScreen(world),screen);
});
test("panning changes screen translation but not scale",()=>{
  assert.deepEqual(panViewport({x:10,y:20,scale:2},{x:-5,y:7}),{x:5,y:27,scale:2});
});
test("zoom at anchor keeps the same world coordinate under the pointer",()=>{
  const before={x:50,y:30,scale:2},anchor={x:240,y:160};
  const world=screenToWorld(anchor,before),after=zoomViewportAt(before,anchor,3);
  assert.deepEqual(screenToWorld(anchor,after),world);
  assert.equal(after.scale,6);
});
test("zoom clamps scale and rejects invalid factors",()=>{
  assert.equal(zoomViewportAt({x:0,y:0,scale:2},{x:0,y:0},100,{maxScale:8}).scale,8);
  assert.throws(()=>zoomViewportAt({x:0,y:0,scale:1},{x:0,y:0},0));
});
test("fit bounds centers geometry inside the viewport",()=>{
  const result=fitBounds({x:10,y:20,w:100,h:50},{width:400,height:300},{padding:20});
  const center=worldToScreen({x:60,y:45},result);
  assert.deepEqual(center,{x:200,y:150});
});
