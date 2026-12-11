import test from "node:test";
import assert from "node:assert/strict";
import { createRepairSurfaceAnchor, RepairViewerTools } from "../js/intelligentMeshRepair/repairViewerTools.js";

class Vector3 {
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z;}
  clone(){return new Vector3(this.x,this.y,this.z);}
  fromBufferAttribute(attribute,index){
    this.x=attribute.getX(index);this.y=attribute.getY(index);this.z=attribute.getZ(index);return this;
  }
}
function barycentric(point,a,b,c,target){
  const v0={x:b.x-a.x,y:b.y-a.y,z:b.z-a.z};
  const v1={x:c.x-a.x,y:c.y-a.y,z:c.z-a.z};
  const v2={x:point.x-a.x,y:point.y-a.y,z:point.z-a.z};
  const dot=(u,v)=>u.x*v.x+u.y*v.y+u.z*v.z;
  const d00=dot(v0,v0),d01=dot(v0,v1),d11=dot(v1,v1),d20=dot(v2,v0),d21=dot(v2,v1);
  const denominator=d00*d11-d01*d01;
  const v=(d11*d20-d01*d21)/denominator;
  const w=(d00*d21-d01*d20)/denominator;
  target.x=1-v-w;target.y=v;target.z=w;return target;
}
const THREE={Vector3,Triangle:{getBarycoord:barycentric}};

test("surface anchor records face index and barycentric coordinates in source mesh space",()=>{
  const values=[0,0,0,2,0,0,0,2,0];
  const attribute={
    getX:i=>values[i*3],getY:i=>values[i*3+1],getZ:i=>values[i*3+2]
  };
  const object={
    geometry:{getAttribute:name=>name==="position"?attribute:null},
    worldToLocal(point){point.x-=10;point.y+=3;return point;}
  };
  const intersection={
    faceIndex:0,face:{a:0,b:1,c:2},point:new Vector3(10.5,-2.5,0)
  };
  const anchor=createRepairSurfaceAnchor(THREE,object,intersection);
  assert.equal(anchor.faceIndex,0);
  assert.ok(Math.abs(anchor.barycentric[0]-0.5)<1e-6);
  assert.ok(Math.abs(anchor.barycentric[1]-0.25)<1e-6);
  assert.ok(Math.abs(anchor.barycentric[2]-0.25)<1e-6);
});

function createPointerHarness() {
  const tool = Object.create(RepairViewerTools.prototype);
  Object.assign(tool, {
    mode: "point",
    pointerIds: new Set(),
    pointerStarts: new Map(),
    pointerMoveThreshold: 8,
    multiTouch: false,
    pendingAnchor: null,
    pick: () => ({ faceIndex: 0, barycentric: [1, 0, 0] }),
    committed: [],
    commit(anchor) { this.committed.push(anchor); }
  });
  return tool;
}

test("single pointer tap creates one guidance mark", () => {
  const tool = createPointerHarness();
  const event = { pointerId: 1, pointerType: "touch", button: 0, clientX: 20, clientY: 30 };
  tool.handlePointerDown(event);
  tool.handlePointerUp(event);
  assert.equal(tool.committed.length, 1);
  assert.equal(tool.pointerIds.size, 0);
});

test("single pointer drag does not create an accidental guidance mark", () => {
  const tool = createPointerHarness();
  tool.handlePointerDown({ pointerId: 1, pointerType: "touch", button: 0, clientX: 20, clientY: 30 });
  tool.handlePointerMove({ pointerId: 1, clientX: 35, clientY: 30 });
  tool.handlePointerUp({ pointerId: 1, clientX: 35, clientY: 30 });
  assert.equal(tool.committed.length, 0);
  assert.equal(tool.pointerIds.size, 0);
});

test("multi-touch gesture never creates a guidance mark", () => {
  const tool = createPointerHarness();
  tool.handlePointerDown({ pointerId: 1, pointerType: "touch", button: 0, clientX: 20, clientY: 30 });
  tool.handlePointerDown({ pointerId: 2, pointerType: "touch", button: 0, clientX: 40, clientY: 30 });
  tool.handlePointerUp({ pointerId: 1, clientX: 20, clientY: 30 });
  tool.handlePointerUp({ pointerId: 2, clientX: 40, clientY: 30 });
  assert.equal(tool.committed.length, 0);
  assert.equal(tool.pointerIds.size, 0);
});

