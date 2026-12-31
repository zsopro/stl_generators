import test from "node:test";
import assert from "node:assert/strict";
import { PlatformHeader } from "../js/core/ui/PlatformHeader.js";
import { getPlatformHeaderConfig } from "../js/core/ui/headerConfigs.js";
import { readFile } from "node:fs/promises";

test("PlatformHeader renders configured navigation while preserving existing CSS hooks", () => {
  const config = getPlatformHeaderConfig("keychain");
  const html = new PlatformHeader(config).render();
  assert.match(html, /class="top studio-site-header"/);
  assert.match(html, /class="platform-brand studio-brand"/);
  assert.match(html, /class="top-back"/);
  assert.match(html, /href="\.\/category\.html\?category=generators"/);
  assert.match(html, /← Generátorok/);
  assert.match(html, /href="\.\/projects\.html\?view=workshop"/);
  assert.match(html, /platform-brand-hex-purple/);
  assert.match(html, /platform-brand-hex-cyan/);
  assert.doesNotMatch(html, /workshop-trigger|studio-mode-pill/);
});

test("PlatformHeader requires paired parent label and destination", () => {
  assert.throws(() => new PlatformHeader({ backLabel: "Műhely" }), /must be supplied together/);
  assert.throws(() => new PlatformHeader({ backHref: "./projects.html" }), /must be supplied together/);
});

test("all migrated subpages mount the shared header and retain page-specific config", async () => {
  const pages = [
    ["category.html", "category"],
    ["import.html", "import"],
    ["keychain.html", "keychain"],
    ["laser-image-wizard.html", "laserImageWizard"],
    ["laser-vector.html", "laserVector"],
    ["parametric-3d-studio.html", "parametric3d"],
    ["testlab.html", "testlab"],
    ["mesh-optimizer.html", "meshOptimizer"],
    ["uv-inspector.html", "uvInspector"],
    ["svg-to-dxf.html", "svgDxfConverter"],
    ["dxf-to-svg.html", "dxfSvgConverter"]
  ];
  for (const [path, configId] of pages) {
    const html = await readFile(new URL("../" + path, import.meta.url), "utf8");
    assert.match(html, /data-platform-header/, path);
    assert.ok(html.includes(`initializePlatformHeader("${configId}")`), path);
    assert.ok(getPlatformHeaderConfig(configId), configId);
  }
});

test("public homepage mounts the shared two-color platform brand", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const css = await readFile(new URL("../css/public-home.css", import.meta.url), "utf8");
  assert.match(html, /data-platform-brand/);
  assert.match(html, /mountPlatformBrand/);
  assert.match(css, /\.public-brand \.platform-brand-hex-purple\{stroke:#a64cff\}/);
  assert.match(css, /\.public-brand \.platform-brand-hex-cyan\{stroke:#53d9ff\}/);
});


test("Photo Restoration Studio header exposes its separate Admin destination", () => {
  const html = new PlatformHeader(getPlatformHeaderConfig("photoRestoration")).render();
  assert.match(html, /class="studio-admin-link" href="\.\/admin\/diagnostic-validation\.html"/);
  assert.match(html, />Admin<\/a>/);
});
