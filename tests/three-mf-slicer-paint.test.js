import test from "node:test";
import assert from "node:assert/strict";
import { createAssemblyDocument } from "../model_assembly_inspector_selector/core/assemblyDataContract.js";
import { buildAssembly3MFPackage } from "../js/threeMFExporter.js";
import { validateThreeMFBlob, readThreeMFZipEntries } from "../js/threeMFValidator.js";
import { import3DModel } from "../js/meshImport.js";
import { decodeTrianglePaint, encodeTrianglePaintTree, parseBambuModelSettings } from "../js/slicerPaintEncoding.js";
import { withTestDomParser } from "./helpers/xmlDomParser.js";
import { THREE_MF_MIME, zipStore } from "../js/zipStore.js";

const bounds = { min: [0, 0, 0], max: [1, 1, 1], size: [1, 1, 1] };
const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

// Zárt tetraéder: a 3MF-ellenőrző a manifold élpárosítást is vizsgálja.
const tetra = {
  positions: [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10],
  indices: [0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3]
};

function twoColourAssembly(triangleMaterialIndices = [0, 1, 1, 1]) {
  return createAssemblyDocument({
    name: "Kétszínű test",
    source: { format: "3mf", unit: "millimeter", upAxis: "Z", handedness: "right" },
    materials: [
      { id: "piros", name: "Piros", baseColor: [1, 0, 0, 1] },
      { id: "kek", name: "Kék", baseColor: [0, 0, 1, 1] }
    ],
    components: [{
      id: "test", name: "Test", kind: "mesh", bounds,
      transform: { worldMatrix: identity },
      geometry: { positions: tetra.positions.slice(), indices: tetra.indices.slice() },
      materialIds: ["piros", "kek"],
      metadata: { triangleMaterialIndices }
    }]
  });
}

async function packageText(blob) {
  const entries = await readThreeMFZipEntries(new Uint8Array(await blob.arrayBuffer()));
  const decoder = new TextDecoder();
  const result = {};
  for (const [name, data] of entries) result[name] = decoder.decode(data);
  return result;
}

test("a generikus 3MF export nem ír szeletelő-specifikus festést", async () => {
  const result = buildAssembly3MFPackage(twoColourAssembly(), ["test"]);
  const files = await packageText(result.blob);
  assert.doesNotMatch(files["3D/3dmodel.model"], /paint_color|mmu_segmentation/);
  assert.equal(files["Metadata/model_settings.config"], undefined);
  assert.equal(result.slicerPaint.paintedTriangles, 0);
  assert.equal(result.slicerPaint.target, "generic");
});

test("a Bambu export festést és objektum-extrudert ír, és visszaolvasva érvényes", async () => {
  const result = buildAssembly3MFPackage(twoColourAssembly(), ["test"], { slicerTarget: "bambu" });
  const files = await packageText(result.blob);
  const model = files["3D/3dmodel.model"];

  // A domináns (kék, 2. filament) lesz az objektum alapja, a piros háromszög kap festést.
  assert.equal(result.slicerPaint.paintedTriangles, 1);
  const settings = parseBambuModelSettings(files["Metadata/model_settings.config"]);
  assert.equal(settings.get("1").extruder, 2);
  assert.equal(settings.get("1").name, "Test");
  assert.match(files["[Content_Types].xml"], /Extension="config"/);

  const painted = [...model.matchAll(/paint_color="([^"]*)"/g)].map(match => match[1]);
  assert.equal(painted.length, 1);
  assert.equal(decodeTrianglePaint(painted[0]).dominantState, 1, "a festett háromszög az 1. filamentre kerül");

  const report = await withTestDomParser(() => validateThreeMFBlob(result.blob));
  assert.equal(report.valid, true);
  assert.equal(report.slicerPaint.paintedTriangles, 1);
  assert.equal(report.slicerPaint.maxFilament, 2);
  assert.equal(report.slicerPaint.objectSettings, 1);
  assert.deepEqual(report.slicerPaint.materialFilamentMap, { "2:0": 1, "2:1": 2 });
});

