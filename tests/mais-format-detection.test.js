import test from "node:test";
import assert from "node:assert/strict";
import { detectAssemblyFileFormat } from "../model_assembly_inspector_selector/core/formatDetection.js";

function namedBlob(content,name,type="application/octet-stream"){
 const blob=new Blob([content],{type});Object.defineProperty(blob,"name",{value:name});return blob;
}
test("detects binary GLB from magic bytes and validates declared length",async()=>{
 const bytes=new Uint8Array(12);bytes.set([0x67,0x6c,0x54,0x46]);new DataView(bytes.buffer).setUint32(4,2,true);new DataView(bytes.buffer).setUint32(8,12,true);
 assert.equal((await detectAssemblyFileFormat(namedBlob(bytes,"model.glb"))).format,"glb");
});
test("rejects a mismatched file extension",async()=>{
 const blob=namedBlob("ply\nformat ascii 1.0\nelement vertex 0\nend_header\n","wrong.obj");
 await assert.rejects(()=>detectAssemblyFileFormat(blob),/does not match/);
});
test("detects PLY from its content header",async()=>{
 const result=await detectAssemblyFileFormat(namedBlob("ply\nformat ascii 1.0\nelement vertex 0\nend_header\n","mesh.ply"));
 assert.equal(result.format,"ply");assert.equal(result.confidence,"strong");
});
test("detects glTF JSON content without requiring optional scene arrays",async()=>{
 const json=JSON.stringify({asset:{version:"2.0"},meshes:[{primitives:[]}]});
 const result=await detectAssemblyFileFormat(namedBlob(json,"scene.gltf"));
 assert.equal(result.format,"gltf");
});
test("detects OBJ geometry declarations",async()=>{
 const obj="# simple mesh\\nv 0 0 0\\nv 1 0 0\\nv 0 1 0\\nf 1 2 3";
 assert.equal((await detectAssemblyFileFormat(namedBlob(obj,"mesh.obj"))).format,"obj");
});
test("detects ASCII STL content",async()=>{
 const stl="solid sample\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid sample";
 assert.equal((await detectAssemblyFileFormat(namedBlob(stl,"mesh.stl"))).kind,"ascii-stl");
});
test("recognizes ZIP container for 3MF but does not claim package validation",async()=>{
 const zip=new Uint8Array([0x50,0x4b,0x03,0x04,0,0,0,0]);
 const result=await detectAssemblyFileFormat(namedBlob(zip,"model.3mf"));
 assert.equal(result.format,"3mf");assert.equal(result.confidence,"container-only");
});
test("rejects unsupported or unrecognizable content",async()=>{
 await assert.rejects(()=>detectAssemblyFileFormat(namedBlob("not a model","model.obj")),/does not match/);
});
