import test from "node:test";
import assert from "node:assert/strict";
import { createGenericAsset } from "../js/genericAssetCore.js";
import { packageFilesAsZip } from "../js/zipPackager.js";
import { validateThreeMFBlob } from "../js/threeMFValidator.js";
import { withTestDomParser } from "./helpers/xmlDomParser.js";
import { exportGenericAssetTo3MF } from "../js/threeMFGenericExporter.js";
import { exportGenericAsset, getExportCapabilities, getExportFormat, listExportFormats, planExport, registerExporter, unregisterExporter } from "../js/exportManager.js";

function sampleAsset() {
  return createGenericAsset({
    id: "test-cube", name: "Test cube", meshes: [{
      positions: [0,0,0, 1,0,0, 0,1,0],
      indices: [0,1,2],
      materials: [{ name: "red", color: "#ff0000" }],
      triangleMaterials: [0]
    }]
  });
}

test("export format registry lists planned formats without claiming they are implemented", () => {
  const formats = listExportFormats();
  assert.ok(formats.some(item => item.id === "obj"));
  assert.ok(formats.some(item => item.id === "step"));
  assert.equal(getExportFormat("glb").status, "planned");
  assert.deepEqual(listExportFormats({ availableOnly: true }).map(item => item.id).sort(), ["3mf", "obj", "ply", "stl"]);
});

test("capability inspection validates the asset and reports absent data", () => {
  const caps = getExportCapabilities(sampleAsset());
  assert.equal(caps.meshCount, 1);
  assert.equal(caps.hasMaterials, true);
  assert.equal(caps.hasNormals, false);
  assert.equal(caps.hasTextures, false);
});

test("export plan explains missing texture and CAD capabilities", () => {
  const asset = sampleAsset();
  const glb = planExport(asset, "glb");
  assert.equal(glb.available, false);
  assert.ok(glb.warnings.some(item => item.includes("Texture")));
  const step = planExport(asset, "step");
  assert.ok(step.warnings.some(item => item.includes("B-rep")));
});

test("registered adapter is invoked with validated asset and returns normalized metadata", async () => {
  const asset = sampleAsset();
  registerExporter("amf", async ({ asset: received, options }) => ({
    blob: new Blob(["obj"], { type: "text/plain" }),
    filename: options.filename || "asset.obj",
    assetId: received.id
  }));
  try {
    const result = await exportGenericAsset(asset, "amf", { filename: "cube.amf" });
    assert.equal(result.filename, "cube.amf");
    assert.equal(result.assetId, "test-cube");
    assert.equal(result.format, "amf");
    assert.equal(result.validation.triangleCount, 1);
  } finally {
    unregisterExporter("amf");
  }
});

test("export manager rejects unknown formats and unavailable adapters", async () => {
  assert.throws(() => getExportFormat("unknown"), /unknown format/);
  await assert.rejects(() => exportGenericAsset(sampleAsset(), "amf"), /not implemented yet/);
});

test("OBJ adapter writes multiple meshes, transformed vertices, faces and companion MTL", async () => {
  const asset = createGenericAsset({
    id: "obj-scene", name: "OBJ scene", meshes: [
      { name: "Part A", positions: [0,0,0, 1,0,0, 0,1,0], indices: [0,1,2], materials: [{ name: "Red", color: "#ff0000" }], triangleMaterials: [0] },
      { name: "Part B", positions: [0,0,0, 1,0,0, 0,1,0], indices: [0,1,2], transform: [1,0,0,0, 0,1,0,0, 0,0,1,0, 5,0,0,1] }
    ]
  });
  const result = await exportGenericAsset(asset, "obj");
  const source = await result.blob.text();
  assert.match(source, /mtllib OBJ_scene\.mtl/);
  assert.match(source, /v 5\.0000000 0\.0000000 0\.0000000/);
  assert.match(source, /f 4 5 6/);
  assert.equal(result.companionFiles.length, 1);
  assert.match(await result.companionFiles[0].blob.text(), /newmtl Red/);
});

