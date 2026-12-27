import {normalizePrinterMachineProfile,normalizeMaterialProfile} from "./manufacturingProfiles.js";
import {createManufacturingProfileStore} from "./manufacturingProfileStore.js";
import {isManufacturingPreflightFresh} from "./manufacturingPreflightGuard.js";
import {createManufacturingJob} from "./manufacturingJob.js";
import {manufacturingWorkflow} from "./manufacturingWorkflow.js";
import {parseSlicerEstimateJSON} from "./slicerEstimateAdapter.js";
import {createManufacturingJobStore} from "./manufacturingJobStore.js";

const $=id=>document.getElementById(id);
const MACHINE_KEY="stl-generators.m09.3d-machine.v1";
const MATERIAL_KEY="stl-generators.m09.3d-material.v1";
const profileStore=createManufacturingProfileStore();
const jobStore=createManufacturingJobStore();
let activeMachineProfileId=null,activeMaterialProfileId=null,machineDirty=false,materialDirty=false,latestInput=null,latestPrepared=null,slicerEstimate=null;
const status=message=>{$("mfg3dStatus").textContent=message;};
function renderJobHistory(){
 const target=$("mfg3dJobHistoryStatus");if(!target)return;
 try{const records=jobStore.list({process:"3d-print"}),latest=records[0];target.textContent=records.length?"Mentett gyártási feladatok: "+records.length+" · Legutóbbi: "+latest.job.name+" · exportok: "+latest.job.artifacts.length:"Nincs mentett gyártási feladat.";}catch(error){target.textContent="A gyártási előzmény nem olvasható: "+error.message;}
}

