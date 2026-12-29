import { registerThreeGltfExporters } from "../threeGltfAdapter.js";
import { ParametricSceneController } from "./sceneController.js";
import { ParametricViewportAdapter } from "./viewportAdapter.js";
import { createGenericAssetFromParametricScene } from "./assetAdapter.js";
import { saveProject, listProjects, loadProject, deleteProject, saveRecovery, loadRecovery, clearRecovery } from "../projectRepository.js";
import { ExportManagerUI, mountExportManagerDialog } from "../exportManagerUI.js";
import { getManifoldKernel } from "./manifoldKernel.js";
import { extrudeVectorProfileToScene, revolveVectorProfileToScene, createVectorProfile, sweepVectorProfileToScene, loftVectorProfilesToScene } from "./vectorGeometryIntegration.js";
import {buildSvgExtrusionAsset} from "../svgExtrusionAssetBuilder.js";
import { createVectorEngine } from "../vector/engine.js";
import { commitSketchToVectorEngine } from "./sketchConstraints.js";
import { mountSketchEditor } from "./sketchEditor.js";
import { mountM13Editors } from "./m13Editors.js";
import { mountCompoundProfileEditor } from "./compoundProfileEditor.js";
import { convertVectorObjectsToCompoundProfiles } from "../vector/vectorToCompoundProfile.js";
import { ProfileMeshRegenerator } from "./profileMeshRegenerator.js";
import { ProfileMeshBinding } from "./profileMeshBinding.js";
import { getGeneratorDefinition, mountRegisteredGeneratorParameterForm } from "../generatorRegistry.js";
import { createQualityAssessmentApi } from "../../quality_assessment_engine/api/qualityAssessmentApi.js";
import { createAssessmentProfileRegistry } from "../../quality_assessment_engine/core/assessmentProfileRegistry.js";
import { createDefaultAssessmentAdapterRegistry } from "../../quality_assessment_engine/core/builtInAssessmentAdapters.js";
import { createAssessmentMonitor } from "../../quality_assessment_engine/core/assessmentMonitor.js";
import { createIndexedDbAssessmentPersistence, createPersistentAssessmentMonitor } from "../../quality_assessment_engine/core/assessmentPersistence.js";
import { renderAssessmentDashboard } from "../../quality_assessment_engine/ui/assessmentDashboardModel.js";
import { createAssessmentFeedback, createAssessmentFeedbackStore } from "../../quality_assessment_engine/core/assessmentFeedback.js";
import { createAssessmentInterpreter } from "../../quality_assessment_engine/core/assessmentInterpretation.js";
import { createOpenAIAssessmentProvider } from "../../quality_assessment_engine/providers/openAIAssessmentProvider.js";

