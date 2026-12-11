import test from "node:test";
import assert from "node:assert/strict";
import { createManifoldKernel } from "../js/parametric3d/manifoldKernel.js";

class FakeManifold {
  static calls=[];
  constructor(mesh=null){this.mesh=mesh;this.deleted=false;}
  static cube(size,center){FakeManifold.calls.push(["cube",size,center]);return new FakeManifold();}
  static cylinder(...args){FakeManifold.calls.push(["cylinder",...args]);return new FakeManifold();}
  static sphere(...args){FakeManifold.calls.push(["sphere",...args]);return new FakeManifold();}
  scale(v){FakeManifold.calls.push(["scale",v]);return new FakeManifold();}
  rotate(v){FakeManifold.calls.push(["rotate",v]);return new FakeManifold();}
  translate(v){FakeManifold.calls.push(["translate",v]);return new FakeManifold();}
  add(other){FakeManifold.calls.push(["union"]);return new FakeManifold();}
  subtract(other){FakeManifold.calls.push(["subtract"]);return new FakeManifold();}
  intersect(other){FakeManifold.calls.push(["intersect"]);return new FakeManifold();}
  status(){return 0;}
  isEmpty(){return false;}
  getMesh(){return {numProp:3,vertProperties:new Float32Array([0,0,0,10,0,0,0,10,0,0,0,10]),triVerts:new Uint32Array([0,1,2,0,2,3])};}
  boundingBox(){return {min:[0,0,0],max:[10,10,10]};}
  volume(){return 100;}
  delete(){this.deleted=true;}
}
class FakeMesh { constructor(data){this.data=data;} merge(){return this;} }
const object=(id,x=0)=>({id,type:"box",parameters:{widthMm:10,depthMm:10,heightMm:10},transform:{position:[x,0,0],rotationDeg:[0,0,0],scale:[1,1,1]}});

test("Manifold WASM initializes once and performs a Boolean union",async()=>{
  FakeManifold.calls=[];
  let initCount=0;
  const kernel=createManifoldKernel({moduleFactory:async()=>({setup(){initCount++;},Manifold:FakeManifold,Mesh:FakeMesh,ErrorStatus:{NoError:0}})});
  const result=await kernel.booleanOperation([object("a"),object("b",5)],"union");
  assert.equal(initCount,1);
  assert.equal(result.triangleCount,2);
  assert.equal(result.volumeMm3,100);
  assert.ok(result.positions.every(Number.isFinite));
  assert.deepEqual(FakeManifold.calls.filter(call=>call[0]==="union").length,1);
  await kernel.booleanOperation([object("a"),object("b",5)],"subtract");
  assert.equal(initCount,1);
});

test("Manifold adapter supports intersection and rejects unsupported operations",async()=>{
  FakeManifold.calls=[];
  const kernel=createManifoldKernel({moduleFactory:async()=>({setup(){},Manifold:FakeManifold,Mesh:FakeMesh,ErrorStatus:{NoError:0}})});
  await kernel.booleanOperation([object("a"),object("b")],"intersect");
  assert.ok(FakeManifold.calls.some(call=>call[0]==="intersect"));
  await assert.rejects(()=>kernel.booleanOperation([object("a"),object("b")],"fillet"),/Ismeretlen Boolean művelet/);
  await assert.rejects(()=>kernel.booleanOperation([object("a")],"union"),/pontosan két/);
});
