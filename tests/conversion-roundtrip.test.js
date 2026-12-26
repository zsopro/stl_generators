import test from "node:test";
import assert from "node:assert/strict";
import {createGenericAsset} from "../js/genericAssetCore.js";
import {exportGenericAssetToOBJ} from "../js/objExporter.js";
import {exportGenericAssetToPLY} from "../js/plyExporter.js";
import {importAny3DModel} from "../js/meshImportAdapters.js";

function namedBlob(blob,name){
 Object.defineProperty(blob,"name",{value:name,configurable:true});
 return blob;
}
const source=()=>createGenericAsset({id:"roundtrip-source",name:"Roundtrip",unit:"mm",meshes:[{
 name:"Two materials",positions:[0,0,0,10,0,0,0,10,0,10,10,0],indices:[0,1,2,1,3,2],
 normals:[0,0,1,0,0,1,0,0,1,0,0,1],uvs:[0,0,1,0,0,1,1,1],
 vertexColors:[255,0,0,255,0,255,0,255,0,0,255,255,255,255,0,255],
 materials:[{name:"Red",color:"#FF0000"},{name:"Blue",color:"#0000FF"}],triangleMaterials:[0,1]
}]});

test("OBJ export/import round-trip retains indexed geometry, normals, UVs and material assignments",async()=>{
 const exported=exportGenericAssetToOBJ(source(),{filename:"roundtrip.obj"});
 const imported=await importAny3DModel(namedBlob(exported.blob,"roundtrip.obj"));
 const mesh=imported.mesh;
 assert.equal(mesh.format,"obj");
 assert.equal(mesh.triangleCount,2);
 assert.deepEqual(Array.from(mesh.indices),[0,1,2,1,3,2]);
 assert.deepEqual(Array.from(mesh.normals),[0,0,1,0,0,1,0,0,1,0,0,1]);
 assert.deepEqual(Array.from(mesh.uvs),[0,0,1,0,0,1,1,1]);
 assert.deepEqual(Array.from(mesh.triangleMaterials),[1,2]);
 assert.deepEqual(mesh.materials.slice(1).map(x=>x.name),["Red","Blue"]);
});

test("binary PLY export/import round-trip retains triangle geometry and RGBA vertex colors",async()=>{
 const exported=exportGenericAssetToPLY(source(),{filename:"roundtrip.ply",encoding:"binary"});
 const imported=await importAny3DModel(namedBlob(exported.blob,"roundtrip.ply"));
 const mesh=imported.mesh;
 assert.equal(mesh.format,"ply");
 assert.equal(mesh.triangleCount,2);
 assert.deepEqual(Array.from(mesh.indices),[0,1,2,1,3,2]);
 assert.deepEqual(Array.from(mesh.vertexColors),[1,0,0,1,0,1,0,1,0,0,1,1,1,1,0,1]);
});


test("3MF export/import round-trip retains millimeter geometry and per-triangle material colors",async()=>{
 const asset=createGenericAsset({id:"roundtrip-3mf",name:"3MF roundtrip",meshes:[{
  name:"Two colored faces",positions:[0,0,0,10,0,0,0,10,0,10,10,0],
  indices:[0,1,2,1,3,2],
  materials:[{name:"Red",color:"#FF0000"},{name:"Blue",color:"#0000FF"}],
  triangleMaterials:[0,1]
 }]});
 const {exportGenericAsset}=await import("../js/exportManager.js");
 const exported=await exportGenericAsset(asset,"3mf");
 const imported=await importAny3DModel(namedBlob(exported.blob,"roundtrip.3mf"));
 const mesh=imported.mesh;
 assert.equal(mesh.format,"3mf");
 assert.equal(mesh.unit,"millimeter");
 assert.equal(mesh.triangleCount,2);
 assert.deepEqual(Array.from(mesh.indices),[0,1,2,1,3,2]);
 assert.equal(mesh.triangleMaterials.length,2);
 const assigned=Array.from(mesh.triangleMaterials).map(index=>mesh.materials[index].color.toUpperCase());
 assert.deepEqual(assigned,["#FF0000FF","#0000FFFF"]);
 assert.equal(mesh.assemblyParts.filter(part=>part.kind==="mesh").length,1);
});
