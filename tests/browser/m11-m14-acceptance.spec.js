import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("stlGeneratorsDevSession", "active"));
});

test("M11–M14 core acceptance runs in a real browser with Manifold WASM", async ({ page }) => {
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("/tests/browser/m11-m14-acceptance.html");
  await page.locator("#run").click();
  await expect(page.locator("#result")).toContainText("SIKERES – M11–M14 browser core acceptance", { timeout: 60000 });
  expect(pageErrors).toEqual([]);
});

test("Parametric 3D Studio supports viewport, editing, history and real STL export", async ({ page }) => {
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("/parametric-3d-studio.html");
  await expect(page.locator("#parametricViewport canvas")).toBeVisible({ timeout: 60000 });
  // Canvas visibility precedes the end of bootstrap; wait until event handlers and export UI are bound.
  await page.waitForFunction(() => typeof window.parametric3DStudio?.getScene === "function", null, { timeout: 60000 });
  await expect(page.locator("#viewportLoading")).toHaveCount(0);
  await expect(page.locator("#viewHomeBtn")).toBeVisible();
  await page.locator('[data-add-shape="box"]').click();
  await expect(page.locator("#objectCount")).toHaveText("1");
  await page.locator("#duplicateBtn").click();
  await expect(page.locator("#objectCount")).toHaveText("2");
  await page.locator("#undoBtn").click();
  await expect(page.locator("#objectCount")).toHaveText("1");
  await page.locator("#redoBtn").click();
  await expect(page.locator("#objectCount")).toHaveText("2");
  await page.locator("#deleteBtn").click();
  await expect(page.locator("#objectCount")).toHaveText("1");
  await page.locator("#sketchRectangleBtn").click();
  await expect(page.locator("#sketchEditorDialog")).toBeVisible();
  const sketchCanvas=page.locator("#sketchEditorCanvas"),sketchBounds=await sketchCanvas.boundingBox();
  for(const [x,y] of [[.2,.8],[.8,.8],[.8,.2],[.2,.2]]){
    await page.locator("#sketchAddPoint").click();
    await page.mouse.click(sketchBounds.x+sketchBounds.width*x,sketchBounds.y+sketchBounds.height*y);
  }
  await page.locator("#sketchPointList button").nth(0).click();
  await page.locator("#sketchPointList button").nth(1).click();
  await page.locator("#sketchConstraintType").selectOption("horizontal");
  await page.locator("[data-sketch-add-constraint]").click();
  await page.locator("#sketchSolve").click();
  await page.locator("#sketchExtrudeDepth").fill("10");
  await page.locator("#sketchExtrude").click();
  await expect(page.locator("#sketchEditorDialog")).toBeHidden();
  await expect(page.locator("#objectCount")).toHaveText("2");
  await page.locator("#openExportManagerBtn").click();
  await expect(page.locator("#exportManagerDialog")).toBeVisible();
  await expect(page.locator("#exportFormatSelect option[value='stl']")).toHaveCount(1);
  await page.locator("#exportFormatSelect").selectOption("stl");
  const downloadPromise=page.waitForEvent("download");
  await page.locator("#runExportButton").click();
  const download=await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.stl$/i);
  expect(pageErrors).toEqual([]);
});


test("M10 browser VectorEngine converts a selected primitive profile transactionally", async ({ page }) => {
  await page.goto("/tests/browser/m11-m14-acceptance.html");
  const result=await page.evaluate(async()=>{
    const {createVectorEngine}=await import("/js/vector/engine.js");
    const engine=createVectorEngine();
    const layerId=engine.getDocument().activeLayerId;
    const source=engine.createObject({name:"Browser profile",type:"roundedRect",x:4,y:6,w:20,h:12,cornerRadius:2,rotation:0,layerId,visible:true});
    const converted=engine.convertToCompoundProfiles([source.id],{curveTolerance:.1});
    const object=engine.getDocument().objects.find(item=>item.id===source.id);
    const valid=engine.validate().valid;
    const undo=engine.undo(),restored=engine.getDocument().objects.find(item=>item.id===source.id)?.type;
    const redo=engine.redo(),reconverted=engine.getDocument().objects.find(item=>item.id===source.id)?.type;
    return {converted:converted.convertedObjectIds[0],sourceId:source.id,type:object.type,valid,undo,restored,redo,reconverted};
  });
  expect(result.converted).toBe(result.sourceId);
  expect(result.type).toBe("compoundPath");
  expect(result.valid).toBe(true);
  expect(result.undo).toBe(true);
  expect(result.restored).toBe("roundedRect");
  expect(result.redo).toBe(true);
  expect(result.reconverted).toBe("compoundPath");
});

test("M08 portrait editor generates a 3D relief and validates 3MF before download", async ({ page }) => {
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("/portrait-relief-studio/index.html");
  const bytes=await page.evaluate(async()=>{
    const canvas=document.createElement("canvas");canvas.width=64;canvas.height=64;
    const context=canvas.getContext("2d");
    const image=context.createImageData(64,64);
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const i=(y*64+x)*4,v=Math.round(40+180*(x+y)/126);
      image.data[i]=v;image.data[i+1]=Math.min(255,v+12);image.data[i+2]=Math.max(0,v-8);image.data[i+3]=255;
    }
    context.putImageData(image,0,0);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await page.locator("#portraitFile").setInputFiles({name:"m08-browser-fixture.png",mimeType:"image/png",buffer:Buffer.from(bytes)});
  await expect(page.locator("#processingStatus")).toContainText("Kész", {timeout:30000});
  await page.locator("#frameWidthMm").fill("120");
  await page.locator("#frameHeightMm").fill("170");
  await page.locator("#generate3DPreview").click();
  await expect(page.locator("#geometryStatus")).toContainText("M5 háló", {timeout:60000});
  await expect(page.locator("#qualityStatus")).not.toContainText("blocked");
  await expect(page.locator("#export3MF")).toBeEnabled();
  const downloadPromise=page.waitForEvent("download");
  await page.locator("#export3MF").click();
  const download=await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.3mf$/i);
  await expect(page.locator("#processingStatus")).toContainText("3MF export elkészült", {timeout:30000});
  expect(pageErrors).toEqual([]);
});

const loftHandoff=()=>({
 schemaVersion:1,source:"vector-editor",name:"Multi-profile loft",objectIds:["profile-1","profile-2"],
 document:{
  version:9,name:"Multi-profile loft",width:100,height:100,units:"mm",
  layers:[{id:"layer-1",name:"Base",color:"#60a5fa",visible:true,locked:false}],activeLayerId:"layer-1",nextLayerId:2,nextId:3,nextGroupId:1,
  objects:[
   {id:"profile-1",type:"compoundPath",name:"Nagy négyzet",layerId:"layer-1",visible:true,locked:false,rings:[{id:"profile-1-outer",role:"outer",parentRingId:null,points:[{x:0,y:0},{x:20,y:0},{x:20,y:20},{x:0,y:20}]}]},
   {id:"profile-2",type:"rect",name:"Kisebb négyzet",layerId:"layer-1",visible:true,locked:false,x:0,y:0,w:12,h:12,rotation:0,closed:true}
  ]
 }
});
const profileHandoff=()=>({
  schemaVersion:1,source:"vector-editor",name:"Browser profile",objectIds:["profile-1"],
  document:{
    version:9,name:"Browser profile",width:100,height:100,units:"mm",
    layers:[{id:"layer-1",name:"Base",color:"#60a5fa",visible:true,locked:false}],
    activeLayerId:"layer-1",nextLayerId:2,nextId:2,nextGroupId:1,
    objects:[{id:"profile-1",type:"compoundPath",name:"Browser profile",layerId:"layer-1",visible:true,locked:false,
      rings:[{id:"profile-1-outer",role:"outer",parentRingId:null,points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]}]}]
  }
});

