import {test,expect} from "@playwright/test";
test.use({viewport:{width:320,height:640},hasTouch:true,isMobile:true});
test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem("stlGeneratorsDevSession","active"));});
const LONG="egy_nagyon_hosszu_fajlnev_szokozok_nelkul_amit_a_telefon_general_2026_12_30";
const svg=body=>({name:LONG+".svg",mimeType:"image/svg+xml",buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="60mm" height="40mm" viewBox="0 0 60 40">'+body+"</svg>")});
const dxf=(...entities)=>({name:LONG+".dxf",mimeType:"",buffer:Buffer.from(["0","SECTION","2","HEADER","9","$INSUNITS","70","4","0","ENDSEC","0","SECTION","2","ENTITIES",...entities,"0","ENDSEC","0","EOF"].join("\n"))});
const LINE=["0","LINE","8","0","10","0","20","0","11","60","21","40"];
async function expectMobileLayout(page){
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
 const small=await page.locator("main button:visible,main a:visible,main label:visible,header .studio-parent-back").evaluateAll(nodes=>nodes.filter(n=>n.getBoundingClientRect().height<44).map(n=>n.id||n.textContent));
 expect(small).toEqual([]);
}
test("SVG to DXF fits a 320 px phone and keeps the report next to the consent",async({page})=>{
 await page.goto("/svg-to-dxf.html");
 await page.locator("#svgFile").setInputFiles(svg('<rect x="1" y="1" width="8" height="8" fill="#336699"/>'.repeat(40)));
 await page.locator("#analyze").tap();
 await expect(page.locator("#lossyConsentWrap")).toBeVisible();
 await expectMobileLayout(page);
 await expect(page.locator("#report li")).toHaveCount(1);await expect(page.locator("#report")).toContainText("40 db");
 const top=selector=>page.locator(selector).evaluate(n=>n.getBoundingClientRect().top);
 expect(await top("#report")).toBeLessThan(await top("#viewer"));
 await page.locator("#lossyConsentWrap").tap();await expect(page.locator("#export")).toBeEnabled();
});
test("the same corrected SVG can be selected again and replaces the previous result",async({page})=>{
 await page.goto("/svg-to-dxf.html");
 const pick=async file=>{const chooser=page.waitForEvent("filechooser");await page.locator("#openSvg").tap();await (await chooser).setFiles(file);};
 await pick(svg('<image id="bad" href="https://example.invalid/a.png" width="8" height="8"/>'));
 await page.locator("#analyze").tap();await expect(page.locator("#status")).toContainText("export blokkolt");
 await pick(svg('<path d="M1 1 L9 9" fill="none" stroke="#f00"/>'));
 await expect(page.locator("#report")).toBeEmpty();
 await page.locator("#analyze").tap();await expect(page.locator("#export")).toBeEnabled();
});
test("DXF to SVG shares the platform header, fits a phone and requires consent for skipped entities",async({page})=>{
 await page.goto("/dxf-to-svg.html");
 await expect(page.locator("header .platform-brand")).toBeVisible();
 await expect(page.locator("#dxfFile")).toHaveAttribute("accept","*/*");
 await page.locator("#dxfFile").setInputFiles(dxf(...LINE,"0","ELLIPSE","5","A","8","0"));
 await page.locator("#convertDxf").tap();
 await expect(page.locator("#dxfWarnings")).toContainText("ELLIPSE");
 await expect(page.locator("#downloadSvg")).toBeDisabled();
 await expectMobileLayout(page);
 await page.locator("#dxfConsentWrap").tap();await expect(page.locator("#downloadSvg")).toBeEnabled();
 const download=page.waitForEvent("download");await page.locator("#downloadSvg").tap();
 expect((await download).suggestedFilename()).toBe(LONG+".svg");
});
test("DXF import preview actually draws the imported line",async({page})=>{
 await page.goto("/dxf-to-svg.html");
 await page.locator("#dxfFile").setInputFiles(dxf(...LINE));await page.locator("#convertDxf").tap();
 const image=page.locator("#dxfPreview img");await expect(image).toBeVisible();
 const painted=await image.evaluate(async img=>{await img.decode();const c=document.createElement("canvas");c.width=60;c.height=40;const x=c.getContext("2d");x.drawImage(img,0,0,60,40);return x.getImageData(0,0,60,40).data.filter((v,i)=>i%4===3&&v>0).length;});
 expect(painted).toBeGreaterThan(20);expect(painted).toBeLessThan(400);
});