function profileId(prefix,name){const slug=String(name||"profile").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"profile";return prefix+"-"+slug+"-"+Date.now().toString(36);}
function invalidatePreflight(message="A beállítás megváltozott. Futtasd újra a 3D gyártási előellenőrzést."){
 latestInput=null;latestPrepared=null;$("mfg3dExportBtn").disabled=true;status(message);
}
function readMachineProfile(id=activeMachineProfileId||"3d-machine-default"){
 return normalizePrinterMachineProfile({id,version:"1.0",type:"3d-printer",name:$("mfg3dMachineName").value,
  buildVolumeMm:{x:+$("mfg3dBuildX").value,y:+$("mfg3dBuildY").value,z:+$("mfg3dBuildZ").value},
  nozzleDiameterMm:+$("mfg3dNozzle").value,layerHeightMm:{min:+$("mfg3dLayerMin").value,max:+$("mfg3dLayerMax").value},
  maxVolumetricFlowMm3PerSec:+$("mfg3dFlow").value,requireClosedSolids:true});
}
function readMaterialProfile(id=activeMaterialProfileId||"3d-material-default"){
 return normalizeMaterialProfile({id,version:"1.0",type:"filament",name:$("mfg3dMaterialName").value,
  filamentDiameterMm:+$("mfg3dFilamentDiameter").value,densityGPerCm3:+$("mfg3dDensity").value});
}
function readProfiles(){
 if(!activeMachineProfileId||!activeMaterialProfileId)throw new Error("A 3D előellenőrzéshez mentsd el és aktiváld a nyomtató- és filamentprofilt.");
 if(machineDirty||materialDirty)throw new Error("A profilmezők módosultak. Mentsd a profilokat az előellenőrzés előtt.");
 return {machine:readMachineProfile(),material:readMaterialProfile()};
}
function fillMachine(profile){
 if(!profile)return;
 activeMachineProfileId=profile.id;$("mfg3dMachineName").value=profile.name;
 $("mfg3dBuildX").value=profile.buildVolumeMm.x;$("mfg3dBuildY").value=profile.buildVolumeMm.y;$("mfg3dBuildZ").value=profile.buildVolumeMm.z;
 $("mfg3dNozzle").value=profile.nozzleDiameterMm;$("mfg3dLayerMin").value=profile.layerHeightMm.min;$("mfg3dLayerMax").value=profile.layerHeightMm.max;
 $("mfg3dFlow").value=profile.maxVolumetricFlowMm3PerSec??12;
}
function fillMaterial(profile){
 if(!profile)return;
 activeMaterialProfileId=profile.id;$("mfg3dMaterialName").value=profile.name;
 $("mfg3dFilamentDiameter").value=profile.filamentDiameterMm;$("mfg3dDensity").value=profile.densityGPerCm3??1.24;
}
function renderProfileSelects(){
 const machineSelect=$("mfg3dMachineProfileSelect"),materialSelect=$("mfg3dMaterialProfileSelect");
 const machines=profileStore.listMachineProfiles("3d-printer"),materials=profileStore.listMaterialProfiles("filament");
 machineSelect.replaceChildren(...(machines.length?machines.map(p=>new Option(p.name,p.id)):[new Option("Nincs mentett nyomtatóprofil","")]));
 materialSelect.replaceChildren(...(materials.length?materials.map(p=>new Option(p.name,p.id)):[new Option("Nincs mentett filamentprofil","")]));
 machineSelect.value=activeMachineProfileId||"";materialSelect.value=activeMaterialProfileId||"";
 $("mfg3dDeleteMachineProfileBtn").disabled=!activeMachineProfileId;$("mfg3dDeleteMaterialProfileBtn").disabled=!activeMaterialProfileId;
}
function loadProfiles(){
 try{
  if(!profileStore.listMachineProfiles("3d-printer").length){const legacy=JSON.parse(localStorage.getItem(MACHINE_KEY)||"null");if(legacy)profileStore.saveMachineProfile(legacy);}
  if(!profileStore.listMaterialProfiles("filament").length){const legacy=JSON.parse(localStorage.getItem(MATERIAL_KEY)||"null");if(legacy)profileStore.saveMaterialProfile(legacy);}
  const machine=profileStore.getActiveMachineProfile("3d-printer")||profileStore.listMachineProfiles("3d-printer")[0];
  const material=profileStore.getActiveMaterialProfile("filament")||profileStore.listMaterialProfiles("filament")[0];
  if(machine){profileStore.setActiveMachineProfile(machine.id);fillMachine(machine);}
  if(material){profileStore.setActiveMaterialProfile(material.id);fillMaterial(material);}
  machineDirty=false;materialDirty=false;
  renderProfileSelects();
 }catch(error){status("A mentett profil nem olvasható: "+error.message);}
}
async function hashScene(scene){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(scene)));
 return Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("");
}
async function buildInput(){
 const api=window.parametric3DStudio;if(!api)throw new Error("A Parametrikus 3D Studio még nem áll készen.");
 const scene=JSON.parse(JSON.stringify(api.getScene())),asset=api.getAsset();
 if(!asset.meshes?.length)throw new Error("Nincs exportálható, látható 3D objektum a jelenetben.");
 const layerHeightMm=+$("mfg3dLayerHeight").value,{machine,material}=readProfiles();
 const sourceId=String(scene.id||scene.name||"parametric-scene"),sourceHash=await hashScene(scene);
 const operations=asset.meshes.map((mesh,index)=>({id:"3d-op-"+(index+1),type:"3d-print",objectIds:[mesh.id],settings:{layerHeightMm},order:index}));
 const job=createManufacturingJob({id:"3d-job-"+Date.now(),name:scene.name||"3D gyártási feladat",process:"3d-print",
  source:{type:"parametric-scene",id:sourceId,version:scene.schemaVersion,hash:sourceHash},
  machineProfile:{id:machine.id,version:machine.version},materialProfile:{id:material.id,version:material.version},operations});
 return {job,machineProfile:machine,materialProfile:material,payload:{asset,sourceId,sourceHash,layerHeightMm,slicerEstimate}};
}
async function preflightStillFresh(input=latestInput){
 if(!input)return false;
 try{
  const currentScene=window.parametric3DStudio?.getScene(),{machine,material}=readProfiles();
  return await isManufacturingPreflightFresh({source:currentScene,expectedSourceHash:input.payload.sourceHash,hashSource:hashScene,
   machineProfile:machine,materialProfile:material,expectedMachineProfile:input.machineProfile,expectedMaterialProfile:input.materialProfile});
 }catch{return false;}
}
function renderIssues(prepared){
 const list=$("mfg3dIssues");list.replaceChildren();const items=[...(prepared.validation?.errors||[]),...(prepared.validation?.warnings||[])];
 for(const item of items){const li=document.createElement("li");li.textContent=(item.severity==="warning"?"Figyelmeztetés: ":"Hiba: ")+item.message;list.append(li);}
 if(!items.length){const li=document.createElement("li");li.textContent="Nem találtam előellenőrzési hibát.";list.append(li);}
}
function renderEstimate(estimate){
 const el=$("mfg3dEstimate");if(!estimate){el.textContent="Nincs becslés.";return;}
 const mass=estimate.estimatedMaterialMassG==null?"nem számítható":estimate.estimatedMaterialMassG+" g";
 const length=estimate.estimatedFilamentLengthMm==null?"nem számítható":estimate.estimatedFilamentLengthMm+" mm";
 const seconds=estimate.estimatedTimeSeconds??estimate.estimatedTimeLowerBoundSeconds;
 const time=seconds==null?"nem számítható":Math.floor(seconds/60)+" perc "+seconds%60+" mp";
 const timeLabel=estimate.estimatedTimeSeconds!=null?"Szeletelői becslés":"Elméleti idő-alsókorlát";
 const source=estimate.slicerEstimate?" · forrás: "+estimate.slicerEstimate.source:" · geometriai modell";
 el.textContent=(estimate.slicerEstimate?"Szeletelői becslés":"Geometriai becslés")+source+" · térfogat: "+estimate.solidVolumeMm3+" mm³ · filament: "+length+" · tömeg: "+mass+" · "+timeLabel+": "+time+".";

}
$("mfg3dSaveProfilesBtn").addEventListener("click",()=>{
 try{const machine=readMachineProfile(),material=readMaterialProfile();profileStore.saveMachineProfile(machine);profileStore.saveMaterialProfile(material);machineDirty=false;materialDirty=false;
  activeMachineProfileId=machine.id;activeMaterialProfileId=material.id;machineDirty=false;materialDirty=false;renderProfileSelects();invalidatePreflight("A nyomtató- és filamentprofil mentve a profilkönyvtárba.");
 }catch(error){status("Profilhiba: "+error.message);}
});
$("mfg3dNewMachineProfileBtn").addEventListener("click",()=>{
 try{const machine=readMachineProfile(profileId("3d-machine",$("mfg3dMachineName").value));profileStore.saveMachineProfile(machine);
  fillMachine(machine);machineDirty=false;renderProfileSelects();invalidatePreflight("Új nyomtatóprofil létrehozva és aktiválva.");
 }catch(error){status("Nyomtatóprofil-hiba: "+error.message);}
});
$("mfg3dNewMaterialProfileBtn").addEventListener("click",()=>{
 try{const material=readMaterialProfile(profileId("filament",$("mfg3dMaterialName").value));profileStore.saveMaterialProfile(material);
  fillMaterial(material);materialDirty=false;renderProfileSelects();invalidatePreflight("Új filamentprofil létrehozva és aktiválva.");
 }catch(error){status("Filamentprofil-hiba: "+error.message);}
});
$("mfg3dMachineProfileSelect").addEventListener("change",event=>{
 if(!event.target.value)return;try{fillMachine(profileStore.setActiveMachineProfile(event.target.value));machineDirty=false;invalidatePreflight("Nyomtatóprofil váltva. Futtasd újra az előellenőrzést.");}catch(error){status(error.message);}
});
$("mfg3dMaterialProfileSelect").addEventListener("change",event=>{
 if(!event.target.value)return;try{fillMaterial(profileStore.setActiveMaterialProfile(event.target.value));materialDirty=false;invalidatePreflight("Filamentprofil váltva. Futtasd újra az előellenőrzést.");}catch(error){status(error.message);}
});
$("mfg3dDeleteMachineProfileBtn").addEventListener("click",()=>{
 if(!activeMachineProfileId||!window.confirm("Törlöd az aktív nyomtatóprofilt?"))return;
 profileStore.deleteMachineProfile(activeMachineProfileId);const next=profileStore.getActiveMachineProfile("3d-printer");if(next)fillMachine(next);else activeMachineProfileId=null;
 renderProfileSelects();invalidatePreflight("Nyomtatóprofil törölve.");
});
$("mfg3dDeleteMaterialProfileBtn").addEventListener("click",()=>{
 if(!activeMaterialProfileId||!window.confirm("Törlöd az aktív filamentprofilt?"))return;
 profileStore.deleteMaterialProfile(activeMaterialProfileId);const next=profileStore.getActiveMaterialProfile("filament");if(next)fillMaterial(next);else activeMaterialProfileId=null;
 renderProfileSelects();invalidatePreflight("Filamentprofil törölve.");
});
$("mfg3dPreflightBtn").addEventListener("click",async()=>{
 const button=$("mfg3dPreflightBtn");button.disabled=true;status("3D gyártási előellenőrzés folyamatban…");
 try{latestInput=await buildInput();latestPrepared=await manufacturingWorkflow.prepare(latestInput);renderIssues(latestPrepared);renderEstimate(latestPrepared.estimate);
  if(!await preflightStillFresh(latestInput)){invalidatePreflight("A jelenet vagy a profil az előellenőrzés közben megváltozott. Indítsd újra az ellenőrzést.");return;}
  if(latestPrepared.readyForExport){jobStore.save(latestInput.job);renderJobHistory();}
  $("mfg3dExportBtn").disabled=!latestPrepared.readyForExport;
  status(latestPrepared.readyForExport?"Az előellenőrzés sikeres. Az STL/3MF export engedélyezett.":"Az előellenőrzés hibát talált. Javítsd a listázott problémákat.");
 }catch(error){latestInput=null;latestPrepared=null;$("mfg3dExportBtn").disabled=true;renderIssues({validation:{errors:[{message:error.message}],warnings:[]}});renderEstimate(null);status("Az előellenőrzés nem indítható: "+error.message);}
 finally{button.disabled=false;}
});
$("mfg3dExportBtn").addEventListener("click",async()=>{
 if(!latestInput||!latestPrepared?.readyForExport)return;const button=$("mfg3dExportBtn");button.disabled=true;
 try{
  if(!await preflightStillFresh(latestInput)){
   invalidatePreflight("A jelenet vagy a profil az előellenőrzés óta megváltozott. Futtasd újra az előellenőrzést.");return;
  }
  const result=await manufacturingWorkflow.exportArtifact(latestInput,$("mfg3dExportFormat").value);
  latestInput.job=result.job;jobStore.save(result.job);renderJobHistory();
  if(!await preflightStillFresh(latestInput)){
   invalidatePreflight("A jelenet vagy a profil export közben megváltozott. Az exportfájlt nem töltöttem le; futtasd újra az előellenőrzést.");return;
  }
  const url=URL.createObjectURL(result.blob),anchor=document.createElement("a");anchor.href=url;anchor.download=result.filename;anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);status("Export elkészült: "+result.filename+" · SHA-256: "+result.artifact.sha256);
 }catch(error){status("Exporthiba: "+error.message);if(error.preflight){latestPrepared=error.preflight;renderIssues(latestPrepared);}}
 finally{button.disabled=!latestPrepared?.readyForExport;}
});
for(const id of ["mfg3dMachineName","mfg3dBuildX","mfg3dBuildY","mfg3dBuildZ","mfg3dNozzle","mfg3dLayerMin","mfg3dLayerMax","mfg3dFlow"])
 $(id).addEventListener("input",()=>{machineDirty=true;if(latestPrepared)invalidatePreflight("A nyomtatóprofil módosult. Mentsd, majd futtasd újra az előellenőrzést.");});