test("M13 visual Sweep path and Loft station editors build valid solids",async({page})=>{
 let stage="initial";const pageErrors=[];page.on("pageerror",error=>pageErrors.push(stage+": "+error.message));
 await page.addInitScript(handoff=>{if(!sessionStorage.getItem("stlGenerators.vectorStudioHandoff.v1"))sessionStorage.setItem("stlGenerators.vectorStudioHandoff.v1",JSON.stringify(handoff));},profileHandoff());
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 expect(await page.locator("#vectorSweepBtn").isEnabled()).toBe(true);
 await page.locator("#vectorSweepBtn").click();
 await expect(page.locator("#m13EditorDialog")).toBeVisible();
 const pathCanvas=page.locator("#m13PathCanvas"),pathBounds=await pathCanvas.boundingBox();
 await page.locator("#m13AddPathPoint").click();
 await page.mouse.click(pathBounds.x+pathBounds.width*.2,pathBounds.y+pathBounds.height*.5);
 await page.mouse.click(pathBounds.x+pathBounds.width*.8,pathBounds.y+pathBounds.height*.5);
 await expect(page.locator("#m13PathPoints .m13-point-row")).toHaveCount(2);
 stage="sweep";await page.locator("#m13EditorSave").click();
 await expect(page.locator("#m13EditorDialog")).toBeHidden();
 await expect(page.locator("#objectCount")).toHaveText("1");
 expect(pageErrors).toEqual([]);
 await page.evaluate(handoff=>sessionStorage.setItem("stlGenerators.vectorStudioHandoff.v1",JSON.stringify(handoff)),loftHandoff());
 await page.reload();
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 stage="loft";await page.locator("#vectorLoftBtn").click();
 await expect(page.locator("#m13LoftEditor")).toBeVisible();
 await expect(page.locator("#m13Stations select")).toHaveCount(2);
 await expect(page.locator("#m13Stations select").nth(0)).toHaveValue("profile-1");
 await expect(page.locator("#m13Stations select").nth(1)).toHaveValue("profile-2");
 const stationInputs=page.locator("#m13Stations input");
 await stationInputs.nth(3).fill("25");await stationInputs.nth(4).fill("1.5");
 await page.locator("#m13EditorSave").click();
 await expect(page.locator("#m13EditorDialog")).toBeHidden();
 await expect(page.locator("#objectCount")).toHaveText("1");
 expect(pageErrors).toEqual([]);
});

test("M11 Manifold WASM extrudes multiple outer regions with independently assigned holes",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/tests/browser/m11-m14-acceptance.html");
 const result=await page.evaluate(async()=>{
  const {extrudeVectorProfileToScene}=await import("/js/parametric3d/vectorGeometryIntegration.js");
  const ring=(id,role,parentRingId,points)=>({id,role,parentRingId,points:points.map(([x,y])=>({x,y}))});
  const document={version:9,name:"M11 two-region extrusion",width:60,height:30,units:"mm",
   layers:[{id:"layer-1",name:"Base",color:"#60a5fa",visible:true,locked:false}],activeLayerId:"layer-1",
   objects:[{id:"multi-region",type:"compoundPath",layerId:"layer-1",rings:[
    ring("outer-left","outer",null,[[0,0],[20,0],[20,20],[0,20]]),
    ring("hole-left","hole","outer-left",[[5,5],[5,10],[10,10],[10,5]]),
    ring("outer-right","outer",null,[[30,0],[50,0],[50,20],[30,20]]),
    ring("hole-right","hole","outer-right",[[35,5],[35,10],[40,10],[40,5]])
   ]}]};
  const generated=await extrudeVectorProfileToScene(document,{objectIds:["multi-region"],heightMm:8});
  return {valid:generated.sceneValidation.valid,volume:generated.geometry.volumeMm3,groups:generated.profile.contourGroups.length,
   rings:generated.profile.contours.length,meshCount:generated.asset.meshes.length};
 });
 expect(result.valid).toBe(true);expect(result.volume).toBeGreaterThan(0);
 expect(result.groups).toBe(1);expect(result.rings).toBe(4);expect(result.meshCount).toBe(1);
 expect(pageErrors).toEqual([]);
});

test("M13 browser loft keeps two outer regions and their holes as a closed solid",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/tests/browser/m11-m14-acceptance.html");
 const result=await page.evaluate(async()=>{
  const {loftVectorProfilesToScene}=await import("/js/parametric3d/vectorGeometryIntegration.js");
  const ring=(id,role,parentRingId,points)=>({id,role,parentRingId,points:points.map(([x,y])=>({x,y}))});
  const makeObject=(id,scale)=>({id,type:"compoundPath",layerId:"layer-1",rings:[
   ring("outer-left","outer",null,[[-6*scale,-2*scale],[-2*scale,-2*scale],[-2*scale,2*scale],[-6*scale,2*scale]]),
   ring("hole-left","hole","outer-left",[[-5*scale,-1*scale],[-5*scale,1*scale],[-3*scale,1*scale],[-3*scale,-1*scale]]),
   ring("outer-right","outer",null,[[2*scale,-2*scale],[6*scale,-2*scale],[6*scale,2*scale],[2*scale,2*scale]]),
   ring("hole-right","hole","outer-right",[[3*scale,-1*scale],[3*scale,1*scale],[5*scale,1*scale],[5*scale,-1*scale]])
  ]});
  const document={version:9,name:"M13 grouped loft",width:30,height:10,units:"mm",
   layers:[{id:"layer-1",name:"Base",color:"#60a5fa",visible:true,locked:false}],activeLayerId:"layer-1",
   objects:[makeObject("station-a",1),makeObject("station-b",1.25)]};
  const result=loftVectorProfilesToScene([
   {documentOrEngine:document,objectIds:["station-a"],position:[0,0,0]},
   {documentOrEngine:document,objectIds:["station-b"],position:[0,0,8]}
  ]);
  return {valid:result.sceneValidation.valid,volume:result.geometry.volumeMm3,triangles:result.geometry.triangleCount,
   sources:result.scene.objects[0].metadata.m13.sourceObjectIdsByStation};
 });
 expect(result.valid).toBe(true);expect(result.volume).toBeGreaterThan(0);
 expect(result.triangles).toBeGreaterThan(0);
 expect(result.sources).toEqual([["station-a"],["station-b"]]);
 expect(pageErrors).toEqual([]);
});

test("M11 linked profile UI marks edits stale and regenerates the same scene mesh",async({page})=>{
  const handoff={
    schemaVersion:1,source:"vector-editor",name:"Linked rectangle",objectIds:["profile-1"],
    document:{
      version:9,name:"Linked rectangle",width:100,height:100,units:"mm",
      layers:[{id:"layer-1",name:"Base",color:"#60a5fa",visible:true,locked:false}],
      activeLayerId:"layer-1",nextLayerId:2,nextId:2,nextGroupId:1,
      objects:[{id:"profile-1",type:"rect",x:0,y:0,w:10,h:8,rotation:0,closed:true,layerId:"layer-1"}]
    }
  };
  await page.addInitScript(value=>sessionStorage.setItem("stlGenerators.vectorStudioHandoff.v1",JSON.stringify(value)),handoff);
  await page.goto("/parametric-3d-studio.html");
  await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
  let prompts=["5"];
  page.on("dialog",async dialog=>{if(dialog.type()==="prompt")await dialog.accept(prompts.shift()||"10");else await dialog.dismiss();});
  await page.locator("#vectorExtrudeBtn").click();
  await expect(page.locator("#objectCount")).toHaveText("1");
  await expect(page.locator("#editLinkedProfileBtn")).toBeEnabled();
  await page.locator("#editLinkedProfileBtn").click();
  await expect(page.locator("#m11ProfileEditorDialog")).toBeVisible();
  await page.locator("#m11ProfileRole").selectOption("hole");
  await page.locator("#m11ProfileAddRing").click();
  await expect(page.locator("#m11ProfileRingSelect option")).toHaveCount(2);
  await page.locator("#m11ProfileRingSelect").selectOption({index:1});
  const holeBounds=await page.locator('#m11ProfileCanvas circle[data-ring-id]').nth(4).boundingBox();
  await page.mouse.move(holeBounds.x+holeBounds.width/2,holeBounds.y+holeBounds.height/2);
  await page.mouse.down();
  await page.mouse.move(holeBounds.x+holeBounds.width/2+2,holeBounds.y+holeBounds.height/2,{steps:3});
  await page.mouse.up();
  await page.locator("#m11ProfileSave").click();
  await expect(page.locator("#m11ProfileEditorDialog")).toBeHidden();
  await expect(page.locator("#regenerateLinkedProfileBtn")).toBeEnabled();
  await page.locator("#editLinkedProfileBtn").click();
  await expect(page.locator("#m11ProfileUndo")).toBeEnabled();
  await page.locator("#m11ProfileUndo").click();
  await expect(page.locator("#m11ProfileRingSelect option")).toHaveCount(1);
  await expect(page.locator("#m11ProfileRedo")).toBeEnabled();
  await page.locator("#m11ProfileRedo").click();
  await expect(page.locator("#m11ProfileRingSelect option")).toHaveCount(2);
  await page.locator("#m11ProfileEditorClose").click();
  await page.locator("#regenerateLinkedProfileBtn").click();
  await expect(page.locator("#regenerateLinkedProfileBtn")).toBeDisabled();
  await expect(page.locator("#objectCount")).toHaveText("1");
});


