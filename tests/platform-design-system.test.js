import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("shared design tokens define global surfaces, semantic states and category accents", async () => {
  const css = await read("../css/design-tokens.css");
  for (const token of ["--ds-bg-canvas", "--ds-bg-surface", "--ds-text", "--ds-status-success", "--ds-status-danger", "--ds-status-warning", "--ds-category-ai", "--ds-category-generators", "--ds-category-laser"]) {
    assert.ok(css.includes(token), `missing token: ${token}`);
  }
});

test("dashboard uses shared design tokens and category-specific accent hooks", async () => {
  const html = await read("../index.html");
  const studio = await read("../studio.html");
  assert.match(html, /css\/design-tokens\.css/);
  assert.match(html, /publicCategories/);
  assert.match(html, /public-home\.css/);
  assert.match(studio, /--tile-accent/);
  for (const category of ["ai", "generators", "textures", "mesh", "printing", "convert", "viewers", "laser"]) {
    assert.ok((await read("../data/toolDirectory.json")).includes(`"id": "${category}"`));
  }
});

test("category pages share the platform shell and expose all eight categories", async () => {
  const html = await read("../category.html");
  for (const file of ["design-tokens.css", "ui-components.css", "platform-shell.css"]) assert.ok(html.includes(file));
  assert.match(html, /data-platform-header/);
  assert.match(html, /initializePlatformHeader\("category"\)/);
  assert.doesNotMatch(html, /data-workshop-nav=/);
  const directory = await read("../data/toolDirectory.json");
  for (const category of ["ai", "generators", "textures", "mesh", "printing", "convert", "viewers", "laser"]) {
    assert.ok(directory.includes(`"id": "${category}"`), `missing catalogue category: ${category}`);
  }
  assert.match(await read("../js/core/ui/PlatformHeader.js"), /class PlatformHeader/);
  const projectsHtml = await read("../projects.html");
  const projectManager = await read("../js/projectManagerPage.js");
  assert.match(projectsHtml, /data-main-view="workshop"/);
  assert.doesNotMatch(projectsHtml, /data-workshop-nav=/);
  assert.match(projectManager, /renderWorkshopCategories/);
  assert.match(projectManager, /pm-workshop-tile/);
  assert.match(await read("../tool.html"), /data-platform-header/);
  assert.match(await read("../js/toolPage.js"), /new PlatformHeader/);
});

test("category workflow styling includes keyboard focus and mobile layout", async () => {
  const css = await read("../css/categoryPage.css");
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /prefers-reduced-motion/);
});

test("non-generator mesh and laser workspaces load shared platform tokens", async () => {
  for (const path of ["../import.html", "../laser-vector.html", "../laser-image-wizard.html", "../tool.html"]) {
    const html = await read(path);
    assert.ok(html.includes("design-tokens.css"), `missing shared tokens: ${path}`);
    assert.ok(html.includes("platform-shell.css"), `missing shared shell: ${path}`);
  }
});

test("category renderer applies the category theme and clear availability labels", async () => {
  const js = await read("../js/categoryPage.js");
  assert.match(js, /dataset\.category=id/);
  assert.match(js, /tile-status/);
  assert.match(js, /Elérhető/);
  assert.match(js, /Tervezett/);
});
