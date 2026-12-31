import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getPlatformHeaderConfig } from "../js/core/ui/headerConfigs.js";
import { listPrinterCalibrationModels } from "../js/printerCalibrationRegistry.js";

const read = name => readFile(new URL("../" + name, import.meta.url), "utf8");

test("the printer calibration page mounts the shared header and the studio controller", async () => {
  const html = await read("printer-calibration.html");
  assert.match(html, /data-platform-header/);
  assert.ok(html.includes('initializePlatformHeader("printerCalibration")'));
  assert.ok(html.includes('src="./js/printerCalibrationStudio.js"'));
  const config = getPlatformHeaderConfig("printerCalibration");
  assert.equal(config.backHref, "./category.html?category=printing");
  for (const id of ["calibrationModel", "calibrationFormat", "calibrationExport", "calibrationParameters", "calibrationPreview", "calibrationSummary", "calibrationStatus"]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
});

test("the tool catalog publishes the calibration page in the printing category", async () => {
  const catalog = JSON.parse(await read("data/toolDirectory.json"));
  const printing = catalog.categories.find(category => category.id === "printing");
  const item = printing.items.find(entry => entry.id === "print-calibration");
  assert.equal(item.status, "live");
  assert.equal(item.href, "printer-calibration.html");
});

test("the studio reuses the shared registry, parameter form and export manager", async () => {
  const source = await read("js/printerCalibrationStudio.js");
  for (const module of ["./printerCalibrationRegistry.js", "./generatorParameterForm.js", "./genericAssetCore.js", "./exportManager.js"]) {
    assert.ok(source.includes(`from "${module}"`), module);
  }
  // Mesh generation must not depend on the CDN-backed preview.
  assert.match(source, /A 3D előnézet nem érhető el/);
  const css = await read("css/printerCalibration.css");
  assert.match(css, /\.calib-preview/);
  assert.match(await read("css/ui-components.css"), /\.generator-parameter-form/);
});

test("every registry model is offered with a usable parameter schema", () => {
  const models = listPrinterCalibrationModels();
  assert.ok(models.length >= 5);
  for (const model of models) {
    assert.equal(model.schema.version, 1);
    assert.ok(model.schema.parameters.length > 0, model.id);
    assert.ok(model.label && model.description, model.id);
  }
});