test("M12 CAD Sketch builds a compound solid with a circular hole and dimension constraints",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 await page.locator("#sketchRectangleBtn").click();
 await expect(page.locator("#sketchRemoveContour")).toBeVisible();
 await expect(page.locator("#sketchCircleRadius")).toHaveValue("20");
 await page.locator("#sketchAddRectangle").click();
 await page.locator("#sketchContourRole").selectOption("hole");
 await page.locator("#sketchAddContour").click();
 await page.locator("#sketchAddCircle").click();
 await expect(page.locator("#sketchContourSelect option")).toHaveCount(2);
 await expect(page.locator("#sketchPointList button")).toHaveCount(53);
 await page.locator("#sketchPointList button").nth(0).click();
 await page.locator("#sketchPointList button").nth(1).click();
 await page.locator("#sketchConstraintType").selectOption("horizontalDistance");
 await page.locator("#sketchDistance").fill("50");
 await page.locator("#sketchAddConstraint").click();
 await expect(page.locator("#sketchConstraintList .sketch-constraint-row")).toHaveCount(6);
 await expect(page.locator("#sketchConstraintList input")).toHaveCount(2);
 await page.locator("#sketchConstraintList input").first().fill("15.5");
 await page.locator("#sketchConstraintList input").first().press("Tab");
 await page.locator("#sketchSolve").click();
 await expect(page.locator("#sketchExtrude")).toBeEnabled();
 await page.locator("#sketchExtrudeDepth").fill("8");
 await page.locator("#sketchExtrude").click();
 await expect(page.locator("#sketchEditorDialog")).toBeHidden();
 await expect(page.locator("#objectCount")).toHaveText("1");
 expect(pageErrors).toEqual([]);
});

test("G GRBL raster decoder reads embedded image pixels in the browser without external resources",async({page})=>{
 await page.goto("/tests/browser/m11-m14-acceptance.html");
 const result=await page.evaluate(async()=>{
  const canvas=document.createElement("canvas");canvas.width=2;canvas.height=2;
  const context=canvas.getContext("2d");context.fillStyle="#000000";context.fillRect(0,0,1,1);context.fillStyle="#ffffff";context.fillRect(1,0,1,1);context.fillRect(0,1,1,1);context.fillStyle="#000000";context.fillRect(1,1,1,1);
  const {decodeGrblRasterPayloads}=await import("/js/manufacturing/postprocessors/grblRasterDecoder.js");
  const decoded=await decodeGrblRasterPayloads({paths:[],rasters:[{objectId:"raster",width:2,height:2,dataUrl:canvas.toDataURL("image/png")}]});
  return {length:decoded.rasters[0].pixels.length,black:decoded.rasters[0].pixels[0],white:decoded.rasters[0].pixels[4]};
 });
 expect(result.length).toBe(16);expect(result.black).toBe(0);expect(result.white).toBe(255);
});
test("M09 Laser Studio exposes the manufacturing panel, saves multiple profiles, preflights and exports",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/laser-vector.html");
 await expect(page.locator("#mfgOpenPanelBtn")).toBeVisible();
 const canvas=page.locator("#vectorCanvas"),bounds=await canvas.boundingBox();
 await page.locator('[data-tool="rect"]').click();
 await page.mouse.move(bounds.x+50,bounds.y+45);
 await page.mouse.down();
 await page.mouse.move(bounds.x+145,bounds.y+115,{steps:5});
 await page.mouse.up();
 await expect(page.locator("#objectCount")).not.toContainText("0 objektum");
 await page.locator("#mfgOpenPanelBtn").click();
 await expect(page.locator("#manufacturingPanel")).toBeVisible();
 await page.locator("#mfgMachineName").fill("M09 E2E Laser A");
 await page.locator("#manufacturingPanel details").nth(1).locator("summary").click();
 await page.locator("#mfgMaterialName").fill("M09 E2E Plywood");
 await page.locator("#mfgSaveProfilesBtn").click();
 await expect(page.locator("#mfgMachineProfileSelect option")).toHaveCount(1);
 await expect(page.locator("#mfgMaterialProfileSelect option")).toHaveCount(1);
 await page.locator("#mfgMachineName").fill("M09 E2E Laser B");
 await page.locator("#mfgNewMachineProfileBtn").click();
 await expect(page.locator("#mfgMachineProfileSelect option")).toHaveCount(2);
 await page.locator("#mfgPreflightBtn").click();
 await expect(page.locator("#mfgExportBtn")).toBeDisabled();
 await expect(page.locator("#mfgIssues")).toContainText("burkolat");
 for(const id of ["mfgSafetyEnclosure","mfgSafetyExhaust","mfgSafetyMaterial","mfgSafetyFireWatch"])await page.locator("#"+id).check();
 await page.locator("#mfgPreflightBtn").click();
 await expect(page.locator("#mfgStatus")).toContainText("sikeres",{timeout:30000});
 await expect(page.locator("#mfgExportBtn")).toBeEnabled();
 const downloadPromise=page.waitForEvent("download");
 await page.locator("#mfgExportBtn").click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toMatch(/\.toolpath\.json$/i);
 await page.locator("#mfgExportFormat").selectOption("svg");
 const svgDownloadPromise=page.waitForEvent("download");
 await page.locator("#mfgExportBtn").click();
 const svgDownload=await svgDownloadPromise;
 expect(svgDownload.suggestedFilename()).toMatch(/\.svg$/i);
 const laserHistory=await page.evaluate(()=>JSON.parse(localStorage.getItem("stl-generators.m09.jobs.v1")||"{}"));
 expect(laserHistory.jobs).toHaveLength(1);
 expect(laserHistory.jobs[0].job.artifacts.map(item=>item.format)).toEqual(expect.arrayContaining(["toolpath.json","svg"]));
 expect(pageErrors).toEqual([]);
});

test("M09 Parametric Studio preflights a real scene and exports validated STL",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 await page.waitForFunction(()=>typeof window.parametric3DStudio?.getScene==="function");
 await expect(page.locator("#mfg3dOpenPanelBtn")).toBeVisible();
 await page.locator("#mfg3dOpenPanelBtn").click();
 await expect(page.locator("#parametricManufacturingPanel")).toBeVisible();
 await page.locator('[data-add-shape="box"]').click();
 await expect(page.locator("#objectCount")).toHaveText("1");
 await expect(page.locator("#parametricManufacturingPanel")).toBeVisible();
 await page.locator("#mfg3dSaveProfilesBtn").click();
 await expect(page.locator("#mfg3dMachineProfileSelect option")).toHaveCount(1);
 await expect(page.locator("#mfg3dMaterialProfileSelect option")).toHaveCount(1);
 const sourceHash=await page.evaluate(async()=>{const scene=JSON.parse(JSON.stringify(window.parametric3DStudio.getScene()));const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(scene)));return Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("");});
 await page.locator("#mfg3dSlicerEstimateFile").setInputFiles({name:"prusa-slicer-estimate.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({schemaVersion:1,source:"PrusaSlicer 2.8",sourceHash,timeSeconds:1234,filamentMassG:5.2,filamentLengthMm:1750,layerCount:120}))});
 await expect(page.locator("#mfg3dSlicerEstimateStatus")).toContainText("PrusaSlicer");
 await page.locator("#mfg3dPreflightBtn").click();
 await expect(page.locator("#mfg3dStatus")).toContainText("sikeres",{timeout:60000});
 await expect(page.locator("#mfg3dEstimate")).toContainText("Szeletelői becslés");
 await expect(page.locator("#mfg3dExportBtn")).toBeEnabled();
 const downloadPromise=page.waitForEvent("download");
 await page.locator("#mfg3dExportBtn").click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toMatch(/\.stl$/i);
 await page.locator("#mfg3dExportFormat").selectOption("3mf");
 const threeMfDownloadPromise=page.waitForEvent("download");
 await page.locator("#mfg3dExportBtn").click();
 const threeMfDownload=await threeMfDownloadPromise;
 expect(threeMfDownload.suggestedFilename()).toMatch(/\.3mf$/i);
 const printHistory=await page.evaluate(()=>JSON.parse(localStorage.getItem("stl-generators.m09.jobs.v1")||"{}"));
 expect(printHistory.jobs).toHaveLength(1);
 expect(printHistory.jobs[0].job.artifacts.map(item=>item.format)).toEqual(expect.arrayContaining(["stl","3mf"]));
 expect(pageErrors).toEqual([]);
});


