import { test, expect } from "@playwright/test";

async function makePortraitFixture(page) {
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 96; canvas.height = 72;
    const context = canvas.getContext("2d");
    const image = context.createImageData(canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        const v = Math.round(25 + 205 * (x / (canvas.width - 1)) * (0.65 + 0.35 * y / (canvas.height - 1)));
        image.data[i] = v;
        image.data[i + 1] = Math.min(255, v + 8);
        image.data[i + 2] = Math.max(0, v - 12);
        image.data[i + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await page.locator("#portraitFile").setInputFiles({
    name: "portrait-m9-fixture.png",
    mimeType: "image/png",
    buffer: Buffer.from(bytes)
  });
  await expect(page.locator("#processingStatus")).toContainText("Kész", { timeout: 45000 });
}

test("M9 mobile layout remains within the viewport and image previews update live", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/portrait-relief-studio/index.html");
  await makePortraitFixture(page);

  await expect(page.locator("#autoReferenceQuality")).toBeEnabled();
  await page.locator("#autoReferenceQuality").click();
  await expect(page.locator("#autoReferenceSummary")).toContainText("Alkalmazva", { timeout: 45000 });
  await expect(page.locator("#spikeSuppression")).not.toHaveValue("0");
  await expect(page.locator("#detailProtection")).toHaveValue("82");
  await expect(page.locator("#processingStatus")).toContainText("Kész", { timeout: 45000 });

  const dimensions = await page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const offenders = [...document.querySelectorAll("body *")].map(node => {
      const rect = node.getBoundingClientRect();
      return { tag: node.tagName, id: node.id, className: String(node.className || "").slice(0, 100),
        left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width) };
    }).filter(item => item.right > viewport + 1 || item.left < -1).sort((a,b) => b.right-a.right).slice(0, 12);
    return { viewport, document: document.documentElement.scrollWidth, body: document.body.scrollWidth, offenders };
  });
  expect(dimensions.document, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(dimensions.body, JSON.stringify(dimensions)).toBeLessThanOrEqual(dimensions.viewport + 1);

  const before = await page.locator("#sourceCanvas").evaluate(canvas => {
    const d = canvas.getContext("2d").getImageData(20, 20, 1, 1).data;
    return Array.from(d);
  });
  await page.locator("#brightness").evaluate(node => {
    node.value = "35";
    node.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(page.locator("#processingStatus")).toContainText("Kész", { timeout: 45000 });
  const after = await page.locator("#sourceCanvas").evaluate(canvas => {
    const d = canvas.getContext("2d").getImageData(20, 20, 1, 1).data;
    return Array.from(d);
  });
  expect(after[0]).not.toBe(before[0]);

  await expect(page.locator("#sourceCanvas")).toBeVisible();
  await expect(page.locator("#depthCanvas")).toBeVisible();
  await expect(page.locator("#generate3DPreview")).toBeVisible();
  expect(errors).toEqual([]);
});

test("M10.3–M10.5 face analysis, manual protection and skin smoothing integrate in Chromium", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/portrait-relief-studio/index.html");
  await makePortraitFixture(page);

  await expect(page.locator("#detectPortraitFeatures")).toBeEnabled();
  await page.locator("#detectPortraitFeatures").click();
  await expect(page.locator("#faceDetectionSummary")).toContainText("classical-cv-heuristic");
  await page.locator("#faceCorrectionEnabled").check();
  await page.locator("#faceLandmarkTarget").selectOption("nose");
  const faceCanvas = page.locator("#sourceCanvas");
  const faceRect = await faceCanvas.boundingBox();
  await page.mouse.click(faceRect.x + faceRect.width * 0.52, faceRect.y + faceRect.height * 0.56);
  await expect(page.locator("#undoBtn")).toBeEnabled();
  await page.locator("#undoBtn").click();

  await page.locator("#skinSmoothing").evaluate(node => {
    node.value = "45";
    node.dispatchEvent(new Event("input", { bubbles: true }));
    node.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page.locator("#processingStatus")).toContainText("Kész", { timeout: 45000 });
  await expect(page.locator("#skinSmoothing")).toHaveValue("45");

  await page.locator("#manualProtectionEnabled").check();
  const canvas = page.locator("#sourceCanvas");
  const rect = await canvas.boundingBox();
  await page.mouse.move(rect.x + rect.width * 0.5, rect.y + rect.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width * 0.55, rect.y + rect.height * 0.52, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator("#undoBtn")).toBeEnabled();
  await page.locator("#undoBtn").click();
  await expect(page.locator("#redoBtn")).toBeEnabled();
  await expect(page.locator("#detailMetricsSummary")).toContainText("RMSE");
  await page.locator("#calibrationOutcome").selectOption("success");
  await page.locator("#calibrationNote").fill("Chromium integrációs tesztben ellenőrizve.");
  await page.locator("#recordCalibrationAttempt").click();
  await expect(page.locator("#calibrationSummary")).toContainText("sikeres beállítás visszakereshető");
  await expect(page.locator("#applyBestCalibration")).toBeEnabled();
  await page.locator("#applyBestCalibration").click();
  await expect(page.locator("#calibrationSummary")).toContainText("Sikeres beállítás alkalmazva");
  const corpusDownload = page.waitForEvent("download");
  await page.locator("#exportCalibrationCorpus").click();
  expect((await corpusDownload).suggestedFilename()).toBe("portrait-calibration-corpus.json");
  expect(errors).toEqual([]);
});

test("M9 portrait save/restore, upright mesh coordinates and STL/3MF exports pass in Chromium", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/portrait-relief-studio/index.html");
  await makePortraitFixture(page);

  const orientation = await page.evaluate(async () => {
    const { buildPortraitReliefMesh } = await import("/portrait-relief-studio/core/portraitReliefMeshBuilder.js");
    const mesh = buildPortraitReliefMesh({
      width: 2, height: 2, depth: new Uint8Array([0, 0, 255, 255])
    }, { widthMm: 20, heightMm: 30, baseThicknessMm: 2, depthScaleMm: 5, maxGridSize: 16 });
    return {
      topY: mesh.positions[1],
      bottomY: mesh.positions[7],
      valid: mesh.validation.valid,
      signedVolume: mesh.validation.signedVolume
    };
  });
  expect(orientation.topY).toBe(15);
  expect(orientation.bottomY).toBe(-15);
  expect(orientation.valid).toBe(true);
  expect(orientation.signedVolume).toBeGreaterThan(0);

  await page.locator("#brightness").evaluate(node => {
    node.value = "22";
    node.dispatchEvent(new Event("input", { bubbles: true }));
    node.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page.locator("#processingStatus")).toContainText("Kész", { timeout: 45000 });
  await page.locator("#saveProject").click();
  await expect(page.locator("#processingStatus")).toContainText("helyben", { timeout: 15000 });

  await page.locator("#brightness").evaluate(node => {
    node.value = "0";
    node.dispatchEvent(new Event("input", { bubbles: true }));
    node.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(page.locator("#processingStatus")).toContainText("Kész", { timeout: 45000 });
  await page.locator("#loadProject").click();
  await expect(page.locator("#brightness")).toHaveValue("22", { timeout: 45000 });

  await page.locator("#generate3DPreview").click();
  await expect(page.locator("#geometryStatus")).toContainText("M5 háló", { timeout: 60000 });
  await expect(page.locator("#portrait3DViewport canvas")).toBeVisible({ timeout: 60000 });
  await expect(page.locator("#exportSTL")).toBeEnabled();
  await expect(page.locator("#export3MF")).toBeEnabled();

  const stlPromise = page.waitForEvent("download");
  await page.locator("#exportSTL").click();
  expect((await stlPromise).suggestedFilename()).toMatch(/\.stl$/i);

  const threeMfPromise = page.waitForEvent("download");
  await page.locator("#export3MF").click();
  expect((await threeMfPromise).suggestedFilename()).toMatch(/\.3mf$/i);
  await expect(page.locator("#processingStatus")).toContainText("3MF export elkészült", { timeout: 30000 });
  expect(errors).toEqual([]);
});

test.describe("touch editing", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("page scrolls from the image, fast strokes stay continuous and a second finger does not paint", async ({ page, context }) => {
    await page.goto("/portrait-relief-studio/index.html");
    await makePortraitFixture(page);
    const cdp = await context.newCDPSession(page);
    const touch = (type, points) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
    const canvas = page.locator("#sourceCanvas");
    const box = async () => {
      await canvas.evaluate(node => node.scrollIntoView({ block: "center" }));
      return canvas.boundingBox();
    };
    const paintedRuns = () => canvas.evaluate(node => {
      const { data } = node.getContext("2d").getImageData(0, Math.round(node.height / 2), node.width, 1);
      let runs = 0, inside = false;
      for (let i = 0; i < node.width; i++) {
        const painted = data[i * 4 + 2] - data[i * 4] > 20;
        if (painted && !inside) runs++;
        inside = painted;
      }
      return runs;
    });

    let rect = await box();
    const before = await page.evaluate(() => scrollY);
    const x = rect.x + rect.width / 2, startY = rect.y + rect.height * 0.7;
    await touch("touchStart", [[x, startY]]);
    for (let i = 1; i <= 10; i++) await touch("touchMove", [[x, startY - i * 12]]);
    await touch("touchEnd", []);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 40);

    await page.locator("#manualProtectionEnabled").check();
    await page.locator("#maskBrush").evaluate(node => { node.value = "2"; node.dispatchEvent(new Event("input", { bubbles: true })); });
    rect = await box();
    const y = rect.y + rect.height / 2;
    await touch("touchStart", [[rect.x + rect.width * 0.2, y]]);
    for (let i = 1; i <= 4; i++) await touch("touchMove", [[rect.x + rect.width * (0.2 + i * 0.15), y]]);
    await touch("touchEnd", []);
    expect(await paintedRuns()).toBe(1);

    await page.locator("#undoBtn").click();
    await expect.poll(paintedRuns).toBe(0);
    rect = await box();
    const first = [rect.x + rect.width * 0.3, rect.y + rect.height / 2], second = [rect.x + rect.width * 0.7, rect.y + rect.height / 2];
    await touch("touchStart", [first]);
    await touch("touchStart", [first, second]);
    await touch("touchMove", [first, [second[0] + 5, second[1]]]);
    await touch("touchEnd", []);
    expect(await paintedRuns()).toBe(1);
  });
});
