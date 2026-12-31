let THREE = null, OrbitControls = null;
import { importMeshInWorker } from "./meshImportWorkerClient.js";
import { partitionModelFiles } from "./companionFiles.js";
import { createTriangleOverlay, disposeOverlay } from "./viewport/triangleOverlay.js";
import { collectWorldTrianglePositions } from "../model_assembly_inspector_selector/core/reassembly.js";
import { inspectImportedAssembly } from "../model_assembly_inspector_selector/core/assemblyInspector.js";
import { mountAssemblySelector } from "../model_assembly_inspector_selector/ui/assemblySelector.js";
import { createDefaultAssemblyEditorRouter } from "../model_assembly_inspector_selector/core/editorRouter.js";
import { inspectStudioMesh } from "./exportDiagnostics.js";
import { repairMeshConservatively } from "./meshRepair.js";
import { buildRepairReport } from "./intelligentMeshRepair/repairReport.js";
import { RepairSession } from "./intelligentMeshRepair/repairSession.js";
import { applyCandidateWithAssessment } from "../quality_assessment_engine/core/meshRepairAssessmentWorkflow.js";
import { renderMeshQualityDiagnosticPanel } from "../quality_assessment_engine/ui/meshQualityDiagnosticPanel.js";
import { assessMeshRepairRunInWorker } from "../quality_assessment_engine/workers/meshRepairAssessmentWorkerClient.js";
import { compareRepairStrategies } from "../quality_assessment_engine/results/repairStrategyComparison.js";
import { generateRepairCandidates } from "./intelligentMeshRepair/repairCandidateGenerator.js";
import { verifyRepairCandidate } from "./intelligentMeshRepair/repairVerifier.js";
import { RepairPreviewController } from "./intelligentMeshRepair/repairPreview.js";
import { RepairGuidance } from "./intelligentMeshRepair/repairGuidance.js";
import { generateGuidedBoundaryCandidate } from "./intelligentMeshRepair/guidedRepairStrategy.js";
import { RepairViewerTools } from "./intelligentMeshRepair/repairViewerTools.js";
import { computeTriangleDelta } from "./intelligentMeshRepair/repairDelta.js";
import { analyzeMeshPatterns } from "./intelligentMeshRepair/meshPatternAnalyzer.js";
import { VerifiedRepairKnowledgeBase, createIndexedDBRepairRecipeStore, createMemoryRepairRecipeStore } from "./intelligentMeshRepair/repairKnowledgeBase.js";
import { verifyExportReadback } from "./exportReadback.js";
import { exportSolidModelToBinarySTL } from "./stlExporter.js";
import { exportSolidModelTo3MF, exportAssemblyTo3MF } from "./threeMFExporter.js";
import { openDiagnosticHelpCenter } from "./diagnosticHelpCenter.js";
import { createAssetFromImportedMesh } from "./genericAssetAdapters.js";
import { registerThreeGltfExporters } from "./threeGltfAdapter.js";
import { ExportManagerUI, mountExportManagerDialog } from "./exportManagerUI.js";

