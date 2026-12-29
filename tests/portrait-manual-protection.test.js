import test from "node:test";
import assert from "node:assert/strict";
import {createPortraitProtectionMask,paintPortraitProtectionStroke,restorePortraitProtectionStroke} from "../portrait-relief-studio/core/portraitManualProtection.js";

test("M10.4: manual protection brush paints smooth, bounded protection",()=>{
 const mask=createPortraitProtectionMask(32,24);
 const result=paintPortraitProtectionStroke(mask,32,24,[{x:12,y:12},{x:20,y:12}],{radius:4,strength:1,hardness:.5});
 assert.ok(result.changedPixels>0); assert.equal(mask[12*32+16],255); assert.equal(mask[0],0);
});
test("M10.4: erase and undo/redo restore exact mask bytes",()=>{
 const mask=createPortraitProtectionMask(20,20);
 const add=paintPortraitProtectionStroke(mask,20,20,[{x:10,y:10}],{radius:5});
 const snapshot=mask.slice();
 const erase=paintPortraitProtectionStroke(mask,20,20,[{x:10,y:10}],{radius:5,mode:"erase"});
 assert.ok(mask.every(v=>v===0));
 restorePortraitProtectionStroke(mask,erase.delta,"undo"); assert.deepEqual(mask,snapshot);
 restorePortraitProtectionStroke(mask,erase.delta,"redo"); assert.ok(mask.every(v=>v===0));
 restorePortraitProtectionStroke(mask,add.delta,"undo"); assert.ok(mask.every(v=>v===0));
});
test("M10.4: rejects malformed input and clips strokes at image edges",()=>{
 const mask=createPortraitProtectionMask(8,8);
 assert.throws(()=>paintPortraitProtectionStroke(mask,8,8,[]),TypeError);
 const result=paintPortraitProtectionStroke(mask,8,8,[{x:0,y:0}],{radius:10});
 assert.ok(result.changedPixels<=64); assert.equal(mask.length,64);
});
test("M10.4: partial-strength eraser reduces the entire covered protection footprint evenly",()=>{
 const mask=createPortraitProtectionMask(20,20,255);
 paintPortraitProtectionStroke(mask,20,20,[{x:10,y:10}],{radius:4,mode:"erase",strength:.5,hardness:.1});
 assert.equal(mask[10*20+10],128);
 assert.equal(mask[10*20+6],128);
 assert.equal(mask[0],255);
});
