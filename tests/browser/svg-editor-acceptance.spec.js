import {test,expect} from "@playwright/test";
test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem("stlGeneratorsDevSession","active"));});
test("SVG CSS cascade imports editable text and preserves typography through project and SVG round-trip",async({page})=>{
 await page.goto("/laser-vector.html");
 const result=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  const {createVectorEngine}=await import("/js/vector/engine.js");
  const {serializeProject,parseProject}=await import("/js/vector/projectIO.js");
  const {serializeVectorDocumentToSvg}=await import("/js/vector/svgDocument.js");
  const source=parseSvgToVectorObjects('<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="80mm" viewBox="0 0 100 80"><style>.label{fill:tomato;font-size:12px;font-family:Arial;font-weight:400;text-anchor:middle;opacity:.5;fill-opacity:.8;stroke-opacity:.4}#headline{font-weight:700}</style><text id="headline" class="label" x="50" y="30" transform="rotate(10 50 30)" style="font-style:italic">Smuki &amp; family</text></svg>').objects[0];
  const engine=createVectorEngine();engine.createObject(source);
  const restored=parseProject(serializeProject(engine.snapshot()));
  const svg=serializeVectorDocumentToSvg(restored);
  const roundTrip=parseSvgToVectorObjects(svg).objects[0];
  return {source,roundTrip,svg};
 });
 expect(result.source.type).toBe("text");expect(result.source.text).toBe("Smuki & family");
 expect(result.source.fill.toLowerCase()).toBe("#ff6347");expect(result.source.fontWeight).toBe("700");
 expect(result.source.fontStyle).toBe("italic");expect(result.source.textAnchor).toBe("middle");
 expect(result.source.rotation).toBeCloseTo(10,5);expect(result.source.opacity).toBe(.5);expect(result.source.fillOpacity).toBe(.8);expect(result.source.strokeOpacity).toBe(.4);
 expect(result.roundTrip.text).toBe(result.source.text);expect(result.roundTrip.fontWeight).toBe("700");
 expect(result.roundTrip.textAnchor).toBe("middle");expect(result.roundTrip.rotation).toBeCloseTo(10,5);expect(result.roundTrip.opacity).toBe(.5);expect(result.svg).toContain("<text");
});
test("SVG defs/use and symbol viewBox resolve local references without recursion",async({page})=>{
 await page.goto("/laser-vector.html");
 const result=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  return parseSvgToVectorObjects('<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="80mm" viewBox="0 0 100 80"><defs><linearGradient id="paint"><stop offset="0" stop-color="#fff"/></linearGradient><symbol id="symbolMark" viewBox="0 0 10 10" fill="#f59e0b"><rect x="0" y="0" width="10" height="10"/></symbol><g id="recursive"><use href="#recursive"/></g></defs><rect x="1" y="1" width="2" height="2" fill="url(#paint)"/><use href="#symbolMark" x="20" y="30" width="20" height="10"/><use href="#recursive"/></svg>');
 });
 expect(result.objects).toHaveLength(2);expect(result.objects[1].type).toBe("polygon");
 expect(result.objects[1].x).toBeCloseTo(25,5);expect(result.objects[1].y).toBeCloseTo(30,5);
 expect(result.objects[1].w).toBeCloseTo(10,5);expect(result.objects[1].fill).toBe("#f59e0b");expect(result.warnings.some(w=>w.includes("Ciklikus SVG use"))).toBe(true);
 expect(result.objects[0].fillGradient.type).toBe("linearGradient");expect(result.warnings.some(w=>w.includes("paint server"))).toBe(false);
});
test("SVG embedded raster images remain editable and exportable without fetching external resources",async({page})=>{
 await page.goto("/laser-vector.html");
 const result=await page.evaluate(async()=>{
  const canvas=document.createElement("canvas");canvas.width=2;canvas.height=2;
  const ctx=canvas.getContext("2d");ctx.fillStyle="#336699";ctx.fillRect(0,0,2,2);const href=canvas.toDataURL("image/png");
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  const {createVectorEngine}=await import("/js/vector/engine.js");
  const {serializeVectorDocumentToSvg}=await import("/js/vector/svgDocument.js");
  const parsed=parseSvgToVectorObjects('<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="80mm" viewBox="0 0 100 80"><image x="10" y="12" width="20" height="15" href="'+href+'" transform="rotate(90 20 19)" opacity=".4"/></svg>');
  const engine=createVectorEngine();engine.createObject(parsed.objects[0]);
  const normalized=engine.snapshot().objects[0],svg=serializeVectorDocumentToSvg(engine.snapshot());
  const external=parseSvgToVectorObjects('<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.invalid/a.png" width="10" height="10"/></svg>');
  return {object:normalized,svg,externalWarnings:external.warnings};
 });
 expect(result.object.type).toBe("image");expect(result.object.imageData).toMatch(/^data:image\/png;base64,/);
 expect(result.object.opacity).toBe(.4);expect(Math.abs(result.object.rotation)).toBeCloseTo(90,4);
 expect(result.svg).toContain("data:image/png;base64,");expect(result.externalWarnings.some(w=>w.includes("külső kép"))).toBe(true);
});
test("SVG viewBox alignment honors default meet and explicit none",async({page})=>{
 await page.goto("/laser-vector.html");
 const result=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  const base='<svg xmlns="http://www.w3.org/2000/svg" width="200mm" height="100mm" viewBox="0 0 100 100"><rect x="0" y="0" width="10" height="10"/></svg>';
  const none=base.replace('viewBox="0 0 100 100"','viewBox="0 0 100 100" preserveAspectRatio="none"');
  return {meet:parseSvgToVectorObjects(base).objects[0],none:parseSvgToVectorObjects(none).objects[0]};
 });
 expect(result.meet.x).toBeCloseTo(50,5);expect(result.meet.w).toBeCloseTo(10,5);
 expect(result.none.x).toBeCloseTo(0,5);expect(result.none.w).toBeCloseTo(20,5);expect(result.none.h).toBeCloseTo(10,5);
});
test("Laser Vector Editor imports SVG as one undoable transaction and exports the edited project",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));await page.goto("/laser-vector.html");
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="80mm" height="60mm" viewBox="0 0 80 60"><rect x="5" y="6" width="20" height="15" fill="#336699"/><text x="10" y="40" font-size="5" fill="#111111">User acceptance</text></svg>';
 await page.locator("#svgFile").setInputFiles({name:"user-acceptance.svg",mimeType:"image/svg+xml",buffer:Buffer.from(svg)});
 await expect(page.locator("#objectCount")).toContainText("2 objektum");
 const imported=await page.evaluate(()=>window.laserVectorEditor.getDocument().objects.map(object=>object.type));expect(imported).toEqual(["polygon","text"]);
 await page.locator("#svgFile").setInputFiles({name:"broken.svg",mimeType:"image/svg+xml",buffer:Buffer.from("<svg><rect")});
 await expect(page.locator("#fileStatus")).toContainText("SVG import hiba");
 await expect(page.locator("#objectCount")).toContainText("2 objektum");
 await page.locator("#undoBtn").click();await expect(page.locator("#objectCount")).toContainText("0 objektum");
 await page.locator("#redoBtn").click();await expect(page.locator("#objectCount")).toContainText("2 objektum");
 const savePromise=page.waitForEvent("download");await page.locator("#saveProjectBtn").click();const project=await savePromise;
 expect(project.suggestedFilename()).toMatch(/\.lvp$/i);
 const stream=await project.createReadStream();let chunks=[];for await(const chunk of stream)chunks.push(chunk);
 const json=JSON.parse(Buffer.concat(chunks).toString("utf8"));expect(json.objects).toHaveLength(2);
 expect(json.objects.some(object=>object.type==="text"&&object.text==="User acceptance")).toBe(true);
 const svgPromise=page.waitForEvent("download");await page.locator("#exportSvgBtn").click();const exported=await svgPromise;
 expect(exported.suggestedFilename()).toMatch(/\.svg$/i);
 const svgStream=await exported.createReadStream();chunks=[];for await(const chunk of svgStream)chunks.push(chunk);
 const svgOutput=Buffer.concat(chunks).toString("utf8");expect(svgOutput).toContain("<text");expect(svgOutput).toContain("User acceptance");
 expect(pageErrors).toEqual([]);
});

