import {normalizePrinterMachineProfile,normalizeMaterialProfile} from "./manufacturingProfiles.js";
import {createManufacturingJob} from "./manufacturingJob.js";
import {manufacturingWorkflow} from "./manufacturingWorkflow.js";

const $=id=>document.getElementById(id);
const MACHINE_KEY="stl-generators.m09.3d-machine.v1";
const MATERIAL_KEY="stl-generators.m09.3d-material.v1";
let latestInput=null,latestPrepared=null;
const status=message=>{$("mfg3dStatus").textContent=message;};
function readProfiles(){
 const machine=normalizePrinterMachineProfile({id:"3d-machine-default",version:"1.0",type:"3d-printer",
  name:$("mfg3dMachineName").value,buildVolumeMm:{x:+$("mfg3dBuildX").value,y:+$("mfg3dBuildY").value,z:+$("mfg3dBuildZ").value},
  nozzleDiameterMm:+$("mfg3dNozzle").value,layerHeightMm:{min:+$("mfg3dLayerMin").value,max:+$("mfg3dLayerMax").value},
  maxVolumetricFlowMm3PerSec:+$("mfg3dFlow").value,requireClosedSolids:true});
 const material=normalizeMaterialProfile({id:"3d-material-default",version:"1.0",type:"filament",
  name:$("mfg3dMaterialName").value,filamentDiameterMm:+$("mfg3dFilamentDiameter").value,densityGPerCm3:+$("mfg3dDensity").value});
 return {machine,material};
}
function loadProfiles(){
 try{
  const machine=JSON.parse(localStorage.getItem(MACHINE_KEY)||"null"),material=JSON.parse(localStorage.getItem(MATERIAL_KEY)||"null");
  if(machine){$("mfg3dMachineName").value=machine.name;$("mfg3dBuildX").value=machine.buildVolumeMm.x;$("mfg3dBuildY").value=machine.buildVolumeMm.y;$("mfg3dBuildZ").value=machine.buildVolumeMm.z;$("mfg3dNozzle").value=machine.nozzleDiameterMm;$("mfg3dLayerMin").value=machine.layerHeightMm.min;$("mfg3dLayerMax").value=machine.layerHeightMm.max;$("mfg3dFlow").value=machine.maxVolumetricFlowMm3PerSec??12;}
  if(material){$("mfg3dMaterialName").value=material.name;$("mfg3dFilamentDiameter").value=material.filamentDiameterMm;$("mfg3dDensity").value=material.densityGPerCm3??1.24;}
 }catch(error){status("A mentett profil nem olvasható: "+error.message);}
}
async function hashScene(scene){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(scene)));
 return Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("");
}
async function buildInput(){
 const api=window.parametric3DStudio;
 if(!api)throw new Error("A Parametrikus 3D Studio még nem áll készen.");
 const scene=JSON.parse(JSON.stringify(api.getScene()));
 const asset=api.getAsset();
 if(!asset.meshes?.length)throw new Error("Nincs exportálható, látható 3D objektum a jelenetben.");
 const layerHeightMm=+$("mfg3dLayerHeight").value;
 const {machine,material}=readProfiles();
 const sourceId=String(scene.id||scene.name||"parametric-scene");
 const sourceHash=await hashScene(scene);
 const operations=asset.meshes.map((mesh,index)=>({id:"3d-op-"+(index+1),type:"3d-print",objectIds:[mesh.id],
  settings:{layerHeightMm},order:index}));
 const job=createManufacturingJob({id:"3d-job-"+Date.now(),name:scene.name||"3D gyártási feladat",process:"3d-print",
  source:{type:"parametric-scene",id:sourceId,version:scene.schemaVersion,hash:sourceHash},
  machineProfile:{id:machine.id,version:machine.version},materialProfile:{id:material.id,version:material.version},operations});
 return {job,machineProfile:machine,materialProfile:material,payload:{asset,sourceId,sourceHash,layerHeightMm}};
}
function renderIssues(prepared){
 const list=$("mfg3dIssues");list.replaceChildren();
 const items=[...(prepared.validation?.errors||[]),...(prepared.validation?.warnings||[])];
 for(const item of items){const li=document.createElement("li");li.textContent=(item.severity==="warning"?"Figyelmeztetés: ":"Hiba: ")+item.message;list.append(li);}
 if(!items.length){const li=document.createElement("li");li.textContent="Nem találtam előellenőrzési hibát.";list.append(li);}
}
function renderEstimate(estimate){
 const el=$("mfg3dEstimate");
 if(!estimate){el.textContent="Nincs becslés.";return;}
 const mass=estimate.estimatedMaterialMassG==null?"nem számítható":estimate.estimatedMaterialMassG+" g";
 const length=estimate.estimatedFilamentLengthMm==null?"nem számítható":estimate.estimatedFilamentLengthMm+" mm";
 const time=estimate.estimatedTimeLowerBoundSeconds==null?"nem számítható":Math.floor(estimate.estimatedTimeLowerBoundSeconds/60)+" perc "+estimate.estimatedTimeLowerBoundSeconds%60+" mp";
 el.textContent="Geometriai becslés · térfogat: "+estimate.solidVolumeMm3+" mm³ · filament: "+length+" · tömeg: "+mass+" · elméleti idő-alsókorlát: "+time+". A valós szeletelési idő ettől jelentősen eltérhet.";
}
$("mfg3dSaveProfilesBtn").addEventListener("click",()=>{
 try{const {machine,material}=readProfiles();localStorage.setItem(MACHINE_KEY,JSON.stringify(machine));localStorage.setItem(MATERIAL_KEY,JSON.stringify(material));
  latestInput=null;latestPrepared=null;$("mfg3dExportBtn").disabled=true;status("A nyomtató- és filamentprofil helyben elmentve.");
 }catch(error){status("Profilhiba: "+error.message);}
});
$("mfg3dPreflightBtn").addEventListener("click",async()=>{
 const button=$("mfg3dPreflightBtn");button.disabled=true;status("3D gyártási előellenőrzés folyamatban…");
 try{latestInput=await buildInput();latestPrepared=await manufacturingWorkflow.prepare(latestInput);renderIssues(latestPrepared);renderEstimate(latestPrepared.estimate);
  $("mfg3dExportBtn").disabled=!latestPrepared.readyForExport;
  status(latestPrepared.readyForExport?"Az előellenőrzés sikeres. Az STL/3MF export engedélyezett.":"Az előellenőrzés hibát talált. Javítsd a listázott problémákat.");
 }catch(error){latestInput=null;latestPrepared=null;$("mfg3dExportBtn").disabled=true;renderIssues({validation:{errors:[{message:error.message}],warnings:[]}});renderEstimate(null);status("Az előellenőrzés nem indítható: "+error.message);}
 finally{button.disabled=false;}
});
$("mfg3dExportBtn").addEventListener("click",async()=>{
 if(!latestInput||!latestPrepared?.readyForExport)return;
 const button=$("mfg3dExportBtn");button.disabled=true;
 try{
  const api=window.parametric3DStudio,currentScene=api?.getScene();
  const {machine,material}=readProfiles();
  if(!currentScene||await hashScene(currentScene)!==latestInput.payload.sourceHash||
    JSON.stringify(machine)!==JSON.stringify(latestInput.machineProfile)||JSON.stringify(material)!==JSON.stringify(latestInput.materialProfile)){
   latestInput=null;latestPrepared=null;status("A jelenet vagy a profil az előellenőrzés óta megváltozott. Futtasd újra az előellenőrzést.");return;
  }
  const result=await manufacturingWorkflow.exportArtifact(latestInput,$("mfg3dExportFormat").value);
  const url=URL.createObjectURL(result.blob),anchor=document.createElement("a");anchor.href=url;anchor.download=result.filename;anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  status("Export elkészült: "+result.filename+" · SHA-256: "+result.artifact.sha256);
 }catch(error){status("Exporthiba: "+error.message);if(error.preflight){latestPrepared=error.preflight;renderIssues(latestPrepared);}}
 finally{button.disabled=!latestPrepared?.readyForExport;}
});
loadProfiles();