test("M07 browser SVG import handles arc paths, nested transforms and inherited styles",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/laser-vector.html");
 const imported=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  const result=parseSvgToVectorObjects(`<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="80mm" viewBox="0 0 100 80">
   <g transform="translate(5 4)" fill="#336699" stroke="#112233" stroke-width="1.5">
    <path d="M0 0 A10 10 0 0 1 10 10 L20 10 Z"/>
    <rect x="25" y="5" width="10" height="8" transform="rotate(15 30 9)"/>
    <polygon points="40,0 50,0 45,10"/>
   </g>
  </svg>`);
  return {count:result.objects.length,types:result.objects.map(o=>o.type),fill:result.objects[0]?.fill,stroke:result.objects[0]?.stroke,strokeWidth:result.objects[0]?.strokeWidth,thirdPointX:result.objects[2]?.points?.[0]?.x,curve:!!result.objects[0]?.points?.some(p=>p.in||p.out),warnings:result.warnings};
 });
 expect(imported.count).toBe(3);
 expect(imported.types).toEqual(["bezier","polygon","polygon"]);
 expect(imported.fill).toBe("#336699");
 expect(imported.stroke).toBe("#112233");
 expect(imported.thirdPointX).toBe(45);
 expect(imported.strokeWidth).toBe(1.5);
 expect(imported.curve).toBe(true);
 expect(imported.warnings).toEqual([]);
 const holeRoundTrip=await page.evaluate(async()=>{
  const {parseSvgToVectorObjects}=await import("/js/vector/svgImport.js");
  const {createVectorEngine,addObject}=await import("/js/vector/engine.js");
  const {serializeVectorDocumentToSvg}=await import("/js/vector/svgDocument.js");
  const source=parseSvgToVectorObjects(`<svg xmlns="http://www.w3.org/2000/svg" width="20mm" height="20mm" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M0 0 H20 V20 H0 Z M5 5 H15 V15 H5 Z"/></svg>`).objects[0];
  const engine=createVectorEngine();
  engine.transact(document=>addObject(document,source));
  const serialized=serializeVectorDocumentToSvg(engine.snapshot());
  const restored=parseSvgToVectorObjects(serialized).objects[0];
  return {type:restored.type,roles:restored.rings.map(ring=>ring.role),parent:restored.rings[1].parentRingId,outerId:restored.rings[0].id};
 });
 expect(holeRoundTrip.type).toBe("compoundPath");
 expect(holeRoundTrip.roles).toEqual(["outer","hole"]);
 expect(holeRoundTrip.parent).toBe(holeRoundTrip.outerId);
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="20mm" height="20mm"><path d="M0 0 A8 8 0 0 1 8 8 Z"/></svg>';
 await page.locator("#svgFile").setInputFiles({name:"m07-arc.svg",mimeType:"image/svg+xml",buffer:Buffer.from(svg)});
 await expect(page.locator("#objectCount")).toContainText("1 objektum");
 expect(pageErrors).toEqual([]);
});


test("M08 real Manifold 3.5.5 WASM smoke validates hollow extrusion and geometry",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/tests/browser/manifold-wasm-smoke.html");
 await page.locator("#run").click();
 await expect(page.locator("#result")).toContainText("SIKERES – valós Manifold WASM",{timeout:60000});
 await expect(page.locator("#result")).toContainText("Térfogat: 168.0000 mm³");
 await expect(page.locator("#result")).toContainText("Lyukas profil: megőrizve");
 expect(pageErrors).toEqual([]);
});

test("Parametric 3D Studio mobile viewport keeps the workspace usable without horizontal overflow",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.setViewportSize({width:390,height:844});
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 await expect(page.locator("#openShapesBtn")).toBeVisible();
 await expect(page.locator("#openInspectorBtn")).toBeVisible();
 await page.locator("#openShapesBtn").click();
 await expect(page.locator("#shapePanel")).toHaveClass(/mobile-open/);
 await page.locator('[data-add-shape="box"]').click();
 await expect(page.locator("#objectCount")).toHaveText("1");
 await page.locator("#openShapesBtn").click();
 await expect(page.locator("#shapePanel")).not.toHaveClass(/mobile-open/);
 await page.locator("#openInspectorBtn").click();
 await expect(page.locator("#inspectorPanel")).toHaveClass(/mobile-open/);
 const dimensions=await page.evaluate(()=>({
  viewport:window.innerWidth,
  document:document.documentElement.scrollWidth,
  body:document.body.scrollWidth,
  canvas:document.querySelector("#parametricViewport canvas")?.getBoundingClientRect().width
 }));
 expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport+1);
 expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport+1);
 expect(dimensions.canvas).toBeGreaterThan(200);
 expect(pageErrors).toEqual([]);
});

test("M12 interactive Sketch editor creates a constrained 3D profile without prompt dialogs",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 await page.locator("#sketchRectangleBtn").click();
 await expect(page.locator("#sketchEditorDialog")).toBeVisible();
 const canvas=page.locator("#sketchEditorCanvas"),bounds=await canvas.boundingBox();
 const points=[[.2,.8],[.8,.8],[.8,.2],[.2,.2]];
 for(const [x,y] of points){
  await page.locator("#sketchAddPoint").click();
  await page.mouse.click(bounds.x+bounds.width*x,bounds.y+bounds.height*y);
 }
 await expect(page.locator("#sketchPointList button")).toHaveCount(4);
 await page.locator("#sketchPointList button").nth(0).click();
 await page.locator("#sketchPointList button").nth(1).click();
 await page.locator("#sketchConstraintType").selectOption("horizontal");
 await page.locator("[data-sketch-add-constraint]").click();
 await page.locator("#sketchSolve").click();
 await expect(page.locator("#sketchExtrude")).toBeEnabled();
 await page.locator("#sketchExtrudeDepth").fill("8");
 await page.locator("#sketchExtrude").click();
 await expect(page.locator("#sketchEditorDialog")).toBeHidden();
 await expect(page.locator("#objectCount")).toHaveText("1");
 expect(pageErrors).toEqual([]);
});


test("C mesh optimizer loads a model, runs conservative cleanup and exposes registered GLB export",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/mesh-optimizer.html");
 await expect(page.locator("#optimizerViewport canvas")).toBeVisible({timeout:60000});
 const stl=Buffer.alloc(134);
 stl.write("browser optimizer fixture",0,"ascii");
 stl.writeUInt32LE(1,80);
 const vertices=[[0,0,0],[1,0,0],[0,1,0]];
 for(let i=0;i<3;i++)stl.writeFloatLE(vertices[i][0],96+i*12);
 for(let i=0;i<3;i++)stl.writeFloatLE(vertices[i][1],100+i*12);
 for(let i=0;i<3;i++)stl.writeFloatLE(vertices[i][2],104+i*12);
 stl.writeUInt16LE(0,132);
 await page.locator("#optimizerFile").setInputFiles({name:"optimizer-fixture.stl",mimeType:"model/stl",buffer:stl});
 await expect(page.locator("#optimizerStatus")).toContainText("Sikeres import",{timeout:30000});
 await expect(page.locator("#optimizeButton")).toBeEnabled();
 await page.locator("#optimizeButton").click();
 await expect(page.locator("#optimizationState")).not.toHaveText("–");
 await expect(page.locator("#openExportManagerBtn")).toBeEnabled();
 await page.locator("#openExportManagerBtn").click();
 await expect(page.locator("#exportManagerDialog")).toBeVisible();
 await expect(page.locator("#exportFormatSelect option[value='glb']")).toHaveCount(1);
 expect(pageErrors).toEqual([]);
});


test("D UV inspector imports OBJ UV0 data and reports its supported validation scope",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/uv-inspector.html");
 const obj=["o UV triangle","v 0 0 0","v 1 0 0","v 0 1 0","vt 0 0","vt 1 0","vt 0 1","f 1/1 2/2 3/3",""].join("\n");
 await page.locator("#uvFile").setInputFiles({name:"uv-fixture.obj",mimeType:"text/plain",buffer:Buffer.from(obj)});
 await expect(page.locator("#uvStatus")).toContainText("Import kész",{timeout:30000});
 await page.locator("#uvAnalyze").click();
 await expect(page.locator("#uvResult")).toBeVisible();
 await expect(page.locator("#uvResultStatus")).toContainText("UV0 alapellenőrzés rendben");
 await expect(page.locator("#uvMetrics")).toContainText("UV nélküli mesh-ek");
 await expect(page.locator("#uvLimitations")).toContainText("uv-island-packing");
 expect(pageErrors).toEqual([]);
});


test("C optimizer generates selectable LOD levels and exports the selected level",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/mesh-optimizer.html");
 await expect(page.locator("#optimizerViewport canvas")).toBeVisible({timeout:60000});
 const stl="solid lod-fixture\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 20 0 0\nvertex 0 20 0\nendloop\nendfacet\nendsolid lod-fixture\n";
 await page.locator("#optimizerFile").setInputFiles({name:"lod-fixture.stl",mimeType:"model/stl",buffer:Buffer.from(stl)});
 await expect(page.locator("#optimizerStatus")).toContainText("Sikeres import",{timeout:30000});
 await page.locator("#lodButton").click();
 await expect(page.locator("#lodLevelSelect")).toBeVisible({timeout:60000});
 await expect(page.locator("#lodLevelSelect option")).toHaveCount(4);
 await page.locator("#lodLevelSelect").selectOption("lod2");
 await expect(page.locator("#optimizerStatus")).toContainText("Kiválasztott LOD: lod2");
 await page.locator("#openExportManagerBtn").click();
 await expect(page.locator("#exportManagerDialog")).toBeVisible();
 await page.locator("#exportFormatSelect").selectOption("stl");
 const downloadPromise=page.waitForEvent("download");
 await page.locator("#runExportButton").click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toMatch(/\.stl$/i);
 expect(pageErrors).toEqual([]);
});


