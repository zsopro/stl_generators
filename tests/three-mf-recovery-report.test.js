import test from "node:test";
import assert from "node:assert/strict";
import { createAssemblyDocument } from "../model_assembly_inspector_selector/core/assemblyDataContract.js";
import { buildAssembly3MFPackage } from "../js/threeMFExporter.js";
import { import3DModel } from "../js/meshImport.js";
import { readThreeMFZipEntries } from "../js/threeMFValidator.js";
import { zipStore, THREE_MF_MIME } from "../js/zipStore.js";

const bounds = { min: [0, 0, 0], max: [10, 10, 10], size: [10, 10, 10] };
const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const tetra = { positions: [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10], indices: [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3] };

function paintedPackage() {
  const assembly = createAssemblyDocument({
    name: "Festett",
    source: { format: "3mf", unit: "millimeter", upAxis: "Z", handedness: "right" },
    materials: [{ id: "piros", name: "Piros", baseColor: [1, 0, 0, 1] }, { id: "kek", name: "Kék", baseColor: [0, 0, 1, 1] }],
    components: [{ id: "test", name: "Test", kind: "mesh", bounds, transform: { worldMatrix: identity },
      geometry: { positions: tetra.positions.slice(), indices: tetra.indices.slice() },
      materialIds: ["piros", "kek"], metadata: { triangleMaterialIndices: [0, 1, 1, 1] } }]
  });
  return buildAssembly3MFPackage(assembly, ["test"], { slicerTarget: "bambu" });
}

async function packageText(blob) {
  const entries = await readThreeMFZipEntries(new Uint8Array(await blob.arrayBuffer()));
  const decoder = new TextDecoder();
  const files = {};
  for (const [name, data] of entries) files[name] = /\.(png|jpe?g)$/i.test(name) ? data : decoder.decode(data);
  return files;
}

test("az ép 3MF import veszteségmentesnek jelöli magát", async () => {
  const exported = paintedPackage();
  const imported = await import3DModel(new File([exported.blob], "ep.3mf"));
  const recovery = imported.mesh.recovery;
  assert.equal(recovery.mode, "complete");
  assert.equal(recovery.lossless, true);
  assert.equal(recovery.declaredObjectCount, 1);
  assert.equal(recovery.recoveredObjectCount, 1);
  assert.equal(recovery.skippedVertices, 0);
  assert.equal(recovery.skippedTriangles, 0);
});

test("a sérült XML-ből helyreállított 3MF tételesen jelzi az elveszett adatokat", async () => {
  const files = await packageText(paintedPackage().blob);
  // A modell XML lezáró elemeinek csonkolása kikényszeríti a toleráns helyreállítást.
  const truncated = files["3D/3dmodel.model"].replace("</resources><build>", "<build>");
  const broken = zipStore(Object.entries({ ...files, "3D/3dmodel.model": truncated }).map(([name, data]) => ({ name, data })), THREE_MF_MIME);

  await assert.rejects(() => import3DModel(new File([broken], "serult.3mf")), /3MF/);

  const imported = await import3DModel(new File([broken], "serult.3mf"), { tolerant: true });
  const recovery = imported.mesh.recovery;
  assert.equal(imported.mesh.partial, true);
  assert.equal(recovery.mode, "salvaged-xml");
  assert.equal(recovery.lossless, false);
  assert.equal(recovery.lost.materials, true, "az anyagok és színek elvesznek");
  assert.equal(recovery.lost.slicerPaint, true, "a szeletelő-festés elveszik");
  assert.equal(recovery.lost.buildTransforms, true);
  assert.ok(imported.warnings.some(text => /elveszett adatok/.test(text)));
  assert.ok(imported.mesh.triangleCount > 0, "a geometria megmarad");
});

test("a nem támogatott 3MF erőforrástípusokat az import jelzi", async () => {
  const files = await packageText(paintedPackage().blob);
  const patched = files["3D/3dmodel.model"].replace("<object ", '<compositematerials id="900" matid="2" matindices="0"><composite values="1"/></compositematerials><object ');
  const blob = zipStore(Object.entries({ ...files, "3D/3dmodel.model": patched }).map(([name, data]) => ({ name, data })), THREE_MF_MIME);
  const imported = await import3DModel(new File([blob], "composite.3mf"));
  assert.deepEqual(imported.mesh.recovery.lost.unsupportedResources, ["compositematerials"]);
  assert.equal(imported.mesh.recovery.lossless, false);
  assert.ok(imported.warnings.some(text => /nem támogatott erőforrástípus/.test(text)));
});

test("az import felület kiírja a nem veszteségmentes import részleteit", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../js/importWorkspace.js", import.meta.url), "utf8");
  assert.match(source, /Nem veszteségmentes import/);
  assert.match(source, /recovery\.lost\?\.unsupportedResources/);
  assert.match(source, /elveszett adatok/);
});
