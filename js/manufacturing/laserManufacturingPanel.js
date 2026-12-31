import {normalizeLaserMachineProfile,normalizeMaterialProfile} from "./manufacturingProfiles.js";
import {createManufacturingProfileStore} from "./manufacturingProfileStore.js";
import {isManufacturingPreflightFresh} from "./manufacturingPreflightGuard.js";
import {createManufacturingJob} from "./manufacturingJob.js";
import {manufacturingWorkflow} from "./manufacturingWorkflow.js";
import {assessLaserProfileReadiness} from "./laserProfileReadiness.js";
import {createManufacturingJobStore} from "./manufacturingJobStore.js";

const $=id=>document.getElementById(id);
const MACHINE_KEY="stl-generators.m09.laser-machine.v1";
const MATERIAL_KEY="stl-generators.m09.laser-material.v1";
const profileStore=createManufacturingProfileStore();
const jobStore=createManufacturingJobStore();
let activeMachineProfileId=null,activeMaterialProfileId=null,machineDirty=false,materialDirty=false,latestInput=null,latestPrepared=null;
const status=message=>{$("mfgStatus").textContent=message;};
function renderJobHistory(){
 const target=$("mfgJobHistoryStatus");if(!target)return;
 try{const records=jobStore.list({process:"laser"}),latest=records[0];target.textContent=records.length?"Mentett gyártási feladatok: "+records.length+" · Legutóbbi: "+latest.job.name+" · exportok: "+latest.job.artifacts.length:"Nincs mentett gyártási feladat.";}catch(error){target.textContent="A gyártási előzmény nem olvasható: "+error.message;}
}

