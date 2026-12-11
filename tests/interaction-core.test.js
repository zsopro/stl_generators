import test from "node:test";
import assert from "node:assert/strict";
import {InteractionCore,validateInteractionAdapter} from "../js/interaction/interactionCore.js";
import {getSelectionHandles,hitSelectionHandle} from "../js/interaction/selectionHandles.js";
import {create3DInteractionAdapter} from "../js/interaction/adapters/3d.js";
import {createLaserInteractionAdapter} from "../js/interaction/adapters/laser.js";
function adapter(){
 const objects={a:{x:10,y:20,width:30,height:40}},selection=["a"],calls=[];
 return {objects,selection,calls,hitTest:()=> "a",screenToWorld:p=>p,getTransform:id=>({...objects[id]}),setTransform:(id,t)=>objects[id]={...t},getSelection:()=>selection.slice(),setSelection:v=>{selection.splice(0,selection.length,...v);},commit:v=>calls.push(["commit",v]),cancel:v=>calls.push(["cancel",v])};
}
test("interaction core selects through the adapter and emits selection state",()=>{const a=adapter(),events=[],core=new InteractionCore(a,{onSelectionChange:v=>events.push(v)});assert.equal(core.selectAt({x:1,y:2}),"a");assert.deepEqual(events,[["a"]]);});
test("interaction core moves selected objects in adapter world coordinates",()=>{const a=adapter(),core=new InteractionCore(a);assert.equal(core.begin("move",{x:1,y:2}),true);core.update({x:6,y:9});assert.deepEqual(a.objects.a,{x:15,y:27,width:30,height:40});core.end();assert.equal(a.calls[0][0],"commit");});
test("interaction core cancel restores the original transform",()=>{const a=adapter(),core=new InteractionCore(a);core.begin("move",{x:0,y:0});core.update({x:20,y:10});core.cancel();assert.deepEqual(a.objects.a,{x:10,y:20,width:30,height:40});assert.equal(a.calls[0][0],"cancel");});
test("adapter validation reports missing capabilities",()=>{assert.throws(()=>validateInteractionAdapter({}),/hitTest/);});
test("selection handles stay the same size in screen pixels across zoom levels",()=>{const a=getSelectionHandles({x:0,y:0,w:100,h:50},{zoom:1}),b=getSelectionHandles({x:0,y:0,w:100,h:50},{zoom:4});assert.equal(a[0].r,4.5);assert.equal(b[0].r,1.125);assert.equal(hitSelectionHandle(b,{x:0,y:0}),b[0]);});
test("3D adapter enforces the same generic interaction contract",()=>{const a=adapter();assert.equal(create3DInteractionAdapter(a).coordinateSpace,"3d-world");});

test("laser adapter routes move, resize and rotate through the shared core in millimetres",()=>{
 const doc={objects:[{id:"laser-1",type:"rect",x:10,y:20,w:30,h:40,points:[],rotation:0}]};
 const adapter=createLaserInteractionAdapter({document:doc,getScreenToWorld:p=>p,getPointerHit:()=>null});
 adapter.setSelection(["laser-1"]);const core=new InteractionCore(adapter);
 core.begin("move",{x:0,y:0});core.update({x:5,y:7});core.end();
 assert.equal(doc.objects[0].x,15);assert.equal(doc.objects[0].y,27);
 core.begin("resize",{x:45,y:67},{handle:"se"});core.update({x:55,y:77});core.end();
 assert.equal(doc.objects[0].w,40);assert.equal(doc.objects[0].h,50);
 const pivot={x:35,y:52},start={x:50,y:52},end={x:35,y:67};
 core.begin("rotate",start);core.update(end);core.end();
 assert.ok(Math.abs(doc.objects[0].rotation-90)<1e-8);
});