test("C optimizer installs the captured impostor atlas as a directional runtime LOD",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/mesh-optimizer.html");
 await expect(page.locator("#optimizerViewport canvas")).toBeVisible({timeout:60000});
 const stl="solid impostor-fixture\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 20 0 0\nvertex 0 20 0\nendloop\nendfacet\nendsolid impostor-fixture\n";
 await page.locator("#optimizerFile").setInputFiles({name:"impostor-fixture.stl",mimeType:"model/stl",buffer:Buffer.from(stl)});
 await expect(page.locator("#optimizerStatus")).toContainText("Sikeres import",{timeout:30000});
 const downloadPromise=page.waitForEvent("download");
 await page.locator("#impostorButton").click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toMatch(/mesh-impostor-atlas\.png$/i);
 await expect(page.locator("#optimizerViewport")).toHaveAttribute("data-runtime-impostor","true",{timeout:30000});
 await expect(page.locator("#optimizerStatus")).toContainText("runtime billboard");
 expect(pageErrors).toEqual([]);
});



test("F SVG filled contours extrude to a closed colored Generic Asset",async({page})=>{
 await page.goto("/mesh-optimizer.html");
 const result=await page.evaluate(async()=>{
  const {buildSvgExtrusionAsset}=await import("/js/imageSvgExtrusionBuilder.js");
  const {validateClosedTriangleMesh}=await import("/js/parametric3d/geometryValidation.js");
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="20mm" height="20mm" viewBox="0 0 20 20"><path d="M1 1H19V19H1Z" fill="#ff0000"/></svg>';
  const built=buildSvgExtrusionAsset(svg,{thicknessMm:3});
  const mesh=built.asset.meshes[0];
  return {color:mesh.materials[0].color,thickness:built.report.thicknessMm,closed:validateClosedTriangleMesh(mesh).valid,triangles:mesh.indices.length/3};
 });
 expect(result.color).toBe("#FF0000");
 expect(result.thickness).toBe(3);
 expect(result.closed).toBe(true);
 expect(result.triangles).toBeGreaterThan(10);
});
test("C mesh optimizer runs and reports a cancellable device benchmark",async({page})=>{
 const errors=[];page.on("pageerror",error=>errors.push(error.message));
 await page.goto("/mesh-optimizer.html");
 await expect(page.locator("#optimizerViewport canvas")).toBeVisible({timeout:60000});
 const binary=Buffer.alloc(134);binary.writeUInt32LE(1,80);
 const values=[0,0,1, 0,0,0, 20,0,0, 0,20,0];
 values.forEach((value,index)=>binary.writeFloatLE(value,84+index*4));
 await page.locator("#optimizerFile").setInputFiles({name:"device-benchmark.stl",mimeType:"model/stl",buffer:binary});
 await expect(page.locator("#optimizerStatus")).toContainText("Sikeres import",{timeout:30000});
 await expect(page.locator("#deviceBenchmarkButton")).toBeEnabled();
 await page.locator("#deviceBenchmarkButton").click();
 await expect(page.locator("#optimizerStatus")).toContainText("Eszközteszt kész",{timeout:30000});
 await expect(page.locator("#cancelDeviceBenchmarkButton")).toBeDisabled();
 await expect(page.locator("#optimizerReport")).toContainText("GPU max. textúra");
 await expect(page.locator("#optimizerReport")).toContainText("Renderer geometriák");
 await expect(page.locator("#optimizerReport")).toContainText("Becsült GPU mesh puffer");
 expect(await page.locator("#optimizerReport").innerText()).toContain("nem eszköz által mért RAM/VRAM");
 expect(errors).toEqual([]);
});
test("E Parametric 3D Studio uses the shared schema form for primitive geometry",async({page})=>{
 const errors=[];page.on("pageerror",error=>errors.push(error.message));
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 await page.locator('#shapeCatalog [data-add-shape="box"]').click();
 const width=page.locator('#geometryFields input[name="widthMm"]');
 await expect(width).toBeVisible();
 await width.fill("33");
 await width.dispatchEvent("change");
 await expect(width).toHaveValue("33");
 const height=page.locator('#geometryFields input[name="heightMm"]');
 await expect(height).toHaveValue("20");
 expect(errors).toEqual([]);
});
test("D UV Inspector runs multi-chart LSCM and packs disconnected disk charts",async({page})=>{
 const errors=[];page.on("pageerror",error=>errors.push(error.message));
 await page.goto("/uv-inspector.html");
 const binary=Buffer.alloc(184);binary.writeUInt32LE(2,80);
 const triangles=[
  [0,0,1, 0,0,0, 20,0,0, 0,20,0],
  [0,0,1, 30,0,0, 50,0,0, 30,20,0]
 ];
 triangles.forEach((values,triangle)=>values.forEach((value,index)=>binary.writeFloatLE(value,84+triangle*50+index*4)));
 await page.locator("#uvFile").setInputFiles({name:"lscm-multi-chart.stl",mimeType:"model/stl",buffer:binary});
 await expect(page.locator("#uvLscm")).toBeEnabled({timeout:30000});
 await page.locator("#uvLscm").click();
 await expect(page.locator("#uvStatus")).toContainText("LSCM kész",{timeout:30000});
 await expect(page.locator("#uvStatus")).toContainText("2 chart");
 await expect(page.locator("#uvStatus")).toContainText("2 konformális");
 expect(errors).toEqual([]);
});

test("C optimizer remains usable without horizontal overflow on phone and tablet viewports",async({page})=>{
 for(const width of [360,768]){
  await page.setViewportSize({width,height:900});
  await page.goto("/mesh-optimizer.html");
  await expect(page.locator("#optimizerViewport canvas")).toBeVisible({timeout:60000});
  const dimensions=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.viewport);
  await expect(page.locator("#optimizeButton")).toBeVisible();
  await expect(page.locator("#lodButton")).toBeVisible();
 }
});


test("D UV inspector audits and packs UV islands in the browser",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/uv-inspector.html");
 const obj="o uv-fixture\nv 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 0 1\nf 1/1 2/2 3/3\n";
 await page.locator("#uvFile").setInputFiles({name:"uv-fixture.obj",mimeType:"text/plain",buffer:Buffer.from(obj)});
 await expect(page.locator("#uvAnalyze")).toBeEnabled({timeout:30000});
 await page.locator("#uvAnalyze").click();
 await expect(page.locator("#uvResult")).toBeVisible();
 await expect(page.locator("#uvPack")).toBeEnabled();
 await page.locator("#uvPack").click();
 await expect(page.locator("#uvStatus")).toContainText("UV csomagolás elkészült");
 await expect(page.locator("#uvResultStatus")).toContainText("UV szigetek csomagolva");
 await expect(page.locator("#uvExport")).toBeEnabled();
 const downloadPromise=page.waitForEvent("download");
 await page.locator("#uvExport").click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toMatch(/\.zip$/i);
 expect(pageErrors).toEqual([]);
});


test("D UV inspector creates and exports planar UV unwrap for a mesh without UV0",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/uv-inspector.html");
 const obj="o no-uv-fixture\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n";
 await page.locator("#uvFile").setInputFiles({name:"no-uv-fixture.obj",mimeType:"text/plain",buffer:Buffer.from(obj)});
 await expect(page.locator("#uvUnwrap")).toBeEnabled({timeout:30000});
 await page.locator("#uvUnwrap").click();
 await expect(page.locator("#uvStatus")).toContainText("UV unwrap és csomagolás kész");
 await expect(page.locator("#uvExport")).toBeEnabled();
 const downloadPromise=page.waitForEvent("download");
 await page.locator("#uvExport").click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe("uv-packed-model.zip");
 expect(pageErrors).toEqual([]);
});


test("D UV inspector generates UV2 lightmap coordinates and exports them",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/uv-inspector.html");
 const obj="o uv2-fixture\nv 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 0 1\nf 1/1 2/2 3/3\n";
 await page.locator("#uvFile").setInputFiles({name:"uv2-fixture.obj",mimeType:"text/plain",buffer:Buffer.from(obj)});
 await expect(page.locator("#uv2Generate")).toBeEnabled({timeout:30000});
 await page.locator("#uv2Generate").click();
 await expect(page.locator("#uvStatus")).toContainText("UV2 lightmap atlasz elkészült");
 await expect(page.locator("#uvExport")).toBeEnabled();
 expect(pageErrors).toEqual([]);
});


test("D UV inspector bakes and previews a directional lightmap",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/uv-inspector.html");
 const obj="o lightmap-fixture\nv 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 0 1\nf 1/1 2/2 3/3\n";
 await page.locator("#uvFile").setInputFiles({name:"lightmap-fixture.obj",mimeType:"text/plain",buffer:Buffer.from(obj)});
 await expect(page.locator("#uvBake")).toBeEnabled({timeout:30000});
 await page.locator("#uvBake").click();
 await expect(page.locator("#uvStatus")).toContainText("Lightmap bake elkészült");
 const canvas=page.locator("#uvLightmap");
 await expect(canvas).toBeVisible();
 expect(await canvas.evaluate(node=>node.width)).toBe(256);
 await expect(page.locator("#uvExport")).toBeEnabled();
 expect(pageErrors).toEqual([]);
});


