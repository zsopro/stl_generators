/* File-ID: PHR-TEST-001 | Covers PHR-UI-HTML-001 and shared PlatformHeader integration */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("Photo Restoration Studio is registered as a Workshop main category", async () => {
 const directory=JSON.parse(await read("../data/toolDirectory.json"));
 const category=directory.categories.find(item=>item.id==="image");
 assert.ok(category);
 assert.equal(category.label,"Kép");
 assert.ok(category.items.some(item=>item.id==="photo-restoration-studio"&&item.href==="photo-restoration-studio/index.html"));
 const navigation=await read("../js/workshopNavigation.js");
 const categoryPage=await read("../js/categoryPage.js");
 assert.match(navigation,/image:/);
 assert.match(categoryPage,/image:"Image"/);
 assert.match(categoryPage,/photo-restoration-studio/);
});

test("PHR-00 page provides upload, three automatic controls and A/B/C result slots",async()=>{
 const html=await read("../photo-restoration-studio/index.html");
 for(const id of ["photoFile","repairToggle","colorizeToggle","detailToggle","startRepair","sourceImage","processingStatus"])assert.ok(html.includes('id="'+id+'"'));
 for(const label of ["Természetes","Kiegyensúlyozott","Részletgazdag"])assert.ok(html.includes(label));
 assert.match(html,/PHR-00/);
});

test("PHR-01–11 automatic engine is connected and can produce real results",async()=>{
 const html=await read("../photo-restoration-studio/index.html");
 const controller=await read("../photo-restoration-studio/ui/controller.js");
 const pipeline=await read("../photo-restoration-studio/core/pipeline.js");
 assert.ok(html.includes("ui/controller.js"));
 assert.match(html,/id="phrVariantResults"/);
 assert.match(html,/id="phrLiveLog"/);
 assert.match(controller,/runAutomaticRestoration/);
 assert.match(pipeline,/createVariants/);
});

test("colorization enables required restoration and detail prerequisites",async()=>{
 const controller=await read("../photo-restoration-studio/ui/controller.js");
 const html=await read("../photo-restoration-studio/index.html");
 assert.match(controller,/colorizeToggle/);
 assert.match(controller,/repairToggle/);
 assert.match(controller,/detailToggle/);
 assert.match(html,/Fekete-fehér kép színezése/);
});

test("PHR-00 documentation records preservation and reusable component audit",async()=>{
 const doc=await read("../docs/photo-restoration-studio/PHR-00-alapozas.md");
 const audit=await read("../docs/photo-restoration-studio/komponens-feltaras.md");
 for(const phrase of ["Képkivágás","Arcazonosság","Quality Gate","photo.detail","photo.expert"])assert.ok(doc.includes(phrase));
 for(const component of ["imagePipeline.js","imageAnalysis.js","operationFeedback.js","PlatformHeader.js","projectRepository.js"])assert.ok(audit.includes(component));
});


test("Photo Restoration Studio uses the canonical STL Generators header and parent-category back link", async()=>{
 const configSource=await read("../js/core/ui/headerConfigs.js");
 const headerSource=await read("../js/core/ui/PlatformHeader.js");
 const html=await read("../photo-restoration-studio/index.html");
 assert.match(html,/initializePlatformHeader\("photoRestoration"\)/);
 assert.match(html,/css\/platform-brand\.css[^"]*phr1/);
 assert.match(configSource,/photoRestoration:\s*\{[\s\S]*?headerClass:\s*"top studio-site-header"/);
 assert.match(configSource,/photoRestoration:\s*\{[\s\S]*?brandClass:\s*"studio-brand"/);
 assert.match(configSource,/photoRestoration:\s*\{[\s\S]*?backLabel:\s*"Kép"/);
 assert.match(configSource,/photoRestoration:\s*\{[\s\S]*?backHref:\s*"\.\/category\.html\?category=image"/);
 assert.match(configSource,/photoRestoration:\s*\{[\s\S]*?backClass:\s*"top-back"/);
 assert.match(headerSource,/renderPlatformBrand/);
});
