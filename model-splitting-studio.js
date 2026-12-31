import { ThreeViewport } from "./js/threeViewport.js";
import { createAssetFromImportedMesh } from "./js/genericAssetAdapters.js";
import { importMeshInWorker } from "./js/meshImportWorkerClient.js";
import { createGenericAsset } from "./js/genericAssetCore.js";
import { ModelSplittingController } from "./model-splitting-studio/core/ModelSplittingController.js";
import { planJoint, calibrateFit, extractSplitPlanParts, assessPartManufacturability, createExplodedTransforms, createAssemblyAsset } from "./model-splitting-studio/core/modelSplittingCore.js";
import { exportGenericAssetToSTL } from "./js/stlGenericExporter.js";
import { exportGenericAssetTo3MF } from "./js/threeMFGenericExporter.js";
import { validateThreeMFBlob } from "./js/threeMFValidator.js";

const $=id=>document.getElementById(id);
const viewer=new ThreeViewport($("viewer"));
let asset=null,controller=null,cutResult=null,jointPlan=null,sourceName="modell",selectedMode=new URLSearchParams(location.search).get("mode")==="color"?"color":"geometry";
function importModelInBackground(file){
 return importMeshInWorker(file,{}, {onProgress:message=>status("Háttérimport · "+message.stage+(message.detail?" · "+message.detail:""),"ms-progress")});
}
function status(message,kind=""){ $("status").textContent=message;$("status").className="ms-status "+kind; }
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
let partCache=null;
/** A jelenlegi régiók alkatrészei; színmódban zárt, belső felületekkel lehatárolt testek. */
function currentParts(){
 const partition={strategy:$("partitionStrategy").value,inlayDepthMm:Number($("inlayDepth").value)};
 const key=[controller.mode,controller.activeMesh.id,controller.regions.length,partition.strategy,partition.inlayDepthMm].join("|");
 if(partCache?.regions===controller.regions&&partCache.key===key)return partCache.parts;
 const parts=extractSplitPlanParts(asset,{assetId:asset.id,sourceRevision:controller.revision,mode:controller.mode,partition,meshes:[{meshId:controller.activeMesh.id,regions:controller.regions}]});
 partCache={regions:controller.regions,key,parts};return parts;
}
function partitionNote(parts){
 const info=parts.find(p=>p.manufacturing?.partition)?.manufacturing.partition;if(!info)return "";
 return " A színhatárok "+(info.strategy==="cut"?"átmenő belső felülettel":$("inlayDepth").value+" mm mélységű betétként")+" lezárva."+(info.warnings.length?" "+info.warnings.join(" "):"");
}
/** A 3MF exporthoz választott szeletelő-festési cél. */
function selectedSlicerTarget(){return $("slicerTarget")?.value||"bambu";}
function active(){return !!controller;}
function setEnabled(){for(const id of ["suggest","cutModel","assess","clearSelection","exportAllStl","exportAll3mf","exportAssembly3mf"])$(id).disabled=!active();$("makeRegion").disabled=!active()||!controller.selection.length;$("exportAllStl").disabled=!active()||(!cutResult&&!controller.regions.length);$("exportAll3mf").disabled=!active()||(!cutResult&&!controller.regions.length);$("exportAssembly3mf").disabled=$("exportAll3mf").disabled;$("undo").disabled=!controller?.history.length;$("redo").disabled=!controller?.future.length;}
function refresh(){
 if(!controller)return;const mesh=controller.activeMesh;
 $("modelInfo").textContent=asset.name+" · "+mesh.positions.length/3+" csúcs · "+mesh.indices.length/3+" háromszög";
 renderRegions();setEnabled();
}
function renderRegions(){
 const root=$("regions");root.replaceChildren();
 if(!controller.regions.length){root.innerHTML='<p class="ms-muted">Nincs alkatrészjavaslat. Indíts automatikus bontást vagy jelölj ki egy régiót.</p>';return;}
 controller.regions.forEach((r,i)=>{const row=document.createElement("div");row.className="ms-region";
 const name=document.createElement("span");const dot=document.createElement("i");dot.className="ms-dot";dot.style.background=r.color||["#8b5cf6","#06b6d4","#22c55e","#f59e0b"][i%4];name.append(dot,document.createTextNode((r.number||i+1)+". "+r.label+" · "+r.faces.length+" lap"));
 const button=document.createElement("button");button.className="ms-btn";button.textContent="Kijelöl";button.addEventListener("click",()=>{controller.selection=[...r.faces];viewer.setFaceSelectionOverlay(controller.activeMesh.id,r.faces,r.color||"#8b5cf6");setEnabled();});
 row.append(name,button);root.append(row);});
}
function showPlan(){
 if(asset){$("explode").value=0;$("explodeValue").textContent="0%";viewer.updateGenericAsset(asset);}
 const regions=controller.suggest({geometry:{maxAngleDegrees:Number($("angle").value)},color:{}}).map((r,i)=>({...r,number:i+1,color:r.color||["#8b5cf6","#06b6d4","#22c55e","#f59e0b","#ef4444"][i%5]}));
 controller.regions=regions;cutResult=null;viewer.setFaceSelectionOverlay(controller.activeMesh.id,[]);refresh();status(regions.length+" bontási régió készült. A javaslatok manuálisan módosíthatók.");
}
$("modelFile").addEventListener("change",async e=>{
 const file=e.target.files?.[0];if(!file)return;status("Háttérimport előkészítése…","ms-progress");
 try{const imported=await importModelInBackground(file);asset=createAssetFromImportedMesh(imported.mesh,{name:file.name,meshId:"imported-mesh"});sourceName=file.name.replace(/\.[^.]+$/,"");
 controller=new ModelSplittingController(asset);controller.setMode(selectedMode);cutResult=null;viewer.updateGenericAsset(asset);const bounds=controller.activeMesh.bounds;if(bounds)$("cutOffset").value=((bounds.min[0]+bounds.max[0])/2).toFixed(3);refresh();
 const importedMaterialCount=imported.mesh.triangleMaterials?new Set(imported.mesh.triangleMaterials).size:(imported.mesh.materials?.length||0);
 status("Import sikeres · "+importedMaterialCount+" használt anyag/szín. "+(imported.warnings||[]).join(" ")+(viewer.webglAvailable?"":"  A WebGL nézet nem érhető el; 2D hálóelőnézet látható."),"ms-good");
 }catch(error){status("Importhiba ("+file.name+"): "+error.message,"ms-warning");}finally{e.target.value="";}
});
document.querySelectorAll("[data-mode]").forEach(button=>button.addEventListener("click",()=>{
 selectedMode=button.dataset.mode;document.querySelectorAll("[data-mode]").forEach(b=>b.classList.toggle("active",b===button));
 if(!controller){status("A kiválasztott munkamód: "+(selectedMode==="color"?"színalapú":"geometriai")+". Tölts be egy modellt.");return;}
 controller.setMode(selectedMode);if(selectedMode!=="manual")showPlan();else status("Manuális mód: kattints a felületre az intelligens ecset használatához.");
}));
$("suggest").addEventListener("click",showPlan);
$("makeRegion").addEventListener("click",()=>{try{controller.createRegionFromSelection();viewer.setFaceSelectionOverlay(controller.activeMesh.id,[]);refresh();status("A kijelölt felületekből új alkatrész készült.");}catch(e){status(e.message,"ms-warning");}});
$("clearSelection").addEventListener("click",()=>{controller.selection=[];viewer.setFaceSelectionOverlay(controller.activeMesh.id,[]);setEnabled();});
$("undo").addEventListener("click",()=>{if(controller.undo()){viewer.updateGenericAsset(asset);refresh();status("Visszavonás kész.");}});
$("redo").addEventListener("click",()=>{if(controller.redo()){viewer.updateGenericAsset(asset);refresh();status("Újra végrehajtva.");}});
for(const id of ["partitionStrategy","inlayDepth"])$(id).addEventListener("change",()=>{$("inlayDepth").disabled=$("partitionStrategy").value==="cut";if(controller&&Number($("explode").value)>0)$("explode").dispatchEvent(new Event("input"));});
let down=null;
$("viewer").addEventListener("pointerdown",e=>{down={x:e.clientX,y:e.clientY};});
$("viewer").addEventListener("pointerup",e=>{
 if(!controller||cutResult||Number($("explode").value)>0||!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5){down=null;return;}down=null;
 const hit=viewer.pickFaceFromClientPoint(e.clientX,e.clientY);if(!hit)return;
 try{const result=controller.brush([hit.faceIndex],{maxAngleDegrees:Number($("angle").value),maxGeodesicDistance:Number($("distance").value)||Infinity,materialAware:$("materialAware").checked,colorAware:controller.mode==="color"||controller.mode==="combined",operation:$("selectionOperation").value});
 viewer.setFaceSelectionOverlay(hit.meshId,result.selection);setEnabled();status("Ecsetkijelölés: "+result.selection.length+" háromszög. Megállási okok: "+JSON.stringify(result.stopReasons));
 }catch(error){status("Kijelölési hiba: "+error.message,"ms-warning");}
});
$("explode").addEventListener("input",()=>{
 if(!controller||!controller.regions.length)return;const value=Number($("explode").value);$("explodeValue").textContent=value+"%";if(value===0){viewer.updateGenericAsset(asset);return;}
 try{const parts=currentParts();controller.setExplodedProgress(value);
 const transforms=createExplodedTransforms(parts,value,{distance:24});
 const exploded=createAssemblyAsset(parts,{name:asset.name+" – exploded",translations:transforms,source:{type:"exploded-view"}});viewer.updateGenericAsset(exploded);const note=partitionNote(parts);if(note)status(parts.length+" zárt alkatrész."+note,"ms-good");
 }catch(error){status("Exploded View hiba: "+error.message,"ms-warning");}
});
$("cutModel").addEventListener("click",()=>{
 if(!controller)return;try{const axis=$("cutAxis").value,offset=Number($("cutOffset").value);cutResult=controller.cutActiveMesh({normal:axis==="x"?[1,0,0]:axis==="y"?[0,1,0]:[0,0,1],offset,...(jointPlan?{joint:jointPlan}:{})});
 const combined=createGenericAsset({name:asset.name+" – vágott modell",source:{type:"plane-cut"},unit:"mm",meshes:[...cutResult.positive.meshes,...cutResult.negative.meshes].map((m,i)=>({...m,id:"cut-"+i}))});
 viewer.updateGenericAsset(combined);$("cutWarning").textContent=cutResult.warning;setEnabled();status("A vágás és a zárófelületek elkészültek. "+(cutResult.jointGeometry?"A csap és a vakfurat geometriája is létrejött. ":"")+"Mindkét fél zárt hálóként ellenőrizve; STL/3MF exportálható.","ms-good");
 }catch(error){status("Vágási hiba: "+error.message,"ms-warning");}
});
$("exportAllStl").addEventListener("click",()=>{
 if(!controller)return;try{let parts;if(cutResult){parts=[{label:"A-fél",number:1,asset:cutResult.positive},{label:"B-fél",number:2,asset:cutResult.negative}];}else{parts=currentParts();}for(const p of parts){const quality=assessPartManufacturability(p.asset.meshes[0]);if(quality.boundaryEdgeCount||quality.nonManifoldEdgeCount||quality.degenerateFaceCount)throw Error(p.label+" nem zárt, gyártható háló; export megszakítva.");}for(const p of parts){const out=exportGenericAssetToSTL(p.asset,{filename:sourceName+"_"+p.number+".stl"});download(out.blob,out.filename);}status("Az ellenőrzött alkatrészek külön STL-fájlként letöltődnek."+partitionNote(parts),"ms-good");}catch(e){status(e.message,"ms-warning");}
});
$("exportAll3mf").addEventListener("click",async()=>{
 if(!controller)return;try{let parts;if(cutResult){parts=[{label:"A-fél",number:1,asset:cutResult.positive},{label:"B-fél",number:2,asset:cutResult.negative}];}else{parts=currentParts();}for(const p of parts){const quality=assessPartManufacturability(p.asset.meshes[0]);if(quality.boundaryEdgeCount||quality.nonManifoldEdgeCount||quality.degenerateFaceCount)throw Error(p.label+" nem zárt, gyártható háló; export megszakítva.");}const warnings=new Set();for(const p of parts){const out=await exportGenericAssetTo3MF(p.asset,{filename:sourceName+"_"+p.number+".3mf",slicerTarget:selectedSlicerTarget()});download(out.blob,out.filename);out.warnings.forEach(w=>warnings.add(w));}status("Az ellenőrzött alkatrészek külön 3MF-fájlként letöltődnek."+partitionNote(parts)+[...warnings].map(w=>" "+w).join(""),"ms-good");}catch(e){status(e.message,"ms-warning");}
});
$("exportAssembly3mf").addEventListener("click",async()=>{
 if(!controller)return;
 try{
  const parts=currentParts();
  for(const p of parts){const quality=assessPartManufacturability(p.asset.meshes[0]);if(quality.boundaryEdgeCount||quality.nonManifoldEdgeCount||quality.degenerateFaceCount)throw Error(p.label+" nem zárt, gyártható háló; export megszakítva.");}
  const out=await exportGenericAssetTo3MF(createAssemblyAsset(parts,{name:asset.name}),{filename:sourceName+"_osszeillesztett.3mf",assembly:true,slicerTarget:selectedSlicerTarget()});
  // Visszaolvasás: hibás csomagot nem adunk ki gyártásra.
  let checked="";
  if(typeof DOMParser==="function"){const summary=await validateThreeMFBlob(out.blob);checked=" A visszaolvasott csomag ellenőrizve: "+summary.objectCount+" objektum, "+summary.componentCount+" komponens, "+summary.materialCount+" szín.";}
  download(out.blob,out.filename);
  status("Az összeillesztett, többszínű 3MF letöltődik; az alkatrészek egy modellként, helyükön maradnak."+checked+partitionNote(parts)+(out.warnings.length?" "+out.warnings.join(" "):""),"ms-good");
 }catch(e){status("Összeillesztett export hiba: "+e.message,"ms-warning");}
});
$("planJoint").addEventListener("click",()=>{try{const result=planJoint($("jointType").value,{diameter:Number($("jointDiameter").value),clearance:Number($("jointClearance").value),maleCompensation:Number($("maleCompensation").value),femaleCompensation:Number($("femaleCompensation").value),depth:Number($("jointDepth").value)});jointPlan=result;$("jointResult").textContent=JSON.stringify({...result,geometryGeneration:result.type==="round_pin"?"A következő vágásnál integrált csap és vakfurat készül.":"Ez a kötéstípus jelenleg méretezési tervként érhető el; a vágási geometriába integrálása még nincs implementálva."},null,2);}catch(e){$("jointResult").textContent=e.message;}});
$("calibrate").addEventListener("click",()=>{try{const nominal=$("nominalSamples").value.split(",").map(Number),measured=$("measuredSamples").value.split(",").map(Number);if(nominal.length!==measured.length)throw Error("A névleges és mért minták száma eltér.");const samples=nominal.map((n,i)=>({nominal:n,measured:measured[i]}));$("calibrationResult").textContent=JSON.stringify(calibrateFit(samples,{printer:$("printerProfile").value,material:$("materialProfile").value}),null,2);}catch(e){$("calibrationResult").textContent=e.message;}});
$("assess").addEventListener("click",()=>{const r=controller.assess();$("assessment").innerHTML="";for(const [k,v] of Object.entries(r)){const li=document.createElement("li");li.textContent=k+": "+(typeof v==="object"?JSON.stringify(v):v);$("assessment").append(li);}});
const mode=new URLSearchParams(location.search).get("mode");if(mode==="color"){document.querySelector('[data-mode="color"]').click();}
