import test from "node:test";
import assert from "node:assert/strict";
import { createGenericAsset } from "../js/genericAssetCore.js";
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
 assert.deepEqual(result.metadata,{meshCount:2,objectCount:2,vertexCount:16,triangleCount:24,materialCount:2,coordinateUnit:"mm"});
});
test("generic 3MF rejects invalid triangle indices",async()=>{
 const asset=sampleAsset();
 asset.meshes[0].indices[0]=99;
 await assert.rejects(()=>exportGenericAssetTo3MF(asset),/érvénytelen index/i);
});
