import test from "node:test";
import assert from "node:assert/strict";
import { ExportManagerUI, getExportUiFormats } from "../js/exportManagerUI.js";
import { unregisterExporter } from "../js/exportManager.js";

test("Export Manager UI exposes legacy and registered generic formats", () => {
  const formats = getExportUiFormats();
  assert.deepEqual(formats.map(format => format.id), ["stl", "3mf", "obj", "ply"]);
  assert.ok(formats.every(format => format.status === "available"));
  assert.equal(formats.find(format => format.id === "3mf").legacy, true);
  assert.match(formats.find(format => format.id === "ply").description, /ASCII vagy bináris/);
});


test("Export Manager UI includes glTF and GLB after explicit Three.js dependency registration", () => {
  class GLTFExporter {}
  const ui=new ExportManagerUI({}, { gltfDependencies:{ THREE:{}, GLTFExporter } });
  try {
    assert.ok(getExportUiFormats().some(format=>format.id==="gltf"));
    assert.ok(getExportUiFormats().some(format=>format.id==="glb"));
  } finally {
    unregisterExporter("gltf");
    unregisterExporter("glb");
  }
  assert.ok(!getExportUiFormats().some(format=>format.id==="gltf"));
});
