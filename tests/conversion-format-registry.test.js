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
  assert.deepEqual(available, ["3mf", "glb", "gltf", "obj", "ply", "stl"]);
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