test("D UV inspector bakes ambient occlusion and reports bounded result",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/uv-inspector.html");
 const obj="o ao-fixture\nv 0 0 0\nv 1 0 0\nv 0 1 0\nvt 0 0\nvt 1 0\nvt 0 1\nf 1/1 2/2 3/3\n";
 await page.locator("#uvFile").setInputFiles({name:"ao-fixture.obj",mimeType:"text/plain",buffer:Buffer.from(obj)});
 await expect(page.locator("#uvAoBake")).toBeEnabled({timeout:30000});
 await page.locator("#uvAoBake").click();
 await expect(page.locator("#uvStatus")).toContainText("AO bake");
 await expect(page.locator("#uvExport")).toBeEnabled();
 expect(pageErrors).toEqual([]);
});


test("C mesh optimizer exposes worker cancellation and handles an early cancel",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/mesh-optimizer.html");
 let obj="o optimizer-fixture\n";
 for(let i=0;i<12000;i++){const base=i*3;obj+=`v ${base} 0 0\nv ${base+1} 0 0\nv ${base} 1 0\nf ${base+1} ${base+2} ${base+3}\n`;}

 await page.locator("#optimizerFile").setInputFiles({name:"optimizer-fixture.obj",mimeType:"text/plain",buffer:Buffer.from(obj)});
 await expect(page.locator("#optimizeButton")).toBeEnabled({timeout:30000});
 await page.locator("#optimizeButton").click();
 await expect(page.locator("#cancelOptimizationButton")).toBeEnabled();
 await page.locator("#cancelOptimizationButton").click();
 await expect(page.locator("#optimizerStatus")).toContainText("megszakítva");
 await expect(page.locator("#cancelOptimizationButton")).toBeDisabled();
 expect(pageErrors).toEqual([]);
});


test("C mesh optimizer generates selectable LODs and automatic screen-size mode",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/mesh-optimizer.html");
 const obj="o lod-fixture\nv 0 0 0\nv 10 0 0\nv 0 10 0\nv 10 10 0\nf 1 2 3\nf 2 4 3\n";
 await page.locator("#optimizerFile").setInputFiles({name:"lod-fixture.obj",mimeType:"text/plain",buffer:Buffer.from(obj)});
 await expect(page.locator("#lodButton")).toBeEnabled({timeout:30000});
 await page.locator("#lodButton").click();
 const selector=page.locator("#lodLevelSelect");
 await expect(selector).toBeVisible({timeout:30000});
 await expect(selector.locator('option[value="auto"]')).toHaveCount(1);
 await expect(selector).toHaveValue("auto");
 await expect(page.locator("#optimizerViewport")).toHaveAttribute("data-runtime-lod","true");
 await selector.selectOption("lod2");
 await expect(selector).toHaveValue("lod2");
 await selector.selectOption("auto");
 await expect(selector).toHaveValue("auto");
 expect(pageErrors).toEqual([]);
});


test("C mesh optimizer exports a transparent multi-view impostor atlas",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/mesh-optimizer.html");
 const obj="o impostor-fixture\nv 0 0 0\nv 10 0 0\nv 0 10 0\nf 1 2 3\n";
 await page.locator("#optimizerFile").setInputFiles({name:"impostor-fixture.obj",mimeType:"text/plain",buffer:Buffer.from(obj)});
 await expect(page.locator("#impostorButton")).toBeEnabled({timeout:30000});
 const downloadPromise=page.waitForEvent("download");
 await page.locator("#impostorButton").click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe("mesh-impostor-atlas.png");
 await expect(page.locator("#optimizerStatus")).toContainText("Impostor atlas elkészült");
 expect(pageErrors).toEqual([]);
});

test("M14 import workspace uses a real background worker and stays responsive on desktop, tablet and mobile",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 const binary=Buffer.alloc(134);binary.write("M14 worker import fixture",0,"ascii");binary.writeUInt32LE(1,80);
 const values=[0,0,1, 0,0,0, 10,0,0, 0,10,0];
 values.forEach((value,index)=>binary.writeFloatLE(value,84+index*4));
 binary.writeUInt16LE(0,132);
 await page.goto("/import.html");
 for(const viewport of [{width:1440,height:900},{width:1024,height:768},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await expect(page.locator("#dropZone")).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 }
 await page.locator("#modelFile").setInputFiles({name:"m14-worker-fixture.stl",mimeType:"model/stl",buffer:binary});
 await expect(page.locator("#status")).toContainText("Sikeres import",{timeout:30000});
 await expect(page.locator("#runDiagnostics")).toBeEnabled();
 await expect(page.locator("#importProgressWrap")).toBeHidden();
 await page.locator("#runDiagnostics").click();
 await expect(page.locator("#diagnosticSummary")).not.toContainText("Még nem futott");
 expect(pageErrors).toEqual([]);
});

test("F image, logo and text relief share the validated Generic Asset builder",async({page})=>{
 await page.goto("/import.html");
 const result=await page.evaluate(async()=>{
  const {buildTextReliefAsset,buildImageReliefAsset}=await import("/js/imageReliefAssetBuilder.js");
  const text=buildTextReliefAsset("M14",{fontSizePx:96,maxSide:256,widthMm:55,baseThicknessMm:2,reliefDepthMm:2,maxGridSize:64});
  const canvas=document.createElement("canvas");canvas.width=32;canvas.height=32;
  const context=canvas.getContext("2d");context.fillStyle="transparent";context.clearRect(0,0,32,32);
  context.fillStyle="#111";context.fillRect(8,8,16,16);
  const frame=context.getImageData(0,0,32,32);
  const logo=buildImageReliefAsset({width:32,height:32,rgba:frame.data},{backgroundMode:"transparent",widthMm:40,maxGridSize:64});
  return {textValid:text.report.status,textUnit:text.asset.unit,textTriangles:text.report.triangleCount,logoValid:logo.report.status,logoCutout:logo.report.cutoutDiagnostics.cutoutCellCount};
 });
 expect(result.textValid).toBe("pass");expect(result.textUnit).toBe("mm");expect(result.textTriangles).toBeGreaterThan(0);
 expect(result.logoValid).toBe("pass");expect(result.logoCutout).toBeGreaterThan(0);
});

test("E shared generator parameter editor enforces conditional controls in browser",async({page})=>{
 await page.goto("/parametric-3d-studio.html");
 const result=await page.evaluate(async()=>{
  const {mountRegisteredGeneratorParameterForm}=await import("/js/generatorRegistry.js");
  const host=document.createElement("div");document.body.append(host);let last=null;
  const form=mountRegisteredGeneratorParameterForm("emboss",host,{onChange:values=>{last=values;}});
  const mirror=host.querySelector('[data-parameter-key="mirrorBack"]');
  const before=mirror.hidden;
  const toggle=host.querySelector("#generator-param-twoSided");toggle.checked=false;toggle.dispatchEvent(new Event("change",{bubbles:true}));
  const after=mirror.hidden,values=form.getValues();
  form.destroy();host.remove();
  return {before,after,twoSided:values.twoSided,mirrorBack:Object.hasOwn(values,"mirrorBack"),callback:last?.twoSided};
 });
 expect(result.before).toBe(false);expect(result.after).toBe(true);expect(result.twoSided).toBe(false);
 expect(result.mirrorBack).toBe(false);expect(result.callback).toBe(false);
});

