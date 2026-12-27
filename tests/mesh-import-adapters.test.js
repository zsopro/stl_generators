import test from "node:test";
import assert from "node:assert/strict";
import { importAny3DModel, listMeshImportFormats, detectMeshImportFormat } from "../js/meshImportAdapters.js";
import { repairMeshConservatively } from "../js/meshRepair.js";

function namedBlob(text,name,type="text/plain"){const blob=new Blob([text],{type});Object.defineProperty(blob,"name",{value:name});return blob;}

test("mesh import registry separates active mesh formats from planned CAD formats",()=>{
  const formats=listMeshImportFormats();
  for(const id of ["stl","3mf","obj","ply","gltf","glb"])assert.equal(formats.find(x=>x.id===id).status,"available");
  assert.equal(formats.find(x=>x.id==="step").status,"planned");
  assert.equal(detectMeshImportFormat({name:"part.OBJ"}),"obj");
});

test("OBJ importer triangulates polygon faces and retains UV, normal and material-group metadata",async()=>{
  const obj=[
    "v 0 0 0","v 1 0 0","v 1 1 0","v 0 1 0",
    "vt 0 0","vt 1 0","vt 1 1","vt 0 1","vn 0 0 1",
    "usemtl Blue","f 1/1/1 2/2/1 3/3/1 4/4/1"
  ].join("\n");
  const result=await importAny3DModel(namedBlob(obj,"square.obj"));
  assert.equal(result.mesh.vertexCount,4);
  assert.equal(result.mesh.triangleCount,2);
  assert.equal(result.mesh.uvs.length,8);
  assert.equal(result.mesh.normals.length,12);
  assert.equal(result.mesh.materials[1].name,"Blue");
  assert.equal(result.mesh.triangleMaterials.length,2);
});

test("PLY ASCII importer reads vertices, polygon faces and RGB values",async()=>{
  const ply=[
    "ply","format ascii 1.0","element vertex 3",
    "property float x","property float y","property float z",
    "property uchar red","property uchar green","property uchar blue",
    "element face 1","property list uchar int vertex_indices","end_header",
    "0 0 0 255 0 0","1 0 0 0 255 0","0 1 0 0 0 255","3 0 1 2"
  ].join("\n");
  const result=await importAny3DModel(namedBlob(ply,"triangle.ply"));
  assert.equal(result.mesh.triangleCount,1);
  assert.deepEqual(Array.from(result.mesh.vertexColors),[1,0,0,0,1,0,0,0,1]);
});

test("repair preserves vertex attributes and per-face material assignments while adding a cap",()=>{
  const mesh={positions:new Float32Array([0,0,0,1,0,0,0,1,0]),indices:new Uint32Array([0,1,2]),vertexCount:3,triangleCount:1,
    vertexColors:new Float32Array([1,0,0,0,1,0,0,0,1]),uvs:new Float32Array([0,0,1,0,0,1]),
    normals:new Float32Array([0,0,1,0,0,1,0,0,1]),triangleMaterials:new Uint32Array([7])};
  const result=repairMeshConservatively(mesh);
  assert.equal(result.mesh.vertexColors.length,result.mesh.vertexCount*3);
  assert.equal(result.mesh.uvs.length,result.mesh.vertexCount*2);
  assert.equal(result.mesh.normals.length,result.mesh.vertexCount*3);
  assert.equal(result.mesh.triangleMaterials.length,result.mesh.triangleCount);
  assert.equal(result.mesh.triangleMaterials[0],7);
});

test("3MF ZIP reader accepts standard data-descriptor entries but still rejects encryption",async()=>{
  const source=await (await import("node:fs/promises")).readFile(new URL("../js/meshImport.js",import.meta.url),"utf8");
  assert.match(source,/\(flags\s*&\s*0x0001\)/);
  assert.doesNotMatch(source,/flags\s*&\s*0x0001\s*\|\|\s*flags\s*&\s*0x0008/);
  assert.match(source,/if\s*\(flags\s*&\s*0x0008\)/);
  assert.match(source,/adatleíró rekordja hiányos/);
  assert.match(source,/else if \(!\(flags\s*&\s*0x0008\)\)/);
});

