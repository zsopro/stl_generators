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