test("SVG tspan formatting and textPath anchors remain editable after import",async({page})=>{
 await page.goto("/laser-vector.html");
 const result=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  const source='<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="60mm" viewBox="0 0 100 60"><defs><path id="baseline" d="M10 40 L90 40"/></defs><text x="5" y="15" font-size="5" fill="#222222">Alap <tspan x="30" y="15" fill="#ff0000" font-weight="700">kiemelt</tspan></text><text font-size="4" fill="#003366"><textPath href="#baseline" startOffset="25%">útvonalon</textPath></text></svg>';
  return parseSvgToVectorObjects(source);
 });
 expect(result.objects).toHaveLength(11);
 expect(result.objects[0].text).toBe("Alap ");
 expect(result.objects[1].text).toBe("kiemelt");
 expect(result.objects[1].fill).toBe("#ff0000");
 expect(result.objects[1].fontWeight).toBe("700");
 expect(result.objects[1].y).toBeCloseTo(10,4);
 const pathGlyphs=result.objects.slice(2);
 expect(pathGlyphs.map(object=>object.text).join("")).toBe("útvonalon");
 expect(pathGlyphs[0].x).toBeCloseTo(30,3);
 expect(pathGlyphs[0].y).toBeCloseTo(36,3);
 expect(pathGlyphs.at(-1).x).toBeCloseTo(48.56,2);
 expect(pathGlyphs.every(object=>Number.isFinite(object.rotation))).toBe(true);
 expect(result.warnings.some(w=>w.includes("teljes görbe menti"))).toBe(false);
});