function profileId(prefix,name){const slug=String(name||"profile").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"profile";return prefix+"-"+slug+"-"+Date.now().toString(36);}
function invalidatePreflight(message="A beállítás megváltozott. Futtasd újra a gyártási előellenőrzést."){
 latestInput=null;latestPrepared=null;$("mfgExportBtn").disabled=true;status(message);
}
function readMachineProfile(id=activeMachineProfileId||"laser-machine-default"){
 return normalizeLaserMachineProfile({id,version:"1.0",type:"laser",name:$("mfgMachineName").value,
  workAreaMm:{width:+$("mfgWorkWidth").value,height:+$("mfgWorkHeight").value},
  maxSpeedMmPerMin:+$("mfgMaxSpeed").value,rapidSpeedMmPerMin:+$("mfgRapidSpeed").value,
  minPowerPercent:0,maxPowerPercent:+$("mfgMaxPower").value,maxPasses:100,
  supportedModes:["cut","line","fill","image"],
  postprocessor:$("mfgController").value?{id:$("mfgController").value,sMax:+$("mfgSMax").value,dynamicLaserMode:$("mfgDynamicMode").checked}:null});
}
function readMaterialProfile(id=activeMaterialProfileId||"laser-material-default"){
 return normalizeMaterialProfile({id,version:"1.0",type:"laser-material",name:$("mfgMaterialName").value,
  thicknessMm:+$("mfgMaterialThickness").value,maxPowerPercent:+$("mfgMaterialPower").value});
}
function readSafetyChecklist(){return {enclosureClosed:$("mfgSafetyEnclosure").checked,exhaustActive:$("mfgSafetyExhaust").checked,materialVerified:$("mfgSafetyMaterial").checked,fireWatchReady:$("mfgSafetyFireWatch").checked};}
function readProfiles(){
 if(!activeMachineProfileId||!activeMaterialProfileId)throw new Error("A gyártási előellenőrzéshez mentsd el és aktiváld a gép- és anyagprofilt.");
 if(machineDirty||materialDirty)throw new Error("A profilmezők módosultak. Mentsd a profilokat az előellenőrzés előtt.");
 return {machine:readMachineProfile(),material:readMaterialProfile()};
}
function fillMachine(profile){
 if(!profile)return;
 activeMachineProfileId=profile.id;$("mfgMachineName").value=profile.name;$("mfgWorkWidth").value=profile.workAreaMm.width;
 $("mfgWorkHeight").value=profile.workAreaMm.height;$("mfgMaxSpeed").value=profile.maxSpeedMmPerMin;
 $("mfgRapidSpeed").value=profile.rapidSpeedMmPerMin;$("mfgMaxPower").value=profile.maxPowerPercent;
 $("mfgController").value=profile.postprocessor?.id||"";$("mfgSMax").value=profile.postprocessor?.sMax??"";
 $("mfgDynamicMode").checked=profile.postprocessor?.dynamicLaserMode===true;$("mfgGrblSettings").value="";
}
function fillMaterial(profile){
 if(!profile)return;
 activeMaterialProfileId=profile.id;$("mfgMaterialName").value=profile.name;$("mfgMaterialThickness").value=profile.thicknessMm;
 $("mfgMaterialPower").value=profile.maxPowerPercent??100;
}
function renderProfileSelects(){
 const machineSelect=$("mfgMachineProfileSelect"),materialSelect=$("mfgMaterialProfileSelect");
 const machines=profileStore.listMachineProfiles("laser"),materials=profileStore.listMaterialProfiles("laser-material");
 machineSelect.replaceChildren(...(machines.length?machines.map(p=>new Option(p.name,p.id)):[new Option("Nincs mentett gépprofil","")]));
 materialSelect.replaceChildren(...(materials.length?materials.map(p=>new Option(p.name,p.id)):[new Option("Nincs mentett anyagprofil","")]));
 machineSelect.value=activeMachineProfileId||"";materialSelect.value=activeMaterialProfileId||"";
 $("mfgDeleteMachineProfileBtn").disabled=!activeMachineProfileId;$("mfgDeleteMaterialProfileBtn").disabled=!activeMaterialProfileId;
}
function loadProfiles(){
 try{
  if(!profileStore.listMachineProfiles("laser").length){
   const legacy=JSON.parse(localStorage.getItem(MACHINE_KEY)||"null");if(legacy)profileStore.saveMachineProfile(legacy);
  }
  if(!profileStore.listMaterialProfiles("laser-material").length){
   const legacy=JSON.parse(localStorage.getItem(MATERIAL_KEY)||"null");if(legacy)profileStore.saveMaterialProfile(legacy);
  }
  const machine=profileStore.getActiveMachineProfile("laser")||profileStore.listMachineProfiles("laser")[0];
  const material=profileStore.getActiveMaterialProfile("laser-material")||profileStore.listMaterialProfiles("laser-material")[0];
  if(machine){profileStore.setActiveMachineProfile(machine.id);fillMachine(machine);}
  if(material){profileStore.setActiveMaterialProfile(material.id);fillMaterial(material);}
  machineDirty=false;materialDirty=false;
  renderProfileSelects();
 }catch(error){status("A mentett profil nem olvasható: "+error.message);}
}
async function hashDocument(document){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(document)));
 return Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("");
}
async function buildInput(){
 const api=window.laserVectorEditor;
 if(!api)throw new Error("A lézeres szerkesztő még nem áll készen.");
 const payload=await api.getManufacturingPayload(),document=payload.document,objects=payload.objects;
 if(!objects.length)throw new Error("A dokumentum nem tartalmaz szerkeszthető objektumot.");
 const {machine,material}=readProfiles(),sourceId=String(document.id||document.name||"laser-vector-document");
 const sourceHash=await hashDocument(document);
 const operations=objects.map((object,index)=>({id:"laser-op-"+(index+1),
  type:object.operation?.mode==="cut"?"laser-cut":"laser-engrave",
  objectIds:[object.id],settings:{...(object.operation||{})},order:index}));
 const job=createManufacturingJob({id:"laser-job-"+Date.now(),name:document.name||"Lézeres gyártási feladat",
  process:"laser",source:{type:"vector-document",id:sourceId,version:document.version,hash:sourceHash},
  machineProfile:{id:machine.id,version:machine.version},materialProfile:{id:material.id,version:material.version},operations});
 return {job,machineProfile:machine,materialProfile:material,payload:{...payload,sourceId,sourceHash,operatorSafetyConfirmation:readSafetyChecklist()}};
}
async function preflightStillFresh(input=latestInput){
 if(!input)return false;
 try{
  const currentDocument=window.laserVectorEditor?.getDocument(),{machine,material}=readProfiles();
  const safety=readSafetyChecklist();
  if(JSON.stringify(safety)!==JSON.stringify(input.payload.operatorSafetyConfirmation))return false;
  return await isManufacturingPreflightFresh({source:currentDocument,expectedSourceHash:input.payload.sourceHash,hashSource:hashDocument,
   machineProfile:machine,materialProfile:material,expectedMachineProfile:input.machineProfile,expectedMaterialProfile:input.materialProfile});
 }catch{return false;}
}
function renderIssues(prepared){
 const list=$("mfgIssues");list.replaceChildren();
 const items=[...(prepared.validation?.errors||[]),...(prepared.validation?.warnings||[])];
 for(const item of items){const li=document.createElement("li");li.textContent=(item.severity==="warning"?"Figyelmeztetés: ":"Hiba: ")+item.message;list.append(li);}
 if(!items.length){const li=document.createElement("li");li.textContent="Nem találtam előellenőrzési hibát.";list.append(li);}
}
$("mfgSaveProfilesBtn").addEventListener("click",()=>{
 try{
  const machine=readMachineProfile(),material=readMaterialProfile();
  profileStore.saveMachineProfile(machine);profileStore.saveMaterialProfile(material);machineDirty=false;materialDirty=false;
  activeMachineProfileId=machine.id;activeMaterialProfileId=material.id;machineDirty=false;materialDirty=false;renderProfileSelects();invalidatePreflight("A gép- és anyagprofil mentve a profilkönyvtárba.");
 }catch(error){status("Profilhiba: "+error.message);}
});
$("mfgNewMachineProfileBtn").addEventListener("click",()=>{
 try{const machine=readMachineProfile(profileId("laser-machine",$("mfgMachineName").value));profileStore.saveMachineProfile(machine);
  fillMachine(machine);machineDirty=false;renderProfileSelects();invalidatePreflight("Új gépprofil létrehozva és aktiválva.");
 }catch(error){status("Gépprofil-hiba: "+error.message);}
});
$("mfgNewMaterialProfileBtn").addEventListener("click",()=>{
 try{const material=readMaterialProfile(profileId("laser-material",$("mfgMaterialName").value));profileStore.saveMaterialProfile(material);
  fillMaterial(material);materialDirty=false;renderProfileSelects();invalidatePreflight("Új anyagprofil létrehozva és aktiválva.");
 }catch(error){status("Anyagprofil-hiba: "+error.message);}
});
$("mfgMachineProfileSelect").addEventListener("change",event=>{
 if(!event.target.value)return;try{fillMachine(profileStore.setActiveMachineProfile(event.target.value));machineDirty=false;invalidatePreflight("Gépprofil váltva. Futtasd újra az előellenőrzést.");}catch(error){status(error.message);}
});
$("mfgMaterialProfileSelect").addEventListener("change",event=>{
 if(!event.target.value)return;try{fillMaterial(profileStore.setActiveMaterialProfile(event.target.value));materialDirty=false;invalidatePreflight("Anyagprofil váltva. Futtasd újra az előellenőrzést.");}catch(error){status(error.message);}
});
$("mfgDeleteMachineProfileBtn").addEventListener("click",()=>{
 if(!activeMachineProfileId||!window.confirm("Törlöd az aktív gépprofilt?"))return;
 profileStore.deleteMachineProfile(activeMachineProfileId);const next=profileStore.getActiveMachineProfile("laser");if(next)fillMachine(next);else activeMachineProfileId=null;
 renderProfileSelects();invalidatePreflight("Gépprofil törölve.");
});
$("mfgDeleteMaterialProfileBtn").addEventListener("click",()=>{
 if(!activeMaterialProfileId||!window.confirm("Törlöd az aktív anyagprofilt?"))return;
 profileStore.deleteMaterialProfile(activeMaterialProfileId);const next=profileStore.getActiveMaterialProfile("laser-material");if(next)fillMaterial(next);else activeMaterialProfileId=null;
 renderProfileSelects();invalidatePreflight("Anyagprofil törölve.");
});
$("mfgCheckProfileBtn").addEventListener("click",()=>{
 try{const report=assessLaserProfileReadiness(readMachineProfile(),{grblSettingsText:$("mfgGrblSettings").value});renderIssues({validation:report});
  status(!report.ready?"A gépprofil hibás. Javítsd a listázott pontokat.":report.controllerVerified?"A gépprofil egyezik a vezérlő beállításaival.":"A gépprofil kitöltött, de a vezérlővel nincs összevetve.");
 }catch(error){status("Gépprofil-hiba: "+error.message);}
});
$("mfgPreflightBtn").addEventListener("click",async()=>{
 const button=$("mfgPreflightBtn");button.disabled=true;status("Gyártási előellenőrzés folyamatban…");
 try{latestInput=await buildInput();latestPrepared=await manufacturingWorkflow.prepare(latestInput);renderIssues(latestPrepared);
  if(!await preflightStillFresh(latestInput)){invalidatePreflight("A terv vagy a profil az előellenőrzés közben megváltozott. Indítsd újra az ellenőrzést.");return;}
  if(latestPrepared.readyForExport){jobStore.save(latestInput.job);renderJobHistory();}
  $("mfgExportBtn").disabled=!latestPrepared.readyForExport;
  status(latestPrepared.readyForExport?"Az előellenőrzés sikeres. Az export engedélyezett.":"Az előellenőrzés hibát talált. Javítsd a listázott problémákat.");
 }catch(error){latestInput=null;latestPrepared=null;$("mfgExportBtn").disabled=true;renderIssues({validation:{errors:[{message:error.message}],warnings:[]}});status("Az előellenőrzés nem indítható: "+error.message);}
 finally{button.disabled=false;}
});
$("mfgExportBtn").addEventListener("click",async()=>{
 if(!latestInput||!latestPrepared?.readyForExport)return;
 const button=$("mfgExportBtn");button.disabled=true;
 try{
  if(!await preflightStillFresh(latestInput)){
   invalidatePreflight("A terv vagy a profil az előellenőrzés óta megváltozott. Futtasd újra az előellenőrzést.");return;
  }
  const result=await manufacturingWorkflow.exportArtifact(latestInput,$("mfgExportFormat").value);
  latestInput.job=result.job;jobStore.save(result.job);renderJobHistory();
  if(!await preflightStillFresh(latestInput)){
   invalidatePreflight("A terv vagy a profil export közben megváltozott. Az exportfájlt nem töltöttem le; futtasd újra az előellenőrzést.");return;
  }
  const url=URL.createObjectURL(result.blob),anchor=document.createElement("a");anchor.href=url;anchor.download=result.filename;anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  status("Export elkészült: "+result.filename+" · SHA-256: "+result.artifact.sha256);
 }catch(error){status("Exporthiba: "+error.message);if(error.preflight){latestPrepared=error.preflight;renderIssues(latestPrepared);}}
 finally{button.disabled=!latestPrepared?.readyForExport;}
});
for(const id of ["mfgMachineName","mfgWorkWidth","mfgWorkHeight","mfgMaxSpeed","mfgRapidSpeed","mfgMaxPower","mfgController","mfgSMax","mfgDynamicMode"])
 $(id).addEventListener("input",()=>{machineDirty=true;if(latestPrepared)invalidatePreflight("A gépprofil módosult. Mentsd, majd futtasd újra az előellenőrzést.");});
