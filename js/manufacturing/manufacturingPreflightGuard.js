export async function isManufacturingPreflightFresh({
 source,expectedSourceHash,hashSource,machineProfile,materialProfile,expectedMachineProfile,expectedMaterialProfile
}={}){
 if(!source||typeof hashSource!=="function"||!expectedSourceHash)return false;
 const currentHash=await hashSource(source);
 if(currentHash!==expectedSourceHash)return false;
 return JSON.stringify(machineProfile)===JSON.stringify(expectedMachineProfile)&&
  JSON.stringify(materialProfile)===JSON.stringify(expectedMaterialProfile);
}
