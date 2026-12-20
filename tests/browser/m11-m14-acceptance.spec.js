import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("stlGeneratorsDevSession", "active"));
});

test("M11–M14 core acceptance runs in a real browser with Manifold WASM", async ({ page }) => {
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("/tests/browser/m11-m14-acceptance.html");
  await page.locator("#run").click();
  await expect(page.locator("#result")).toContainText("SIKERES – M11–M14 browser core acceptance", { timeout: 60000 });
  expect(pageErrors).toEqual([]);
});

test("Parametric 3D Studio supports viewport, editing, history and real GLB export", async ({ page }) => {
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("/parametric-3d-studio.html");
  await expect(page.locator("#parametricViewport canvas")).toBeVisible({ timeout: 60000 });
  await page.locator('[data-add-shape="box"]').click();
  await expect(page.locator("#objectCount")).toHaveText("1");
  await page.locator("#duplicateBtn").click();
  await expect(page.locator("#objectCount")).toHaveText("2");
  await page.locator("#undoBtn").click();
  await expect(page.locator("#objectCount")).toHaveText("1");
  await page.locator("#redoBtn").click();
  await expect(page.locator("#objectCount")).toHaveText("2");
  await page.locator("#deleteBtn").click();
  await expect(page.locator("#objectCount")).toHaveText("1");
  await page.locator("#openExportManagerBtn").click();
  await expect(page.locator("#exportManagerDialog")).toBeVisible();
  await expect(page.locator("#exportFormatSelect option[value='glb']")).toHaveCount(1);
  await page.locator("#exportFormatSelect").selectOption("glb");
  const downloadPromise=page.waitForEvent("download");
  await page.locator("#runExportButton").click();
  const download=await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.glb$/i);
  expect(pageErrors).toEqual([]);
});