const $=id=>document.getElementById(id);
const labels={box:"Téglatest",cylinder:"Henger",sphere:"Gömb",cone:"Kúp"};
const icons={box:"▰",cylinder:"◯",sphere:"●",cone:"△"};
const geometryFields={
  box:[["widthMm","Szélesség"],["depthMm","Mélység"],["heightMm","Magasság"]],
  cylinder:[["radiusTopMm","Felső sugár"],["radiusBottomMm","Alsó sugár"],["heightMm","Magasság"],["radialSegments","Szegmensek"]],
  sphere:[["radiusMm","Sugár"],["widthSegments","Vízszintes szegmens"],["heightSegments","Függőleges szegmens"]],
  cone:[["radiusMm","Sugár"],["heightMm","Magasság"],["radialSegments","Szegmensek"]]
};
let state,controller,viewport,transformBefore=null,currentProjectId=null,recoveryTimer=null,recoveryWarningShown=false;
const toast=message=>{const el=$("studioToast");el.textContent=message;el.classList.add("visible");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("visible"),2100);};
const selected=()=>state.scene.objects.find(item=>item.id===state.selectedId)||null;
const fmt=value=>Number(value.toFixed(3));
function render(next,reason){
  state=next;
  if(reason!=="init"&&reason!=="select"&&reason!=="select-many"&&reason!=="load")scheduleRecoverySave();
  $("objectCount").textContent=String(state.scene.objects.length);
  $("shapeCount").textContent=String(state.scene.objects.length).padStart(2,"0");
  $("sceneStatus").textContent=`${state.scene.objects.length} objektum · mm`;
  const selectedObjects=(state.selectedIds||[]).map(id=>state.scene.objects.find(item=>item.id===id)).filter(Boolean);
  const booleanReady=selectedObjects.length===2;
  for(const id of ["booleanUnionBtn","booleanSubtractBtn","booleanIntersectBtn"])$(id).disabled=!booleanReady;
  const edgeReady=selectedObjects.length===1&&selectedObjects[0].type==="box"&&!selectedObjects[0].locked;
  $("filletBtn").disabled=!edgeReady;$("chamferBtn").disabled=!edgeReady;
  $("undoBtn").disabled=!state.canUndo;$("redoBtn").disabled=!state.canRedo;
  const treeNodes=[];
  const groups=state.scene.groups||[];
  for(const group of groups){const members=state.scene.objects.filter(item=>item.groupId===group.id);if(!members.length)continue;const heading=document.createElement("div");heading.className="tree-group-heading";heading.textContent="▤ "+group.name;treeNodes.push(heading);for(const item of members)treeNodes.push(makeTreeRow(item,true));}
  for(const item of state.scene.objects.filter(item=>!item.groupId))treeNodes.push(makeTreeRow(item,false));
  $("objectTree").replaceChildren(...treeNodes);
  function makeTreeRow(item,inGroup){
    const button=document.createElement("button");button.type="button";button.className=`tree-row${(state.selectedIds||[state.selectedId]).includes(item.id)?" selected":""}${inGroup?" in-group":""}`;button.setAttribute("role","treeitem");button.setAttribute("aria-selected",String((state.selectedIds||[state.selectedId]).includes(item.id)));button.dataset.id=item.id;
    const glyph=document.createElement("span");glyph.className="tree-glyph";glyph.textContent=icons[item.type]||"◇";
    const name=document.createElement("span");name.className="tree-name";name.textContent=item.name;
    const status=document.createElement("span");status.className="tree-state";status.textContent=item.locked?"▣":(!item.visible?"◌":"");
    button.append(glyph,name,status);button.addEventListener("click",event=>{if(event.shiftKey){const ids=new Set(state.selectedIds||[]);ids.has(item.id)?ids.delete(item.id):ids.add(item.id);controller.selectMany([...ids]);}else controller.select(item.id);});return button;
  }
  viewport?.syncScene(state.scene);viewport?.select(state.selectedIds?.length?state.selectedIds:state.selectedId);
  renderInspector();
  const selectedItems=(state.selectedIds||[]).map(id=>state.scene.objects.find(item=>item.id===id)).filter(Boolean);
  $("selectionReadout").textContent=selectedItems.length>1?`${selectedItems.length} objektum kijelölve · ${selectedItems.map(item=>item.name).join(" → ")}`:selectedItems[0]?.name||"Nincs kijelölt objektum";
  $("viewportHint").textContent=selectedItems.length>1?"Boolean: a sorrend számít (első − második)":selectedItems[0]?"Kijelölve: "+selectedItems[0].name:"Objektum kijelöléséhez kattints rá";
}
function scheduleRecoverySave(){
  clearTimeout(recoveryTimer);
  recoveryTimer=setTimeout(async()=>{
    try{await saveRecovery({state:{mode:"parametric",scene:state.scene}});}
    catch(error){if(!recoveryWarningShown){recoveryWarningShown=true;toast("Az automatikus helyreállítás nem érhető el: "+error.message);}}
  },900);
}
async function offerRecovery(){
  try{
    const recovery=await loadRecovery();
    if(!recovery?.state?.scene)return;
    const restore=window.confirm("Találtam egy korábbi, automatikusan mentett munkamenetet. Szeretnéd helyreállítani?");
    if(restore){controller.replaceScene(recovery.state.scene);currentProjectId=null;viewport?.home();toast("A munkamenet helyreállítva.");}
    else await clearRecovery();
  }catch(error){toast("A helyreállítás nem sikerült: "+error.message);}
}
function field(label,key,value,onChange,{step="0.1",min="0.001",max="200"}={}){
  const wrap=document.createElement("label");wrap.className="param-field param-slider-field";
  const title=document.createElement("span");title.textContent=label;
  const input=document.createElement("input");input.type="number";input.step=step;input.min=min;input.max=max;input.value=String(value);input.dataset.field=key;
  const range=document.createElement("input");range.type="range";range.min=min;range.max=max;range.step=step;range.value=String(Math.min(Number(max),Math.max(Number(min),Number(value))));range.setAttribute("aria-label",label+" csúszka");
  const apply=source=>{const number=Number(source.value);if(!Number.isFinite(number)){toast("Érvényes számot adj meg.");return;}input.value=String(number);range.value=String(Math.min(Number(max),Math.max(Number(min),number)));try{onChange(number);}catch(error){toast(error.message);render(state,"invalid");}};
  input.addEventListener("change",()=>apply(input));range.addEventListener("change",()=>apply(range));
  wrap.append(title,input,range);return wrap;
}
function vectorFields(containerId,values,axis,minimum){
  const wrap=$(containerId);wrap.replaceChildren(...values.map((value,index)=>{const label=document.createElement("label");const axisName=document.createElement("span");axisName.textContent=["X","Y","Z"][index];const input=document.createElement("input");input.type="number";input.step=axis==="rotationDeg"?"1":"0.1";input.value=String(fmt(value));input.setAttribute("aria-label",`${axis} ${axisName.textContent}`);input.addEventListener("change",()=>{const next=[...selected().transform[axis]];next[index]=Number(input.value);if(axis==="scale"&&$("uniformScaleToggle")?.checked){const old=selected().transform.scale;const factor=next[index]/old[index];next.splice(0,3,...old.map(value=>value*factor));}try{controller.updateSelected({transform:{[axis]:next}});}catch(error){toast(error.message);render(state,"invalid");}});label.append(axisName,input);return label;}));
}
function renderInspector(){
  const item=selected();$("inspectorEmpty").hidden=Boolean(item);$("inspectorContent").hidden=!item;$("inspectorTitle").textContent=item?item.name:"Nincs kijelölés";
  if(!item)return;
  const isDerivedMesh=item.type==="mesh";
  $("meshGeometryNote").hidden=!isDerivedMesh;
  $("geometryFields").hidden=isDerivedMesh;
  const generatorId="parametric-"+item.type,generator=getGeneratorDefinition(generatorId);
  if(!isDerivedMesh&&generator?.parameterSchema){
    mountRegisteredGeneratorParameterForm(generatorId,$("geometryFields"),{values:item.parameters,onChange:values=>controller.updateSelected({parameters:values})});
  }else{
    $("geometryFields").replaceChildren(...(geometryFields[item.type]||[]).map(([key,label])=>field(label,key,item.parameters[key],value=>controller.updateSelected({parameters:{[key]:value}}),{step:key.toLowerCase().includes("segments")?"1":"0.1",min:key==="heightSegments"?"2":key.toLowerCase().includes("segments")?"3":"0.001",max:key.toLowerCase().includes("segments")?"256":"200"})));
  }
  vectorFields("positionFields",item.transform.position,"position");vectorFields("rotationFields",item.transform.rotationDeg,"rotationDeg");vectorFields("scaleFields",item.transform.scale,"scale");
  $("objectName").value=item.name;$("objectColor").value=/^#[0-9a-f]{6}$/i.test(item.color||"")?item.color:"#B7C94A";$("objectVisible").checked=item.visible;$("objectLocked").checked=item.locked;
  if(viewport?.transform){for(const axis of ["X","Y","Z"])viewport.transform["show"+axis]=!$("lockAxis"+axis).checked;}
}
function updateTransformFromViewport(id,transform){controller.previewTransform(id,transform);}