test("M14 image and text relief builders create validated printable assets in Chromium",async({page})=>{
 const errors=[];page.on("pageerror",error=>errors.push(error.message));
 await page.goto("/tests/browser/m11-m14-acceptance.html");
 const result=await page.evaluate(async()=>{
  const {buildImageReliefAsset,buildTextReliefAsset,buildSvgReliefAsset}=await import("/js/imageReliefAssetBuilder.js");
  const width=24,height=24,rgba=new Uint8ClampedArray(width*height*4);
  for(let i=0;i<width*height;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=240;rgba[i*4+3]=255;}
  for(let y=5;y<19;y++)for(let x=5;x<19;x++){const i=(y*width+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=20;}
  const image=buildImageReliefAsset({width,height,rgba},{widthMm:60,maxGridSize:64});
  const text=buildTextReliefAsset("M14\nTEST",{fontSizePx:48,maxSide:256,widthMm:80,maxGridSize:64});
  const svg=await buildSvgReliefAsset('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><path fill="#000" d="M8 8h48v48H8z"/></svg>',{maxSide:64,widthMm:50,maxGridSize:64});
  let scriptRejected=false,externalRejected=false;
  try{await buildSvgReliefAsset('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>');}catch{scriptRejected=true;}
  try{await buildSvgReliefAsset('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><image href="https://example.invalid/x.png" width="10" height="10"/></svg>');}catch{externalRejected=true;}
  return {image:image.report.status,text:text.report.status,svg:svg.report.status,textTriangles:text.report.triangleCount,svgTriangles:svg.report.triangleCount,imageUnit:image.asset.unit,textUnit:text.asset.unit,svgUnit:svg.asset.unit,scriptRejected,externalRejected};
 });
 expect(result.image).toBe("pass");expect(result.text).toBe("pass");expect(result.svg).toBe("pass");
 expect(result.textTriangles).toBeGreaterThan(0);expect(result.svgTriangles).toBeGreaterThan(0);expect(result.imageUnit).toBe("mm");expect(result.textUnit).toBe("mm");expect(result.svgUnit).toBe("mm");expect(result.scriptRejected).toBe(true);expect(result.externalRejected).toBe(true);
 expect(errors).toEqual([]);
});

test("M14 generator parameter schema drives conditional controls and validated updates in browser",async({page})=>{
 await page.goto("/tests/browser/m11-m14-acceptance.html");
 const result=await page.evaluate(async()=>{
  const {mountRegisteredGeneratorParameterForm}=await import("/js/generatorRegistry.js");
  const container=document.createElement("section");document.body.append(container);
  const changes=[];
  const form=mountRegisteredGeneratorParameterForm("emboss",container,{onChange:value=>changes.push(value)});
  const twoSided=container.querySelector("#generator-param-twoSided");
  const mirror=container.querySelector("#generator-param-mirrorBack");
  const initiallyVisible=!mirror.closest("label").hidden;
  twoSided.checked=false;twoSided.dispatchEvent(new Event("change",{bubbles:true}));
  const hidden=mirror.closest("label").hidden;
  const values=form.getValues();
  const valid=form.validate();
  return {initiallyVisible,hidden,hasMirror:Object.hasOwn(values,"mirrorBack"),twoSided:values.twoSided,valid:valid.twoSided,changeCount:changes.length};
 });
 expect(result.initiallyVisible).toBe(true);expect(result.hidden).toBe(true);
 expect(result.hasMirror).toBe(false);expect(result.twoSided).toBe(false);
 expect(result.valid).toBe(false);expect(result.changeCount).toBe(1);
});

test("M14 3D optimizer imports a large-model fixture in the shared background worker",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 const binary=Buffer.alloc(134);binary.write("M14 optimizer worker fixture",0,"ascii");binary.writeUInt32LE(1,80);
 [0,0,1,0,0,0,10,0,0,0,10,0].forEach((value,index)=>binary.writeFloatLE(value,84+index*4));binary.writeUInt16LE(0,132);
 await page.goto("/mesh-optimizer.html");
 await page.locator("#optimizerFile").setInputFiles({name:"m14-optimizer-worker.stl",mimeType:"model/stl",buffer:binary});
 await expect(page.locator("#optimizerStatus")).toContainText("Sikeres import",{timeout:30000});
 await expect(page.locator("#optimizerProgressWrap")).toBeHidden();
 await expect(page.locator("#optimizeButton")).toBeEnabled();
 await expect(page.locator("#vertexCount")).toHaveText("3");
 await page.locator("#optimizeButton").click();
 await expect(page.locator("#optimizerStatus")).toContainText("Hálótisztítás kész",{timeout:30000});
 expect(pageErrors).toEqual([]);
});

test("M14 Studio inspectors use the shared schema form for lithophane and emboss",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/studio.html?open=lithophane");
 const min=page.locator("#generator-param-minThicknessMm"),max=page.locator("#generator-param-maxThicknessMm");
 await expect(min).toBeVisible({timeout:30000});await expect(max).toBeVisible();
 await max.fill("0.5");await max.dispatchEvent("change");
 await expect(page.locator(".generator-parameter-status")).toContainText("nagyobbnak");
 await max.fill("4");await max.dispatchEvent("change");
 await expect(page.locator("#generator-param-maxThicknessMm")).toHaveValue("4");
 await page.goto("/studio.html?open=emboss");
 const twoSided=page.locator("#generator-param-twoSided"),mirror=page.locator("#generator-param-mirrorBack");
 await expect(twoSided).toBeVisible({timeout:30000});await expect(mirror).toBeVisible();
 await twoSided.uncheck();
 await expect(mirror).toBeHidden();
 expect(pageErrors).toEqual([]);
});


test("Keychain generator uses the shared parameter schema and rebuilds from validated values", async ({ page }) => {
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("/keychain.html");
  const width=page.locator("#generator-param-width");
  await expect(width).toBeVisible({timeout:30000});
  await width.fill("72");
  await width.dispatchEvent("change");
  await expect(page.locator("#width")).toHaveValue("72");
  await expect(page.locator("#dimensions")).toContainText("72", {timeout:30000});
  const height=page.locator("#generator-param-height");
  await height.fill("18");
  await height.dispatchEvent("change");
  await width.fill("25");
  await width.dispatchEvent("change");
  const hole=page.locator("#generator-param-holeDiameter");
  await hole.fill("10");
  await hole.dispatchEvent("change");
  await expect(page.locator(".generator-parameter-status")).toContainText("furat átmérője");
  await hole.fill("6.5");
  await hole.dispatchEvent("change");
  await width.fill("72");
  await width.dispatchEvent("change");
  await height.fill("28");
  await height.dispatchEvent("change");
  await expect(page.locator(".generator-parameter-status")).toHaveText("");
  await expect(page.locator("#width")).toHaveValue("72");
  expect(pageErrors).toEqual([]);
});


test("QAE dashboard audits the active Parametric Scene without modifying its geometry",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 await page.locator('#shapeCatalog [data-add-shape="box"]').click();
 const before=await page.evaluate(()=>JSON.stringify(window.parametric3DStudio.getScene()));
 await page.locator("#qaeAssessBtn").click();
 await expect(page.locator("#qaeAssessmentDialog")).toBeVisible();
 await expect(page.locator("#qaeAssessmentDashboard")).toContainText("Vizsgálati lefedettség",{timeout:30000});
 await expect(page.locator("#qaeAssessmentStatus")).toContainText("Vizsgálat kész",{timeout:30000});
 const after=await page.evaluate(()=>JSON.stringify(window.parametric3DStudio.getScene()));
 expect(after).toBe(before);
 expect(pageErrors).toEqual([]);
});


test("QAE AI interpretation feedback is saved locally and can be reviewed",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.route("**/api/qae/interpret",route=>route.fulfill({
  status:200,contentType:"application/json",
  body:JSON.stringify({provider:"openai",model:"browser-fixture",generatedAt:new Date().toISOString(),summary:"A tesztértelmezés elkészült.",claims:[]})
 }));
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 await page.locator('#shapeCatalog [data-add-shape="box"]').click();
 await page.locator("#qaeAssessBtn").click();
 await expect(page.locator("#qaeAssessmentStatus")).toContainText("Vizsgálat kész",{timeout:30000});
 await page.locator("#qaeInterpretBtn").click();
 await expect(page.locator("#qaeFeedbackPanel")).toBeVisible({timeout:30000});
 await page.locator("#qaeFeedbackNote").fill("A böngészős visszajelzési mentés tesztje.");
 await page.locator('[data-qae-feedback="accepted"]').click();
 await expect(page.locator("#qaeFeedbackStatus")).toContainText("sikeresen elmentve",{timeout:30000});
 const saved=await page.evaluate(async()=>{
  const request=indexedDB.open("stl-generators-qae",1);
  const db=await new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
  const rows=await new Promise((resolve,reject)=>{
   const tx=db.transaction("assessment-feedback","readonly"),get=tx.objectStore("assessment-feedback").getAll();
   get.onsuccess=()=>resolve(get.result);get.onerror=()=>reject(get.error);
  });
  db.close();return rows;
 });
 expect(saved).toHaveLength(1);
 expect(saved[0].decision).toBe("accepted");
 expect(saved[0].note).toContain("visszajelzési mentés");
 expect(pageErrors).toEqual([]);
});

test("M08 real Manifold WASM Boolean union, subtract and intersect preserve exact overlap volumes",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/tests/browser/m11-m14-acceptance.html");
 const results=await page.evaluate(async()=>{
  const {createManifoldKernel}=await import("/js/parametric3d/manifoldKernel.js");
  const kernel=createManifoldKernel();
  const box=(id,x)=>({id,type:"box",parameters:{widthMm:10,depthMm:10,heightMm:10},transform:{position:[x,0,0],rotationDeg:[0,0,0],scale:[1,1,1]}});
  const a=box("boolean-a",0),b=box("boolean-b",5);
  const union=await kernel.booleanOperation([a,b],"union"),subtract=await kernel.booleanOperation([a,b],"subtract"),intersect=await kernel.booleanOperation([a,b],"intersect");
  return [union,subtract,intersect].map(item=>({volume:item.volumeMm3,triangles:item.triangleCount,finite:item.positions.every(Number.isFinite)}));
 });
 expect(Math.abs(results[0].volume-1500)).toBeLessThan(0.02);
 expect(Math.abs(results[1].volume-500)).toBeLessThan(0.02);
 expect(Math.abs(results[2].volume-500)).toBeLessThan(0.02);
 expect(results.every(item=>item.triangles>0&&item.finite)).toBe(true);
 expect(pageErrors).toEqual([]);
});

