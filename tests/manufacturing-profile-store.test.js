import test from "node:test";
import assert from "node:assert/strict";
import {createManufacturingProfileStore} from "../js/manufacturing/manufacturingProfileStore.js";

function memoryStorage(){
 const values=new Map();
 return {getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};
}
const laserMachine=(id,name)=>({id,version:"1.0",type:"laser",name,workAreaMm:{width:400,height:400},maxSpeedMmPerMin:12000,rapidSpeedMmPerMin:18000,minPowerPercent:0,maxPowerPercent:100,maxPasses:100,supportedModes:["cut","line","fill","image"]});
const printer=(id,name)=>({id,version:"1.0",type:"3d-printer",name,buildVolumeMm:{x:220,y:220,z:250},nozzleDiameterMm:.4,layerHeightMm:{min:.05,max:.3},maxVolumetricFlowMm3PerSec:12});
const filament=(id,name)=>({id,version:"1.0",type:"filament",name,filamentDiameterMm:1.75,densityGPerCm3:1.24});
const laserMaterial=(id,name)=>({id,version:"1.0",type:"laser-material",name,thicknessMm:3,maxPowerPercent:100});

test("profile store creates, lists, activates and deletes multiple machine and material profiles",()=>{
 const store=createManufacturingProfileStore({storage:memoryStorage()});
 store.saveMachineProfile(laserMachine("laser-a","Laser A"));
 store.saveMachineProfile(printer("printer-a","Printer A"),{activate:false});
 store.saveMachineProfile(printer("printer-b","Printer B"));
 store.saveMaterialProfile(filament("pla","PLA"));
 store.saveMaterialProfile(laserMaterial("plywood","Plywood"),{activate:false});
 store.setActiveMaterialProfile("plywood");
 assert.equal(store.listMachineProfiles().length,3);
 assert.equal(store.listMachineProfiles("3d-printer").length,2);
 assert.equal(store.listMaterialProfiles().length,2);
 assert.equal(store.getActiveMachineProfile().id,"printer-b");
 assert.equal(store.getActiveMachineProfile("laser").id,"laser-a");
 assert.equal(store.getActiveMachineProfile("3d-printer").id,"printer-b");
 assert.equal(store.getActiveMaterialProfile().id,"plywood");
 assert.equal(store.getActiveMaterialProfile("filament").id,"pla");
 assert.equal(store.getActiveMaterialProfile("laser-material").id,"plywood");
 store.setActiveMachineProfile("printer-a");
 assert.equal(store.getActiveMachineProfile("3d-printer").name,"Printer A");
 assert.equal(store.deleteMachineProfile("printer-a"),true);
 assert.equal(store.getActiveMachineProfile().id,"printer-b");
 assert.equal(store.deleteMaterialProfile("pla"),true);
 assert.equal(store.getActiveMaterialProfile().id,"plywood");
 assert.equal(store.getActiveMaterialProfile("filament"),null);
});

test("profile store replaces a profile with the same id and returns defensive copies",()=>{
 const storage=memoryStorage(),store=createManufacturingProfileStore({storage});
 store.saveMachineProfile(laserMachine("laser-a","Original"));
 const profile=store.getActiveMachineProfile();profile.name="tampered";
 assert.equal(store.getActiveMachineProfile().name,"Original");
 store.saveMachineProfile(laserMachine("laser-a","Updated"));
 assert.equal(store.listMachineProfiles().length,1);
 assert.equal(store.getActiveMachineProfile().name,"Updated");
});

test("profile store rejects invalid profile types and does not erase malformed saved data",()=>{
 const storage=memoryStorage(),store=createManufacturingProfileStore({storage,key:"test"});
 assert.throws(()=>store.saveMachineProfile({id:"bad",type:"unknown"}),/type/);
 storage.setItem("test","{broken");
 assert.throws(()=>store.listMachineProfiles(),/sérült JSON/);
 assert.equal(storage.getItem("test"),"{broken");
});