controller=new ParametricSceneController({onChange:render,historyLimit:20});
let pendingVectorHandoff=null,activeProfileBinding=null,activeProfileEngine=null,activeProfileRegenerator=null;
const vectorButtons=["vectorExtrudeBtn","vectorRevolveBtn","vectorSweepBtn","vectorLoftBtn"];
try{
 const raw=sessionStorage.getItem("stlGenerators.vectorStudioHandoff.v1");
 if(raw){
  const handoff=JSON.parse(raw);
  if(handoff?.schemaVersion!==1||handoff?.source!=="vector-editor"||handoff.document?.version!==9||!Array.isArray(handoff.objectIds)||!handoff.objectIds.length)throw new Error("Ismeretlen vagy hiányos átadási formátum.");
  pendingVectorHandoff=handoff;vectorButtons.forEach(id=>$(id).disabled=false);
  toast("Vektorprofil fogadva · "+handoff.objectIds.length+" profil. Válassz műveletet.");
 }
}catch(error){toast("A vektorprofil nem olvasható: "+error.message);}
const m13Editors=mountM13Editors({
 dialog:$("m13EditorDialog"),description:$("m13EditorDescription"),sweepPanel:$("m13SweepEditor"),loftPanel:$("m13LoftEditor"),
 pathSvg:$("m13PathCanvas"),pathList:$("m13PathPoints"),stationsList:$("m13Stations"),loftSvg:$("m13LoftPreview"),status:$("m13EditorStatus"),
 addPathButton:$("m13AddPathPoint"),addStationButton:$("m13AddStation"),saveButton:$("m13EditorSave"),closeButton:$("m13EditorClose")
});
const m11ProfileEditor=mountCompoundProfileEditor({
 dialog: $("m11ProfileEditorDialog"),svg:$("m11ProfileCanvas"),ringSelect:$("m11ProfileRingSelect"),roleSelect:$("m11ProfileRole"),parentSelect:$("m11ProfileParent"),
 pointList:$("m11ProfilePointList"),status:$("m11ProfileStatus"),addPointButton:$("m11ProfileAddPoint"),addRingButton:$("m11ProfileAddRing"),
 removeRingButton:$("m11ProfileRemoveRing"),saveButton:$("m11ProfileSave"),closeButton:$("m11ProfileEditorClose"),
 undoButton:$("m11ProfileUndo"),redoButton:$("m11ProfileRedo")
});