const $ = id => document.getElementById(id);
// Bumped whenever a newer QAE run starts, so a slow background result
// cannot overwrite the panel of the run that replaced it.
let qaeToken=0;
let imported=null, activeMesh=null, repaired=null, scene, camera, renderer, controls, modelObject=null, busy=false, lastChecks=[], importController=null;
let repairSession=null, repairPreview=null, repairGuidance=null, viewerTools=null, knowledgeBase=null, knowledgePersistence="memory", currentPatternAnalysis=null, repairDeltaGroup=null;
let assemblyHighlight=null, assemblyHighlightIds=[], redrawFallback=null;
const preview=$("preview");
const assemblyHost=document.createElement("section");
assemblyHost.id="maisAssemblyHost";assemblyHost.className="mais-workspace-host";assemblyHost.hidden=true;
if(preview)preview.insertAdjacentElement("afterend",assemblyHost);
else document.body.append(assemblyHost);
const assemblyStyle=document.createElement("link");
assemblyStyle.rel="stylesheet";assemblyStyle.href=new URL("../model_assembly_inspector_selector/ui/assemblySelector.css",import.meta.url).href;
if(!document.querySelector('link[data-mais-selector-style]')){assemblyStyle.dataset.maisSelectorStyle="true";document.head.append(assemblyStyle);}
const assemblyRouter=createDefaultAssemblyEditorRouter();let assemblySelectorView=null;
async function initViewer(){
  try{
  // A 3D nézet külső CDN-függőség. Ha nem tölthető le, az importfelület akkor is működjön.
  const threeModule = await import("three");
  const controlsModule = await import("three/addons/controls/OrbitControls.js");
  THREE = threeModule;
  OrbitControls = controlsModule.OrbitControls;
  const width=Math.max(1,preview.clientWidth),height=Math.max(1,preview.clientHeight);
  scene=new THREE.Scene();scene.background=new THREE.Color(0x101a29);
  camera=new THREE.PerspectiveCamera(42,width/height,.01,1e7);camera.position.set(100,-130,100);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(width,height);renderer.outputColorSpace=THREE.SRGBColorSpace;preview.replaceChildren(renderer.domElement);
  controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.075;
  viewerTools=new RepairViewerTools({THREE,renderer,camera,scene,controls,getModelObject:()=>modelObject,getGuidance:()=>repairGuidance,onChange:renderGuidanceStatus});
  setGuidanceButtonsEnabled(!!imported);
  viewerTools.setVisible(!!imported);
  if(imported)showMesh(imported.mesh);
  scene.add(new THREE.HemisphereLight(0xdceaff,0x263244,2));
  const key=new THREE.DirectionalLight(0xffffff,2.4);key.position.set(1,-2,3);scene.add(key);
  const grid=new THREE.GridHelper(200,20,0x42536b,0x26364b);grid.rotation.x=Math.PI/2;grid.position.z=-.01;scene.add(grid);
  const resize=new ResizeObserver(()=>{const w=Math.max(1,preview.clientWidth),h=Math.max(1,preview.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);});resize.observe(preview);
  const animate=()=>{requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);};animate();
  }catch(error){renderer=null;controls=null;setStatus("A WebGL nem érhető el; egyszerűsített előnézetet használunk. "+error.message,true);}
}
function drawFallbackMesh(mesh){
  const canvas=document.createElement("canvas");canvas.className="iw-fallback-canvas";preview.replaceChildren(canvas);
  const ctx=canvas.getContext("2d");if(!ctx){preview.textContent="A 3D előnézet nem támogatott ebben a böngészőben.";return;}
  let rx=-0.65,ry=0.65,zoom=1,drag=false,lastX=0,lastY=0;
  const render=()=>{
    const w=Math.max(1,preview.clientWidth),h=Math.max(1,preview.clientHeight),dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+"px";canvas.style.height=h+"px";ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const p=mesh.positions,idx=mesh.indices,step=Math.max(1,Math.ceil(idx.length/60000)),c=Math.cos(rx),s=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry);
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;const pts=new Array(p.length/3);
    for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2],x1=x*cy-z*sy,z1=x*sy+z*cy,y1=y*c-z1*s,z2=y*s+z1*c;pts[i/3]=[x1,y1,z2];minX=Math.min(minX,x1);maxX=Math.max(maxX,x1);minY=Math.min(minY,y1);maxY=Math.max(maxY,y1);}
    const scale=Math.min((w-36)/Math.max(maxX-minX,1e-6),(h-36)/Math.max(maxY-minY,1e-6))*zoom,ox=w/2-(minX+maxX)/2*scale,oy=h/2+(minY+maxY)/2*scale;
    ctx.strokeStyle="#cbd5e1";ctx.globalAlpha=.48;ctx.lineWidth=.65;ctx.beginPath();
    for(let i=0;i<idx.length;i+=3*step){const a=pts[idx[i]],b=pts[idx[i+1]],c0=pts[idx[i+2]];if(!a||!b||!c0)continue;ctx.moveTo(ox+a[0]*scale,oy-a[1]*scale);ctx.lineTo(ox+b[0]*scale,oy-b[1]*scale);ctx.lineTo(ox+c0[0]*scale,oy-c0[1]*scale);ctx.closePath();}
    ctx.stroke();
    const marked=selectedAssemblyTriangles();
    if(marked){
      ctx.fillStyle=ASSEMBLY_HIGHLIGHT_COLOR;ctx.globalAlpha=.55;ctx.beginPath();
      const markedStep=Math.max(1,Math.ceil(marked.length/9/20000));
      for(let i=0;i<marked.length;i+=9*markedStep)for(let j=0;j<3;j++){
        const x=marked[i+j*3],y=marked[i+j*3+1],z=marked[i+j*3+2],sx=ox+(x*cy-z*sy)*scale,sy2=oy-(y*c-(x*sy+z*cy)*s)*scale;
        if(j)ctx.lineTo(sx,sy2);else ctx.moveTo(sx,sy2);
      }
      ctx.fill();
    }
    ctx.globalAlpha=1;ctx.fillStyle="#9aa9bd";ctx.font="12px system-ui";ctx.fillText("Egyszerűsített 2D előnézet · húzással forgatható",12,h-12);
  };
  canvas.addEventListener("pointerdown",e=>{drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{if(!drag)return;ry+=(e.clientX-lastX)*.009;rx+=(e.clientY-lastY)*.009;lastX=e.clientX;lastY=e.clientY;render();});
  canvas.addEventListener("pointerup",()=>drag=false);canvas.addEventListener("pointercancel",()=>drag=false);
  canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=Math.max(.2,Math.min(8,zoom*(e.deltaY<0?1.12:.89)));render();},{passive:false});
  redrawFallback=render;render();return canvas;
}
function clearRepairDeltaOverlay(){
  repairDeltaGroup=disposeOverlay(repairDeltaGroup);
}
const ASSEMBLY_HIGHLIGHT_COLOR="#f59e0b";
function selectedAssemblyTriangles(){
  // Javítási jelölt előnézetekor nem az eredeti háló látszik, ezért ott nincs kijelöléskiemelés.
  if(!imported?.assembly||activeMesh!==imported.mesh||!assemblyHighlightIds.length)return null;
  return collectWorldTrianglePositions(imported.assembly,assemblyHighlightIds);
}
function updateAssemblyHighlight(){
  assemblyHighlight=disposeOverlay(assemblyHighlight);
  if(!modelObject){redrawFallback?.();return;}
  assemblyHighlight=createTriangleOverlay(THREE,selectedAssemblyTriangles(),{color:ASSEMBLY_HIGHLIGHT_COLOR,opacity:.6,name:"mais-selection-highlight",renderOrder:5});
  if(assemblyHighlight){assemblyHighlight.position.copy(modelObject.position);scene.add(assemblyHighlight);}
}
function showRepairDeltaOverlay(sourceMesh,candidateMesh){
  clearRepairDeltaOverlay();
  if(!renderer||!modelObject||!THREE)return;
  const delta=computeTriangleDelta(sourceMesh,candidateMesh);
  repairDeltaGroup=new THREE.Group();repairDeltaGroup.name="repair-candidate-delta";
  repairDeltaGroup.position.copy(modelObject.position);
  const addSurface=(positions,color,opacity)=>{
    const surface=createTriangleOverlay(THREE,positions,{color,opacity,renderOrder:10});
    if(surface)repairDeltaGroup.add(surface);
  };
  addSurface(delta.removedPositions,0xff5364,.9);
  addSurface(delta.addedPositions,0x39e6a1,.9);
  scene.add(repairDeltaGroup);
  return delta;
}
function showMesh(mesh,{keepView=false}={}){
  activeMesh=mesh;redrawFallback=null;
  clearRepairDeltaOverlay();
  if(modelObject&&renderer){scene.remove(modelObject);modelObject.geometry.dispose();modelObject.material.dispose();modelObject=null;}
  if(!renderer){drawFallbackMesh(mesh);return;}
  try{
    const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.BufferAttribute(mesh.positions,3));geometry.setIndex(new THREE.BufferAttribute(mesh.indices,1));geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const material=new THREE.MeshStandardMaterial({color:0xcbd5e1,roughness:.48,metalness:.12,side:THREE.DoubleSide});
    modelObject=new THREE.Mesh(geometry,material);scene.add(modelObject);
    const box=geometry.boundingBox,size=new THREE.Vector3();box.getSize(size);const center=new THREE.Vector3();box.getCenter(center);
    // A munkarács az XY síkban, Z=0 magasságon van: a modell alja erre a síkra kerüljön.
    modelObject.position.set(-center.x,-center.y,-box.min.z);
    const span=Math.max(size.x,size.y,size.z,1),distance=span*2.35,targetZ=size.z/2;
    camera.near=Math.max(.001,span/10000);camera.far=span*100;
    if(!keepView){
    controls.target.set(0,0,targetZ);camera.position.set(distance,-distance,targetZ+distance*.78);
    }
    camera.updateProjectionMatrix();controls.minDistance=span*.05;controls.maxDistance=span*30;controls.update();viewerTools?.render();updateAssemblyHighlight();
  }catch(error){if(modelObject){scene.remove(modelObject);modelObject=null;}drawFallbackMesh(mesh);setStatus("A WebGL előnézet nem indult el; egyszerűsített nézet látható. "+error.message,true);}
}
function showEmptyPreview(){clearRepairDeltaOverlay();assemblyHighlight=disposeOverlay(assemblyHighlight);redrawFallback=null;if(modelObject){scene.remove(modelObject);modelObject.geometry.dispose();modelObject.material.dispose();modelObject=null;}activeMesh=null;if(renderer){preview.replaceChildren(renderer.domElement);return;}preview.replaceChildren();const empty=document.createElement("div");empty.className="iw-empty";empty.innerHTML='<div class="iw-cube">◇</div><strong>Itt jelenik meg a modelled</strong><span>Forgatás: húzás · Nagyítás: görgetés vagy kétujjas mozdulat</span>';preview.append(empty);}
function setStatus(message,error=false){$("status").textContent=message;$("status").dataset.error=String(error);}
function setImportProgress(progress,stage="",detail=""){const wrap=$("importProgressWrap");if(!wrap)return;wrap.hidden=progress===null;const cancel=$("cancelImport");if(cancel)cancel.hidden=progress===null||!busy;if(progress!==null){$("importProgress").value=Math.max(0,Math.min(100,progress));$("importProgressLabel").textContent=[stage,detail].filter(Boolean).join(" · ");}}
function setGuidanceButtonsEnabled(enabled){
  for(const id of ["guidancePoint","guidancePath","guidanceContour","guidanceFinish","guidanceUndo","guidanceClear"])$(id).disabled=!enabled;
  $("guidanceGenerate").disabled=!enabled||!repairSession||!repairGuidance?.getItems().some(item=>["point","path","closed-contour"].includes(item.type));
}
function renderGuidanceStatus(state=viewerTools?.getState()){
  const host=$("guidanceStatus");if(!host)return;
  if(!state){host.textContent="A kézi jelöléshez WebGL nézet szükséges.";return;}
  host.textContent="Rögzített jelölések: "+state.itemCount+" · folyamatban: "+state.draftAnchorCount+(state.error?" · "+state.error:"");
  $("guidanceFinish").disabled=!["path","closed-contour"].includes(state.mode)||state.draftAnchorCount<(state.mode==="path"?2:3);
  $("guidanceUndo").disabled=state.itemCount===0&&state.draftAnchorCount===0;
  $("guidanceGenerate").disabled=!repairSession||!repairGuidance?.getItems().some(item=>["point","path","closed-contour"].includes(item.type));
}
function clearGuidanceModeUI(){
  for(const id of ["guidancePoint","guidancePath","guidanceContour"]){
    const button=$(id);button.classList.remove("is-active");button.setAttribute("aria-pressed","false");
  }
}
function setGuidanceMode(mode){
  if(!imported||!repairGuidance||!viewerTools){setStatus("A kézi jelöléshez betöltött modell és WebGL nézet szükséges.",true);return;}
  if(viewerTools.getState().mode===mode)mode="none";
  viewerTools.setVisible(true);if(activeMesh!==imported.mesh)showMesh(imported.mesh,{keepView:true});viewerTools.setMode(mode);
  for(const [id,value] of [["guidancePoint","point"],["guidancePath","path"],["guidanceContour","closed-contour"]]){
    const button=$(id);button.classList.toggle("is-active",value===mode);button.setAttribute("aria-pressed",String(value===mode));
  }
  setStatus(mode==="none"?"Kézi jelölés kikapcsolva.":"Kézi jelölési mód: "+({point:"pont",path:"vonal","closed-contour":"zárt kontúr"}[mode])+". Kattints a lyuk peremére (a közeli peremhez igazítjuk). Húzással forgathatsz, kétujjas mozdulattal pásztázhatsz és nagyíthatsz; a gomb újbóli megnyomása kilép.");
}
function fmt(n){return Number(n).toLocaleString("hu-HU");}
function resetResults(){
   assemblySelectorView?.destroy();assemblySelectorView=null;assemblyHighlightIds=[];assemblyHost.hidden=true;assemblyHost.replaceChildren();
   setImportProgress(null);
  imported=null;repaired=null;lastChecks=[];repairSession=null;repairPreview=null;repairGuidance=null;currentPatternAnalysis=null;
  viewerTools?.setMode("none");viewerTools?.setVisible(false);setGuidanceButtonsEnabled(false);renderGuidanceStatus(null);
  $("diagnosticHelp").disabled=true;$("knowledgeSave").disabled=true;$("knowledgeSuggestions").textContent="Tölts be egy modellt a hasonló, korábban ellenőrzött javítási receptek kereséséhez.";$("knowledgeStatus").textContent="A tudásbázis még nem aktív.";
  const candidatePanel=$("candidatePanel");if(candidatePanel)candidatePanel.hidden=true;
   const qaePanel=$("meshQualityAssessmentPanel");if(qaePanel){qaePanel.hidden=true;qaePanel.replaceChildren();}
  for(const id of ["fileName","fileFormat","vertexCount","triangleCount","bounds","materials"])$(id).textContent="—";
  $("formatChip").textContent="Nincs fájl";$("previewMeta").textContent="—";$("warnings").hidden=true;$("warnings").replaceChildren();
  $("diagnosticSummary").textContent="Még nem futott";
  const list=$("diagnosticList");list.replaceChildren();const li=document.createElement("li");li.className="iw-placeholder";li.textContent="Tölts be egy modellt, majd indítsd el az ellenőrzést.";list.append(li);
  $("runDiagnostics").disabled=true;$("repairMesh").disabled=true;$("repairMesh").textContent="Javítási lehetőségek keresése";$("repairMesh").className="iw-button iw-repair-action";
  $("exportStl").disabled=true;const advanced=$("openExportManagerBtn");if(advanced)advanced.disabled=true;showEmptyPreview();
}
function showMetadata(result){
  const m=result.mesh;$("fileName").textContent=m.sourceName;$("fileFormat").textContent=m.format.toUpperCase();$("formatChip").textContent=m.format.toUpperCase();
  $("vertexCount").textContent=fmt(m.vertexCount);$("triangleCount").textContent=fmt(m.triangleCount);$("bounds").textContent=m.bounds.size.map(v=>v.toFixed(2)).join(" × ")+" "+({micron:"µm",centimeter:"cm",inch:"in",foot:"ft",meter:"m"}[m.unit]||"mm");
  $("materials").textContent=m.materials.length?fmt(m.materials.length):"Nincs beágyazott anyagadat";$("previewMeta").textContent=fmt(m.triangleCount)+" háromszög";
  // A részleges vagy veszteséges import adatvesztését külön is kiírjuk:
  // a sikeres geometriai helyreállítás nem jelent veszteségmentes importot.
  const warnings=[...result.warnings];
  const recovery=m.recovery;
  if(recovery&&!recovery.lossless){
    const lostLabels={objectHierarchy:"objektumhierarchia",buildTransforms:"build-transzformációk",materials:"anyagok és színek",textures:"textúrák",slicerPaint:"szeletelő-festés"};
    const lost=Object.entries(lostLabels).filter(([key])=>recovery.lost?.[key]).map(([,label])=>label);
    const details=[];
    if(recovery.declaredObjectCount>recovery.recoveredObjectCount)details.push(recovery.recoveredObjectCount+"/"+recovery.declaredObjectCount+" objektum olvasható be");
    if(recovery.skippedVertices||recovery.skippedTriangles)details.push(recovery.skippedVertices+" csúcs és "+recovery.skippedTriangles+" háromszög kimaradt");
    if(lost.length)details.push("elveszett adatok: "+lost.join(", "));
    if(recovery.lost?.unsupportedResources?.length)details.push("nem támogatott erőforrások: "+recovery.lost.unsupportedResources.join(", "));
    if(details.length)warnings.unshift("Nem veszteségmentes import ("+recovery.mode+"): "+details.join("; ")+".");
  }
  const host=$("warnings");host.hidden=!warnings.length;host.replaceChildren();
  if(warnings.length){const ul=document.createElement("ul");for(const w of warnings){const li=document.createElement("li");li.textContent=w;ul.append(li);}host.append(ul);}
}
function renderChecks(checks,summary){
  lastChecks=checks.slice();$("diagnosticHelp").disabled=false;
  const list=$("diagnosticList");list.replaceChildren();let pass=0,warn=0,fail=0,data=0;
  for(const item of checks){if(item.status==="pass")pass++;else if(item.status==="warn")warn++;else if(item.status==="data")data++;else fail++;
    const li=document.createElement("li");li.className=item.status;const strong=document.createElement("strong");strong.textContent=(item.status==="data"?"● ":item.status==="pass"?"✓ ":item.status==="warn"?"⚠ ":"✕ ")+item.name;
    const detail=document.createElement("span");detail.textContent=item.detail||"";li.append(strong,detail);
    if(item.status==="fail"){const help=document.createElement("button");help.type="button";help.className="iw-check-help";help.textContent="További információk";help.addEventListener("click",()=>openDiagnosticHelpCenter({title:item.name,checks:lastChecks,selected:item}));li.append(help);}
    list.append(li);}
  $("diagnosticSummary").textContent=summary||`${pass} sikeres · ${data} adat · ${warn} figyelmeztetés · ${fail} hiba`;
}
async function loadFile(file,companionFiles=[]){
  if(!file||busy)return;
  resetResults();busy=true;importController=new AbortController();$("modelFile").disabled=true;setStatus("Háttérszálas fájlbeolvasás előkészítése…");setImportProgress(0,"Fájl ellenőrzése",file.name);
  try{
    const result=await importMeshInWorker(file,{tolerant:true,companionFiles},{signal:importController.signal,onProgress:progress=>{setImportProgress(progress.progress,progress.stage,progress.detail);setStatus(progress.stage+" ("+progress.progress+"%)"+(progress.detail?" · "+progress.detail:""));}});imported=result;
    const assemblyResult=await inspectImportedAssembly(file,result);
    imported.assembly=assemblyResult.assembly;
    assemblySelectorView=mountAssemblySelector(assemblyHost,{assembly:assemblyResult.assembly,router:assemblyRouter,
      onSelectionChange:({ids})=>{assemblyHighlightIds=ids;updateAssemblyHighlight();},
      onExport:async({assembly,components,slicerTarget})=>{
        const result=await exportAssemblyTo3MF(assembly,components.map(item=>item.id),{download:true,slicerTarget:slicerTarget||"bambu"});
        const paint=result.slicerPaint&&result.slicerPaint.target!=="generic"
          ? " · szeletelő-festés: "+result.slicerPaint.target+" ("+result.slicerPaint.paintedTriangles+" festett háromszög)" : "";
        setStatus("3MF export kész: "+result.objectCount+" objektum · "+result.triangleCount.toLocaleString("hu-HU")+" háromszög"+paint+".");
        if(result.warnings?.length)setStatus(result.warnings.join(" "));
      }});
    assemblyHost.hidden=false;
    repairGuidance=await RepairGuidance.create(result.mesh);viewerTools?.setVisible(true);showMesh(result.mesh);showMetadata(result);
    setGuidanceButtonsEnabled(!!viewerTools);renderGuidanceStatus(viewerTools?.getState());
    $("runDiagnostics").disabled=false;$("repairMesh").disabled=true;setImportProgress(100,"Import kész",file.name);setStatus((result.mesh.partial?"Részleges helyreállítás":"Sikeres import")+": "+file.name+" · indítsd el az ellenőrzést.",!!result.mesh.partial);
  }catch(error){resetResults();$("formatChip").textContent=error?.name==="AbortError"?"Megszakítva":"Hibás fájl";setStatus(error.message||"A fájl beolvasása nem sikerült.",true);}
  finally{busy=false;setImportProgress(null);$("modelFile").disabled=false;}
}
function qaeNote(host,text){
  host.replaceChildren();
  const note=document.createElement("p");note.className="iw-muted";note.textContent=text;host.append(note);
  host.hidden=false;
}
async function runDiagnostics(){
  if(!imported||busy)return;
  repaired=null;repairSession=null;repairPreview=null;viewerTools?.setVisible(true);$("candidatePanel").hidden=true;$("meshQualityAssessmentPanel").hidden=true;$("meshQualityAssessmentPanel").replaceChildren();$("repairMesh").disabled=false;$("repairMesh").textContent="Javítási lehetőségek keresése";$("repairMesh").className="iw-button iw-repair-action";$("exportStl").disabled=true;$("openExportManagerBtn").disabled=true;
  const checks=inspectStudioMesh(imported.mesh);showMesh(imported.mesh);renderChecks(checks,"Eredeti háló ellenőrzése kész");
  const qaePanel=$("meshQualityAssessmentPanel");
  if(qaePanel){
    const token=++qaeToken;
    qaeNote(qaePanel,"A részletes QAE vizsgálat háttérszálon fut…");
    setStatus("Az alapdiagnosztika lefutott; a háló nem módosult. A részletes QAE a háttérben dolgozik, a javaslatokat közben is kérheted a Javítási lehetőségek keresése gombbal.");
    try{
      const baseline=await assessMeshRepairRunInWorker({sourceMesh:imported.mesh,candidateMesh:imported.mesh,options:{subjectId:imported.mesh.sourceName||null,sourceFormat:imported.mesh.format||null}});
      if(token!==qaeToken)return;
      renderMeshQualityDiagnosticPanel(qaePanel,baseline);
      qaePanel.hidden=false;
      setStatus("Ellenőrzés kész. Az alapdiagnosztika és a részletes QAE lefutott; a háló nem módosult. A javítási javaslatokhoz használd a Javítási lehetőségek keresése gombot.");
    }catch(error){
      if(token!==qaeToken)return;
      qaeNote(qaePanel,"A részletes QAE vizsgálat nem fejeződött be; az eredmény nem teljes, ezért pozitív minősítés nem adható. "+(error.message||String(error)));
    }
    return;
  }
  setStatus("Ellenőrzés kész. Az alapdiagnosztika lefutott; a háló nem módosult. A javítási javaslatokhoz használd a Javítási lehetőségek keresése gombot.");
}

