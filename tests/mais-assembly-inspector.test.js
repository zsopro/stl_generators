import test from "node:test";
import assert from "node:assert/strict";
import { inspectAssembly } from "../model_assembly_inspector_selector/core/assemblyInspector.js";

function namedBlob(text,name){
  const blob=new Blob([text],{type:"text/plain"});
  Object.defineProperty(blob,"name",{value:name});
  return blob;
}

test("MAIS keeps OBJ object and group boundaries as separate selectable components",async()=>{
  const obj=[
    "o Base",
    "v 0 0 0","v 1 0 0","v 0 1 0",
    "f 1 2 3",
    "g Lid",
    "v 0 0 1","v 1 0 1","v 0 1 1",
    "f 4 5 6"
  ].join("\n");
  const result=await inspectAssembly(namedBlob(obj,"assembly.obj"));
  assert.equal(result.adapterStatus,"native-scene-assembly");
  assert.equal(result.assembly.components.length,2);
  assert.deepEqual(result.assembly.components.map(x=>x.name),["Base","Base / Lid"]);
  assert.deepEqual(result.assembly.components.map(x=>x.triangleCount),[1,1]);
});

test("MAIS rejects file content that does not match the supported extension",async()=>{
  await assert.rejects(()=>inspectAssembly(namedBlob("not a mesh","fake.obj")),/does not match/);
});

test("MAIS welds duplicated STL facet vertices before separating disconnected shells",async()=>{
  const facet=(a,b,c)=>`facet normal 0 0 1\nouter loop\nvertex ${a.join(" ")}\nvertex ${b.join(" ")}\nvertex ${c.join(" ")}\nendloop\nendfacet`;
  const stl=["solid shells",
    facet([0,0,0],[1,0,0],[0,1,0]),
    facet([0,0,0],[-1,0,0],[0,-1,0]),
    facet([10,0,0],[11,0,0],[10,1,0]),
    "endsolid shells"].join("\n");
  const result=await inspectAssembly(namedBlob(stl,"shells.stl"));
  assert.equal(result.assembly.components.length,2);
  assert.deepEqual(result.assembly.components.map(x=>x.triangleCount),[2,1]);
  assert.ok(result.assembly.components.every(x=>x.metadata.splitMethod==="welded-vertex-connectivity"));
});

test("MAIS keeps a single-object PLY selectable and retains its geometry attributes",async()=>{
  const ply=[
    "ply","format ascii 1.0","element vertex 3",
    "property float x","property float y","property float z",
    "element face 1","property list uchar int vertex_indices","end_header",
    "0 0 0","1 0 0","0 1 0","3 0 1 2"
  ].join("\n");
  const result=await inspectAssembly(namedBlob(ply,"single.ply"));
  const component=result.assembly.components[0];
  assert.equal(result.assembly.components.length,1);
  assert.equal(component.kind,"mesh");
  assert.equal(component.selectable,true);
  assert.equal(component.triangleCount,1);
  assert.deepEqual(Array.from(component.geometry.indices),[0,1,2]);
});