async function runVectorProfileOperation(operation){
 if(!pendingVectorHandoff){toast("Nincs átadott vektorprofil.");return;}
 const handoff=pendingVectorHandoff;vectorButtons.forEach(id=>$(id).disabled=true);
 try{
  let result;
  if(operation==="extrude"){
   const raw=window.prompt("Extrudálási magasság (mm):","10");if(raw===null)return;
   const heightMm=Number(raw);if(!Number.isFinite(heightMm)||heightMm<=0)throw new Error("A magasságnak pozitív, véges számnak kell lennie.");
   if(handoff.objectIds.length===1){
    activeProfileBinding?.dispose();
    const engine=createVectorEngine({document:handoff.document}),kernel=await getManifoldKernel();
    const sourceObjectId=handoff.objectIds[0],meshId="linked-profile-"+Date.now().toString(36);
    const regenerator=new ProfileMeshRegenerator({
     document:engine.getDocument(),objectId:sourceObjectId,parameters:{heightMm},
     buildMesh:(profile,parameters)=>kernel.extrudeProfile({contours:profile.rings.map(ring=>ring.points.map(point=>[point.x,point.y]))},{heightMm:parameters.heightMm})
    });
    const binding=new ProfileMeshBinding({engine,regenerator,sceneController:controller,meshId,
     onStatus:({status})=>{$("regenerateLinkedProfileBtn").disabled=status!=="dirty";}});
    await binding.regenerate();
    activeProfileBinding=binding;activeProfileEngine=engine;activeProfileRegenerator=regenerator;
    $("editLinkedProfileBtn").disabled=false;$("regenerateLinkedProfileBtn").disabled=true;
    sessionStorage.removeItem("stlGenerators.vectorStudioHandoff.v1");pendingVectorHandoff=null;viewport?.home();
    toast("M11 profilkapcsolat létrehozva · a 2D forrás és a 3D mesh összekapcsolva.");
    return;
   }
   result=await extrudeVectorProfileToScene(handoff.document,{objectIds:handoff.objectIds,heightMm,scene:state.scene,name:handoff.name,color:"#60A5FA"});
  }else if(operation==="revolve"){
   const raw=window.prompt("Forgatási szög (fok, 0–360):","360");if(raw===null)return;
   const revolveDegrees=Number(raw);if(!Number.isFinite(revolveDegrees)||revolveDegrees===0||Math.abs(revolveDegrees)>360)throw new Error("A forgatási szög 0-nál nagyobb és legfeljebb 360 fok lehet.");
   result=await revolveVectorProfileToScene(handoff.document,{objectIds:handoff.objectIds,revolveDegrees,scene:state.scene,name:handoff.name,color:"#60A5FA"});
  }else if(operation==="sweep"){
   m13Editors.openSweep(async pathPoints=>{
    const result=await sweepVectorProfileToScene(handoff.document,{objectIds:handoff.objectIds,pathPoints,scene:state.scene,name:handoff.name+" – sweep",color:"#60A5FA"});
    if(!result.sceneValidation?.valid)throw new Error("A Sweep jelenetvalidációja nem sikerült.");
    const item=result.scene.objects.at(-1);controller.insertGeneratedMesh(result.geometry,{id:item.id,name:item.name,color:item.color,metadata:item.metadata});
    sessionStorage.removeItem("stlGenerators.vectorStudioHandoff.v1");pendingVectorHandoff=null;vectorButtons.forEach(id=>$(id).disabled=true);viewport?.home();
    toast("Sweep kész · "+(result.geometry.triangleCount||0).toLocaleString("hu-HU")+" háromszög.");
   });return;
  }else if(operation==="loft"){
   m13Editors.openLoft(async loftStations=>{
    const sections=loftStations.map(station=>({documentOrEngine:handoff.document,objectIds:[station.sourceObjectId],position:station.position,rotationDeg:station.rotation,transform:{scale:[station.scale,station.scale]}}));
    const result=loftVectorProfilesToScene(sections,{scene:state.scene,name:handoff.name+" – loft",color:"#60A5FA"});
    if(!result.sceneValidation?.valid)throw new Error("A Loft jelenetvalidációja nem sikerült.");
    const item=result.scene.objects.at(-1);controller.insertGeneratedMesh(result.geometry,{id:item.id,name:item.name,color:item.color,metadata:item.metadata});
    sessionStorage.removeItem("stlGenerators.vectorStudioHandoff.v1");pendingVectorHandoff=null;vectorButtons.forEach(id=>$(id).disabled=true);viewport?.home();
    toast("Loft kész · "+(result.geometry.triangleCount||0).toLocaleString("hu-HU")+" háromszög.");
   },handoff.objectIds.map(id=>{const object=handoff.document.objects.find(item=>item.id===id);if(!object)throw new Error("A Loft forrásprofil nem található: "+id);const profile=createVectorProfile(handoff.document,{objectIds:[id],name:object.name||id});return{id,name:object.name||object.type||id,contours:profile.contours,ringMap:profile.ringMap};}));return;
  }else throw new Error("Ismeretlen vektorprofil-művelet.");
  if(!result.sceneValidation?.valid)throw new Error("A létrejött jelenet validációja nem sikerült.");
  const newObject=result.scene.objects.at(-1);
  controller.insertGeneratedMesh(result.geometry,{id:newObject.id,name:newObject.name,color:newObject.color,metadata:newObject.metadata});
  sessionStorage.removeItem("stlGenerators.vectorStudioHandoff.v1");pendingVectorHandoff=null;viewport?.home();
  const labels={extrude:"Extrudálás",revolve:"Forgatás",sweep:"Sweep",loft:"Loft"};
  toast(labels[operation]+" kész · "+(result.geometry.triangleCount||0).toLocaleString("hu-HU")+" háromszög. Exportálás a közös Export Managerrel elérhető.");
 }catch(error){toast(error.message||"A vektorprofil feldolgozása nem sikerült.");}
 finally{vectorButtons.forEach(id=>$(id).disabled=!pendingVectorHandoff);}
}
$("vectorExtrudeBtn").addEventListener("click",()=>runVectorProfileOperation("extrude"));
$("svgExtrusionImportBtn")?.addEventListener("click",()=>$("svgExtrusionFile")?.click());
$("svgExtrusionFile")?.addEventListener("change",async event=>{
  const file=event.target.files?.[0];event.target.value="";
  if(!file)return;
  const button=$("svgExtrusionImportBtn");button.disabled=true;
  try{
    if(file.size>5*1024*1024)throw new RangeError("Az SVG fájl legfeljebb 5 MB lehet.");
    const label=file.name.replace(/\.svg$/i,"")||"SVG import";
    const result=await buildSvgExtrusionAsset(await file.text(),{name:label});
    const ids=controller.insertGeneratedMeshes(result.asset.meshes,{namePrefix:label,metadata:{generator:"svg-extrusion-v1",materialGroupCount:result.report.materialGroupCount,sourceObjectCount:result.report.sourceObjectCount}});
    viewport?.home();
    toast(ids.length+" színes SVG mesh importálva. "+result.report.triangleCount+" háromszög.");
    if(result.report.warnings.length)console.warn("SVG extrusion warnings:",result.report.warnings);
  }catch(error){toast("SVG extrudálás sikertelen: "+(error?.message||String(error)));}
  finally{button.disabled=false;}
});
$("vectorRevolveBtn").addEventListener("click",()=>runVectorProfileOperation("revolve"));
$("vectorSweepBtn").addEventListener("click",()=>runVectorProfileOperation("sweep"));
$("vectorLoftBtn").addEventListener("click",()=>runVectorProfileOperation("loft"));

$("editLinkedProfileBtn").addEventListener("click",()=>{
 if(!activeProfileEngine||!activeProfileRegenerator){toast("Nincs aktív profilkapcsolat.");return;}
 const sourceId=activeProfileRegenerator.getState().sourceObjectId;
 try{
  const converted=convertVectorObjectsToCompoundProfiles(activeProfileEngine.getDocument(),{objectIds:[sourceId]});
  const profile=converted.document.objects[0];
  const readProfile=()=>convertVectorObjectsToCompoundProfiles(activeProfileEngine.getDocument(),{objectIds:[sourceId]}).document.objects[0];
  m11ProfileEditor.open(profile,async({rings,...bounds})=>{
   activeProfileEngine.updateObject(sourceId,{type:"compoundPath",rings,closed:true,rotation:0,...bounds});
   toast("A teljes forrásprofil frissült. A 3D mesh elavult; indítsd el az újragenerálást.");
  },{
   canUndo:()=>activeProfileEngine.canUndoObject(sourceId),canRedo:()=>activeProfileEngine.canRedoObject(sourceId),
   undo:()=>{if(!activeProfileEngine.canUndoObject(sourceId)||!activeProfileEngine.undo())return null;return readProfile();},
   redo:()=>{if(!activeProfileEngine.canRedoObject(sourceId)||!activeProfileEngine.redo())return null;return readProfile();}
  });
 }catch(error){toast(error.message||"A forrásprofil szerkesztése nem sikerült.");}
});
$("regenerateLinkedProfileBtn").addEventListener("click",async()=>{
 if(!activeProfileBinding)return;
 $("regenerateLinkedProfileBtn").disabled=true;
 try{await activeProfileBinding.regenerate();toast("A kapcsolt 3D mesh sikeresen újragenerálva.");}
 catch(error){toast(error.message||"A 3D újragenerálás nem sikerült.");$("regenerateLinkedProfileBtn").disabled=!activeProfileRegenerator?.isOutOfDate;}
});