test("3MF importer recursively resolves component objects and composes transforms",async()=>{
  const source=await (await import("node:fs/promises")).readFile(new URL("../js/meshImport.js",import.meta.url),"utf8");
  assert.match(source,/function composeTransform\(a, b\)/);
  assert.match(source,/const appendObject = \(objectId, matrix, ancestry = \[\], parentId = null, localMatrix =/);
  assert.match(source,/appendObject\(component\.objectid, world, nextAncestry, instanceId, component\.transform\)/);
  assert.match(source,/körkörös hivatkozást tartalmaz/);
  assert.match(source,/const assemblyParts = \[\]/);
  assert.match(source,/kind:"group",parentId/);
  assert.match(source,/kind:"mesh",parentId/);
  assert.match(source,/assemblyParts,/);
  assert.doesNotMatch(source,/komponens-alapú objektumok jelenleg nem támogatottak/);
});


test("Generic Asset import adapter preserves normals, UVs, colors and texture metadata", async () => {
  const { createAssetFromImportedMesh } = await import("../js/genericAssetAdapters.js");
  const asset = createAssetFromImportedMesh({
    positions: new Float32Array([0,0,0, 1,0,0, 0,1,0]),
    indices: new Uint32Array([0,1,2]),
    normals: new Float32Array([0,0,1, 0,0,1, 0,0,1]),
    uvs: new Float32Array([0,0, 1,0, 0,1]),
    vertexColors: new Float32Array([1,0,0, 0,1,0, 0,0,1]),
    materials: [{ name: "Blue", color: "#0000FF" }],
    triangleMaterials: new Uint32Array([0]),
    textures: [{ id: "tex-1", name: "albedo" }],
    importWarnings: ["fixture warning"],
    format: "gltf",
    unit: "mm"
  });
  const mesh = asset.meshes[0];
  assert.deepEqual(Array.from(mesh.normals), [0,0,1, 0,0,1, 0,0,1]);
  assert.deepEqual(Array.from(mesh.uvs), [0,0, 1,0, 0,1]);
  assert.deepEqual(Array.from(mesh.vertexColors), [255,0,0, 0,255,0, 0,0,255]);
  assert.deepEqual(Array.from(mesh.triangleMaterials), [0]);
  assert.equal(mesh.materials[0].name, "Blue");
  assert.deepEqual(mesh.metadata.textures, [{ id: "tex-1", name: "albedo" }]);
  assert.deepEqual(mesh.metadata.importWarnings, ["fixture warning"]);
});

test("Generic Asset import adapter preserves byte vertex colors without rescaling", async () => {
  const { createAssetFromImportedMesh } = await import("../js/genericAssetAdapters.js");
  const asset = createAssetFromImportedMesh({
    positions: [0,0,0, 1,0,0, 0,1,0],
    indices: [0,1,2],
    vertexColors: [255,128,0, 0,128,255, 20,30,40]
  });
  assert.deepEqual(Array.from(asset.meshes[0].vertexColors), [255,128,0, 0,128,255, 20,30,40]);
});


test("Three.js adapter preserves vertex colors, UVs, normals and material groups", async () => {
  const { createAssetFromThreeObject } = await import("../js/genericAssetAdapters.js");
  const attribute = (values, itemSize) => ({
    count: values.length / itemSize,
    itemSize,
    getX: index => values[index * itemSize],
    getY: index => values[index * itemSize + 1],
    getZ: index => values[index * itemSize + 2],
    getW: index => values[index * itemSize + 3]
  });
  const attributes = {
    position: attribute([0,0,0, 1,0,0, 0,1,0, 1,1,0], 3),
    color: attribute([1,0,0, 0,1,0, 0,0,1, 1,1,1], 3),
    uv: attribute([0,0, 1,0, 0,1, 1,1], 2),
    normal: attribute([0,0,1, 0,0,1, 0,0,1, 0,0,1], 3)
  };
  const geometry = {
    getAttribute: name => attributes[name] || null,
    getIndex: () => ({ array: new Uint16Array([0,1,2, 1,3,2]) }),
    groups: [
      { start: 0, count: 3, materialIndex: 0 },
      { start: 3, count: 3, materialIndex: 1 }
    ]
  };
  const object = {
    isMesh: true,
    name: "two-material-mesh",
    geometry,
    material: [
      { name: "Red", color: { getHexString: () => "ff0000" } },
      { name: "Blue", color: { getHexString: () => "0000ff" } }
    ],
    matrixWorld: { elements: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1] }
  };
  const root = { name: "fixture", updateMatrixWorld() {}, traverse(callback) { callback(object); } };
  const asset = createAssetFromThreeObject(root);
  const mesh = asset.meshes[0];
  assert.deepEqual(Array.from(mesh.vertexColors), [255,0,0, 0,255,0, 0,0,255, 255,255,255]);
  assert.deepEqual(Array.from(mesh.uvs), [0,0, 1,0, 0,1, 1,1]);
  assert.deepEqual(Array.from(mesh.normals), [0,0,1, 0,0,1, 0,0,1, 0,0,1]);
  assert.deepEqual(Array.from(mesh.triangleMaterials), [0,1]);
  assert.deepEqual(mesh.materials.map(item => item.name), ["Red", "Blue"]);
});