async function initializeKnowledgeBase(){
  try{
    knowledgeBase=new VerifiedRepairKnowledgeBase({store:createIndexedDBRepairRecipeStore()});
    await knowledgeBase.listRecipes();
    knowledgePersistence="indexeddb";
    $("knowledgeStatus").textContent="A helyi, tartós tudásbázis készen áll.";
  }catch(error){
    knowledgeBase=new VerifiedRepairKnowledgeBase({store:createMemoryRepairRecipeStore()});
    knowledgePersistence="memory";
    $("knowledgeStatus").textContent="A tartós böngészőtár nem érhető el; a receptek csak ebben a munkamenetben maradnak meg.";
  }
  if(imported)await refreshKnowledgeSuggestions();
}
async function refreshKnowledgeSuggestions(){
  if(!knowledgeBase||!imported)return;
  try{
    currentPatternAnalysis=currentPatternAnalysis||analyzeMeshPatterns(imported.mesh);
    const suggestions=await knowledgeBase.findSimilarRecipes(currentPatternAnalysis,{limit:5,minScore:.55});
    const host=$("knowledgeSuggestions");host.replaceChildren();
    if(!suggestions.length){
      host.textContent="Nincs még ehhez hasonló, ellenőrzött javítási recept a tudásbázisban.";
      return;
    }
    const list=document.createElement("ol");
    for(const item of suggestions){
      const li=document.createElement("li");
      li.textContent=candidateStrategyLabel(item.recipe.strategyId)+" · leíróhasonlóság: "+Math.round(item.score*100)+"%";
      list.append(li);
    }
    host.append(list);
    const note=document.createElement("small");note.textContent="A hasonlósági érték nem javítási siker-valószínűség. Ezek kizárólag ajánlások; semmit nem alkalmazunk automatikusan.";
    host.append(note);
  }catch(error){$("knowledgeSuggestions").textContent="A receptkeresés nem sikerült: "+(error.message||String(error));}
}
async function saveVerifiedRecipe(){
  if(!knowledgeBase||!repairSession||!repairPreview)return;
  const candidate=repairPreview.getActiveCandidate();
  if(!candidate||!["verified","applied"].includes(candidate.status)){
    $("knowledgeStatus").textContent="Mentés blokkolva: csak függetlenül ellenőrzött javítás menthető.";
    return;
  }
  $("knowledgeSave").disabled=true;
  try{
    const analysis=currentPatternAnalysis||analyzeMeshPatterns(imported.mesh);
    const recipe=await knowledgeBase.learnFromVerifiedCandidate({
      session:repairSession,candidateId:candidate.id,analysis,sourceFormat:imported.mesh.format||"unknown"
    });
    $("knowledgeStatus").textContent="Ellenőrzött recept mentve: "+recipe.id+" · "+(knowledgePersistence==="indexeddb"?"tartós helyi tárolás":"csak aktuális munkamenet");
    await refreshKnowledgeSuggestions();
  }catch(error){
    $("knowledgeStatus").textContent="A recept mentése nem sikerült: "+(error.message||String(error));
    $("knowledgeSave").disabled=false;
  }
}

