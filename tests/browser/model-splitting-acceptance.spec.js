import { test, expect } from "@playwright/test";

function tetrahedronStl() {
  const triangles = [
    [[0,0,0],[10,0,0],[0,10,0]],
    [[0,0,0],[0,0,10],[10,0,0]],
    [[0,0,0],[0,10,0],[0,0,10]],
    [[10,0,0],[0,0,10],[0,10,0]]
  ];
  const buffer = new ArrayBuffer(84 + triangles.length * 50);
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  new TextEncoder().encode("Model splitting browser fixture").forEach((v,i)=>bytes[i]=v);
  view.setUint32(80, triangles.length, true);
  let offset = 84;
  for (const tri of triangles) {
    for (const value of [0,0,0,...tri.flat()]) { view.setFloat32(offset,value,true); offset+=4; }
    view.setUint16(offset,0,true); offset+=2;
  }
  return buffer;
}

test("model splitting workspace imports a mesh and produces editable color regions", async ({ page }) => {
  await page.goto("/model-splitting-studio.html?mode=color");
  await expect(page.getByRole("heading",{name:"Modellbontó és összeállító"})).toBeVisible();
  await expect(page.locator('[data-mode="color"]')).toHaveClass(/active/);
  await page.locator("#modelFile").setInputFiles({
    name:"tetrahedron.stl",mimeType:"model/stl",buffer:Buffer.from(tetrahedronStl())
  });
  await expect(page.locator("#status")).toContainText("Import sikeres",{timeout:30000});
  await expect(page.locator("#suggest")).toBeEnabled();
  await page.locator("#suggest").click();
  await expect(page.locator("#regions .ms-region").first()).toBeVisible();
  await expect(page.locator("#exportAllStl")).toBeEnabled();
  await page.locator("#regions .ms-region button").first().click();
  await expect(page.locator("#makeRegion")).toBeEnabled();
});

test("geometry and color work modes are separate entries into the same workspace", async ({ page }) => {
  await page.goto("/model-splitting-studio.html?mode=geometry");
  await expect(page.locator('[data-mode="geometry"]')).toHaveClass(/active/);
  await page.locator('[data-mode="color"]').click();
  await expect(page.locator('[data-mode="color"]')).toHaveClass(/active/);
  await expect(page.locator("#status")).toContainText("színalapú");
});
