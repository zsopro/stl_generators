import test from "node:test";
import assert from "node:assert/strict";
import {
  MESH_FORMAT_INFO,
  getMeshFormatInfo,
  listAvailableMeshImportFormats,
  listMeshFormatInfo
} from "../js/conversion/formatRegistry.js";

test("mesh format registry exposes stable unique format identifiers", () => {
  const formats = listMeshFormatInfo();
  assert.ok(formats.length >= 9);
  assert.equal(new Set(formats.map((format) => format.id)).size, formats.length);
  assert.equal(getMeshFormatInfo("GLB").label, "GLB");
  assert.equal(getMeshFormatInfo("not-a-format"), null);
});

test("current import support matches the existing browser adapters", () => {
  const available = listAvailableMeshImportFormats().map((format) => format.id).sort();
  assert.deepEqual(available, ["3mf", "amf", "glb", "gltf", "obj", "ply", "stl"]);
  for (const id of available) assert.equal(MESH_FORMAT_INFO[id].status, "available");
});

test("write capabilities do not overstate unfinished adapters", () => {
  assert.equal(MESH_FORMAT_INFO.stl.writeStatus, "available");
  assert.equal(MESH_FORMAT_INFO["3mf"].writeStatus, "available");
  assert.equal(MESH_FORMAT_INFO.gltf.writeStatus, "available-adapter");
  assert.equal(MESH_FORMAT_INFO.glb.writeStatus, "available-adapter");
  for (const id of ["obj", "ply"]) {
    assert.equal(MESH_FORMAT_INFO[id].writeStatus, "available");
  }
  for (const id of ["amf", "step", "iges"]) {
    assert.equal(MESH_FORMAT_INFO[id].writeStatus, "planned");
  }
});

test("CAD formats remain explicitly planned until a B-rep kernel is integrated", () => {
  for (const id of ["step", "iges"]) {
    assert.equal(MESH_FORMAT_INFO[id].readStatus, "planned");
    assert.ok(MESH_FORMAT_INFO[id].limitations.some((item) => item.includes("b-rep")));
  }
});


test("content detection recognizes GLB, PLY, OBJ and glTF independently of extension", async () => {
  const { detectMeshFormatFromContent } = await import("../js/conversion/formatRegistry.js");
  assert.equal(detectMeshFormatFromContent(Uint8Array.from([0x67,0x6c,0x54,0x46]), "wrong.obj"), "glb");
  assert.equal(detectMeshFormatFromContent(new TextEncoder().encode("ply\nformat ascii 1.0\nelement vertex 0\n"), "x.stl"), "ply");
  assert.equal(detectMeshFormatFromContent(new TextEncoder().encode("v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n"), "x.ply"), "obj");
  assert.equal(detectMeshFormatFromContent(new TextEncoder().encode('{"asset":{"version":"2.0"},"scenes":[]}'), "x.obj"), "gltf");
});

test("conversion planner blocks unsupported writers and native CAD fabrication", async () => {
  const { planMeshConversion } = await import("../js/conversion/formatRegistry.js");
  assert.equal(planMeshConversion("stl", "3mf").available, true);
  assert.equal(planMeshConversion("stl", "amf").reason, "adapter-unavailable");
  assert.equal(planMeshConversion("obj", "step").reason, "native-cad-kernel-required");
  assert.equal(planMeshConversion("stl", "iges").reason, "native-cad-kernel-required");
});
