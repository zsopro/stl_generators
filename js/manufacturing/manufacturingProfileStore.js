import {normalizeLaserMachineProfile,normalizePrinterMachineProfile,normalizeMaterialProfile} from "./manufacturingProfiles.js";
export const MANUFACTURING_PROFILE_STORE_KEY="stl-generators.m09.profile-store.v1";
const clone=value=>JSON.parse(JSON.stringify(value));
const emptyStore=()=>({schemaVersion:1,machineProfiles:[],materialProfiles:[],activeMachineProfileIds:{laser:null,"3d-printer":null},activeMaterialProfileIds:{"laser-material":null,filament:null},lastActiveMachineProfileId:null,lastActiveMaterialProfileId:null});
export function createManufacturingProfileStore({storage=globalThis.localStorage,key=MANUFACTURING_PROFILE_STORE_KEY}={}){
 if(!storage||typeof storage.getItem!=="function"||typeof storage.setItem!=="function")throw new TypeError("M09: profile storage must implement getItem/setItem.");
 function read(){
  const raw=storage.getItem(key);if(raw==null||raw==="")return emptyStore();
  let data;try{data=JSON.parse(raw);}catch(error){throw new Error("Az M09 profilkönyvtár sérült JSON-t tartalmaz: "+error.message);}
  if(data?.schemaVersion!==1||!Array.isArray(data.machineProfiles)||!Array.isArray(data.materialProfiles))throw new Error("Az M09 profilkönyvtár verziója vagy szerkezete nem támogatott; a mentett adatokat nem módosítottam.");
  data.activeMachineProfileIds=data.activeMachineProfileIds||{laser:data.activeMachineProfileId||null,"3d-printer":null};
  data.activeMaterialProfileIds=data.activeMaterialProfileIds||{"laser-material":data.activeMaterialProfileId||null,filament:null};
  data.lastActiveMachineProfileId=data.lastActiveMachineProfileId||data.activeMachineProfileId||null;
  data.lastActiveMaterialProfileId=data.lastActiveMaterialProfileId||data.activeMaterialProfileId||null;
  return data;
 }
 function write(data){storage.setItem(key,JSON.stringify(data));}
 function normalizeMachine(input){
  if(input?.type==="laser")return normalizeLaserMachineProfile(input);
  if(input?.type==="3d-printer")return normalizePrinterMachineProfile(input);
  throw new TypeError("M09: machine profile type must be laser or 3d-printer.");
 }
 function listMachineProfiles(type){const items=read().machineProfiles;return clone(type?items.filter(item=>item.type===type):items);}
 function listMaterialProfiles(type){const items=read().materialProfiles;return clone(type?items.filter(item=>item.type===type):items);}
 function saveMachineProfile(input,{activate=true}={}){
  const profile=normalizeMachine(input),data=read(),index=data.machineProfiles.findIndex(item=>item.id===profile.id);
  if(index<0)data.machineProfiles.push(profile);else data.machineProfiles[index]=profile;
  if(activate){data.activeMachineProfileIds[profile.type]=profile.id;data.lastActiveMachineProfileId=profile.id;}
  write(data);return clone(profile);
 }
 function saveMaterialProfile(input,{activate=true}={}){
  const profile=normalizeMaterialProfile(input),data=read(),index=data.materialProfiles.findIndex(item=>item.id===profile.id);
  if(index<0)data.materialProfiles.push(profile);else data.materialProfiles[index]=profile;
  if(activate){data.activeMaterialProfileIds[profile.type]=profile.id;data.lastActiveMaterialProfileId=profile.id;}
  write(data);return clone(profile);
 }
 function setActiveMachineProfile(id){
  const data=read(),profile=data.machineProfiles.find(item=>item.id===id);if(!profile)throw new Error("A kiválasztott gépprofil nem található.");
  data.activeMachineProfileIds[profile.type]=id;data.lastActiveMachineProfileId=id;write(data);return clone(profile);
 }
 function setActiveMaterialProfile(id){
  const data=read(),profile=data.materialProfiles.find(item=>item.id===id);if(!profile)throw new Error("A kiválasztott anyagprofil nem található.");
  data.activeMaterialProfileIds[profile.type]=id;data.lastActiveMaterialProfileId=id;write(data);return clone(profile);
 }
 function getActiveMachineProfile(type){
  const data=read(),id=type?data.activeMachineProfileIds[type]:data.lastActiveMachineProfileId;
  const profile=data.machineProfiles.find(item=>item.id===id);return profile&&(!type||profile.type===type)?clone(profile):null;
 }
 function getActiveMaterialProfile(type){
  const data=read(),id=type?data.activeMaterialProfileIds[type]:data.lastActiveMaterialProfileId;
  const profile=data.materialProfiles.find(item=>item.id===id);return profile&&(!type||profile.type===type)?clone(profile):null;
 }
 function deleteMachineProfile(id){
  const data=read(),profile=data.machineProfiles.find(item=>item.id===id);if(!profile)return false;
  data.machineProfiles=data.machineProfiles.filter(item=>item.id!==id);
  if(data.activeMachineProfileIds[profile.type]===id)data.activeMachineProfileIds[profile.type]=data.machineProfiles.find(item=>item.type===profile.type)?.id||null;
  if(data.lastActiveMachineProfileId===id)data.lastActiveMachineProfileId=data.activeMachineProfileIds[profile.type]||null;
  write(data);return true;
 }
 function deleteMaterialProfile(id){
  const data=read(),profile=data.materialProfiles.find(item=>item.id===id);if(!profile)return false;
  data.materialProfiles=data.materialProfiles.filter(item=>item.id!==id);
  if(data.activeMaterialProfileIds[profile.type]===id)data.activeMaterialProfileIds[profile.type]=data.materialProfiles.find(item=>item.type===profile.type)?.id||null;
  if(data.lastActiveMaterialProfileId===id)data.lastActiveMaterialProfileId=data.activeMaterialProfileIds[profile.type]||null;
  write(data);return true;
 }
 return Object.freeze({listMachineProfiles,listMaterialProfiles,saveMachineProfile,saveMaterialProfile,setActiveMachineProfile,setActiveMaterialProfile,getActiveMachineProfile,getActiveMaterialProfile,deleteMachineProfile,deleteMaterialProfile});
}