const sketchEditor=mountSketchEditor({
 dialog: $("sketchEditorDialog"),svg:$("sketchEditorCanvas"),pointList:$("sketchPointList"),
 status:$("sketchEditorStatus"),constraintType:$("sketchConstraintType"),distanceInput:$("sketchDistance"),
 depthInput:$("sketchExtrudeDepth"),addPointButton:$("sketchAddPoint"),solveButton:$("sketchSolve"),
 extrudeButton:$("sketchExtrude"),closeButton:$("sketchEditorClose"),
 contourSelect:$("sketchContourSelect"),contourRole:$("sketchContourRole"),contourParentSelect:$("sketchContourParent"),addContourButton:$("sketchAddContour"),removeContourButton:$("sketchRemoveContour"),
 addRectangleButton:$("sketchAddRectangle"),addCircleButton:$("sketchAddCircle"),constraintList:$("sketchConstraintList"),addConstraintButton:$("sketchAddConstraint"),
 rectangleWidthInput:$("sketchRectangleWidth"),rectangleHeightInput:$("sketchRectangleHeight"),circleRadiusInput:$("sketchCircleRadius"),
 onExtrude:async(sketch,depthMm)=>{
  if(sketch.points.length<3&&!(sketch.points.length===0&&(sketch.circles||[]).length>0))throw new Error("A zárt profil legalább három pontot vagy egy analitikus kört igényel.");
  const engine=createVectorEngine();
  const committed=commitSketchToVectorEngine(engine,sketch,{name:"Interaktív Sketch profil"});
  const objectIds=committed.objects?.map(object=>object.id)||[committed.objectId];
  const converted=convertVectorObjectsToCompoundProfiles(engine.getDocument(),{objectIds});
  const profile=createVectorProfile(converted.document,{objectIds,name:"Interaktív Sketch profil"});
  const kernel=await getManifoldKernel(),geometry=await kernel.extrudeProfile(profile,{heightMm:depthMm});
  controller.insertGeneratedMesh(geometry,{name:"Sketch extrudálás · "+depthMm+" mm",
   metadata:{derivation:"sketch-profile",sourceObjectId:committed.objectId,sketchSchemaVersion:sketch.schemaVersion,
    parameters:{depthMm},constraintCount:sketch.constraints.length}});
  toast("Sketch megoldva és extrudálva · "+geometry.triangleCount.toLocaleString("hu-HU")+" háromszög.");
 }
});
$("sketchRectangleBtn").addEventListener("click",()=>{sketchEditor.reset();$("sketchEditorDialog").showModal();});
try{
  viewport=new ParametricViewportAdapter($("parametricViewport"),{
    onSelect:(id,additive)=>{if(additive){const ids=new Set(state.selectedIds||[]);if(id){ids.has(id)?ids.delete(id):ids.add(id);}controller.selectMany([...ids]);}else controller.select(id);},
    onTransformStart:()=>{transformBefore=controller.getState().scene;},
    onTransformPreview:updateTransformFromViewport,
    onTransformCommit:(id,before,after)=>{if(transformBefore)controller.commitPreview(transformBefore);transformBefore=null;}
  });
  viewport.syncScene(state.scene);
  $("viewportLoading")?.remove();
}catch(error){const loading=$("viewportLoading");if(loading){loading.textContent="A 3D nézet nem indítható el: "+error.message;loading.dataset.error=error.message;}window.__parametricViewportError=error.message;console.error("Parametric viewport initialization failed",error);toast("3D nézet inicializálási hiba: "+error.message);}
document.querySelectorAll("#shapeCatalog [data-add-shape]").forEach(button=>button.addEventListener("click",()=>{try{controller.add(button.dataset.addShape);toast(labels[button.dataset.addShape]+" hozzáadva.");}catch(error){toast(error.message||"Az alakzat létrehozása nem sikerült.");}}));
$("shapeSearch").addEventListener("input",event=>{const query=event.target.value.toLocaleLowerCase("hu");for(const tile of $("shapeCatalog").children)tile.hidden=!tile.textContent.toLocaleLowerCase("hu").includes(query);});
$("objectTree").addEventListener("dblclick",event=>{const row=event.target.closest(".tree-row");if(row)viewport?.focus(row.dataset.id);});
$("duplicateBtn").addEventListener("click",()=>{if(controller.duplicateSelected())toast("Objektum duplikálva.");});
$("deleteBtn").addEventListener("click",()=>{controller.removeSelected();toast("Objektum törölve.");});
$("focusBtn").addEventListener("click",()=>viewport?.focus(state.selectedId));
$("groupBtn").addEventListener("click",()=>{try{const name=window.prompt("Csoport neve:","Új csoport");if(name===null)return;controller.groupSelected(name.trim()||"Csoport");toast("Objektumok csoportosítva.");}catch(error){toast(error.message);}});
$("ungroupBtn").addEventListener("click",()=>{if(controller.ungroupSelected())toast("Csoport felbontva.");else toast("A kijelölés nem tartozik csoporthoz.");});

