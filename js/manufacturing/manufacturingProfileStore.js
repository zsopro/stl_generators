import {
 normalizeLaserMachineProfile,normalizePrinterMachineProfile,normalizeMaterialProfile
} from "./manufacturingProfiles.js";

export const MANUFACTURING_PROFILE_STORE_KEY="stl-generators.m09.profile-store.v1";
const clone=value=>JSON.parse(JSON.stringify(value));
const emptyStore=()=>({schemaVersion:1,machineProfiles:[],materialProfiles:[],activeMachineProfileId:null,activeMaterialProfileId:null});

export function createManufacturingProfileStore({storage=globalThis.localStorage,key=MANUFACTURING_PROFILE_STORE_KEY}={}){
 if(!storage||typeof storage.getItem!=="function"||typeof storage.setItem!=="function")throw new TypeError("M09: profile storage must implement getItem/setItem.");
 function read(){
  const raw=storage.getItem(key);if(raw==null||raw==="")return emptyStore();
  let data;try{data=JSON.parse(raw);}catch(error){throw new Error("Az M09 profilkönyvtár sérült JSON-t tartalmaz: "+error.message);}
  if(data?.schemaVersion!==1||!Array.isArray(data.machineProfiles)||!Array.isArray(data.materialProfiles))
   throw new Error("Az M09 profilkönyvtár verziója vagy szerkezete nem támogatott; a mentett adatokat nem módosítottam.");
  return data;
 }
 function write(data){storage.setItem(key,JSON.stringify(data));}
 function normalizeMachine(input){
  if(input?.type==="laser")return normalizeLaserMachineProfile(input);
  if(input?.type==="3d-printer")return normalizePrinterMachineProfile(input);
  throw new TypeError("M09: machine profile type must be laser or 3d-printer.");
 }
 function normalizeMaterial(input){return normalizeMaterialProfile(input);}
 function listMachineProfiles(type){
  const items=read().machineProfiles;
  return clone(type?items.filter(item=>item.type===type):items);
 }
 function listMaterialProfiles(type){
  const items=read().materialProfiles;
  return clone(type?items.filter(item=>item.type===type):items);
 }
 function saveMachineProfile(input,{activate=true}={}){
  const profile=normalizeMachine(input),data=read(),index=data.machineProfiles.findIndex(item=>item.id===profile.id);
  if(index<0)data.machineProfiles.push(profile);else data.machineProfiles[index]=profile;
  if(activate)data.activeMachineProfileId=profile.id;
  write(data);return clone(profile);
 }
 function saveMaterialProfile(input,{activate=true}={}){
  const profile=normalizeMaterial(input),data=read(),index=data.materialProfiles.findIndex(item=>item.id===profile.id);
  if(index<0)data.materialProfiles.push(profile);else data.materialProfiles[index]=profile;
  if(activate)data.activeMaterialProfileId=profile.id;
  write(data);return clone(profile);
 }
 function setActiveMachineProfile(id){
  const data=read();if(!data.machineProfiles.some(item=>item.id===id))throw new Error("A kiválasztott gépprofil nem található.");
  data.activeMachineProfileId=id;write(data);return clone(data.machineProfiles.find(item=>item.id===id));
 }
 function setActiveMaterialProfile(id){
  const data=read();if(!data.materialProfiles.some(item=>item.id===id))throw new Error("A kiválasztott anyagprofil nem található.");
  data.activeMaterialProfileId=id;write(data);return clone(data.materialProfiles.find(item=>item.id===id));
 }
 function getActiveMachineProfile(type){
  const data=read(),profile=data.machineProfiles.find(item=>item.id===data.activeMachineProfileId);
  return profile&&(!type||profile.type===type)?clone(profile):null;
 }
 function getActiveMaterialProfile(type){
  const data=read(),profile=data.materialProfiles.find(item=>item.id===data.activeMaterialProfileId);
  return profile&&(!type||profile.type===type)?clone(profile):null;
 }
 function deleteMachineProfile(id){
  const data=read(),before=data.machineProfiles.length;
  data.machineProfiles=data.machineProfiles.filter(item=>item.id!==id);
  if(data.machineProfiles.length===before)return false;
  if(data.activeMachineProfileId===id)data.activeMachineProfileId=data.machineProfiles[0]?.id||null;
  write(data);return true;
 }
 function deleteMaterialProfile(id){
  const data=read(),before=data.materialProfiles.length;
  data.materialProfiles=data.materialProfiles.filter(item=>item.id!==id);
  if(data.materialProfiles.length===before)return false;
  if(data.activeMaterialProfileId===id)data.activeMaterialProfileId=data.materialProfiles[0]?.id||null;
  write(data);return true;
 }
 return Object.freeze({listMachineProfiles,listMaterialProfiles,saveMachineProfile,saveMaterialProfile,
  setActiveMachineProfile,setActiveMaterialProfile,getActiveMachineProfile,getActiveMaterialProfile,
  deleteMachineProfile,deleteMaterialProfile});
}
