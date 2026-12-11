import test from "node:test";
import assert from "node:assert/strict";
import { createManifoldKernel } from "../js/parametric3d/manifoldKernel.js";

class FakeManifold {
  static calls=[];
  constructor(mesh=null){this.mesh=mesh;this.deleted=false;}
  static cube(size,center){FakeManifold.calls.push(["cube",size,center]);return new FakeManifold();}
  static cylinder(...args){FakeManifold.calls.push(["cylinder",...args]);return new FakeManifold();}
  static sphere(...args){FakeManifold.calls.push(["sphere",...args]);return new FakeManifold();}
  static levelSet(sdf,bounds,edgeLength){FakeManifold.calls.push(["levelSet",sdf([0,0,0]),sdf([100,100,100]),bounds,edgeLength]);return new FakeManifold();}
  scale(v){FakeManifold.calls.push(["scale",v]);return new FakeManifold();}
  rotate(v){FakeManifold.calls.push(["rotate",v]);return new FakeManifold();}
  translate(v){FakeManifold.calls.push(["translate",v]);return new FakeManifold();}
  add(other){FakeManifold.calls.push(["union"]);return new FakeManifold();}
  subtract(other){FakeManifold.calls.push(["subtract"]);return new FakeManifold();}
  intersect(other){FakeManifold.calls.push(["intersect"]);return new FakeManifold();}
  status(){return 0;}
  isEmpty(){return false;}
  getMesh(){return {numProp:3,vertProperties:new Float32Array([0,0,0,10,0,0,0,10,0,0,0,10]),triVerts:new Uint32Array([0,2,1,0,1,3,0,3,2,1,2,3])};}
  boundingBox(){return {min:[0,0,0],max:[10,10,10]};}
  volume(){return 1000/6;}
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
  assert.equal(result.triangleCount,4);
  assert.ok(Math.abs(result.volumeMm3-1000/6)<1e-8);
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

test("Manifold level-set edge treatment generates rounded and chamfered box meshes",async()=>{
  FakeManifold.calls=[];
  const kernel=createManifoldKernel({moduleFactory:async()=>({setup(){},Manifold:FakeManifold,Mesh:FakeMesh,ErrorStatus:{NoError:0}})});
  const box={...object("box"),parameters:{widthMm:20,depthMm:16,heightMm:12}};
  const fillet=await kernel.edgeTreatment(box,"fillet",2);
  assert.equal(fillet.triangleCount,4);
  const filletCall=FakeManifold.calls.find(call=>call[0]==="levelSet");
  assert.ok(filletCall[1]>0,"rounded-box SDF must be positive inside");
  assert.ok(filletCall[2]<0,"rounded-box SDF must be negative outside");
  const chamfer=await kernel.edgeTreatment(box,"chamfer",2);
  assert.ok(Math.abs(chamfer.volumeMm3-1000/6)<1e-8);
  assert.ok(FakeManifold.calls.filter(call=>call[0]==="levelSet").length===2);
});
test("edge treatment rejects unsupported shapes and unsafe radii",async()=>{
  const kernel=createManifoldKernel({moduleFactory:async()=>({setup(){},Manifold:FakeManifold,Mesh:FakeMesh,ErrorStatus:{NoError:0}})});
  await assert.rejects(()=>kernel.edgeTreatment({...object("sphere"),type:"sphere"},"fillet",2),/csak téglatest/);
  await assert.rejects(()=>kernel.edgeTreatment(object("box"),"fillet",20),/mérete/);
});
