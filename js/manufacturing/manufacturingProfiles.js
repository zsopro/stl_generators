/** M09.2 – Explicit, versioned machine and material profile contracts. */
export const MANUFACTURING_PROFILE_VERSION = 1;
const positive=(value,label)=>{const n=Number(value);if(!Number.isFinite(n)||n<=0)throw new RangeError(`M09: ${label} must be a positive finite value.`);return n;};
const optionalPositive=(value,label)=>value==null?null:positive(value,label);
const text=(value,label)=>{const result=String(value??"").trim();if(!result)throw new TypeError(`M09: ${label} is required.`);return result;};

export function normalizeLaserMachineProfile(input) {
  if(!input||input.type!=="laser")throw new TypeError("M09: laser machine profile required.");
  const workArea=input.workAreaMm||{};
  const minPower=Number(input.minPowerPercent??0),maxPower=Number(input.maxPowerPercent);
  const maxSpeed=positive(input.maxSpeedMmPerMin,"maxSpeedMmPerMin");
  if(!Number.isFinite(minPower)||minPower<0||!Number.isFinite(maxPower)||maxPower>100||maxPower<minPower)throw new RangeError("M09: invalid laser power limits.");
  const modes=Array.isArray(input.supportedModes)?[...new Set(input.supportedModes)]:[];
  if(!modes.length||modes.some(mode=>!["cut","line","fill","image"].includes(mode)))throw new TypeError("M09: supportedModes must explicitly list valid laser modes.");
  const maxPasses=Number(input.maxPasses);
  if(!Number.isInteger(maxPasses)||maxPasses<1||maxPasses>100)throw new RangeError("M09: maxPasses must be an integer from 1 to 100.");
  return {schemaVersion:MANUFACTURING_PROFILE_VERSION,id:text(input.id,"machine profile id"),version:text(input.version,"machine profile version"),
    type:"laser",name:text(input.name,"machine profile name"),
    workAreaMm:{width:positive(workArea.width,"laser work area width"),height:positive(workArea.height,"laser work area height")},
    maxSpeedMmPerMin:maxSpeed,rapidSpeedMmPerMin:positive(input.rapidSpeedMmPerMin,"rapidSpeedMmPerMin"),
    minPowerPercent:minPower,maxPowerPercent:maxPower,maxPasses,supportedModes:modes,
    postprocessor:input.postprocessor==null?null:(()=>{const id=text(input.postprocessor.id,"laser postprocessor id");if(!["grbl-laser-v1","marlin-laser-v1"].includes(id))throw new TypeError("M09: unsupported laser postprocessor "+id+".");const sMax=Number(input.postprocessor.sMax);if(!Number.isInteger(sMax)||sMax<1||sMax>1000000)throw new RangeError("M09: controller S maximum must be an integer in [1,1000000].");return{id,sMax,...(id==="grbl-laser-v1"?{dynamicLaserMode:input.postprocessor.dynamicLaserMode===true}:{})};})(),
    metadata:input.metadata&&typeof input.metadata==="object"?{...input.metadata}:{}};
}
export function normalizePrinterMachineProfile(input) {
  if(!input||input.type!=="3d-printer")throw new TypeError("M09: 3D printer profile required.");
  const volume=input.buildVolumeMm||{},layer=input.layerHeightMm||{};
  const minLayer=positive(layer.min,"minimum layer height"),maxLayer=positive(layer.max,"maximum layer height");
  if(maxLayer<minLayer)throw new RangeError("M09: maximum layer height must be >= minimum layer height.");
  return {schemaVersion:MANUFACTURING_PROFILE_VERSION,id:text(input.id,"machine profile id"),version:text(input.version,"machine profile version"),
    type:"3d-printer",name:text(input.name,"machine profile name"),
    buildVolumeMm:{x:positive(volume.x,"build volume X"),y:positive(volume.y,"build volume Y"),z:positive(volume.z,"build volume Z")},
    nozzleDiameterMm:positive(input.nozzleDiameterMm,"nozzle diameter"),layerHeightMm:{min:minLayer,max:maxLayer},
    maxVolumetricFlowMm3PerSec:optionalPositive(input.maxVolumetricFlowMm3PerSec,"maximum volumetric flow"),
    requireClosedSolids:input.requireClosedSolids!==false,metadata:input.metadata&&typeof input.metadata==="object"?{...input.metadata}:{}};
}
export function normalizeMaterialProfile(input) {
  if(!input||!["laser-material","filament"].includes(input.type))throw new TypeError("M09: supported material profile type required.");
  const base={schemaVersion:MANUFACTURING_PROFILE_VERSION,id:text(input.id,"material profile id"),version:text(input.version,"material profile version"),
    type:input.type,name:text(input.name,"material profile name"),manufacturer:String(input.manufacturer||"").slice(0,120),
    metadata:input.metadata&&typeof input.metadata==="object"?{...input.metadata}:{}};
  if(input.type==="laser-material") {
    base.thicknessMm=positive(input.thicknessMm,"material thickness");
    base.maxPowerPercent=input.maxPowerPercent==null?null:positive(input.maxPowerPercent,"material maximum power");
    if(base.maxPowerPercent!=null&&base.maxPowerPercent>100)throw new RangeError("M09: material maximum power cannot exceed 100%.");
  } else {
    base.filamentDiameterMm=positive(input.filamentDiameterMm,"filament diameter");
    base.densityGPerCm3=optionalPositive(input.densityGPerCm3,"material density");
    base.process=String(input.process||"FDM");
  }
  return base;
}