test("SVG linear and radial gradients remain editable and survive project/SVG round-trip",async({page})=>{
 await page.goto("/laser-vector.html");
 const result=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  const {createVectorEngine}=await import("/js/vector/engine.js");
  const {serializeProject,parseProject}=await import("/js/vector/projectIO.js");
  const {serializeVectorDocumentToSvg}=await import("/js/vector/svgDocument.js");
  const source='<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="80mm" viewBox="0 0 100 80"><defs><linearGradient id="warm" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ff0000"/><stop offset="100%" stop-color="#0000ff" stop-opacity=".5"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#000000"/></radialGradient></defs><rect x="5" y="5" width="30" height="20" fill="url(#warm)"/><circle cx="60" cy="20" r="10" fill="url(#glow)"/></svg>';
  const parsed=parseSvgToVectorObjects(source),engine=createVectorEngine();
  for(const object of parsed.objects)engine.createObject(object);
  const snapshot=engine.snapshot(),project=serializeProject(snapshot),restored=parseProject(project),svg=serializeVectorDocumentToSvg(restored);
  return {parsed,snapshot:restored,svg};
 });
 expect(result.parsed.objects).toHaveLength(2);
 expect(result.parsed.objects[0].fillGradient.type).toBe("linearGradient");
 expect(result.parsed.objects[0].fillGradient.stops).toHaveLength(2);
 expect(result.parsed.objects[1].fillGradient.type).toBe("radialGradient");
 expect(result.snapshot.objects[0].fillGradient.stops[1].opacity).toBe(.5);
 expect(result.svg).toContain("<linearGradient");
 expect(result.svg).toContain("<radialGradient");
 expect(result.svg).toContain('fill="url(#gradient-v1)"');
 expect(result.parsed.warnings).toEqual([]);
});

test("SVG user-space clipPath is preserved through editable project and SVG export",async({page})=>{
 await page.goto("/laser-vector.html");
 const result=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  const {createVectorEngine}=await import("/js/vector/engine.js");
  const {serializeProject,parseProject}=await import("/js/vector/projectIO.js");
  const {serializeVectorDocumentToSvg}=await import("/js/vector/svgDocument.js");
  const source='<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="80mm" viewBox="0 0 100 80"><defs><clipPath id="window" clipPathUnits="userSpaceOnUse"><rect x="10" y="10" width="20" height="15"/></clipPath></defs><rect x="0" y="0" width="50" height="40" fill="#336699" clip-path="url(#window)"/></svg>';
  const parsed=parseSvgToVectorObjects(source),engine=createVectorEngine();engine.createObject(parsed.objects[0]);
  const restored=parseProject(serializeProject(engine.snapshot()));
  return {parsed,restored,svg:serializeVectorDocumentToSvg(restored)};
 });
 expect(result.parsed.objects[0].clipPathData.pathD).toContain("M10");
 expect(result.restored.objects[0].clipPathData.clipRule).toBe("nonzero");
 expect(result.svg).toContain("<clipPath");
 expect(result.svg).toContain('clip-path="url(#clip-v1)"');
 expect(result.parsed.warnings).toEqual([]);
});

test("SVG embedded CSS supports descendant, child, attribute and structural selectors",async({page})=>{
 await page.goto("/laser-vector.html");
 const result=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  return parseSvgToVectorObjects('<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="60mm" viewBox="0 0 100 60"><style>svg > g[data-role="outer"] .shape:nth-child(2){fill:#f59e0b} g[data-role="outer"] > rect:not(.ignored){stroke:#123456;stroke-width:2}</style><g data-role="outer"><rect class="shape" x="1" y="1" width="5" height="5"/><rect class="shape target" x="10" y="1" width="5" height="5" data-kind="primary"/><rect class="shape ignored" x="20" y="1" width="5" height="5"/></g></svg>');
 });
 expect(result.objects).toHaveLength(3);
 expect(result.objects[0].stroke).toBe("#123456");
 expect(result.objects[1].fill).toBe("#f59e0b");
 expect(result.objects[1].stroke).toBe("#123456");
 expect(result.objects[2].stroke).toBe("none");
 expect(result.warnings).toEqual([]);
});

