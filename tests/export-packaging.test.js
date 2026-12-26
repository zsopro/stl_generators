import test from "node:test";
import assert from "node:assert/strict";
import { createGenericAsset } from "../js/genericAssetCore.js";
import { exportGenericAsset, listExportFormats } from "../js/exportManager.js";
import { packageFilesAsZip } from "../js/zipPackager.js";
import { getExportUiFormats } from "../js/exportManagerUI.js";

test("Generic Asset STL exporter emits binary STL with transformed millimeter coordinates", async () => {
  const asset=createGenericAsset({id:"stl-test",name:"Test STL",meshes:[{
    positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],
    transform:[1,0,0,0,0,1,0,0,0,0,1,0,5,0,0,1]
  }]});
  const result=await exportGenericAsset(asset,"stl");
  const bytes=new Uint8Array(await result.blob.arrayBuffer()),view=new DataView(bytes.buffer);
  assert.equal(bytes.length,134);
  assert.equal(view.getUint32(80,true),1);
  assert.equal(view.getFloat32(96,true),5);
  assert.equal(result.metadata.coordinateUnit,"mm");
  assert.ok(listExportFormats({availableOnly:true}).some(item=>item.id==="stl"));
});

test("standalone Export Manager exposes all registered generic formats", () => {
  const formats=getExportUiFormats({genericOnly:true}).map(item=>item.id);
  assert.deepEqual(formats,["stl","3mf","obj","ply"]);
});

test("ZIP packager stores the OBJ and its MTL companion in one archive", async () => {
  const result=await packageFilesAsZip([
    {filename:"model.obj",blob:new Blob(["o model"])},
    {filename:"model.mtl",blob:new Blob(["newmtl base"])}
  ],{filename:"model_export.zip"});
  const bytes=new Uint8Array(await result.blob.arrayBuffer());
  const view=new DataView(bytes.buffer);
  assert.equal(result.filename,"model_export.zip");
  assert.equal(view.getUint32(0,true),0x04034b50);
  assert.equal(view.getUint32(bytes.length-22,true),0x06054b50);
  assert.equal(view.getUint16(bytes.length-12,true),2);
  assert.ok(new TextDecoder().decode(bytes).includes("model.obj"));
  assert.ok(new TextDecoder().decode(bytes).includes("model.mtl"));
});

test("Generic Asset 3MF exporter writes a ZIP package with material colors and millimeter units", async () => {
  const asset=createGenericAsset({id:"3mf-test",name:"3MF test",meshes:[
    {name:"Base",positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],materials:[{name:"Blue",color:"#3366CC"}],triangleMaterials:[0]},
    {name:"Text",positions:[0,0,1,1,0,1,0,1,1],indices:[0,1,2],materials:[{name:"Orange",color:"#EF8844"}],triangleMaterials:[0]}
  ]});
  const result=await exportGenericAsset(asset,"3mf");
  const bytes=new Uint8Array(await result.blob.arrayBuffer());
  const source=new TextDecoder().decode(bytes);
  assert.equal(new DataView(bytes.buffer).getUint32(0,true),0x04034b50);
  assert.ok(source.includes('unit="millimeter"'));
  assert.ok(source.includes('displaycolor="#3366CCFF"'));
  assert.ok(source.includes('displaycolor="#EF8844FF"'));
  assert.equal(result.metadata.meshCount,2);
  assert.equal(result.metadata.triangleCount,2);
});

test("PLY preserves mixed RGB, RGBA and uncolored meshes with a consistent binary record layout", async () => {
  const asset=createGenericAsset({id:"ply-mixed",name:"Mixed PLY",meshes:[
    {name:"RGB",positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],vertexColors:[255,0,0,0,255,0,0,0,255]},
    {name:"RGBA",positions:[2,0,0,3,0,0,2,1,0],indices:[0,1,2],vertexColors:[10,20,30,40,50,60,70,80,90,100,110,120]},
    {name:"Plain",positions:[4,0,0,5,0,0,4,1,0],indices:[0,1,2]}
  ]});
  const result=await exportGenericAsset(asset,"ply",{encoding:"binary"});
  const bytes=new Uint8Array(await result.blob.arrayBuffer());
  const marker=new TextEncoder().encode("end_header\n");
  let headerEnd=-1;
  outer:for(let i=0;i<=bytes.length-marker.length;i++){for(let j=0;j<marker.length;j++)if(bytes[i+j]!==marker[j])continue outer;headerEnd=i+marker.length;break;}
  assert.ok(headerEnd>0);
  const header=new TextDecoder().decode(bytes.slice(0,headerEnd));
  assert.match(header,/property uchar alpha/);
  const stride=12+4;
  const firstColor=headerEnd+12;
  assert.deepEqual([...bytes.slice(firstColor,firstColor+4)],[255,0,0,255]);
  const secondMeshFirstColor=headerEnd+3*stride+12;
  assert.deepEqual([...bytes.slice(secondMeshFirstColor,secondMeshFirstColor+4)],[10,20,30,40]);
  const thirdMeshFirstColor=headerEnd+6*stride+12;
  assert.deepEqual([...bytes.slice(thirdMeshFirstColor,thirdMeshFirstColor+4)],[200,200,200,255]);
  assert.equal(bytes.length,headerEnd+9*stride+3*13);
});

test("3MF export/import round-trip retains millimeter geometry and triangle material colors",async()=>{
 const {importAny3DModel}=await import("../js/meshImportAdapters.js");
 const asset=createGenericAsset({id:"roundtrip-3mf",name:"3MF round trip",unit:"mm",meshes:[
  {id:"blue-mesh",name:"Blue mesh",positions:[0,0,0,10,0,0,0,10,0],indices:[0,1,2],materials:[{name:"Blue",color:"#3366CC"}],triangleMaterials:[0]},
  {id:"orange-mesh",name:"Orange mesh",positions:[20,0,0,30,0,0,20,10,0],indices:[0,1,2],materials:[{name:"Orange",color:"#EF8844"}],triangleMaterials:[0]}
 ]});
 const exported=await exportGenericAsset(asset,"3mf");
 Object.defineProperty(exported.blob,"name",{value:"roundtrip.3mf"});
 const imported=await importAny3DModel(exported.blob);
 assert.equal(imported.mesh.format,"3mf");
 assert.equal(imported.mesh.triangleCount,2);
 assert.equal(imported.mesh.materials.length,2);
 assert.deepEqual(imported.mesh.materials.map(item=>item.color?.toUpperCase()),["#3366CC","#EF8844"]);
 assert.deepEqual(Array.from(imported.mesh.triangleMaterials),[0,1]);
 assert.equal(imported.mesh.unit,"millimeter");
});
