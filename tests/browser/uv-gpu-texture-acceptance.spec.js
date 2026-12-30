import {test,expect} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {readThreeMFZipEntries} from "../../js/threeMFValidator.js";
import {createTextureAcceptanceAsset} from "../../js/texture/textureAcceptanceModel.js";
import {exportGenericAssetToOBJ} from "../../js/objExporter.js";
test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem("stlGeneratorsDevSession","active"));});
test("UV Inspector audits baked mips in WebGL2 and exports a textured OBJ package",async({page})=>{
 const errors=[];page.on("pageerror",error=>errors.push(error.message));
 const model=exportGenericAssetToOBJ(createTextureAcceptanceAsset({cell:32}));
 await page.goto("/uv-inspector.html");
 await page.locator("#uvFile").setInputFiles({name:"box.obj",mimeType:"text/plain",buffer:Buffer.from(await model.blob.text())});
 await expect(page.locator("#uvBake")).toBeEnabled();
 for(const id of ["#uvBake","#uvAoBake"]){
  await page.locator(id).click();await page.locator("#uvGpuAudit").click();
  await expect(page.locator("#uvGpuResult")).toHaveAttribute("data-status","pass");
  await expect(page.locator("#uvGpuResult")).toContainText("mip 3");
 }
 await expect(page.locator("#uvGpuResult")).toHaveAttribute("data-hardware",/true|false/);
 // Ismert hibás gutterrel a GPU-mintavevőnek is hibát kell adnia.
 const negative=await page.evaluate(async()=>{
  const [a,l,m,g,t]=await Promise.all(["uv2Atlas","lightmapBaker","mipBleedAudit","gpuMipSampler","textureAcceptanceModel"].map(n=>import("/js/texture/"+n+".js")));
  const atlas=a.generateUv2Atlas(t.createTextureAcceptanceAsset({cell:32}).meshes[0],{resolution:256,paddingPixels:4,mipLevels:4}),bake=l.bakeDirectionalLightmap(atlas.mesh,{resolution:256});
  return {gpu:m.auditMipBleed(atlas.mesh,bake,{levels:3,createSampler:g.createGpuMipSampler}),cpu:m.auditMipBleed(atlas.mesh,bake,{levels:3})};
 });
 console.log(JSON.stringify(negative));
 expect(negative.gpu.status).toBe("fail");
 negative.gpu.levels.forEach((level,i)=>expect(Math.abs(level.maxForeignWeight-negative.cpu.levels[i].maxForeignWeight)).toBeLessThan(.02));
 const image=createTextureAcceptanceAsset({cell:32}).meshes[0].materials[0].baseColorTexture;
 await page.locator("#uvTexture").setInputFiles({name:"minta.png",mimeType:"image/png",buffer:Buffer.from(image.data)});
 await expect(page.locator("#uvTextureStatus")).toContainText("map_Kd");
 for(const [id,png] of [["#uvExport","minta.png"],["#uvAcceptance","textura_teszt.png"]]){
  const pending=page.waitForEvent("download");await page.locator(id).click();const download=await pending;
  const entries=await readThreeMFZipEntries(new Uint8Array(await readFile(await download.path())));
  expect([...entries.keys()]).toContain(png);
  expect(new TextDecoder().decode([...entries].find(([n])=>n.endsWith(".mtl"))[1])).toContain("map_Kd "+png);
 }
 await page.locator("#uvPack").click();await expect(page.locator("#uvTextureStatus")).toContainText("eltávolítottuk");
 expect(errors).toEqual([]);
});