test("PLY adapter writes ASCII geometry and per-vertex RGB colors", async () => {
  const asset = createGenericAsset({
    id: "ply-color", name: "Color mesh", meshes: [{
      positions: [0,0,0, 1,0,0, 0,1,0], indices: [0,1,2],
      vertexColors: [255,0,0, 0,255,0, 0,0,255]
    }]
  });
  const result = await exportGenericAsset(asset, "ply", { encoding: "ascii" });
  const source = await result.blob.text();
  assert.match(source, /format ascii 1\.0/);
  assert.match(source, /property uchar red/);
  assert.match(source, /255 0 0/);
  assert.match(source, /3 0 1 2/);
  assert.equal(result.metadata.hasVertexColors, true);
});

test("PLY adapter writes valid binary little-endian records", async () => {
  const asset = createGenericAsset({ id: "ply-binary", meshes: [{
    positions: [0,0,0, 1,0,0, 0,1,0], indices: [0,1,2],
    normals: [0,0,1, 0,0,1, 0,0,1], vertexColors: [255,0,0, 0,255,0, 0,0,255]
  }] });
  const result = await exportGenericAsset(asset, "ply", { encoding: "binary" });
  const bytes = new Uint8Array(await result.blob.arrayBuffer());
  const header = new TextDecoder().decode(bytes.slice(0, 400));
  assert.match(header, /format binary_little_endian 1\.0/);
  assert.match(header, /element vertex 3/);
  assert.equal(result.metadata.faceCount, 1);
});


test("Three.js glTF and GLB adapters register in the shared Export Manager", async () => {
  class Scene { constructor(){this.children=[];} add(item){this.children.push(item);} }
  class Group extends Scene { constructor(){super();this.scale={setScalar:value=>{this.scaleValue=value;}};} }
  class BufferGeometry { setAttribute(){} setIndex(){} addGroup(){} computeVertexNormals(){} }
  class Mesh { constructor(geometry,material){this.geometry=geometry;this.material=material;this.matrix={fromArray(){}};} }
  class Material { constructor(options){Object.assign(this,options);} }
  class Color { constructor(value){this.value=value;} }
  class BufferAttribute { constructor(array,itemSize,normalized){Object.assign(this,{array,itemSize,normalized});} }
  class Float32BufferAttribute extends BufferAttribute {}
  class Uint8BufferAttribute extends BufferAttribute {}
  class GLTFExporter {
    parse(scene,onDone,onError,options){
      try { onDone(options.binary ? new Uint8Array([1,2,3]).buffer : { asset:{version:"2.0"}, scenes:[{}] }); }
      catch(error){onError(error);}
    }
  }
  const { registerThreeGltfExporters } = await import("../js/exportManager.js");
  const THREE={Scene,Group,BufferGeometry,Mesh,MeshStandardMaterial:Material,Color,Float32BufferAttribute,Uint8BufferAttribute};
  const registered=registerThreeGltfExporters({THREE,GLTFExporter});
  try {
    assert.deepEqual(registered.map(item=>item.id),["gltf","glb"]);
    assert.equal(getExportFormat("gltf").status,"available");
    assert.equal(getExportFormat("glb").status,"available");
    const asset=sampleAsset();
    const gltf=await exportGenericAsset(asset,"gltf",{filename:"cube.gltf"});
    const glb=await exportGenericAsset(asset,"glb",{filename:"cube.glb"});
    assert.equal(gltf.filename,"cube.gltf");
    assert.equal(glb.filename,"cube.glb");
    assert.match(await gltf.blob.text(),/"version": "2.0"/);
    assert.deepEqual([...new Uint8Array(await glb.blob.arrayBuffer())],[1,2,3]);
    assert.equal(gltf.metadata.unitScale,0.001);
  } finally {
    unregisterExporter("gltf");
    unregisterExporter("glb");
  }
});