test("F SVG vector extrusion creates closed multi-material meshes and preserves compound holes",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/tests/browser/m11-m14-acceptance.html");
 const result=await page.evaluate(async()=>{
  const {buildSvgExtrusionAsset}=await import("/js/svgExtrusionAssetBuilder.js");
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="30mm" height="20mm" viewBox="0 0 30 20"><path fill="#ff0000" fill-rule="evenodd" d="M1 1H19V19H1Z M6 6H14V14H6Z"/><circle cx="25" cy="10" r="4" fill="#0000ff"/></svg>';
  const built=await buildSvgExtrusionAsset(svg,{heightMm:3,name:"Acceptance SVG"});
  return {meshCount:built.asset.meshes.length,materialGroupCount:built.report.materialGroupCount,triangleCount:built.report.triangleCount,extrudedObjectCount:built.report.extrudedObjectCount,
   colors:built.asset.meshes.map(mesh=>mesh.materials?.[0]?.color),valid:built.asset.meshes.every(mesh=>mesh.indices.length>0&&mesh.positions.length>0),
   warnings:built.report.warnings,unit:built.asset.unit};
 });
 expect(result.meshCount).toBe(2);
 expect(result.extrudedObjectCount).toBe(2);
 expect(result.warnings).toEqual([]);
 expect(result.materialGroupCount).toBe(2);
 expect(result.triangleCount).toBeGreaterThan(0);
 expect(result.colors).toEqual(["#FF0000","#0000FF"]);
 expect(result.valid).toBe(true);
 expect(result.unit).toBe("mm");
 expect(pageErrors).toEqual([]);
});

test("F Parametric 3D Studio imports an SVG as separate colored closed meshes",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/parametric-3d-studio.html");
 await page.waitForFunction(()=>typeof window.parametric3DStudio?.getScene==="function",{timeout:60000});
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="30mm" height="20mm" viewBox="0 0 30 20"><path fill="#ff0000" fill-rule="evenodd" d="M1 1H19V19H1Z M6 6H14V14H6Z"/><circle cx="25" cy="10" r="4" fill="#0000ff"/></svg>';
 await page.locator("#svgExtrusionFile").setInputFiles({name:"multi-color.svg",mimeType:"image/svg+xml",buffer:Buffer.from(svg)});
 await expect(page.locator("#objectCount")).toHaveText("2",{timeout:60000});
 const result=await page.evaluate(()=>window.parametric3DStudio.getScene().objects.map(object=>({color:object.color,triangles:object.meshData.indices.length/3,source:object.metadata.generator})));
 expect(result).toHaveLength(2);
 expect(result.map(item=>item.color)).toEqual(["#FF0000","#0000FF"]);
 expect(result.every(item=>item.triangles>0&&item.source==="svg-extrusion-v1")).toBe(true);
 expect(pageErrors).toEqual([]);
});

test("F Portrait Relief Studio generates and exports multi-material color relief",async({page})=>{
 const pageErrors=[];
 page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/portrait-relief-studio/");
 const dataUrl=await page.evaluate(()=>{
  const canvas=document.createElement("canvas");canvas.width=64;canvas.height=64;
  const context=canvas.getContext("2d");context.fillStyle="#F01818";context.fillRect(0,0,32,64);
  context.fillStyle="#1830F0";context.fillRect(32,0,32,64);return canvas.toDataURL("image/png");
 });
 await page.locator("#portraitFile").setInputFiles({name:"two-color.png",mimeType:"image/png",buffer:Buffer.from(dataUrl.split(",")[1],"base64")});
 await expect(page.locator("#geometryStatus")).toContainText("M5 háló",{timeout:60000});
 await page.locator("#colorReliefMaxColors").fill("2");
 await page.locator("#colorReliefEnabled").check();
 await page.locator("#generate3DPreview").click();
 await expect(page.locator("#geometryStatus")).toContainText("Színes anyagok: 2",{timeout:60000});
 const downloadPromise=page.waitForEvent("download",{timeout:30000}).catch(()=>null);
 await page.locator("#export3MF").click();
 const download=await downloadPromise;
 if(!download)throw new Error("Color relief 3MF export did not download: "+(await page.locator("#processingStatus").textContent()));
 expect(download.suggestedFilename()).toMatch(/\.3mf$/i);
 expect(pageErrors).toEqual([]);
});


test("M12 browser Sketch creates, dimensions and extrudes an analytic circle",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 await page.locator("#sketchRectangleBtn").click();
 await expect(page.locator("#sketchEditorDialog")).toBeVisible();
 await page.locator("#sketchCircleRadius").fill("18");
 await page.locator("#sketchAddCircle").click();
 const analyticCircle=page.locator("#sketchEditorCanvas [data-sketch-circle-id='C1']");
 await expect(analyticCircle).toBeVisible();
 const circleBefore=Number(await analyticCircle.getAttribute("cx")),circleBounds=await analyticCircle.boundingBox();
 await page.mouse.move(circleBounds.x+circleBounds.width-1,circleBounds.y+circleBounds.height/2);
 await page.mouse.down();await page.mouse.move(circleBounds.x+circleBounds.width+9,circleBounds.y+circleBounds.height/2);await page.mouse.up();
 expect(Number(await analyticCircle.getAttribute("cx"))).toBeGreaterThan(circleBefore);
 await page.locator("#sketchPointList button").filter({hasText:"C1"}).click();
 await page.locator("#sketchConstraintType").selectOption("analyticCircleDiameter");
 await page.locator("#sketchDistance").fill("36");
 await page.locator("#sketchAddConstraint").click();
 await expect(page.locator("#sketchConstraintList")).toContainText("Analitikus kör átmérője");
 await page.locator("#sketchSolve").click();
 await expect(page.locator("#sketchExtrude")).toBeEnabled();
 await page.locator("#sketchExtrude").click();
 await expect(page.locator("#sketchEditorDialog")).toBeHidden({timeout:60000});
 await expect(page.locator("#objectCount")).toHaveText("1");
 expect(pageErrors).toEqual([]);
});

test("M12 browser Sketch exposes and solves polygon-circle radius dimensions",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 await page.locator("#sketchRectangleBtn").click();
 await expect(page.locator("#sketchEditorDialog")).toBeVisible();
 await page.locator("#sketchAddRectangle").click();
 await page.locator("#sketchContourRole").selectOption("hole");
 await page.locator("#sketchAddContour").click();
 await page.locator("#sketchCircleRadius").fill("8");
 await page.locator("#sketchAddCircle").click();
 await page.locator("#sketchPointList button").filter({hasText:/^P5\s·/}).click();
 await page.locator("#sketchPointList button").filter({hasText:/^P6\s·/}).click();
 await page.locator("#sketchConstraintType").selectOption("circleRadius");
 await page.locator("#sketchDistance").fill("8");
 await page.locator("#sketchAddConstraint").click();
 await expect(page.locator("#sketchConstraintList")).toContainText("Kör sugara");
 await page.locator("#sketchSolve").click();
 await expect(page.locator("#sketchExtrude")).toBeEnabled({timeout:30000});
 await page.locator("#sketchExtrude").click();
 await expect(page.locator("#sketchEditorDialog")).toBeHidden({timeout:60000});
 await expect(page.locator("#objectCount")).toHaveText("1");
 expect(pageErrors).toEqual([]);
});

test("M13 browser Sweep blocks a self-intersecting 3D centerline before scene insertion",async({page})=>{
 const pageErrors=[];page.on("pageerror",error=>pageErrors.push(error.message));
 await page.addInitScript(handoff=>{if(!sessionStorage.getItem("stlGenerators.vectorStudioHandoff.v1"))sessionStorage.setItem("stlGenerators.vectorStudioHandoff.v1",JSON.stringify(handoff));},profileHandoff());
 await page.goto("/parametric-3d-studio.html");
 await expect(page.locator("#parametricViewport canvas")).toBeVisible({timeout:60000});
 await page.locator("#vectorSweepBtn").click();
 await expect(page.locator("#m13EditorDialog")).toBeVisible();
 const canvas=page.locator("#m13PathCanvas"),bounds=await canvas.boundingBox();
 await page.locator("#m13AddPathPoint").click();
 for(const [x,y] of [[.458,.542],[.542,.458],[.458,.458],[.542,.542]])
  await page.mouse.click(bounds.x+bounds.width*x,bounds.y+bounds.height*y);
 await expect(page.locator("#m13PathPoints .m13-point-row")).toHaveCount(4);
 const zInputs=page.locator("#m13PathPoints input");
 for(const index of [2,5,8,11]){
  await zInputs.nth(index).fill("0");
  await zInputs.nth(index).evaluate(node=>node.dispatchEvent(new Event("change",{bubbles:true})));
 }
 await page.locator("#m13EditorSave").click();
 await expect(page.locator("#m13EditorStatus")).toContainText("self-intersects or touches");
 await expect(page.locator("#m13EditorDialog")).toBeVisible();
 await expect(page.locator("#objectCount")).toHaveText("0");
 expect(pageErrors).toEqual([]);
});
