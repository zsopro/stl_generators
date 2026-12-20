import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

test("Parametric Studio exposes the M09 manufacturing panel and its profile/preflight/export controls",async()=>{
 const html=await readFile(new URL("../parametric-3d-studio.html",import.meta.url),"utf8");
 const panel=await readFile(new URL("../js/manufacturing/parametricManufacturingPanel.js",import.meta.url),"utf8");
 const bootstrap=await readFile(new URL("../js/parametric3d/studioBootstrap.js",import.meta.url),"utf8");
 const css=await readFile(new URL("../css/parametric3d/studio.css",import.meta.url),"utf8");
 assert.match(html,/id="parametricManufacturingPanel"/);
 assert.match(html,/parametricManufacturingPanel\.js/);
 for(const id of ["mfg3dSaveProfilesBtn","mfg3dPreflightBtn","mfg3dExportBtn","mfg3dExportFormat"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(bootstrap,/window\.parametric3DStudio/);
 assert.match(panel,/normalizePrinterMachineProfile/);
 assert.match(panel,/normalizeMaterialProfile/);
 assert.match(panel,/manufacturingWorkflow\.prepare/);
 assert.match(panel,/manufacturingWorkflow\.exportArtifact/);
 assert.match(panel,/preflightStillFresh/);
 assert.ok(css.includes("parametric-manufacturing-panel"));
});

test("3D manufacturing panel uses the shared Generic Asset adapter and does not create another geometry engine",async()=>{
 const html=await readFile(new URL("../parametric-3d-studio.html",import.meta.url),"utf8");
 const panel=await readFile(new URL("../js/manufacturing/parametricManufacturingPanel.js",import.meta.url),"utf8");
 const bootstrap=await readFile(new URL("../js/parametric3d/studioBootstrap.js",import.meta.url),"utf8");
 assert.match(bootstrap,/createGenericAssetFromParametricScene/);
 assert.match(panel,/api\.getAsset\(\)/);
 assert.match(panel,/createManufacturingJob/);
 assert.match(html,/id="mfg3dMachineProfileSelect"/);
 assert.match(html,/id="mfg3dMaterialProfileSelect"/);
 assert.match(panel,/createManufacturingProfileStore/);
 assert.match(panel,/saveMachineProfile/);
 assert.match(panel,/saveMaterialProfile/);
 assert.match(panel,/isManufacturingPreflightFresh/);
 assert.match(html,/id="mfg3dOpenPanelBtn"/);
 assert.match(panel,/mfg3dOpenPanelBtn/);
 assert.match(panel,/mobile-open/);
});
