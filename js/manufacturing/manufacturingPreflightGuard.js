/**
 * M09 – A manufacturing preflight is reusable only while its source scene
 * and normalized machine/material profiles are byte-for-byte unchanged.
 */
const stable=value=>{
  if(Array.isArray(value))return "["+value.map(stable).join(",")+"]";
  if(value&&typeof value==="object")return "{"+Object.keys(value).sort().map(key=>JSON.stringify(key)+":"+stable(value[key])).join(",")+"}";
  return JSON.stringify(value);
};
export async function isManufacturingPreflightFresh({
  source,expectedSourceHash,hashSource,machineProfile,materialProfile,
  expectedMachineProfile,expectedMaterialProfile
}={}) {
  if(!source||typeof hashSource!=="function"||typeof expectedSourceHash!=="string"||!expectedSourceHash)return false;
  if(!machineProfile||!materialProfile||!expectedMachineProfile||!expectedMaterialProfile)return false;
  try{
    const currentHash=await hashSource(source);
    return currentHash===expectedSourceHash&&stable(machineProfile)===stable(expectedMachineProfile)&&stable(materialProfile)===stable(expectedMaterialProfile);
  }catch{return false;}
}