for(const id of ["mfgMaterialName","mfgMaterialThickness","mfgMaterialPower"])
 $(id).addEventListener("input",()=>{materialDirty=true;if(latestPrepared)invalidatePreflight("Az anyagprofil módosult. Mentsd, majd futtasd újra az előellenőrzést.");});
for(const id of ["mfgSafetyEnclosure","mfgSafetyExhaust","mfgSafetyMaterial","mfgSafetyFireWatch"])
 $(id).addEventListener("change",()=>{if(latestPrepared)invalidatePreflight("A biztonsági visszaigazolás megváltozott. Futtasd újra az előellenőrzést.");});
const openPanelButton=$("mfgOpenPanelBtn");
openPanelButton?.addEventListener("click",()=>{
 const panel=$("manufacturingPanel"),inspector=$("lvInspector"),toggle=$("inspectorToggleBtn");
 if(!panel)return;
 if(inspector&&!inspector.classList.contains("is-open")){
  inspector.classList.add("is-open");toggle?.setAttribute("aria-expanded","true");
  if(toggle)toggle.textContent="Beállítások bezárása";
 }
 panel.scrollIntoView({behavior:"smooth",block:"start"});
 panel.classList.remove("is-targeted");void panel.offsetWidth;panel.classList.add("is-targeted");
});
loadProfiles();
