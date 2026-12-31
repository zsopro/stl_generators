import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

// Offline run: THREE_LOCAL_ROOT may point to a three.js r169 checkout.
const threeRoot = process.env.THREE_LOCAL_ROOT;

/** Box with an octagonal hole in its top or bottom face, as binary STL. */
function openBoxStl(size, holeOn = "top") {
  const h = size / 2, corners = [[-h, -h], [h, -h], [h, h], [-h, h]], triangles = [];
  const quad = (a, b, c, d) => triangles.push([a, b, c], [a, c, d]);
  quad([-h, h, 0], [h, h, 0], [h, -h, 0], [-h, -h, 0]);
  const hole = Array.from({ length: 8 }, (_, i) => {
    const angle = (-135 + 45 * i) * Math.PI / 180;
    return [h / 2 * Math.cos(angle), h / 2 * Math.sin(angle), size];
  });
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    quad([...a, 0], [...b, 0], [...b, size], [...a, size]);
    for (let j = 0; j < 2; j++) triangles.push([[...a, size], hole[(i * 2 + j + 1) % 8], hole[i * 2 + j]]);
    triangles.push([[...a, size], [...b, size], hole[(i * 2 + 2) % 8]]);
  }
  // Rotate by 180° about X so that winding stays outward.
  const place = ([x, y, z]) => holeOn === "top" ? [x, y, z] : [x, -y, size - z];
  const buffer = Buffer.alloc(84 + triangles.length * 50);
  buffer.writeUInt32LE(triangles.length, 80);
  triangles.forEach((triangle, i) => triangle.forEach((point, j) => place(point).forEach((value, k) =>
    buffer.writeFloatLE(value, 84 + i * 50 + 12 + j * 12 + k * 4))));
  return { buffer, hole: hole.map(place), triangleCount: triangles.length };
}

function openEdgeCount(stl) {
  const edges = new Map(), count = stl.readUInt32LE(80);
  for (let i = 0; i < count; i++) {
    const points = [0, 1, 2].map(j => [0, 1, 2].map(k => stl.readFloatLE(84 + i * 50 + 12 + j * 12 + k * 4).toFixed(4)).join());
    for (let j = 0; j < 3; j++) {
      const key = [points[j], points[(j + 1) % 3]].sort().join("|");
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  return [...edges.values()].filter(value => value !== 2).length;
}

async function openAndInspect(page, buffer) {
  await page.addInitScript(() => localStorage.setItem("stlGeneratorsDevSession", "active"));
  if (threeRoot) await page.route("https://cdn.jsdelivr.net/npm/three@0.169.0/**", async route => {
    const path = new URL(route.request().url()).pathname.replace("/npm/three@0.169.0", "");
    await route.fulfill({ body: await readFile(threeRoot + path), contentType: "text/javascript", headers: { "access-control-allow-origin": "*" } });
  });
  await page.goto("/import.html");
  await expect(page.locator("#preview canvas")).toBeVisible();
  await page.setInputFiles("#modelFile", { name: "doboz.stl", mimeType: "model/stl", buffer });
  await expect(page.locator("#runDiagnostics")).toBeEnabled();
  await page.locator("#runDiagnostics").click();
  await page.locator("#repairMesh").click();
  await expect(page.locator("#diagnosticSummary")).toHaveText(/Nincs előállítható|Jelölt előzetes/);
}

/** Screen position of model points, using the viewer's default camera. */
function project(page, size, points) {
  return page.evaluate(async ({ size, points }) => {
    const THREE = await import("three");
    const canvas = document.querySelector("#preview canvas");
    canvas.scrollIntoView({ block: "center" });
    const rect = canvas.getBoundingClientRect(), distance = size * 2.35;
    const camera = new THREE.PerspectiveCamera(42, rect.width / rect.height, .01, 1e7);
    camera.position.set(distance, -distance, size / 2 + distance * .78);
    camera.lookAt(0, 0, size / 2);
    camera.updateMatrixWorld();
    return points.map(point => {
      const v = new THREE.Vector3(...point).project(camera);
      return { x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height };
    });
  }, { size, points });
}

const edgeMiddles = hole => [0, 2, 4, 6].map(i => hole[i].map((value, k) => (value + hole[i + 1][k]) / 2));

for (const size of [1, 20, 300]) {
  test(`guided contour closes a hole with imprecise clicks (${size} mm)`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    const { buffer, hole, triangleCount } = openBoxStl(size);
    await openAndInspect(page, buffer);
    await page.locator("#guidanceContour").click();
    const targets = await project(page, size, [...edgeMiddles(hole), [0, 0, size]]), center = targets.pop();
    for (const target of targets) {
      const length = Math.hypot(target.x - center.x, target.y - center.y), scale = (length + 8) / length;
      await page.mouse.click(center.x + (target.x - center.x) * scale, center.y + (target.y - center.y) * scale);
    }
    await expect(page.locator("#guidanceStatus")).toHaveText("Rögzített jelölések: 0 · folyamatban: 4");
    await page.locator("#guidanceFinish").click();
    await page.locator("#guidanceGenerate").click();
    await expect(page.locator("#candidatePanel")).toBeVisible();
    await expect(page.locator("#candidateDescription")).toContainText("változás: −0 / +6 felület");
    await page.locator("#candidateSelect").click();
    await page.locator("#candidateVerify").click();
    await expect(page.locator("#candidateApply")).toBeEnabled();
    await page.locator("#candidateApply").click();
    await expect(page.locator("#exportStl")).toBeEnabled();
    const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#exportStl").click()]);
    const stl = await readFile(await download.path());
    expect(stl.readUInt32LE(80)).toBe(triangleCount + 6);
    expect(openEdgeCount(stl)).toBe(0);
    expect(errors).toEqual([]);
  });
}

test("a hole facing away can be reached by rotating inside marking mode", async ({ page }) => {
  await openAndInspect(page, openBoxStl(20, "bottom").buffer);
  await page.locator("#guidancePoint").click();
  const status = page.locator("#guidanceStatus"), canvas = page.locator("#preview canvas");
  // Buttons may scroll the page, so the canvas position is read before each gesture.
  const at = async (dx = 0, dy = 0) => {
    await canvas.evaluate(element => element.scrollIntoView({ block: "center" }));
    const box = await canvas.boundingBox();
    return { x: box.x + box.width / 2 + dx * box.height, y: box.y + box.height / 2 + dy * box.height, height: box.height };
  };
  const start = await at();
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - start.height * .3, start.y, { steps: 12 });
  await page.mouse.up();
  await expect(status).toContainText("Rögzített jelölések: 0");
  await page.waitForTimeout(1500); // damping
  await page.locator("#preview").screenshot({ path: test.info().outputPath("rotated.png") });
  let generated = false;
  for (const [dx, dy] of [[0, 0], [0, -.1], [0, .1], [-.1, 0], [.1, 0], [-.15, 0], [.15, 0]]) {
    const point = await at(dx, dy);
    await page.mouse.click(point.x, point.y);
    await expect(status).toContainText("Rögzített jelölések: 1");
    await page.locator("#guidanceGenerate").click();
    await expect(page.locator("#status")).toHaveText(/rányított javítás/);
    generated = /^Irányított javítás \(point\)/.test(await page.locator("#status").textContent());
    if (generated) break;
    await page.locator("#guidanceClear").click();
  }
  expect(generated).toBe(true);
  // The candidate appears from the angle the user turned to.
  await page.locator("#preview").screenshot({ path: test.info().outputPath("candidate.png") });
});