$("insertComponentBtn").addEventListener("click",()=>{
  const width=Number(window.prompt("Tartó szélessége (mm):","30"));
  if(!Number.isFinite(width)){toast("Érvényes szélességet adj meg.");return;}
  const height=Number(window.prompt("Tartó magassága (mm):","20"));
  if(!Number.isFinite(height)){toast("Érvényes magasságot adj meg.");return;}
  const definition={schemaVersion:1,id:"basic-bracket",name:"Parametrikus tartó",parameters:[
    {key:"widthMm",label:"Szélesség",unit:"mm",min:10,max:100,default:30},
    {key:"heightMm",label:"Magasság",unit:"mm",min:5,max:100,default:20}
  ],objects:[
    {id:"base",name:"Talp",type:"box",parameters:{widthMm:{param:"widthMm"},depthMm:8,heightMm:3}},
    {id:"wall",name:"Hátfal",type:"box",parameters:{widthMm:{param:"widthMm"},depthMm:3,heightMm:{param:"heightMm"}},transform:{position:[0,2.5,height/2+1.5]}}
  ]};
  try{controller.insertComponent(definition,{widthMm:width,heightMm:height});toast("Parametrikus tartó beszúrva.");}
  catch(error){toast(error.message);}
});
$("mirrorBtn").addEventListener("click",()=>{
  const axis=window.prompt("Tükrözési tengely (x, y vagy z):","x");if(axis===null)return;
  const offset=Number(window.prompt("A tükrözési sík eltolása (mm):","0"));
  try{controller.mirrorSelected({axis:axis.trim().toLowerCase(),planeOffsetMm:offset});toast("Tükrözött elhelyezés létrehozva.");}
  catch(error){toast(error.message);}
});
$("linearPatternBtn").addEventListener("click",()=>{
  const count=Number(window.prompt("Példányok száma (2–1000):","3"));
  const spacing=Number(window.prompt("Távolság X irányban (mm):","10"));
  try{controller.createPatternSelected("linear",{count,spacingMm:[spacing,0,0]});toast("Lineáris mintázat létrehozva.");}
  catch(error){toast(error.message);}
});
$("radialPatternBtn").addEventListener("click",()=>{
  const count=Number(window.prompt("Példányok száma (2–1000):","6"));
  const radius=Number(window.prompt("Sugár (mm):","20"));
  const axis=window.prompt("Forgástengely (x, y vagy z):","z");
  try{
    const selectedItem=selected();if(!selectedItem)throw new Error("Nincs kijelölt objektum.");
    const center=[...selectedItem.transform.position];const radialAxis=axis.trim().toLowerCase();const radialOffset=radialAxis==="x"?1:radialAxis==="y"?2:0;center[radialOffset]-=radius;
    controller.createPatternSelected("radial",{count,centerMm:center,axis:axis.trim().toLowerCase(),totalAngleDeg:360});
    toast("Radiális mintázat létrehozva.");
  }catch(error){toast(error.message);}
});

async function runBooleanOperation(operation){
  const ids=state.selectedIds||[];
  if(ids.length!==2){toast("Jelölj ki pontosan két objektumot Shift+kattintással.");return;}
  const objects=ids.map(id=>state.scene.objects.find(item=>item.id===id));
  if(objects.some(item=>!item||!item.visible)){toast("Boolean művelethez mindkét objektumnak láthatónak kell lennie.");return;}
  if(objects.some(item=>item.locked)){toast("A kijelölt objektumok egyikét zárolás miatt nem lehet módosítani.");return;}
  for(const id of ["booleanUnionBtn","booleanSubtractBtn","booleanIntersectBtn"])$(id).disabled=true;
  toast("Geometriai művelet folyamatban…");
  try{
    const kernel=await getManifoldKernel();
    const result=await kernel.booleanOperation(objects,operation);
    controller.replaceSelectionWithMesh({positions:result.positions,indices:result.indices},{
      name:operation==="union"?"Egyesített test":operation==="subtract"?"Kivont test":"Metszett test",operation
    });
    toast(`Boolean kész · ${result.triangleCount.toLocaleString("hu-HU")} háromszög · ${result.volumeMm3.toFixed(2)} mm³`);
  }catch(error){toast(error.message||"A Boolean művelet nem sikerült.");}
  finally{for(const id of ["booleanUnionBtn","booleanSubtractBtn","booleanIntersectBtn"])$(id).disabled=(state.selectedIds||[]).length!==2;}
}
$("booleanUnionBtn").addEventListener("click",()=>runBooleanOperation("union"));
$("booleanSubtractBtn").addEventListener("click",()=>runBooleanOperation("subtract"));
$("booleanIntersectBtn").addEventListener("click",()=>runBooleanOperation("intersect"));
async function runBoxEdgeTreatment(operation){
  const item=selected();
  if(!item||item.type!=="box"){toast("Az első élkezelési változat csak téglatest összes élére alkalmazható.");return;}
  const label=operation==="fillet"?"Lekerekítési sugár":"Letörés mérete";
  const raw=window.prompt(label+" (mm):","2");
  if(raw===null)return;
  $("filletBtn").disabled=true;$("chamferBtn").disabled=true;
  toast(operation==="fillet"?"Téglatest lekerekítése…":"Téglatest éleinek letörése…");
  try{
    const kernel=await getManifoldKernel();
    const result=await kernel.edgeTreatment(item,operation,Number(raw));
    controller.replaceSelectionWithMesh({positions:result.positions,indices:result.indices},{
      name:operation==="fillet"?item.name+" – lekerekített":item.name+" – letört",operation
    });
    toast(`${label} kész · ${result.triangleCount.toLocaleString("hu-HU")} háromszög · ${result.volumeMm3.toFixed(2)} mm³`);
  }catch(error){toast(error.message||"Az élkezelés nem sikerült.");}
  finally{
    const ready=(state.selectedIds||[]).length===1&&selected()?.type==="box"&&!selected()?.locked;
    $("filletBtn").disabled=!ready;$("chamferBtn").disabled=!ready;
  }
}
$("filletBtn").addEventListener("click",()=>runBoxEdgeTreatment("fillet"));
$("chamferBtn").addEventListener("click",()=>runBoxEdgeTreatment("chamfer"));


for(const axis of ["X","Y","Z"])$("align"+axis+"Btn").addEventListener("click",()=>{try{controller.alignSelected(axis.toLowerCase(),"center");toast("Objektumhatárolók középre igazítva a "+axis+" tengelyen.");}catch(error){toast(error.message);}});
for(const axis of ["X","Y","Z"])$("lockAxis"+axis).addEventListener("change",()=>{if(viewport?.transform)viewport.transform["show"+axis]=!$("lockAxis"+axis).checked;});

