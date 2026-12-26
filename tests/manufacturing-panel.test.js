import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

test("laser Studio includes the M09 manufacturing panel and its profile/preflight/export actions",async()=>{
 const html=await readFile(new URL("../laser-vector.html",import.meta.url),"utf8");
 const panel=await readFile(new URL("../js/manufacturing/laserManufacturingPanel.js",import.meta.url),"utf8");
 assert.match(html,/id="manufacturingPanel"/);
 assert.match(html,/laserManufacturingPanel\.js/);
 for(const id of ["mfgSaveProfilesBtn","mfgPreflightBtn","mfgExportBtn"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(panel,/normalizeLaserMachineProfile/);
 assert.match(panel,/normalizeMaterialProfile/);
 assert.match(panel,/manufacturingWorkflow\.prepare/);
 assert.match(panel,/manufacturingWorkflow\.exportArtifact/);
 assert.match(panel,/crypto\.subtle\.digest\("SHA-256"/);
 assert.match(html,/id="mfgOpenPanelBtn"/);
 assert.match(html,/aria-controls="manufacturingPanel"/);
 assert.match(html,/aria-labelledby="mfgPanelTitle"/);
 assert.match(panel,/mfgOpenPanelBtn/);
 assert.match(panel,/scrollIntoView/);
 const css=await readFile(new URL("../css/laserVector.css",import.meta.url),"utf8");
 assert.ok(css.includes("grid-column:1/-1"));
 assert.ok(css.includes("manufacturing-panel.is-targeted"));
 assert.match(panel,/isManufacturingPreflightFresh/);
 assert.match(panel,/operatorSafetyConfirmation:readSafetyChecklist\(\)/);
 for(const id of ["mfgSafetyEnclosure","mfgSafetyExhaust","mfgSafetyMaterial","mfgSafetyFireWatch"])assert.match(html,new RegExp(`id="${id}"`));
 assert.match(panel,/mfgSafetyEnclosure.*change|addEventListener\("change"/s);
 assert.match(panel,/inspector\.classList\.add\("is-open"\)/);
});
