import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("stlGeneratorsDevSession", "active"));
});

/**
 * Counts edges used by exactly one triangle, i.e. real holes. Touching closed
 * primitives legitimately share edge lines (four uses), which slicers union.
 */
function holeEdgeCount(stl) {
  const edges = new Map(), count = stl.readUInt32LE(80);
  for (let i = 0; i < count; i++) {
    const corner = j => [0, 1, 2].map(k => stl.readFloatLE(84 + i * 50 + 12 + j * 12 + k * 4).toFixed(4)).join();
    const points = [corner(0), corner(1), corner(2)];
    for (let j = 0; j < 3; j++) {
      const key = [points[j], points[(j + 1) % 3]].sort().join("|");
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  return [...edges.values()].filter(value => value === 1).length;
}

test("the calibration page generates and exports every registry model", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/printer-calibration.html");
  const status = page.locator("#calibrationStatus");
  await expect(status).toContainText("A kalibrációs modell elkészült");
  const ids = await page.locator("#calibrationModel option").evaluateAll(options => options.map(option => option.value));
  expect(ids.length).toBeGreaterThanOrEqual(5);
  for (const id of ids) {
    await page.selectOption("#calibrationModel", id);
    await expect(status).toContainText("A kalibrációs modell elkészült");
    await expect(page.locator("#calibrationSummary .calib-metric")).toHaveCount(5);
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#calibrationExport").click()]);
    const stl = await readFile(await download.path());
    expect(stl.readUInt32LE(80)).toBeGreaterThan(10);
    expect(holeEdgeCount(stl), id + " nem zárt").toBe(0);
  }
  expect(errors).toEqual([]);
});

test("invalid parameters are reported and do not break a later valid build", async ({ page }) => {
  await page.goto("/printer-calibration.html");
  await page.selectOption("#calibrationModel", "dimensional-cube");
  const size = page.locator('.generator-parameter-field[data-parameter-key="size"] input');
  await size.fill("9999");
  await size.dispatchEvent("change");
  await expect(page.locator(".generator-parameter-status")).toHaveAttribute("data-error", "true");
  await size.fill("30");
  await size.dispatchEvent("change");
  await expect(page.locator("#calibrationStatus")).toContainText("A kalibrációs modell elkészült");
  await expect(page.locator(".generator-parameter-status")).toHaveAttribute("data-error", "false");
});

test("the printing category links the calibration tool and the page links back", async ({ page }) => {
  await page.goto("/category.html?category=printing");
  const link = page.locator('a[href*="printer-calibration.html"]').first();
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/printer-calibration\.html/);
  await page.locator('header a[href*="category=printing"]').click();
  await expect(page).toHaveURL(/category=printing/);
});