$("viewHomeBtn").addEventListener("click",()=>viewport?.home());$("viewTopBtn").addEventListener("click",()=>viewport?.top());
$("undoBtn").addEventListener("click",()=>controller.undo());$("redoBtn").addEventListener("click",()=>controller.redo());
$("snapToggle").addEventListener("change",event=>{if(viewport)viewport.transform.setTranslationSnap(event.target.checked?Number($("snapSize").value):null);});
$("snapSize").addEventListener("change",()=>{if($("snapToggle").checked)viewport?.transform.setTranslationSnap(Number($("snapSize").value));});
document.querySelectorAll("[data-tool]").forEach(button=>button.addEventListener("click",()=>{document.querySelectorAll("[data-tool]").forEach(item=>item.classList.toggle("active",item===button));const tool=button.dataset.tool;viewport?.setTool(tool==="select"?"select":tool);}));
$("objectName").addEventListener("change",event=>{if(selected())controller.updateSelected({name:event.target.value.trim()||selected().name});});
$("objectColor").addEventListener("change",()=>{if(selected())controller.updateSelected({color:$("objectColor").value},{history:true,reason:"appearance"});});
$("objectVisible").addEventListener("change",event=>{if(selected())controller.updateSelected({visible:event.target.checked});});
$("objectLocked").addEventListener("change",event=>{if(selected())controller.updateSelected({locked:event.target.checked});});
$("inspectorCollapseBtn").addEventListener("click",()=>$("inspectorPanel")?.classList.toggle("collapsed"));
$("openShapesBtn")?.addEventListener("click",()=>$("shapePanel")?.classList.toggle("mobile-open"));
$("openInspectorBtn")?.addEventListener("click",()=>$("inspectorPanel")?.classList.toggle("mobile-open"));
async function persistCurrentProject(){
  clearTimeout(recoveryTimer);
  try{
    const name=window.prompt("A projekt neve:",state.scene.name||"Új parametrikus terv");
    if(name===null)return;
    const record=await saveProject({id:currentProjectId||undefined,name,state:{mode:"parametric",scene:state.scene}});
    currentProjectId=record.id;await clearRecovery();toast("Projekt mentve ezen az eszközön.");
  }catch(error){toast(error.message||"A projekt mentése nem sikerült.");}
}
async function refreshProjectPicker(){
  const select=$("projectSelect"),empty=$("projectDialogEmpty");
  const projects=(await listProjects()).filter(item=>item.mode==="parametric");
  select.replaceChildren(...projects.map(project=>{const option=document.createElement("option");option.value=project.id;option.textContent=project.name+" · "+new Date(project.updatedAt).toLocaleString("hu-HU");return option;}));
  empty.hidden=projects.length>0;$("loadProjectBtn").disabled=projects.length===0;$("deleteProjectBtn").disabled=projects.length===0;
  if(currentProjectId&&projects.some(item=>item.id===currentProjectId))select.value=currentProjectId;
}
$("saveBtn").addEventListener("click",persistCurrentProject);
$("openProjectBtn").addEventListener("click",async()=>{try{await refreshProjectPicker();$("projectDialog").showModal();}catch(error){toast(error.message||"A projektek nem tölthetők be.");}});
$("loadProjectBtn").addEventListener("click",async()=>{try{const record=await loadProject($("projectSelect").value);if(!record)throw new Error("A kiválasztott projekt nem található.");if(record.mode!=="parametric"||!record.state?.scene)throw new Error("A fájl nem Parametrikus 3D Studio projekt.");clearTimeout(recoveryTimer);currentProjectId=record.id;controller.replaceScene(record.state.scene);await clearRecovery();viewport?.home();$("projectDialog").close();toast("Projekt betöltve.");}catch(error){toast(error.message||"A projekt betöltése nem sikerült.");}});
$("deleteProjectBtn").addEventListener("click",async()=>{try{const id=$("projectSelect").value;if(!id)return;if(!window.confirm("Biztosan törlöd ezt a helyi projektet?"))return;await deleteProject(id);if(currentProjectId===id)currentProjectId=null;await refreshProjectPicker();toast("Projekt törölve.");}catch(error){toast(error.message||"A projekt törlése nem sikerült.");}});
$("projectDialog").addEventListener("click",event=>{if(event.target===$("projectDialog"))$("projectDialog").close();});
mountExportManagerDialog();
void offerRecovery();
registerThreeGltfExporters();
const exportManager=new ExportManagerUI({}, {genericOnly:true,getAsset:()=>createGenericAssetFromParametricScene(state.scene)});
exportManager.bind();
window.parametric3DStudio=Object.freeze({
  getScene:()=>state.scene,
  getAsset:()=>createGenericAssetFromParametricScene(state.scene),
  recordAssessmentFeedback:feedback=>{
    if(!qaeFeedbackStore)throw new Error("A tartós QAE visszajelzés-mentés nem érhető el ebben a böngészőben.");
    return qaeFeedbackStore.record(createAssessmentFeedback(feedback));
  }
});

