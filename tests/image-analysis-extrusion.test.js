import test from "node:test";
import assert from "node:assert/strict";
import { analyzeImage } from "../js/imageAnalysis.js";
import { buildAnalysisRegionExtrusionAsset } from "../js/imageAnalysisExtrusionBuilder.js";
import { validateClosedTriangleMesh } from "../js/parametric3d/geometryValidation.js";

function image(width, height, fill) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = fill(x, y);
      data.set([r, g, b, a], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

// Fehér háttér, benne egy sötét keret világos belső lyukkal.
function ringedImage() {
  return image(16, 16, (x, y) => {
    const inFrame = x >= 3 && x <= 12 && y >= 3 && y <= 12;
    const inHole = x >= 6 && x <= 9 && y >= 6 && y <= 9;
    return inFrame && !inHole ? [20, 20, 20] : [245, 245, 245];
  });
}

function twoColourImage() {
  return image(16, 8, x => (x < 8 ? [220, 20, 20] : [20, 20, 220]));
}

test("M06 régiókból zárt, pozitív térfogatú extrudált test készül", () => {
  const result = analyzeImage(ringedImage(), { invert: true });
  const built = buildAnalysisRegionExtrusionAsset(result, { thicknessMm: 2.5, scaleMmPerPixel: 1 });
  assert.equal(built.report.status, "pass");
  assert.equal(built.report.source, "m06-image-analysis");
  assert.ok(built.report.solidCount >= 1);
  assert.equal(built.report.scaleMmPerPixel, 1);
  for (const mesh of built.asset.meshes) {
    const validation = validateClosedTriangleMesh(mesh);
    assert.equal(validation.valid, true);
    assert.ok(validation.volumeMm3 > 0, "a test térfogata pozitív, tehát a körüljárás kifelé néz");
    assert.equal(validation.boundaryEdges, 0);
  }
});

test("a lyukas régió lyuka megmarad és csökkenti a térfogatot", () => {
  const result = analyzeImage(ringedImage(), { invert: true });
  const region = result.segmentation.regions.find(item => item.geometry.rings.some(ring => ring.role === "hole"));
  assert.ok(region, "a fixture lyukas régiót ad");
  const built = buildAnalysisRegionExtrusionAsset(result, { thicknessMm: 2, scaleMmPerPixel: 1, regionIds: [region.id] });
  assert.ok(built.report.holeCount >= 1);
  const validation = validateClosedTriangleMesh(built.asset.meshes[0]);
  // A fixture 10x10 képpontos kerete 4x4 lyukkal, 2 mm vastagon: (100-16)*2 mm³.
  assert.ok(Math.abs(validation.volumeMm3 - 168) < 1e-6, "a lyuk térfogata hiányzik a testből: " + validation.volumeMm3);
  assert.equal(validation.boundaryEdges, 0);
});

test("minden régió a saját átlagszínét kapja, és a színmódok eltérnek", () => {
  const result = analyzeImage(twoColourImage(), { colorMode: "color", colorDistance: 40 });
  assert.ok(result.segmentation.regions.length >= 2, "a két színmező külön régió");
  const colored = buildAnalysisRegionExtrusionAsset(result, { scaleMmPerPixel: 1 });
  const colors = colored.asset.meshes.map(mesh => mesh.materials[0].color);
  assert.equal(new Set(colors).size, colors.length, "a régiók külön anyagszínt kapnak");
  assert.ok(colors.some(value => /^#[0-9A-F]{6}$/.test(value)));

  const gray = buildAnalysisRegionExtrusionAsset(result, { scaleMmPerPixel: 1, colorMode: "grayscale" });
  for (const mesh of gray.asset.meshes) {
    const hex = mesh.materials[0].color.slice(1);
    assert.equal(hex.slice(0, 2), hex.slice(2, 4), "szürkeárnyalatos módban a csatornák egyeznek");
    assert.equal(hex.slice(2, 4), hex.slice(4, 6));
  }

  const uniform = buildAnalysisRegionExtrusionAsset(result, { scaleMmPerPixel: 1, colorMode: "uniform", colorHex: "#123456" });
  assert.ok(uniform.asset.meshes.every(mesh => mesh.materials[0].color === "#123456"));
});

test("a kiválasztott régiók és a minimális terület szűrése érvényesül", () => {
  const result = analyzeImage(twoColourImage(), { colorMode: "color", colorDistance: 40 });
  const first = result.segmentation.regions[0];
  const single = buildAnalysisRegionExtrusionAsset(result, { scaleMmPerPixel: 1, regionIds: [first.id] });
  assert.equal(single.report.regionCount, 1);
  assert.deepEqual(single.report.regions.map(item => item.regionId), [first.id]);

  const filtered = buildAnalysisRegionExtrusionAsset(result, { scaleMmPerPixel: 1, minRegionAreaPixels: 2 });
  assert.ok(filtered.report.regionCount >= 1);

  assert.throws(() => buildAnalysisRegionExtrusionAsset(result, { scaleMmPerPixel: 1, minRegionAreaPixels: 10_000 }),
    /nem tartalmaz extrudálható/);
});

test("az extrudáló elutasítja az érvénytelen paramétereket és a régió nélküli elemzést", () => {
  const result = analyzeImage(twoColourImage(), { colorMode: "color", colorDistance: 40 });
  assert.throws(() => buildAnalysisRegionExtrusionAsset(result, { thicknessMm: 0 }), /vastagság/);
  assert.throws(() => buildAnalysisRegionExtrusionAsset(result, { thicknessMm: 200 }), /vastagság/);
  assert.throws(() => buildAnalysisRegionExtrusionAsset(result, { scaleMmPerPixel: 0 }), /méretarány/);
  assert.throws(() => buildAnalysisRegionExtrusionAsset(result, { colorMode: "rainbow" }), /Ismeretlen színmód/);
  assert.throws(() => buildAnalysisRegionExtrusionAsset(result, { regionIds: [] }), /üres/);
  assert.throws(() => buildAnalysisRegionExtrusionAsset({ segmentation: { regions: [] } }), /nem tartalmaz régiókat/);
  assert.throws(() => buildAnalysisRegionExtrusionAsset(null), /nem tartalmaz régiókat/);
});

test("a hibás topológiájú régió kimarad és figyelmeztetést kap", () => {
  const result = analyzeImage(twoColourImage(), { colorMode: "color", colorDistance: 40 });
  const regions = result.segmentation.regions.map((region, index) => index === 0
    ? { ...region, geometry: { ...region.geometry, topology: { ...region.geometry.topology, isValid: false } } }
    : region);
  const patched = { ...result, segmentation: { ...result.segmentation, regions } };
  const built = buildAnalysisRegionExtrusionAsset(patched, { scaleMmPerPixel: 1 });
  assert.equal(built.report.skippedRegionCount, 1);
  assert.ok(built.warnings.some(text => /érvénytelen kontúrtopológia/.test(text)));
});

test("a teljes felbontású kontúr használata jelzést ad és több pontot visz át", () => {
  const result = analyzeImage(ringedImage(), { invert: true });
  const simplified = buildAnalysisRegionExtrusionAsset(result, { scaleMmPerPixel: 1 });
  const full = buildAnalysisRegionExtrusionAsset(result, { scaleMmPerPixel: 1, useSimplified: false });
  assert.ok(full.warnings.some(text => /teljes felbontású/.test(text)));
  assert.ok(full.report.vertexCount >= simplified.report.vertexCount);
  assert.equal(full.report.simplifiedRingCount, 0);
});

test("az M06 felület külön vezérlőket ad a régiók 3D exportjához", async () => {
  const { readFile } = await import("node:fs/promises");
  const [source, css] = await Promise.all([
    readFile(new URL("../js/imageAnalysisUI.js", import.meta.url), "utf8"),
    readFile(new URL("../css/layout.css", import.meta.url), "utf8")
  ]);
  assert.match(source, /data-m06="extrude-3d"/);
  assert.match(source, /data-m06="extrusionThickness"/);
  assert.match(source, /data-m06="extrusionSlicer"/);
  assert.match(source, /buildAnalysisRegionExtrusionAsset/);
  assert.match(source, /async exportRegions3MF\(\)/);
  assert.match(source, /slicerTarget: this\.extrusionSlicer\?\.value \|\| "bambu"/);
  assert.match(css, /\.m06-extrusion-setting/);
});
