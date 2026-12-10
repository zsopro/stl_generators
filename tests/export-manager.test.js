import test from "node:test";
import assert from "node:assert/strict";
import { createGenericAsset } from "../js/genericAssetCore.js";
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
  assert.deepEqual(listExportFormats({ availableOnly: true }), []);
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
  registerExporter("obj", async ({ asset: received, options }) => ({
    blob: new Blob(["obj"], { type: "text/plain" }),
    filename: options.filename || "asset.obj",
    assetId: received.id
  }));
  try {
    const result = await exportGenericAsset(asset, "obj", { filename: "cube.obj" });
    assert.equal(result.filename, "cube.obj");
    assert.equal(result.assetId, "test-cube");
    assert.equal(result.format, "obj");
    assert.equal(result.validation.triangleCount, 1);
  } finally {
    unregisterExporter("obj");
  }
});

test("export manager rejects unknown formats and unavailable adapters", async () => {
  assert.throws(() => getExportFormat("unknown"), /unknown format/);
  await assert.rejects(() => exportGenericAsset(sampleAsset(), "ply"), /not implemented yet/);
});