for(const id of ["mfg3dMaterialName","mfg3dFilamentDiameter","mfg3dDensity"])
 $(id).addEventListener("input",()=>{materialDirty=true;if(latestPrepared)invalidatePreflight("A filamentprofil módosult. Mentsd, majd futtasd újra az előellenőrzést.");});
$("mfg3dLayerHeight").addEventListener("input",()=>{if(latestPrepared)invalidatePreflight("A munkához tartozó rétegmagasság módosult. Futtasd újra az előellenőrzést.");});
$("mfg3dSlicerEstimateFile")?.addEventListener("change",async event=>{
 const file=event.target.files?.[0],target=$("mfg3dSlicerEstimateStatus");
 if(!file){slicerEstimate=null;if(target)target.textContent="Nincs importált slicer becslés.";invalidatePreflight("A slicer becslés törölve; a geometriai alsókorlát marad.");return;}
 try{slicerEstimate=parseSlicerEstimateJSON(await file.text());if(target)target.textContent="Betöltve: "+slicerEstimate.source+" · "+slicerEstimate.timeSeconds+" mp; forrás hash ellenőrzése az előellenőrzéskor történik.";invalidatePreflight("A slicer becslés megváltozott. Futtasd újra az előellenőrzést.");}
 catch(error){slicerEstimate=null;if(target)target.textContent="Slicer import hiba: "+error.message;invalidatePreflight("A slicer becslés nem érvényes.");}
});


const openPanelButton=$("mfg3dOpenPanelBtn");
openPanelButton?.addEventListener("click",()=>{
 const panel=$("parametricManufacturingPanel"),inspector=$("inspectorPanel");
 if(!panel)return;
 inspector?.classList.add("mobile-open");
 panel.scrollIntoView({behavior:"smooth",block:"start"});
 panel.classList.remove("is-targeted");void panel.offsetWidth;panel.classList.add("is-targeted");
});

loadProfiles();