test("glTF export plan reports UV2 as a separate required capability",()=>{
 const asset=createGenericAsset({id:"uv2-capability",meshes:[{positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],uvs:[0,0,1,0,0,1],uv2:[0.1,0.1,0.9,0.1,0.1,0.9]}]});
 const caps=getExportCapabilities(asset);
 assert.equal(caps.hasUv2,true);
 const plan=planExport(asset,"glb");
 assert.ok(!plan.warnings.some(item=>item.includes("TEXCOORD_1")));
});

const closedCubePositions=[0,0,0,1,0,0,1,1,0,0,1,0,0,0,1,1,0,1,1,1,1,0,1,1];
const closedCubeIndices=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7];
test("generic 3MF keeps overlapping multi-material meshes as separate objects",async()=>{
 const asset=createGenericAsset({id:"overlapping-color-shells",name:"Overlapping color shells",meshes:[
  {id:"red-shell",name:"Red shell",positions:closedCubePositions,indices:closedCubeIndices,materials:[{name:"Red",color:"#FF0000"}]},
  {id:"blue-shell",name:"Blue shell",positions:closedCubePositions,indices:closedCubeIndices,materials:[{name:"Blue",color:"#0000FF"}]}
 ]});
 const result=await exportGenericAssetTo3MF(asset);
 assert.equal(result.blob.type,"model/3mf");
 assert.deepEqual(result.metadata,{meshCount:2,objectCount:2,partObjectCount:2,vertexCount:16,triangleCount:24,materialCount:2,coordinateUnit:"mm",slicerTarget:"generic",assembly:null});
 assert.equal(result.slicerPaint.paintedTriangles,0);
 assert.deepEqual(result.warnings,[]);
});
test("összeillesztett Bambu export minden eltérő filamentet explicit fest",async()=>{
 // A komponens-burkolón keresztül hivatkozott alkatrészek nem build itemek, ezért a
 // Bambu objektum-beállítása (model_settings.config) nem feltétlenül érvényesül rájuk.
 // Ilyenkor az alap-extrudernek 1-nek kell maradnia, és minden eltérő filamentnek
 // explicit festést kell kapnia, különben a festetlen háromszögek az 1. filamentre esnének.
 const asset=createGenericAsset({id:"asm",name:"Asm",meshes:[
  {id:"red",name:"Red",positions:closedCubePositions,indices:closedCubeIndices,materials:[{name:"Red",color:"#FF0000"}]},
  {id:"blue",name:"Blue",positions:closedCubePositions,indices:closedCubeIndices,materials:[{name:"Blue",color:"#0000FF"}]}
 ]});
 const plain=await exportGenericAssetTo3MF(asset,{slicerTarget:"bambu"});
 assert.deepEqual(plain.slicerPaint.objectExtruders.map(i=>i.extruder),[1,2],"külön build itemeknél a domináns filament az alap");
 assert.equal(plain.slicerPaint.paintedTriangles,0);

 const assembled=await exportGenericAssetTo3MF(asset,{slicerTarget:"bambu",assembly:true});
 assert.deepEqual(assembled.slicerPaint.objectExtruders.map(i=>i.extruder),[1,1],"összeillesztve az alap mindig az 1. filament");
 assert.ok(assembled.slicerPaint.paintedTriangles>0,"a 2. filament háromszögei explicit festést kapnak");
 assert.ok(assembled.warnings.some(t=>/objektum-extrudere nem feltétlenül érvényesül/.test(t)),"a korlát figyelmeztetésként megjelenik");
});
test("generic 3MF rejects invalid triangle indices",async()=>{
 const asset=sampleAsset();
 asset.meshes[0].indices[0]=99;
 await assert.rejects(()=>exportGenericAssetTo3MF(asset),/érvénytelen index/i);
});