const qaeProfileRegistry=createAssessmentProfileRegistry();
qaeProfileRegistry.register({
  id:"parametric-scene.baseline",version:1,domain:"geometry.parametric-scene",
  label:"Parametric Scene alap geometriai vizsgálat",parameters:{},
  calibration:{status:"uncalibrated"},scoreEnabled:false
});
let qaeMonitor=createAssessmentMonitor({maxEvents:500});
let qaePersistence=null;
try{
  qaePersistence=createIndexedDbAssessmentPersistence();
  qaeMonitor=createPersistentAssessmentMonitor({
    persistence:qaePersistence,maxEvents:500,alertStatuses:["blocked","incomplete"],
    onAlert:event=>toast("QAE figyelmeztetés: "+event.status+" · "+event.assessmentId)
  });
}catch(error){
  console.warn("QAE IndexedDB persistence unavailable; using session-only monitoring:",error);
}
const qaeApi=createQualityAssessmentApi({
  profileRegistry:qaeProfileRegistry,adapterRegistry:createDefaultAssessmentAdapterRegistry(),monitor:qaeMonitor
});
const qaeFeedbackStore=qaePersistence?createAssessmentFeedbackStore({append:qaePersistence.appendFeedback}):null;
const qaeInterpreter=createAssessmentInterpreter({provider:createOpenAIAssessmentProvider()});
let latestQaeAssessment=null,latestQaeInterpretation=null;
const qaeDialog=$("qaeAssessmentDialog"),qaeDashboard=$("qaeAssessmentDashboard");
async function renderQaeMonitoring(){
  const summary=$("qaeMonitoringSummary"),history=$("qaeMonitoringHistory");
  if(!summary||!history)return;
  const snapshot=qaeMonitor.snapshot();
  summary.textContent=`Munkamenet eseményei: ${snapshot.eventCount} · PASS: ${snapshot.byStatus.pass} · Figyelmeztetés: ${snapshot.byStatus.warning} · Blokkolt: ${snapshot.byStatus.blocked} · Hiányos: ${snapshot.byStatus.incomplete}`;
  if(!qaePersistence){history.replaceChildren();return;}
  try{
    const events=await qaePersistence.listEvents({limit:5});
    history.replaceChildren(...events.slice().reverse().map(item=>{
      const row=document.createElement("li");
      row.textContent=`${item.generatedAt||"Időpont nélkül"} · ${item.status} · ${item.domain} · ${item.assessmentId}`;
      return row;
    }));
  }catch(error){
    history.replaceChildren();
    summary.textContent+=" · A tartós eseménylista nem olvasható: "+(error?.message||String(error));
  }
}
$("qaeAssessBtn")?.addEventListener("click",async()=>{
  if(!qaeDialog||!qaeDashboard)return;
  if(!qaeDialog.open)qaeDialog.showModal();
  const status=$("qaeAssessmentStatus"),button=$("qaeAssessBtn");
  button.disabled=true;status.textContent="A Parametric Scene vizsgálata folyamatban…";
  try{
    const assessment=await qaeApi.assess({
      domain:"geometry.parametric-scene",profileId:"parametric-scene.baseline",
      adapters:[{id:"m08.parametric-scene",input:{scene:state.scene}}]
    });
    latestQaeAssessment=assessment;latestQaeInterpretation=null;
    $("qaeFeedbackPanel")?.setAttribute("hidden","");
    renderAssessmentDashboard(qaeDashboard,assessment);
    await renderQaeMonitoring();
    status.textContent="Vizsgálat kész · "+assessment.status+" · "+assessment.findings.length+" megállapítás.";
  }catch(error){
    status.textContent="A QAE vizsgálat nem fejeződött be: "+(error?.message||String(error));
  }finally{button.disabled=false;}
});
$("qaeInterpretBtn")?.addEventListener("click",async()=>{
  const status=$("qaeAssessmentStatus"),button=$("qaeInterpretBtn");
  if(!latestQaeAssessment){status.textContent="Előbb futtasd le a geometriai minőségvizsgálatot.";return;}
  button.disabled=true;status.textContent="AI értelmezés folyamatban…";
  try{
    const interpretation=await qaeInterpreter.interpret(latestQaeAssessment,{locale:"hu-HU"});
    latestQaeInterpretation=interpretation;
    renderAssessmentDashboard(qaeDashboard,latestQaeAssessment,interpretation);
    $("qaeFeedbackPanel")?.removeAttribute("hidden");
    $("qaeFeedbackStatus").textContent=qaeFeedbackStore?"A visszajelzés mentésre kész.":"A tartós visszajelzés-mentés nem érhető el ebben a böngészőben.";
    status.textContent="AI értelmezés kész · "+interpretation.provider+" / "+interpretation.model;
  }catch(error){
    status.textContent="Az AI Interpreter nem érhető el: "+(error?.message||String(error))+". A szerveroldali /api/qae/interpret végpont és a titkos OPENAI_API_KEY beállítása szükséges.";
  }finally{button.disabled=false;}
});
$("qaeFeedbackActions")?.addEventListener("click",async event=>{
  const button=event.target.closest("[data-qae-feedback]");
  if(!button||!latestQaeAssessment||!latestQaeInterpretation)return;
  const status=$("qaeFeedbackStatus");
  if(!qaeFeedbackStore){status.textContent="A visszajelzés nem menthető: az IndexedDB nem érhető el.";return;}
  const buttons=[...$("qaeFeedbackActions").querySelectorAll("button")];
  buttons.forEach(item=>item.disabled=true);
  try{
    const sourceFindingIds=[...new Set((latestQaeInterpretation.claims||[]).flatMap(claim=>claim.evidenceFindingIds||[]))];
    const feedback=createAssessmentFeedback({
      assessmentId:latestQaeAssessment.assessmentId,
      suggestionId:"ai-interpretation:"+latestQaeAssessment.assessmentId,
      sourceFindingIds,decision:button.dataset.qaeFeedback,
      note:$("qaeFeedbackNote")?.value||""
    });
    await window.parametric3DStudio.recordAssessmentFeedback(feedback);
    status.textContent="Visszajelzés sikeresen elmentve ezen az eszközön.";
    const history=await qaePersistence.listFeedback({limit:5});
    const list=$("qaeFeedbackHistory");
    list.replaceChildren(...history.slice().reverse().map(item=>{
      const row=document.createElement("li");
      row.textContent=item.createdAt+" · "+item.decision+" · "+item.assessmentId;
      return row;
    }));
  }catch(error){
    status.textContent="A visszajelzés mentése nem sikerült: "+(error?.message||String(error));
  }finally{buttons.forEach(item=>item.disabled=false);}
});
$("qaeAssessmentClose")?.addEventListener("click",()=>qaeDialog?.close());


document.addEventListener("keydown",event=>{if(event.ctrlKey||event.metaKey){if(event.key.toLowerCase()==="z"){event.preventDefault();event.shiftKey?controller.redo():controller.undo();}if(event.key.toLowerCase()==="y"){event.preventDefault();controller.redo();}return;}if(["INPUT","TEXTAREA"].includes(document.activeElement?.tagName))return;const key=event.key.toLowerCase();const tool={q:"select",w:"translate",e:"rotate",r:"scale"}[key];if(tool)document.querySelector(`[data-tool="${tool}"]`)?.click();if(key==="delete"||key==="backspace")controller.removeSelected();if(key==="escape")controller.select(null);});
window.addEventListener("beforeunload",()=>{activeProfileBinding?.dispose();viewport?.dispose();});