test("a PrusaSlicer export a slic3rpe névteret és mmu_segmentation attribútumot használja", async () => {
  const result = buildAssembly3MFPackage(twoColourAssembly(), ["test"], { slicerTarget: "prusa" });
  const model = (await packageText(result.blob))["3D/3dmodel.model"];
  assert.match(model, /xmlns:slic3rpe="http:\/\/schemas\.slic3r\.org\/3mf\/2017\/06"/);
  assert.match(model, /slic3rpe:mmu_segmentation="/);
  assert.doesNotMatch(model, /paint_color=/);
  // Prusánál a festetlen alap mindig az első filament, így három festett háromszög marad.
  assert.equal(result.slicerPaint.paintedTriangles, 3);
  const report = await withTestDomParser(() => validateThreeMFBlob(result.blob));
  assert.equal(report.slicerPaint.maxFilament, 2);
});

test("a festett Bambu 3MF importja filament-anyagokat és háromszög-hozzárendelést ad vissza", async () => {
  const result = buildAssembly3MFPackage(twoColourAssembly(), ["test"], { slicerTarget: "bambu" });
  const imported = await import3DModel(new File([result.blob], "bambu-paint.3mf"));
  const mesh = imported.mesh;
  assert.equal(mesh.format, "3mf");
  assert.equal(mesh.slicerPaint.paintedTriangles, 1);
  assert.deepEqual(mesh.slicerPaint.filaments, [1, 2]);

  const filamentMaterials = mesh.materials.filter(item => item.type === "filament");
  assert.equal(filamentMaterials.length, 2);
  assert.deepEqual(filamentMaterials.map(item => item.filament), [1, 2]);

  const perTriangle = Array.from(mesh.triangleMaterials);
  assert.equal(perTriangle.length, 4);
  const colours = perTriangle.map(index => mesh.materials[index].filament);
  assert.equal(colours.filter(value => value === 1).length, 1);
  assert.equal(colours.filter(value => value === 2).length, 3);
});

test("a felosztott festést az import jelzi, de a geometriát megtartja", async () => {
  const result = buildAssembly3MFPackage(twoColourAssembly(), ["test"], { slicerTarget: "bambu" });
  const files = await packageText(result.blob);
  // Osztott festés beszúrása: 4 gyerek, kettő az 1., kettő a 2. filamenten.
  const split = encodeTrianglePaintTree({ split: 3, specialSide: 0, children: [{ state: 1 }, { state: 1 }, { state: 2 }, { state: 2 }] });
  const patched = files["3D/3dmodel.model"].replace(/paint_color="[^"]*"/, `paint_color="${split}"`);
  const rebuilt = rebuildPackage(files, patched);
  const imported = await import3DModel(new File([rebuilt], "split-paint.3mf"));
  assert.equal(imported.mesh.slicerPaint.subdividedTriangles, 1);
  assert.ok(imported.mesh.importWarnings.some(text => /részterületekre oszt/.test(text)));
  assert.equal(imported.mesh.indices.length / 3, 4, "a geometria változatlan marad");
});

test("az ellenőrző elutasítja a hibás és az ellentmondásos festést", async () => {
  const result = buildAssembly3MFPackage(twoColourAssembly(), ["test"], { slicerTarget: "bambu" });
  const files = await packageText(result.blob);

  const broken = rebuildPackage(files, files["3D/3dmodel.model"].replace(/paint_color="[^"]*"/, 'paint_color="ZZ"'));
  await assert.rejects(() => withTestDomParser(() => validateThreeMFBlob(broken)), /Érvénytelen szeletelő festés/);

  // Ugyanaz az anyagindex két különböző filamenten: a szín és a festés ellentmond.
  const inconsistent = files["3D/3dmodel.model"].replace(/<triangle ([^>]*?)p1="1"\/>/, '<triangle $1p1="1" paint_color="0C"/>');
  assert.notEqual(inconsistent, files["3D/3dmodel.model"]);
  await assert.rejects(() => withTestDomParser(() => validateThreeMFBlob(rebuildPackage(files, inconsistent))),
    /nem egyezik az anyag-hozzárendeléssel/);
});

test("az import elutasítja a 16 filamentnél nagyobb festési állapotot", async () => {
  const result = buildAssembly3MFPackage(twoColourAssembly(), ["test"], { slicerTarget: "bambu" });
  const files = await packageText(result.blob);
  // state 20 kódolása: split=00, 11, majd a 17 négy bitje -> túllépi a 16-ot.
  const patched = files["3D/3dmodel.model"].replace(/paint_color="[^"]*"/, 'paint_color="FC"');
  assert.ok(decodeTrianglePaint("FC").dominantState > 16);
  await assert.rejects(() => import3DModel(new File([rebuildPackage(files, patched)], "too-many.3mf")),
    /túllépi a 16 filamentet/);
});

test("a festett export visszaolvasva megtartja a modell anyagszíneit, nem az alapértelmezett palettát", async () => {
  // Saját exportunk nem ír Metadata/project_settings.config-ot, ezért a filament
  // színe csak a csomag basematerials palettájából vezethető le. Enélkül az import
  // az alapértelmezett filament-palettára esne vissza, és az exportVisszaolvasás
  // („Anyagszínek: N eltérő háromszög”) minden festett exportnál figyelmeztetne.
  const expected = ["#FF0000", "#0000FF", "#0000FF", "#0000FF"];
  for (const target of ["generic", "bambu", "prusa"]) {
    const exported = buildAssembly3MFPackage(twoColourAssembly(), ["test"], { slicerTarget: target });
    const imported = await import3DModel(new File([exported.blob], `colour-${target}.3mf`));
    const colours = Array.from(imported.mesh.triangleMaterials).map(index => imported.mesh.materials[index].color);
    assert.deepEqual(colours, expected, `${target}: a háromszögek színei megmaradnak`);
  }
});

test("két azonos színű filament nem esik vissza az alapértelmezett palettára", async () => {
  // Azonos szín két filamenten duplikátum, nem többértelműség: a visszaolvasásnak
  // mindkettőnél a forrásszínt kell adnia. Korábbi egyediségi szűrés mellett
  // mindkettő az alapértelmezett palettát kapta (#E2E8F0 és #111827).
  const grey = createAssemblyDocument({
    name: "Azonos színek",
    source: { format: "3mf", unit: "millimeter", upAxis: "Z", handedness: "right" },
    materials: [
      { id: "a", name: "Szürke A", baseColor: [0.5, 0.5, 0.5, 1] },
      { id: "b", name: "Szürke B", baseColor: [0.5, 0.5, 0.5, 1] }
    ],
    components: [{
      id: "test", name: "Test", kind: "mesh", bounds,
      transform: { worldMatrix: identity },
      geometry: { positions: tetra.positions.slice(), indices: tetra.indices.slice() },
      materialIds: ["a", "b"],
      metadata: { triangleMaterialIndices: [0, 1, 1, 1] }
    }]
  });
  for (const target of ["bambu", "prusa"]) {
    const exported = buildAssembly3MFPackage(grey, ["test"], { slicerTarget: target });
    const imported = await import3DModel(new File([exported.blob], `grey-${target}.3mf`));
    const colours = new Set(Array.from(imported.mesh.triangleMaterials).map(index => imported.mesh.materials[index].color));
    assert.deepEqual([...colours], ["#808080"], `${target}: mindkét filament a forrásszínt kapja`);
  }
});

// A csomag újraépítése a javított modell-XML-lel, a termelési ZIP-íróval.
function rebuildPackage(files, modelXml) {
  const patched = { ...files, "3D/3dmodel.model": modelXml };
  return zipStore(Object.entries(patched).map(([name, data]) => ({ name, data })), THREE_MF_MIME);
}
