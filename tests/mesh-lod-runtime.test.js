import test from "node:test";
import assert from "node:assert/strict";
import {createLodDistanceThresholds,createLodScreenSpaceDistances} from "../js/meshLodRuntime.js";
test("runtime LOD thresholds scale with model radius and increase monotonically",()=>{
 const small=createLodDistanceThresholds(3,10),large=createLodDistanceThresholds(3,100);
 assert.deepEqual(small,[25,45,81]);
 assert.deepEqual(large,[250,450,810]);
 assert.ok(small.every((value,index)=>index===0||value>small[index-1]));
});
test("runtime LOD policy rejects unsafe thresholds",()=>{
 assert.throws(()=>createLodDistanceThresholds(-1,10),/levelCount/);
 assert.throws(()=>createLodDistanceThresholds(2,0),/boundingRadius/);
 assert.throws(()=>createLodDistanceThresholds(2,10,{growth:1}),/multipliers/);
});

test("screen-space LOD distances adapt to viewport and camera field of view",()=>{
 const narrow=createLodScreenSpaceDistances(3,10,600,50,[180,90,45]);
 const tall=createLodScreenSpaceDistances(3,10,1200,50,[180,90,45]);
 assert.deepEqual(tall,narrow.map(value=>value*2));
 assert.ok(narrow[0]<narrow[1]&&narrow[1]<narrow[2]);
 assert.throws(()=>createLodScreenSpaceDistances(2,10,600,50,[90,120]),/strictly decreasing/);
});

test("a LOD hiszterézis szintenként azonos, biztonságos tartományban marad",async()=>{
 const {createLodHysteresis}=await import("../js/meshLodRuntime.js");
 assert.deepEqual(createLodHysteresis(3),[0.08,0.08,0.08]);
 assert.deepEqual(createLodHysteresis(0),[]);
 assert.deepEqual(createLodHysteresis(2,{fraction:0.25}),[0.25,0.25]);
 assert.throws(()=>createLodHysteresis(2,{fraction:0}),/hysteresis/);
 assert.throws(()=>createLodHysteresis(2,{fraction:0.75}),/hysteresis/);
 assert.throws(()=>createLodHysteresis(17),/levelCount/);
});

test("a képernyő-alapú LOD-távolságokat csak változáskor kell újraszámolni",async()=>{
 const {lodDistancesNeedRefresh}=await import("../js/meshLodRuntime.js");
 const state={viewportHeight:800,fovDegrees:50,boundingRadius:12};
 assert.equal(lodDistancesNeedRefresh(null,state),true,"első futáskor mindig szükséges");
 assert.equal(lodDistancesNeedRefresh(state,{...state}),false);
 assert.equal(lodDistancesNeedRefresh(state,{...state,viewportHeight:801}),true);
 assert.equal(lodDistancesNeedRefresh(state,{...state,fovDegrees:55}),true);
 assert.equal(lodDistancesNeedRefresh(state,{...state,boundingRadius:12.5}),true);
 assert.equal(lodDistancesNeedRefresh(state,{...state,viewportHeight:NaN}),true,"érvénytelen állapotnál újraszámolunk");
});

test("a viewport hiszterézist állít a LOD szintekre és gyorsítótárazza a távolságokat",async()=>{
 const {readFile}=await import("node:fs/promises");
 const source=await readFile(new URL("../js/threeViewport.js",import.meta.url),"utf8");
 assert.match(source,/createLodHysteresis\(lodSet\.levels\.length/);
 assert.match(source,/lod\.levels\[index \+ 1\]\.hysteresis = hysteresis\[index\]/);
 assert.match(source,/lodDistancesNeedRefresh\(this\._lodDistanceState, state\)/);
});