async function generateGuidedRepairUI(){
  if(!repairSession||!repairGuidance||busy)return;
  busy=true;$("guidanceGenerate").disabled=true;
  try{
    const result=await generateGuidedBoundaryCandidate({session:repairSession,guidance:repairGuidance});
    const candidates=repairSession.getCandidates().filter(item=>["proposed","previewed","selected"].includes(item.status));
    repairPreview=new RepairPreviewController(repairSession,candidates);
    renderCandidateState(repairPreview.show(candidates.length-1));
    $("candidateStatus").textContent="Az irányított javítás külön jelöltként elkészült. Válaszd ki, majd futtasd a független ellenőrzést.";
    setStatus("Irányított javítás ("+result.guidanceType+"): "+result.candidateCount+" triangulációs változat készült. Az eredeti modell változatlan.");
  }catch(error){
    setStatus("Az irányított javítás nem készült el: "+(error.message||String(error)),true);
    $("guidanceStatus").textContent=error.message||String(error);
  }finally{
    busy=false;
    $("guidanceGenerate").disabled=!repairSession||!repairGuidance?.getItems().some(item=>["point","path","closed-contour"].includes(item.type));
  }
}
function candidateStrategyLabel(strategyId){
  return ({
    "guided.boundary.contour-cap.v1":"Kézi útmutatás alapján – síkbeli határ lezárása",
    "legacy.conservative.cleanup-only.v1":"Biztonságos tisztítás",
    "legacy.conservative.planar-cap.v1":"Tisztítás és síkbeli lezárás"
  })[strategyId]||strategyId;
}
async function renderRepairStrategyAssessment(){
  const host=$("repairStrategyAssessment");
  if(!host)return;
  host.replaceChildren();
  if(!repairSession||!imported)return;
  const token=++qaeToken;
  try{
    const candidates=repairSession.getCandidates().filter(item=>!["rejected","failed"].includes(item.status));
    if(!candidates.length){host.textContent="Még nincs összehasonlítható javítási jelölt.";return;}
    host.textContent="A stratégiák minőségi összehasonlítása háttérszálon készül…";
    const assessed=[];
    for(const candidate of candidates){
      const assessment=await assessMeshRepairRunInWorker({sourceMesh:imported.mesh,candidateMesh:candidate.getMesh()});
      if(token!==qaeToken)return;
      assessed.push({candidateId:candidate.id,strategyId:candidate.strategyId,label:candidateStrategyLabel(candidate.strategyId),
        assessment:assessment.after,verificationStatus:candidate.getVerification()?.status??"not-provided",candidateStatus:candidate.status,
        comparison:assessment.comparison});
    }
    const baseline=(await assessMeshRepairRunInWorker({sourceMesh:imported.mesh,candidateMesh:imported.mesh})).before;
    if(token!==qaeToken)return;
    host.replaceChildren();
    const result=compareRepairStrategies({baseline,candidates:assessed});
    const ranked=new Map(result.rankedCandidateIds.map((id,index)=>[id,index+1]));
    const heading=document.createElement("h4");heading.textContent="Javítási stratégiák minőségi összehasonlítása";host.append(heading);
    const note=document.createElement("p");note.className="iw-muted";note.textContent="A sorrend csak azonos profilú, teljes QAE-értékelésekből készül. Ajánlás, nem automatikus kiválasztás; az IMR független verifiere marad a döntő ellenőrzés.";host.append(note);
    const list=document.createElement("ol");list.className="iw-strategy-list";
    for(const item of result.candidates){
      const li=document.createElement("li"),rank=ranked.get(item.candidateId);
      const title=document.createElement("strong");title.textContent=(rank?"Ajánlott sorrend: "+rank+" · ":"")+item.label;
      const status=document.createElement("span");status.textContent="QAE: "+item.comparison.status+" · jelölt: "+item.candidateStatus+" · független ellenőrzés: "+item.verificationStatus;
      li.append(title,status);
      if(!item.eligible){const reason=document.createElement("small");reason.textContent="Nem rangsorolható: hiányos vagy profil-inkompatibilis értékelés.";li.append(reason);}
      else if(!rank){const reason=document.createElement("small");reason.textContent="Nem kerül ajánlási sorrendbe, mert a független verifier még nem adott pass eredményt.";li.append(reason);}
      list.append(li);
    }
    host.append(list);
    const limitation=document.createElement("small");limitation.textContent=result.limitations.join(" ");host.append(limitation);
  }catch(error){
    if(token!==qaeToken)return;
    host.replaceChildren();
    const message=document.createElement("p");message.className="iw-muted";message.textContent="A stratégia-összehasonlítás nem érhető el: "+(error.message||String(error));host.append(message);
  }
}
function renderCandidateState(view){
  renderRepairStrategyAssessment();
  const panel=$("candidatePanel");
  if(!view?.candidate){panel.hidden=true;viewerTools?.setVisible(true);showMesh(imported.mesh);$("candidateStatus").textContent="Nincs további javítási javaslat.";return;}
  viewerTools?.setVisible(false);viewerTools?.setMode("none");clearGuidanceModeUI();
  panel.hidden=false;
  const candidate=view.candidate,meta=view.metadata||{},ranking=meta.ranking||{};
  $("candidateCounter").textContent=(view.index+1)+" / "+view.count;
  $("candidateDescription").textContent=candidateStrategyLabel(candidate.strategyId)+(meta.triangulationVariant?" · trianguláció: "+meta.triangulationVariant:"")+" · kockázat: "+(meta.risk||"ismeretlen")+" · rangsorpont: "+(ranking.score??"—");
  $("candidateStatus").textContent="Állapot: "+candidate.status+" · a forrásmodell változatlan.";
  $("candidatePrevious").disabled=view.count<2;
  $("candidateNext").disabled=view.count<2;
  $("candidateSelect").disabled=["selected","verified","applied","failed","rejected"].includes(candidate.status);
  $("candidateVerify").disabled=candidate.status!=="selected";
  $("candidateApply").disabled=candidate.status!=="verified";
  $("candidateReject").disabled=["verified","applied","failed","rejected"].includes(candidate.status);
  showMesh(view.candidateMesh,{keepView:true});
  const delta=showRepairDeltaOverlay(view.sourceMesh,view.candidateMesh);
  if(delta)$("candidateDescription").textContent+=" · változás: −"+delta.removedTriangleCount+" / +"+delta.addedTriangleCount+" felület";
  $("knowledgeSave").disabled=!["verified","applied"].includes(candidate.status);
  const checks=view.diagnostics?.afterChecks||[];
  renderChecks(checks.map(item=>({name:item.name||item.id,status:item.status,detail:item.detail||""})),
    "Jelölt előzetes diagnosztikája · nem végleges validáció");
  $("vertexCount").textContent=fmt(view.candidateMesh.vertexCount);
  $("triangleCount").textContent=fmt(view.candidateMesh.triangleCount);
  $("previewMeta").textContent=fmt(view.candidateMesh.triangleCount)+" háromszög · jelölt előnézet";
}
async function generateRepairCandidatesUI(){
  if(!imported||busy)return;
  busy=true;$("repairMesh").disabled=true;$("repairMesh").textContent="Javaslatok készítése…";$("meshQualityAssessmentPanel").hidden=true;$("meshQualityAssessmentPanel").replaceChildren();
  $("exportStl").disabled=true;$("openExportManagerBtn").disabled=true;repaired=null;
  try{
    currentPatternAnalysis=analyzeMeshPatterns(imported.mesh);
    await refreshKnowledgeSuggestions();
    repairSession=await RepairSession.create({
      sourceMesh:imported.mesh,
      sourceMetadata:{format:imported.mesh.format||"unknown",sourceName:imported.mesh.sourceName||""},
      diagnostics:inspectStudioMesh(imported.mesh)
    });
    const result=await generateRepairCandidates({session:repairSession,maxCandidates:8});
    $("guidanceGenerate").disabled=!repairGuidance?.getItems().some(item=>["point","path","closed-contour"].includes(item.type));
    if(!result.candidates.length){
      repairPreview=null;$("candidatePanel").hidden=true;viewerTools?.setVisible(true);showMesh(imported.mesh);
      const detail=result.skipped?.map(item=>item.detail||item.reason).join(" · ")||"Nem találtam biztonságosan végrehajtható javítási változatot.";
      renderChecks([{name:"Javítási javaslatok",status:"warn",detail},
        {name:"Nem támogatott stratégiák",status:"data",detail:(result.unsupportedStrategyIds||[]).join(", ")||"Nincs."}],
        "Nincs előállítható javítási jelölt");
      setStatus(detail,true);
      return;
    }
    repairPreview=new RepairPreviewController(repairSession,result.candidates);
    renderCandidateState(repairPreview.show(0));
    $("candidateStatus").textContent="A jelöltek előnézetben láthatók. Válassz egyet, majd indítsd el a független ellenőrzést.";
    setStatus(result.candidates.length+" különböző javítási javaslat készült. Egyik sincs automatikusan alkalmazva.");
  }catch(error){
    repairSession=null;repairPreview=null;$("candidatePanel").hidden=true;viewerTools?.setVisible(true);showMesh(imported.mesh);
    renderChecks([{name:"Jelöltgenerálás",status:"fail",detail:error.message||String(error)}],"Jelöltgenerálás sikertelen");
    setStatus("Jelöltgenerálási hiba: "+(error.message||String(error)),true);
  }finally{
    busy=false;$("repairMesh").disabled=!imported;$("repairMesh").textContent="Javítási lehetőségek keresése";
  }
}
async function verifyActiveCandidate(){
  if(!repairSession||!repairPreview||busy)return;
  const candidate=repairPreview.getActiveCandidate();
  if(!candidate||candidate.status!=="selected")return;
  busy=true;$("candidateVerify").disabled=true;$("candidateStatus").textContent="Független ellenőrzés folyamatban…";
  try{
    const result=await verifyRepairCandidate({session:repairSession,candidateId:candidate.id});
    renderCandidateState(repairPreview.getState());
    $("knowledgeSave").disabled=result.status!=="pass";
    renderChecks(result.checks.map(item=>({name:item.id,status:item.status,detail:item.detail})),
      result.status==="pass"?"Független ellenőrzés sikeres":"Független ellenőrzés sikertelen");
    $("candidateStatus").textContent=result.status==="pass"
      ?"A jelölt ellenőrzött. Az eredeti modell még nem változott; külön alkalmazási lépés szükséges."
      :"Az ellenőrzés nem sikerült. Ez a jelölt nem alkalmazható.";
    setStatus(result.status==="pass"?"A kiválasztott jelölt független ellenőrzése sikeres.":"A jelölt nem ment át a független ellenőrzésen.",result.status!=="pass");
  }catch(error){$("candidateStatus").textContent=error.message||String(error);setStatus("Ellenőrzési hiba: "+(error.message||String(error)),true);}
  finally{busy=false;renderCandidateState(repairPreview.getState());}
}
async function applyActiveCandidate(){
  if(!repairSession||!repairPreview||busy)return;
  const candidate=repairPreview.getActiveCandidate();
  if(!candidate||candidate.status!=="verified")return;
  busy=true;$("candidateApply").disabled=true;
  try{
    ++qaeToken;
    $("meshQualityAssessmentPanel").hidden=false;
    qaeNote($("meshQualityAssessmentPanel"),"A javítás utáni QAE értékelés háttérszálon fut…");
    const applied=await applyCandidateWithAssessment({session:repairSession,candidateId:candidate.id,assess:assessMeshRepairRunInWorker});
    repaired=applied.mesh;
    if(applied.assessment){
      renderMeshQualityDiagnosticPanel($("meshQualityAssessmentPanel"),applied.assessment);
    }else{
      $("meshQualityAssessmentPanel").textContent="A javítás sikeresen alkalmazva, de a QAE utóértékelés nem futott le: "+(applied.assessmentError||"ismeretlen diagnosztikai hiba");
    }
    $("meshQualityAssessmentPanel").hidden=false;
    showMesh(repaired);
    const verification=candidate.getVerification();
    renderChecks((verification?.checks||[]).map(item=>({name:item.id,status:item.status,detail:item.detail})).concat([
      {name:"Javítás alkalmazása",status:"pass",detail:"A külön munkapéldány létrejött; az eredeti forrásmodell változatlan maradt."}
    ]),"Javítás ellenőrizve és alkalmazva");
    $("candidateStatus").textContent="Alkalmazva külön munkapéldányra. A forrásmodell változatlan.";
    $("previewMeta").textContent=fmt(repaired.triangleCount)+" háromszög · ellenőrzött javított munkapéldány";
    $("exportStl").disabled=!(imported.mesh.format==="stl"||imported.mesh.format==="3mf");
    $("openExportManagerBtn").disabled=false;
    setStatus("A kiválasztott javítás ellenőrzése és alkalmazása sikeres. Exportálható a javított munkapéldány.");
  }catch(error){setStatus("Alkalmazási hiba: "+(error.message||String(error)),true);}
  finally{busy=false;renderCandidateState(repairPreview.getState());}
}
$("candidatePrevious").addEventListener("click",()=>{if(repairPreview)renderCandidateState(repairPreview.previous());});
$("candidateNext").addEventListener("click",()=>{if(repairPreview)renderCandidateState(repairPreview.next());});
$("candidateSelect").addEventListener("click",()=>{if(repairPreview)renderCandidateState(repairPreview.select());});
$("candidateVerify").addEventListener("click",verifyActiveCandidate);
$("candidateApply").addEventListener("click",applyActiveCandidate);
$("guidanceGenerate").addEventListener("click",generateGuidedRepairUI);
$("guidancePoint").addEventListener("click",()=>setGuidanceMode("point"));
$("guidancePath").addEventListener("click",()=>setGuidanceMode("path"));
$("guidanceContour").addEventListener("click",()=>setGuidanceMode("closed-contour"));
$("guidanceFinish").addEventListener("click",()=>{try{viewerTools?.finish();setStatus("A kézi útmutató rögzítve.");}catch(error){setStatus(error.message||String(error),true);}});
$("guidanceUndo").addEventListener("click",()=>viewerTools?.undo());
$("guidanceClear").addEventListener("click",()=>{viewerTools?.clear();setStatus("A kézi jelölések törölve.");});
$("knowledgeSave").addEventListener("click",saveVerifiedRecipe);
$("candidateReject").addEventListener("click",()=>{
  if(!repairPreview)return;
  const state=repairPreview.reject();
  if(state.candidate)renderCandidateState(repairPreview.show(state.index));
  else{$("candidatePanel").hidden=true;viewerTools?.setVisible(true);showMesh(imported.mesh);setStatus("Minden javítási javaslat elutasítva; az eredeti modell változatlan.");}
});
$("exportStl").addEventListener("click",async()=>{
  const mesh=repaired;if(!mesh||!imported||busy)return;
  $("exportStl").disabled=true;
  const sourceName=imported.mesh.sourceName||"modell",base=sourceName.replace(/\.[^.]+$/,"");
  const use3MF=imported.mesh.format==="3mf",extension=use3MF?"3mf":"stl",filename=base+"_javított."+extension;
  try{
    if(use3MF){
      const modelData={rgbGrid:new Uint8Array(3),paletteColors:[]};
      const result=await exportSolidModelTo3MF(modelData,filename,"generic","material",{download:false,mesh});
      if(!result?.blob)throw new Error("A 3MF exportáló nem adott vissza fájlt.");
      await verifyExportReadback(result,"3mf",[mesh],{compareColors:false});
      const url=URL.createObjectURL(result.blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
    }else{
      const result=exportSolidModelToBinarySTL({},filename,{mesh,download:false});
      if(!result?.blob)throw new Error("Az STL exportáló nem adott vissza fájlt.");
      await verifyExportReadback(result,"stl",[mesh]);
      const url=URL.createObjectURL(result.blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
    }
    setStatus("A javított "+extension.toUpperCase()+" letöltése elindult.");
  }catch(error){setStatus("Export hiba: "+error.message,true);$("exportStl").disabled=false;}
});
$("cancelImport").addEventListener("click",()=>{if(importController&&!importController.signal.aborted){$("cancelImport").disabled=true;setStatus("Import megszakítása folyamatban…");importController.abort();}});
const modelFileInput=$("modelFile");
modelFileInput.addEventListener("change",()=>{
  // Másolat kell: a value törlése az élő FileList-et is kiüríti.
  const files=[...(modelFileInput.files||[])];
  modelFileInput.value="";
  openModelFiles(files);
});
function openModelFiles(files){
  if(busy)return;
  try{
    const {model:file,companions}=partitionModelFiles(files);
    if(file)void loadFile(file,companions);
  }catch(error){setStatus(error.message||String(error),true);}
}
const dz=$("dropZone");for(const event of ["dragenter","dragover"])dz.addEventListener(event,e=>{e.preventDefault();dz.style.borderColor="#f08a45";});
for(const event of ["dragleave","drop"])dz.addEventListener(event,e=>{e.preventDefault();dz.style.borderColor="";});
dz.addEventListener("drop",e=>openModelFiles([...(e.dataTransfer.files||[])]));
$("runDiagnostics").addEventListener("click",runDiagnostics);
$("repairMesh").addEventListener("click",generateRepairCandidatesUI);
$("diagnosticHelp").addEventListener("click",()=>openDiagnosticHelpCenter({title:"Modell importálása és javítása",checks:lastChecks,context:"3D STL Stúdió – Modell importálása és javítása"}));
resetResults();
void initializeKnowledgeBase();
registerThreeGltfExporters();
mountExportManagerDialog();
const importedExportUI=new ExportManagerUI({}, {genericOnly:true,getAsset:()=>{if(!repaired)throw new Error("A közös exporthoz előbb sikeresen javítsd és ellenőrizd a hálót.");return createAssetFromImportedMesh(repaired,{name:repaired.sourceName||"Importált modell"});}});
importedExportUI.bind();
initViewer();


// MAIS editor bridge: selected assembly parts enter the existing repair workspace.
window.addEventListener("stl-generators:open-mesh-repair",event=>{
  const mesh=event.detail?.mesh;
  if(!mesh){setStatus("A kiválasztott assembly nem tartalmaz átadható hálót.",true);return;}
  if(busy){setStatus("A javító munkaterület jelenleg foglalt; próbáld újra később.",true);return;}
  void (async()=>{
    resetResults();
    imported={mesh,source:null,warnings:[...(mesh.importWarnings||[])]};
    repaired=null;activeMesh=mesh;
    repairGuidance=await RepairGuidance.create(mesh);
    viewerTools?.setVisible(true);showMesh(mesh);showMetadata({mesh,warnings:imported.warnings});
    setGuidanceButtonsEnabled(!!viewerTools);
    $("runDiagnostics").disabled=false;$("repairMesh").disabled=true;
    setStatus("MAIS átadás sikeres: "+(event.detail?.componentIds?.length||1)+" kiválasztott alkatrész · indítsd el az ellenőrzést.");
    if(knowledgeBase)await refreshKnowledgeSuggestions();
  })().catch(error=>setStatus("MAIS átadási hiba: "+(error.message||String(error)),true));
});
