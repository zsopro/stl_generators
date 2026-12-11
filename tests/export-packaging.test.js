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