test("SVG pattern fill survives editable import, editor rendering and SVG export",async({page})=>{
 await page.goto("/laser-vector.html");
 const result=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  const {render}=await import("/js/vector/renderer.js");
  const {serializeVectorDocumentToSvg}=await import("/js/vector/svgDocument.js");
  const {analyzeSvgForDxf,convertVectorAnalysisToDxf}=await import("/js/conversion/svgToDxf.js");
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="40mm" height="30mm" viewBox="0 0 40 30"><defs><pattern id="dots" x="0" y="0" width=".25" height=".25" patternUnits="objectBoundingBox" patternContentUnits="objectBoundingBox"><rect x="0" y="0" width=".12" height=".12" fill="#ff0000"/><circle cx=".18" cy=".18" r=".04" fill="#0000ff"/></pattern></defs><rect x="2" y="2" width="30" height="20" fill="url(#dots)" stroke="#111111"/></svg>';
  const parsed=parseSvgToVectorObjects(svg);parsed.objects[0].id="v1";
  const doc={version:9,width:parsed.width,height:parsed.height,layers:[{id:"l1",visible:true}],objects:parsed.objects};
  const art=document.createElementNS("http://www.w3.org/2000/svg","g"),selection=document.createElementNS("http://www.w3.org/2000/svg","g");
  render(doc,art,selection);
  const exported=serializeVectorDocumentToSvg(doc),roundTrip=new DOMParser().parseFromString(exported,"image/svg+xml");
  const dxfAnalysis=analyzeSvgForDxf(svg);let dxfErrorCode=null;
  try{convertVectorAnalysisToDxf(dxfAnalysis);}catch(error){dxfErrorCode=error.code;}
  const pattern=art.querySelector("defs pattern"),painted=art.querySelector('[data-id="v1"]');
  return {warnings:parsed.warnings,fillPattern:parsed.objects[0].fillPattern,renderedNode:painted?.localName||null,paint:painted?.getAttribute("fill"),patternUnits:pattern?.getAttribute("patternUnits"),
   patternChildren:[...pattern?.children||[]].map(n=>n.localName),exportPattern:roundTrip.querySelector("pattern")?.getAttribute("id"),
   exportChildren:[...roundTrip.querySelector("pattern")?.children||[]].map(n=>n.localName),
   dxfPatternWarning:dxfAnalysis.warningDetails.some(item=>item.code==="SVG_PATTERN_UNSUPPORTED"),dxfErrorCode};
 });
 expect(result.warnings).toEqual([]);
 expect(result.fillPattern.attributes.patternUnits).toBe("objectBoundingBox");
 expect(result.fillPattern.children.map(item=>item.tag)).toEqual(["rect","circle"]);
 expect(result.paint).toBe("url(#pattern-v1)");
 expect(result.patternUnits).toBe("objectBoundingBox");
 expect(result.patternChildren).toEqual(["rect","circle"]);
 expect(result.exportPattern).toBe("pattern-v1");
 expect(result.exportChildren).toEqual(["rect","circle"]);
 expect(result.dxfPatternWarning).toBe(true);
 expect(result.dxfErrorCode).toBe("DXF_PREFLIGHT_FAILED");
});

test("SVG acceptance fixture keeps curve fills and rounded corners through project and SVG round-trip",async({page})=>{
 await page.goto("/laser-vector.html");
 await page.locator("#svgFile").setInputFiles("tests/browser/fixtures/svg-user-acceptance.svg");
 await expect(page.locator("#objectCount")).toContainText("6 objektum");
 const result=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  const {serializeProject,parseProject}=await import("/js/vector/projectIO.js");
  const {serializeVectorDocumentToSvg}=await import("/js/vector/svgDocument.js");
  const doc=window.laserVectorEditor.getDocument();
  const rendered=doc.objects.map(o=>[...document.querySelectorAll('[data-id="'+o.id+'"]')].find(n=>!n.dataset.hitTarget).getAttribute("fill"));
  const restored=parseProject(serializeProject(doc));
  const reimported=parseSvgToVectorObjects(serializeVectorDocumentToSvg(restored)).objects;
  return {rendered,reimported:reimported.map(o=>o.fill),corners:doc.objects[2].points.map(p=>[p.x,p.y])};
 });
 const fills=["#dbeafe","#bbf7d0","#fce7f3","#e0e7ff","#f59e0b","#7c3aed"];
 expect(result.rendered).toEqual(fills);
 expect(result.reimported).toEqual(fills);
 expect(result.corners).toHaveLength(8);
 expect(result.corners.some(([x,y])=>Math.abs(x-145)<1e-6&&Math.abs(y-30)<1e-6)).toBe(true);
});