/** Két, egymás mellé helyezett zárt tetraéder, alkatrészenként saját színnel. */
function twoPartAsset() {
  const mesh=(offset,color)=>({
    positions:[0,0,0, 1,0,0, 0,1,0, 0,0,1].flatMap((value,index)=>index%3===0?[]:[]).length?[]:[0+offset,0,0, 1+offset,0,0, 0+offset,1,0, 0+offset,0,1],
    indices:[0,2,1, 0,1,3, 0,3,2, 1,2,3],
    materials:[{name:color,color}],triangleMaterials:[0,0,0,0]
  });
  return createGenericAsset({id:"two-part",name:"Két alkatrész",meshes:[
    {id:"part-1",name:"Piros fél",...mesh(0,"#ff0000")},
    {id:"part-2",name:"Kék fél",...mesh(3,"#0000ff")}
  ]});
}
async function modelXmlOf(result) {
  return new TextDecoder().decode(new Uint8Array(await result.blob.arrayBuffer())).match(/<model[\s\S]*<\/model>/)[0];
}

test("3MF assembly export emits one build item whose components reference the part objects", async () => {
  const result=await exportGenericAssetTo3MF(twoPartAsset(),{assembly:true});
  const xml=await modelXmlOf(result);
  assert.equal((xml.match(/<item /g)||[]).length,1);
  assert.match(xml,/<object id="5" name="Két alkatrész" type="model"><components><component objectid="3"\/><component objectid="4"\/><\/components><\/object><\/resources><build><item objectid="5"\/>/);
  assert.ok(xml.indexOf('<object id="4"')<xml.indexOf('<components>'),"a komponenseket a hivatkozott objektumok után kell kiírni");
  assert.equal(result.metadata.assembly.componentCount,2);
  assert.equal(result.metadata.partObjectCount,2);
  await withTestDomParser(async()=>{
    const report=await validateThreeMFBlob(result.blob);
    assert.equal(report.valid,true);
    assert.equal(report.buildItemCount,1);
    assert.equal(report.componentCount,2);
    assert.equal(report.assemblyObjectCount,1);
    assert.equal(report.materialCount,2);
    assert.equal(report.triangleCount,8);
  });
});

test("3MF export keeps separate build items and no components by default", async () => {
  const result=await exportGenericAssetTo3MF(twoPartAsset());
  const xml=await modelXmlOf(result);
  assert.equal((xml.match(/<item /g)||[]).length,2);
  assert.doesNotMatch(xml,/<component/);
  assert.equal(result.metadata.assembly,null);
  await withTestDomParser(async()=>{
    const report=await validateThreeMFBlob(result.blob);
    assert.equal(report.componentCount,0);
    assert.equal(report.assemblyObjectCount,0);
  });
});

test("3MF validator rejects broken component references", async () => {
  const pack=async objects=>(await packageFilesAsZip([
    {filename:"[Content_Types].xml",content:'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'},
    {filename:"_rels/.rels",content:'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'},
    {filename:"3D/3dmodel.model",content:'<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources>'+objects+'</resources><build><item objectid="1"/></build></model>'}
  ],{filename:"broken.3mf"})).blob;
  const tetra='<object id="2" type="model"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="0"/><vertex x="0" y="0" z="1"/></vertices><triangles><triangle v1="0" v2="2" v3="1"/><triangle v1="0" v2="1" v3="3"/><triangle v1="0" v2="3" v3="2"/><triangle v1="1" v2="2" v3="3"/></triangles></mesh></object>';
  await withTestDomParser(async()=>{
    await assert.rejects(validateThreeMFBlob(await pack('<object id="1" type="model"><components><component objectid="2"/></components></object>'+tetra)),/későbbi objektumra hivatkozik/);
    await assert.rejects(validateThreeMFBlob(await pack(tetra+'<object id="1" type="model"><components><component objectid="9"/></components></object>')),/nem létező objektumra hivatkozik/);
    await assert.rejects(validateThreeMFBlob(await pack(tetra+'<object id="1" type="model"><components><component objectid="1"/></components></object>')),/önmagára hivatkozik/);
    await assert.rejects(validateThreeMFBlob(await pack(tetra+'<object id="1" type="model"/>')),/sem hálót, sem komponenst/);
  });
});
