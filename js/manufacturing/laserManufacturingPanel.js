import {normalizeLaserMachineProfile,normalizeMaterialProfile} from "./manufacturingProfiles.js";
import {createManufacturingJob} from "./manufacturingJob.js";
import {manufacturingWorkflow} from "./manufacturingWorkflow.js";

const $=id=>document.getElementById(id);
const MACHINE_KEY="stl-generators.m09.laser-machine.v1";
const MATERIAL_KEY="stl-generators.m09.laser-material.v1";
let latestInput=null;
let latestPrepared=null;
const status=(message)=>{$("mfgStatus").textContent=message;};
function readProfiles(){
 const machine=normalizeLaserMachineProfile({id:"laser-machine-default",version:"1.0",type:"laser",
  name:$("mfgMachineName").value,workAreaMm:{width:+$("mfgWorkWidth").value,height:+$("mfgWorkHeight").value},
  maxSpeedMmPerMin:+$("mfgMaxSpeed").value,rapidSpeedMmPerMin:+$("mfgRapidSpeed").value,
  minPowerPercent:0,maxPowerPercent:+$("mfgMaxPower").value,maxPasses:100,
  supportedModes:["cut","line","fill","image"]});
 const material=normalizeMaterialProfile({id:"laser-material-default",version:"1.0",type:"laser-material",
  name:$("mfgMaterialName").value,thicknessMm:+$("mfgMaterialThickness").value,maxPowerPercent:+$("mfgMaterialPower").value});
 return {machine,material};
}
function loadProfiles(){
 try{
  const machine=JSON.parse(localStorage.getItem(MACHINE_KEY)||"null");
  const material=JSON.parse(localStorage.getItem(MATERIAL_KEY)||"null");
  if(machine){$("mfgMachineName").value=machine.name;$("mfgWorkWidth").value=machine.workAreaMm.width;$("mfgWorkHeight").value=machine.workAreaMm.height;$("mfgMaxSpeed").value=machine.maxSpeedMmPerMin;$("mfgRapidSpeed").value=machine.rapidSpeedMmPerMin;$("mfgMaxPower").value=machine.maxPowerPercent;}
  if(material){$("mfgMaterialName").value=material.name;$("mfgMaterialThickness").value=material.thicknessMm;$("mfgMaterialPower").value=material.maxPowerPercent;}
 }catch(error){status("A mentett profil nem olvasható: "+error.message);}
}
function renderIssues(prepared){
 const list=$("mfgIssues");list.replaceChildren();
 const items=[...(prepared.validation?.errors||[]),...(prepared.validation?.warnings||[])];
 for(const item of items){const li=document.createElement("li");li.textContent=(item.severity==="warning"?"Figyelmeztetés: ":"Hiba: ")+item.message;list.append(li);}
 if(!items.length){const li=document.createElement("li");li.textContent="Nem találtam előellenőrzési hibát.";list.append(li);}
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
 const {machine,material}=readProfiles();
 const sourceId=String(document.id||document.name||"laser-vector-document");
 const sourceHash=await hashDocument(document);
 const operations=objects.map((object,index)=>({id:"laser-op-"+(index+1),
  type:object.operation?.mode==="cut"?"laser-cut":"laser-engrave",
  objectIds:[object.id],settings:{...(object.operation||{})},order:index}));
 const job=createManufacturingJob({id:"laser-job-"+Date.now(),name:document.name||"Lézeres gyártási feladat",
  process:"laser",source:{type:"vector-document",id:sourceId,version:document.version,hash:sourceHash},
  machineProfile:{id:machine.id,version:machine.version},materialProfile:{id:material.id,version:material.version},operations});
 return {job,machineProfile:machine,materialProfile:material,payload:{...payload,sourceId,sourceHash}};
}
$("mfgSaveProfilesBtn").addEventListener("click",()=>{
 try{const {machine,material}=readProfiles();localStorage.setItem(MACHINE_KEY,JSON.stringify(machine));localStorage.setItem(MATERIAL_KEY,JSON.stringify(material));latestInput=null;latestPrepared=null;$("mfgExportBtn").disabled=true;status("A gép- és anyagprofil helyben elmentve.");}
 catch(error){status("Profilhiba: "+error.message);}
});
$("mfgPreflightBtn").addEventListener("click",async()=>{
 const button=$("mfgPreflightBtn");button.disabled=true;status("Gyártási előellenőrzés folyamatban…");
 try{latestInput=await buildInput();latestPrepared=await manufacturingWorkflow.prepare(latestInput);renderIssues(latestPrepared);
  $("mfgExportBtn").disabled=!latestPrepared.readyForExport;
  status(latestPrepared.readyForExport?"Az előellenőrzés sikeres. Az export engedélyezett.":"Az előellenőrzés hibát talált. Javítsd a listázott problémákat.");
 }catch(error){latestInput=null;latestPrepared=null;$("mfgExportBtn").disabled=true;renderIssues({validation:{errors:[{message:error.message}],warnings:[]}});status("Az előellenőrzés nem indítható: "+error.message);}
 finally{button.disabled=false;}
});
$("mfgExportBtn").addEventListener("click",async()=>{
 if(!latestInput||!latestPrepared?.readyForExport)return;
 const button=$("mfgExportBtn");button.disabled=true;
 try{
  const currentDocument=window.laserVectorEditor?.getDocument();
  const {machine,material}=readProfiles();
  if(!currentDocument||await hashDocument(currentDocument)!==latestInput.payload.sourceHash||
    JSON.stringify(machine)!==JSON.stringify(latestInput.machineProfile)||JSON.stringify(material)!==JSON.stringify(latestInput.materialProfile)){
    latestInput=null;latestPrepared=null;status("A terv vagy a profil az előellenőrzés óta megváltozott. Futtasd újra az előellenőrzést.");return;
  }
  const result=await manufacturingWorkflow.exportArtifact(latestInput,$("mfgExportFormat").value);
  const url=URL.createObjectURL(result.blob),anchor=document.createElement("a");anchor.href=url;anchor.download=result.filename;anchor.click();URL.revokeObjectURL(url);
  status("Export elkészült: "+result.filename+" · SHA-256: "+result.artifact.sha256);
 }catch(error){status("Exporthiba: "+error.message);if(error.preflight){latestPrepared=error.preflight;renderIssues(latestPrepared);}}
 finally{button.disabled=!latestPrepared?.readyForExport;}
});

const openPanelButton=$("mfgOpenPanelBtn");
openPanelButton?.addEventListener("click",()=>{
 const panel=$("manufacturingPanel");
 if(!panel)return;
 panel.scrollIntoView({behavior:"smooth",block:"start"});
 panel.classList.remove("is-targeted");
 void panel.offsetWidth;
 panel.classList.add("is-targeted");
});

loadProfiles();
