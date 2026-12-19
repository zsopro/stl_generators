import test from "node:test";
import assert from "node:assert/strict";
import {createLinearPattern,createRadialPattern,mirrorObjects} from "../js/parametric3d/patternOperations.js";
const source=[{id:"a",name:"Elem",type:"box",parameters:{widthMm:2,depthMm:2,heightMm:2},transform:{position:[10,0,0],rotationDeg:[0,0,0],scale:[1,1,1]},visible:true,locked:false}];
test("linear pattern creates deterministic offsets without mutating source",()=>{const out=createLinearPattern(source,{count:3,spacingMm:[5,0,2]});assert.equal(out.length,3);assert.deepEqual(out.map(o=>o.transform.position),[[10,0,0],[15,0,2],[20,0,4]]);assert.equal(source[0].id,"a");});
test("radial pattern rotates positions around selected axis",()=>{const out=createRadialPattern(source,{count:4,axis:"z"});assert.equal(out.length,4);assert.ok(Math.abs(out[1].transform.position[0])<1e-8);assert.ok(Math.abs(out[1].transform.position[1]-10)<1e-8);});
test("mirror reflects across a plane and rejects invalid axes",()=>{const out=mirrorObjects(source,{axis:"x",planeOffsetMm:0});assert.equal(out[0].transform.position[0],-10);assert.equal(out[0].transform.scale[0],-1);assert.throws(()=>mirrorObjects(source,{axis:"q"}),/valid axis/);});
