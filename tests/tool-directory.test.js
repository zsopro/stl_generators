import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const directory = JSON.parse(read("../data/toolDirectory.json"));
const categories = new Map(directory.categories.map((category) => [category.id, category]));
const allItems = directory.categories.flatMap((category) => category.items.map((item) => ({ ...item, categoryId: category.id })));

test("tool directory has unique category and tool identifiers", () => {
  assert.equal(categories.size, directory.categories.length, "duplicate category id");
  const ids = allItems.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length, "duplicate tool id");
});

test("texture and optimization tools share one discoverable category with truthful readiness", () => {
  const category = categories.get("textures");
  assert.ok(category, "missing unified texture and optimization category");
  for (const id of ["texture-optimization-workflow", "uv-tools", "baked-lighting", "texture-atlas-tools", "impostor-generator", "lod-generator", "mesh-decimator", "mesh-optimizer", "scene-profiler", "asset-optimizer"]) {
    assert.ok(category.items.some((entry) => entry.id === id), `missing texture/optimization tool: ${id}`);
  }
  for (const id of ["impostor-generator", "lod-generator", "mesh-decimator", "mesh-optimizer"]) {
    const item = category.items.find((entry) => entry.id === id);
    assert.equal(item.status, "live", `${id} has an implemented workspace`);
    assert.equal(item.href, "mesh-optimizer.html");
  }
  for (const id of ["scene-profiler", "asset-optimizer"]) {
    assert.equal(category.items.find((entry) => entry.id === id).status, "planned");
  }
});

test("unified texture and optimization workflow has a real browser entry point", () => {
  const item = categories.get("textures")?.items.find((entry) => entry.id === "texture-optimization-workflow");
  assert.ok(item);
  assert.equal(item.status, "live");
  assert.equal(item.href, "texture-optimization.html");
  const page = read("../texture-optimization.html");
  for (const route of ["uv-inspector.html", "mesh-optimizer.html", "batch-converter.html"]) assert.ok(page.includes(route));
  assert.match(page, /Textúra és 3D optimalizálás/);
});

test("conservative mesh optimizer is a live tool with a real browser entry point", () => {
  const item = categories.get("textures")?.items.find((entry) => entry.id === "mesh-optimizer");
  assert.ok(item);
  assert.equal(item.status, "live");
  assert.equal(item.href, "mesh-optimizer.html");
  assert.match(read("../mesh-optimizer.html"), /meshOptimizerStudio\.js/);
  assert.match(read("../js/meshOptimization.js"), /optimizeGenericAsset/);
});

test("origami is only a planned generator entry", () => {
  const item = allItems.find((entry) => entry.id === "origami-papercraft");
  assert.ok(item);
  assert.equal(item.categoryId, "generators");
  assert.equal(item.status, "planned");
  assert.equal(item.href, undefined);
});

test("texture and conversion additions are catalogued under the correct categories", () => {
  for (const id of ["baked-lighting", "texture-atlas-tools"]) {
    assert.equal(allItems.find((item) => item.id === id)?.categoryId, "textures");
  }
  for (const id of ["convert-image", "convert-cad", "convert-3d-batch"]) {
    assert.equal(allItems.find((item) => item.id === id)?.categoryId, "convert");
  }
});

test("UV diagnostics is a live Textures tool with a real browser page", () => {
  const item = categories.get("textures")?.items.find((entry) => entry.id === "uv-tools");
  assert.ok(item);
  assert.equal(item.status, "live");
  assert.equal(item.href, "uv-inspector.html");
  assert.match(read("../uv-inspector.html"), /uvInspectorStudio\.js/);
  assert.match(read("../js/texture/uvToolkit.js"), /analyzeUvLayout/);
});

test("new categories and tools have English labels in catalog-driven views", () => {
  const sources = [
    read("../js/toolDirectory.js"),
    read("../js/workshopNavigation.js"),
    read("../js/categoryPage.js"),
    read("../js/toolPage.js")
  ];
  for (const source of sources) assert.match(source, /textures\s*:\s*"Texture & optimization"/);
  for (const source of [sources[0], sources[2], sources[3]]) {
    assert.match(source, /"impostor-generator"\s*:\s*"Impostor generator"/);
    assert.match(source, /"origami-papercraft"\s*:\s*"Origami and papercraft"/);
  }
});

test("live UV and mesh optimizer tools have English labels in catalog-driven views", () => {
  for (const path of ["../js/toolDirectory.js", "../js/categoryPage.js", "../js/toolPage.js"]) {
    const source = read(path);
    assert.match(source, /"uv-tools"\s*:\s*"UV diagnostics"/);
    assert.match(source, /"mesh-optimizer"\s*:\s*"3D asset optimizer"/);
  }
});

test("model splitting is a single live tool with two in-workspace modes", () => {
  const matches = allItems.filter((item) => item.id === "model-splitting-studio");
  assert.equal(matches.length, 1, "model splitting must have exactly one menu entry");
  assert.equal(matches[0].categoryId, "mesh");
  assert.equal(matches[0].status, "live");
  assert.equal(matches[0].href, "model-splitting-studio.html");
  assert.equal(allItems.some((item) => ["ai-model-splitting", "ai-color-separation"].includes(item.id)), false);
});

test("long tool categories are grouped into readable submenus and duplicate mesh repair entry is removed", () => {
  for (const id of ["generators", "textures", "mesh", "printing", "convert", "viewers", "laser"]) {
    const category = categories.get(id);
    assert.ok(category?.items.some((item) => item.group), `missing submenu grouping for ${id}`);
  }
  assert.equal(allItems.filter((item) => item.id === "mesh-repair").length, 0);
  assert.equal(allItems.filter((item) => item.id === "mesh-import").length, 1);
  assert.match(read("../js/categoryPage.js"), /class="tool-group"/);
});
