import {test,expect} from "@playwright/test";
test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem("stlGeneratorsDevSession","active"));});
test("Android-compatible file input exposes device files and rejects non-SVG formats",async({page})=>{
 await page.goto("/svg-to-dxf.html");
 await expect(page.locator("#svgFile")).toHaveAttribute("accept","*/*");
 await expect(page.locator("#openSvg")).toHaveText("SVG-fájl kiválasztása");
 await page.locator("#svgFile").setInputFiles({name:"photo.png",mimeType:"image/png",buffer:Buffer.from("not-an-svg")});
 await expect(page.locator("#status")).toContainText("A kiválasztott fájl nem SVG");
 await expect(page.locator("#analyze")).toBeDisabled();
});
test("SVG to DXF page imports, analyzes and downloads a dimension-verified R2000 inch file",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/svg-to-dxf.html");
 await expect(page.locator("h1")).toHaveText("SVG → DXF konverter");
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="25.4mm" height="12.7mm" viewBox="0 0 25.4 12.7"><rect id="frame" x="1" y="2" width="10" height="5" fill="none" stroke="#12abef" stroke-width=".75"/><path id="curve" d="M2 10 C6 7 12 13 20 9" fill="none" stroke="#ff0000"/></svg>';
 await page.locator("#svgFile").setInputFiles({name:"basic.svg",mimeType:"image/svg+xml",buffer:Buffer.from(svg)});
 await expect(page.locator("#analyze")).toBeEnabled();await page.locator("#analyze").click();
 await expect(page.locator("#status")).toContainText("Az elemzés sikeres");
 await expect(page.locator("#export")).toBeEnabled();
 const downloadPromise=page.waitForEvent("download");await page.locator("#export").click();const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe("basic.dxf");
 const stream=await download.createReadStream();let chunks=[];for await(const chunk of stream)chunks.push(chunk);
 const dxf=Buffer.concat(chunks).toString("utf8");
 expect(dxf).toContain("AC1015");expect(dxf).toContain("$INSUNITS");expect(dxf).toContain("LWPOLYLINE");expect(dxf).toContain("AcDbPolyline");expect(dxf).toContain("SVG_12ABEF");expect(dxf.trim().endsWith("EOF")).toBe(true);
 await expect(page.locator("#status")).toContainText("geometriai ellenőrzés sikeres");
 await expect(page.locator("#report")).toContainText("0,02 mm tolerancián belül");
 expect(pageErrors).toEqual([]);
});
test("filled SVG geometry requires explicit acknowledgement before export",async({page})=>{
 await page.goto("/svg-to-dxf.html");
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="10mm" height="10mm" viewBox="0 0 10 10"><rect id="filled" x="1" y="1" width="8" height="8" fill="#336699"/></svg>';
 await page.locator("#svgFile").setInputFiles({name:"filled.svg",mimeType:"image/svg+xml",buffer:Buffer.from(svg)});
 await page.locator("#analyze").click();
 await expect(page.locator("#lossyConsentWrap")).toBeVisible();await expect(page.locator("#export")).toBeDisabled();
 await page.locator("#acceptLossy").check();await expect(page.locator("#export")).toBeEnabled();
});
test("unsupported external SVG image produces a concrete blocking diagnostic",async({page})=>{
 await page.goto("/svg-to-dxf.html");
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="10mm" height="10mm" viewBox="0 0 10 10"><image id="external-image" href="https://example.invalid/a.png" x="1" y="1" width="8" height="8"/></svg>';
 await page.locator("#svgFile").setInputFiles({name:"unsupported.svg",mimeType:"image/svg+xml",buffer:Buffer.from(svg)});
 await page.locator("#analyze").click();
 await expect(page.locator("#export")).toBeDisabled();
 await expect(page.locator("#report")).toContainText("external-image");
 await expect(page.locator("#report")).toContainText("külső kép kimaradt");
 await expect(page.locator("#status")).toContainText("export blokkolt");
});

test("invisible geometry is blocked instead of becoming a visible DXF line",async({page})=>{
 await page.goto("/svg-to-dxf.html");
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="10mm" height="10mm" viewBox="0 0 10 10"><path id="hidden-path" d="M1 1 L9 9" fill="none" stroke="none"/></svg>';
 await page.locator("#svgFile").setInputFiles({name:"hidden.svg",mimeType:"image/svg+xml",buffer:Buffer.from(svg)});
 await page.locator("#analyze").click();
 await expect(page.locator("#export")).toBeDisabled();
 await expect(page.locator("#report")).toContainText("SVG_INVISIBLE_OBJECT");
 await expect(page.locator("#report")).toContainText("nem látható");
});
test("alpha transparency loss is disclosed and requires acknowledgement",async({page})=>{
 await page.goto("/svg-to-dxf.html");
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="10mm" height="10mm" viewBox="0 0 10 10"><rect x="1" y="1" width="8" height="8" fill="#33669980"/></svg>';
 await page.locator("#svgFile").setInputFiles({name:"alpha.svg",mimeType:"image/svg+xml",buffer:Buffer.from(svg)});
 await page.locator("#analyze").click();
 await expect(page.locator("#lossyConsentWrap")).toBeVisible();
 await expect(page.locator("#report")).toContainText("SVG_TRANSPARENCY_LOSS");
 await expect(page.locator("#export")).toBeDisabled();
});
test("gradient, clipping and two-node curve fills are never lost silently",async({page})=>{
 await page.goto("/svg-to-dxf.html");
 const run=body=>page.evaluate(async source=>{
  const {analyzeSvgForDxf,convertVectorAnalysisToDxf}=await import("/js/conversion/svgToDxf.js"),analysis=analyzeSvgForDxf(source);
  let hatch=false;try{hatch=/\nHATCH\n/.test(convertVectorAnalysisToDxf(analysis,{acceptLossy:true}).content);}catch{}
  return{blocking:analysis.warningDetails.map(w=>w.code),review:analysis.reviewWarnings.map(w=>w.code),hatch};
 },'<svg xmlns="http://www.w3.org/2000/svg" width="10mm" height="10mm" viewBox="0 0 10 10">'+body+"</svg>");
 const gradient=await run('<defs><linearGradient id="g"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><rect x="1" y="1" width="8" height="8" fill="url(#g)"/>');
 expect(gradient.review).toContain("SVG_GRADIENT_FLATTENED");
 const clipped=await run('<defs><clipPath id="c"><rect width="4" height="4"/></clipPath></defs><rect x="1" y="1" width="8" height="8" fill="none" stroke="#000" clip-path="url(#c)"/>');
 expect(clipped.blocking).toContain("SVG_CLIP_UNSUPPORTED");
 const curve=await run('<path d="M1 5C1 1 9 1 9 5" fill="#f00" stroke="#000"/>');
 expect(curve.review).toContain("SVG_FILL_TO_HATCH");expect(curve.hatch).toBe(true);
});