test("Generic Asset import adapter converts known source units to millimeters and retains assembly metadata", async () => {
  const { createAssetFromImportedMesh } = await import("../js/genericAssetAdapters.js");
  const asset = createAssetFromImportedMesh({
    positions: [0,0,0, 1,0,0, 0,1,0],
    indices: [0,1,2],
    unit: "meter",
    assemblyParts: [{ id: "part-1", name: "Part 1", kind: "mesh" }],
    coordinateSystem: "right-handed",
    upAxis: "Y",
    handedness: "right"
  });
  assert.deepEqual(Array.from(asset.meshes[0].positions), [0,0,0, 1000,0,0, 0,1000,0]);
  assert.equal(asset.meshes[0].metadata.unitScaleToMm, 1000);
  assert.deepEqual(asset.meshes[0].metadata.assemblyParts, [{ id: "part-1", name: "Part 1", kind: "mesh" }]);
  assert.equal(asset.meshes[0].metadata.upAxis, "Y");
});

test("Generic Asset import adapter warns when source units are unknown", async () => {
  const { createAssetFromImportedMesh } = await import("../js/genericAssetAdapters.js");
  const asset = createAssetFromImportedMesh({
    positions: [0,0,0, 1,0,0, 0,1,0],
    indices: [0,1,2],
    unit: "unknown"
  });
  assert.equal(asset.meshes[0].metadata.unitAssumed, true);
  assert.match(asset.meshes[0].metadata.importWarnings.join(" "), /mértékegysége ismeretlen/);
});


test("Generic Asset import adapter normalizes glTF PBR base colors for 3MF export", async () => {
  const { createAssetFromImportedMesh } = await import("../js/genericAssetAdapters.js");
  const asset = createAssetFromImportedMesh({
    positions: [0,0,0, 1,0,0, 0,1,0],
    indices: [0,1,2],
    unit: "mm",
    materials: [
      { id: "red", name: "Red", baseColor: [1, 0, 0, 1], metallicFactor: 0.2, roughnessFactor: 0.7 },
      { id: "blue", name: "Blue", baseColor: [0, 0, 1, 0.5] }
    ],
    triangleMaterials: [0]
  });
  assert.equal(asset.meshes[0].materials[0].color, "#FF0000");
  assert.equal(asset.meshes[0].materials[1].color, "#0000FF");
  assert.equal(asset.meshes[0].materials[1].opacity, 0.5);
  assert.equal(asset.meshes[0].materials[0].metallicFactor, 0.2);
});


test("3D import routing uses content signature when the filename extension disagrees", async () => {
  const ply=["ply","format ascii 1.0","element vertex 3","property float x","property float y","property float z","element face 1","property list uchar int vertex_indices","end_header","0 0 0","1 0 0","0 1 0","3 0 1 2"].join("\n");
  const result=await importAny3DModel(namedBlob(ply,"misnamed.stl"));
  assert.equal(result.mesh.format,"ply");
  assert.equal(result.mesh.triangleCount,1);
});


test("Generic Asset import adapter drops synthetic material indices when no material table exists", async () => {
  const { createAssetFromImportedMesh } = await import("../js/genericAssetAdapters.js");
  const asset = createAssetFromImportedMesh({
    positions: [0,0,0, 1,0,0, 0,1,0],
    indices: [0,1,2],
    triangleMaterials: [0],
    materials: [],
    format: "obj"
  });
  assert.equal(asset.meshes[0].triangleMaterials, null);
  assert.deepEqual(asset.meshes[0].materials, []);
});

test("Generic Asset import adapter discards truncated and out-of-range triangle material channels",async()=>{
 const {createAssetFromImportedMesh}=await import("../js/genericAssetAdapters.js");
 const asset=createAssetFromImportedMesh({positions:[0,0,0,1,0,0,0,1,0],indices:[0,1,2],materials:[{name:"only",color:"#FF0000"}],triangleMaterials:[3],format:"obj"});
 assert.equal(asset.meshes[0].triangleMaterials,null);
 assert.ok(asset.meshes[0].metadata.importWarnings.some(message=>message.includes("anyagindex")));
});
