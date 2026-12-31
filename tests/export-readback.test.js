import test from "node:test";
import assert from "node:assert/strict";
import { createGenericAsset } from "../js/genericAssetCore.js";
import { exportGenericAsset, unregisterExporter, registerExporter } from "../js/exportManager.js";
import { ExportReadbackError, exportVerifiedAsset, verifyExportReadback } from "../js/exportReadback.js";
import { readStaticGltf } from "../js/gltfReader.js";

const tetra = { positions: [0,0,0, 10,0,0, 0,10,0, 0,0,10], indices: [0,2,1, 0,1,3, 1,2,3, 0,3,2] };
const rotated = [0,1,0,0, -1,0,0,0, 0,0,1,0, 25,-7,3,1];
const colored = () => createGenericAsset({ id: "rb", name: "Readback", meshes: [
  { ...tetra, name: "A", materials: [{ name: "Shell", color: "#FF0000" }, { name: "Core", color: "#0000FF80" }], triangleMaterials: [0,1,0,1] },
  { ...tetra, name: "B", transform: rotated, materials: [{ name: "Shell", color: "#12AB34" }] },
  { ...tetra, name: "C", transform: [1,0,0,0, 0,1,0,0, 0,0,1,0, 50,0,0,1] }
]});

/** A Three.js exportáló kimenetével azonos szerkezetű glTF: mm-koordináták, méteres gyökércsomópont. */
function buildGltf(asset, binary, scale = 0.001) {
  const chunks = [], json = { asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ children: [], scale: [scale, scale, scale] }],
    meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
  let offset = 0;
  const push = (typed, componentType, type, count) => {
    const bytes = new Uint8Array(typed.buffer.slice(0));
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length });
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, type, count });
    chunks.push(bytes); offset += bytes.length; return json.accessors.length - 1;
  };
  const linear = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  for (const mesh of asset.meshes) {
    const position = push(Float32Array.from(mesh.positions), 5126, "VEC3", mesh.positions.length / 3), primitives = [];
    const base = json.materials.length, materials = mesh.materials.length ? mesh.materials : [{ color: "#CCCCCC" }];
    for (const m of materials) json.materials.push({ pbrMetallicRoughness: { baseColorFactor: [...[1,3,5].map(i => linear(parseInt(m.color.slice(i, i + 2), 16) / 255)), 1] } });
    for (let t = 0; t < mesh.indices.length / 3; t++) primitives.push({ attributes: { POSITION: position }, material: base + (mesh.triangleMaterials?.[t] ?? 0),
      indices: push(Uint32Array.from(mesh.indices.slice(t * 3, t * 3 + 3)), 5125, "SCALAR", 3) });
    json.meshes.push({ primitives });
    json.nodes[0].children.push(json.nodes.length);
    json.nodes.push({ mesh: json.meshes.length - 1, ...(mesh.transform ? { matrix: mesh.transform } : {}) });
  }
  const data = new Uint8Array(offset); let at = 0; for (const c of chunks) { data.set(c, at); at += c.length; }
  json.buffers.push({ byteLength: offset });
  if (!binary) { json.buffers[0].uri = "data:application/octet-stream;base64," + Buffer.from(data).toString("base64"); return new Blob([JSON.stringify(json)]); }
  let text = JSON.stringify(json); while (text.length % 4) text += " ";
  const total = 12 + 8 + text.length + 8 + offset, head = new DataView(new ArrayBuffer(20)), bin = new DataView(new ArrayBuffer(8));
  [0x46546c67, 2, total, text.length, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  bin.setUint32(0, offset, true); bin.setUint32(4, 0x004e4942, true);
  return new Blob([head.buffer, text, bin.buffer, data]);
}

for (const [format, options] of [["stl", {}], ["3mf", {}], ["obj", {}], ["ply", { encoding: "binary" }], ["ply", { encoding: "ascii" }]]) {
  test(`${format} ${options.encoding || ""} export passes geometry and color readback with transformed meshes`, async () => {
    const result = await exportVerifiedAsset(colored(), format, options);
    assert.equal(result.readback.status, "pass", JSON.stringify(result.readback));
    assert.equal(result.readback.triangleCount, 12);
  });
}

for (const format of ["gltf", "glb"]) test(`${format} readback converts meters to millimeters and compares sRGB colors`, async () => {
  registerExporter(format, ({ asset }) => ({ blob: buildGltf(asset, format === "glb") }));
  try {
    const result = await exportVerifiedAsset(colored(), format);
    assert.equal(result.readback.status, "pass", JSON.stringify(result.readback));
  } finally { unregisterExporter(format); }
});

test("readback blocks wrong unit scale, flipped winding, missing triangles and truncated files", async () => {
  const asset = colored(), stl = await exportGenericAsset(asset, "stl");
  await assert.rejects(() => verifyExportReadback({ blob: buildGltf(asset, true, 1) }, "glb", asset.meshes), ExportReadbackError);
  const flipped = asset.meshes.map(m => ({ ...m, indices: m.indices.map((_, i, all) => all[i - i % 3 + (3 - i % 3) % 3]) }));
  await assert.rejects(() => verifyExportReadback(stl, "stl", flipped), /körüljárása/);
  await assert.rejects(() => verifyExportReadback(stl, "stl", asset.meshes.slice(1)), /Háromszögek száma/);
  await assert.rejects(() => verifyExportReadback({ blob: stl.blob.slice(0, 200) }, "stl", asset.meshes), /Fájl beolvasása/);
});

test("readback reports lost colors as a warning instead of blocking the download", async () => {
  const asset = colored(), result = await exportGenericAsset(asset, "obj");
  const report = await verifyExportReadback({ blob: result.blob, companionFiles: [] }, "obj", asset.meshes);
  assert.equal(report.status, "warn"); assert.match(report.warnings[0], /Anyagszínek/);
});

test("PLY readback compares vertex colors", async () => {
  const asset = createGenericAsset({ id: "v", name: "v", meshes: [{ ...tetra, vertexColors: [255,0,0, 0,255,0, 0,0,255, 9,8,7] }] });
  const result = await exportVerifiedAsset(asset, "ply");
  assert.ok(result.readback.checks.some(check => check.name === "Csúcsszínek" && check.status === "pass"));
});

test("static glTF reader rejects truncated containers", async () => {
  await assert.rejects(() => readStaticGltf(buildGltf(colored(), true).slice(0, 300)), /GLB/);
});
