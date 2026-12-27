import {test,expect} from "@playwright/test";
const dxf=[
"0","SECTION","2","HEADER","9","$INSUNITS","70","4","0","ENDSEC",
"0","SECTION","2","TABLES","0","TABLE","2","LAYER","70","1","0","LAYER","2","CUT","70","0","62","1","0","ENDTAB","0","ENDSEC",
"0","SECTION","2","ENTITIES","0","LINE","5","10","8","CUT","10","0","20","0","11","20","21","10","0","ENDSEC","0","EOF"
].join("\n");
test("DXF to SVG page imports a file, previews and downloads SVG",async({page})=>{
 await page.goto("/dxf-to-svg.html");
 await page.locator("#dxfFile").setInputFiles({name:"sample.dxf",mimeType:"application/dxf",buffer:Buffer.from(dxf)});
 await expect(page.locator("#convertDxf")).toBeEnabled();
 await page.locator("#convertDxf").click();
 await expect(page.locator("#dxfStatus")).toContainText("Sikeres konverzió");
 await expect(page.locator("#dxfPreview img")).toBeVisible();
 const downloadPromise=page.waitForEvent("download");
 await page.locator("#downloadSvg").click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe("sample.svg");
});
test("DXF to SVG page displays parser errors and keeps download blocked",async({page})=>{
 await page.goto("/dxf-to-svg.html");
 await page.locator("#dxfFile").setInputFiles({name:"broken.dxf",mimeType:"application/dxf",buffer:Buffer.from("0\nSECTION\n2\nENTITIES")});
 await page.locator("#convertDxf").click();
 await expect(page.locator("#dxfStatus")).toContainText("nem sikerült");
 await expect(page.locator("#downloadSvg")).toBeDisabled();
});
