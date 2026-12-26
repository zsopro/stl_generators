/** M09/G – Read-back validation for exported laser toolpath JSON artifacts. */
import {validateToolpathResult,measureToolpathResult} from "../vector/toolpathMetrics.js";
import {validateOperation} from "../vector/operationModel.js";

const MAX_ARTIFACT_BYTES=25*1024*1024;
const issue=(code,message)=>({code,message,severity:"error"});
async function readInput(input,maxBytes){
 if(typeof input==="string")return input;
 if(input&&typeof input.text==="function"){
  if(Number.isFinite(input.size)&&input.size>maxBytes)throw new RangeError("Toolpath artifact exceeds the configured byte limit.");
  return input.text();
 }
 if(input&&typeof input==="object")return input;
 throw new TypeError("Toolpath artifact must be a JSON string, Blob or parsed object.");
}
/** Parse and validate the actual exported artifact, not only the in-memory toolpath object. */
export async function validateToolpathArtifact(input,{maxBytes=MAX_ARTIFACT_BYTES}={}){
 if(!Number.isInteger(maxBytes)||maxBytes<1)throw new RangeError("maxBytes must be a positive integer.");
 const errors=[],warnings=[];
 let artifact;
 try{
  const raw=await readInput(input,maxBytes);
  if(typeof raw==="string"){
   const bytes=new TextEncoder().encode(raw).byteLength;
   if(!Number.isInteger(maxBytes)||maxBytes<1||bytes>maxBytes)throw new RangeError("Toolpath artifact exceeds the configured byte limit.");
   artifact=JSON.parse(raw);
  }else {
   const bytes=new TextEncoder().encode(JSON.stringify(raw)).byteLength;
   if(!Number.isInteger(maxBytes)||maxBytes<1||bytes>maxBytes)throw new RangeError("Toolpath artifact exceeds the configured byte limit.");
   artifact=raw;
  }
 }catch(error){return {valid:false,errors:[issue("artifact.read-failed",error.message||String(error))],warnings};}
 if(!artifact||typeof artifact!=="object"||Array.isArray(artifact))errors.push(issue("artifact.invalid","A toolpath artifact must be a JSON object."));
 if(artifact?.schemaVersion!==1)errors.push(issue("artifact.version","Unsupported toolpath artifact schema version."));
 if(typeof artifact?.jobId!=="string"||!artifact.jobId.trim())errors.push(issue("artifact.job-id","Missing manufacturing job id."));
 const machine=artifact?.machineProfile,material=artifact?.materialProfile;
 if(machine?.type!=="laser")errors.push(issue("artifact.machine-profile","A laser machine profile is required."));
 if(material?.type!=="laser-material")errors.push(issue("artifact.material-profile","A laser material profile is required."));
 if(!artifact?.source||typeof artifact.source.hash!=="string"||!/^[a-f0-9]{64}$/i.test(artifact.source.hash))errors.push(issue("artifact.source-hash","A valid SHA-256 source hash is required."));
 if(!Array.isArray(artifact?.operations)||!artifact.operations.length)errors.push(issue("artifact.operations","At least one manufacturing operation is required."));
 const operations=new Map(),allowedObjects=new Set();
 for(const [index,operation] of (Array.isArray(artifact?.operations)?artifact.operations:[]).entries()){
  if(!operation||typeof operation!=="object"){errors.push(issue("artifact.operation","Invalid operation at index "+index+"."));continue;}
  const checked=validateOperation(operation.settings||operation);
  if(!checked.valid)errors.push(...checked.errors.map(message=>issue("artifact.operation-invalid",message)));
  const ids=Array.isArray(operation.objectIds)?operation.objectIds:[];
  if(!ids.length)errors.push(issue("artifact.operation-objects","Operation "+(index+1)+" has no object references."));
  for(const id of ids){if(typeof id!=="string"||!id)errors.push(issue("artifact.object-id","Invalid object id in operation "+(index+1)+"."));else{allowedObjects.add(id);operations.set(id,checked.valid?checked.operation:null);}}
  if(checked.valid&&machine?.supportedModes&&!machine.supportedModes.includes(checked.operation.mode))errors.push(issue("artifact.mode-unsupported","Operation mode is not supported by the machine profile."));
  const rawSettings=operation.settings||operation;
  const rawSpeed=Number(rawSettings.speed),rawPower=Number(rawSettings.power),rawPasses=Number(rawSettings.passes);
  if(Number.isFinite(machine?.maxSpeedMmPerMin)&&Number.isFinite(rawSpeed)&&rawSpeed>machine.maxSpeedMmPerMin)errors.push(issue("artifact.speed-limit","Operation speed exceeds the machine profile."));
  const allowedPower=Math.min(Number.isFinite(machine?.maxPowerPercent)?machine.maxPowerPercent:100,Number.isFinite(material?.maxPowerPercent)?material.maxPowerPercent:100);
  if(Number.isFinite(rawPower)&&rawPower>allowedPower)errors.push(issue("artifact.power-limit","Operation power exceeds the machine or material profile."));
  if(Number.isInteger(machine?.maxPasses)&&Number.isInteger(rawPasses)&&rawPasses>machine.maxPasses)errors.push(issue("artifact.pass-limit","Operation pass count exceeds the machine profile."));
 }
 const toolpaths=artifact?.toolpaths;
 const pathCheck=validateToolpathResult(toolpaths);
 if(!pathCheck.valid)errors.push(...pathCheck.errors.map(message=>issue("artifact.toolpath-invalid",message)));
 warnings.push(...pathCheck.warnings);
 for(const path of toolpaths?.paths||[]){
  if(!allowedObjects.has(path.objectId)){errors.push(issue("artifact.path-object-missing","Toolpath references an object not declared by any operation."));continue;}
  const operation=operations.get(path.objectId);
  if(operation&&path.pass>operation.passes)errors.push(issue("artifact.path-pass-limit","Toolpath pass exceeds its operation pass count."));
  if(operation&&path.mode!==operation.mode&&!(operation.mode==="line"&&path.mode==="image"))errors.push(issue("artifact.path-mode-mismatch","Toolpath mode differs from the declared operation."));
 }
 for(const raster of toolpaths?.rasters||[]){
  if(![raster.x,raster.y,raster.w,raster.h].every(Number.isFinite)||raster.w<=0||raster.h<=0)errors.push(issue("artifact.raster-bounds-invalid","Raster must have finite position and positive physical dimensions."));
  if(!allowedObjects.has(raster.objectId))errors.push(issue("artifact.raster-object-missing","Raster references an object not declared by any operation."));
  const operation=operations.get(raster.objectId);
  if(operation&&Number.isFinite(machine?.maxSpeedMmPerMin)&&operation.speed>machine.maxSpeedMmPerMin)errors.push(issue("artifact.raster-speed-limit","Raster speed exceeds the machine profile."));
  const rasterPowerLimit=Math.min(Number.isFinite(machine?.maxPowerPercent)?machine.maxPowerPercent:100,Number.isFinite(material?.maxPowerPercent)?material.maxPowerPercent:100);
  if(operation&&Number.isFinite(raster.speed)&&Number.isFinite(machine?.maxSpeedMmPerMin)&&raster.speed>machine.maxSpeedMmPerMin)errors.push(issue("artifact.raster-speed-limit","Raster speed exceeds the machine profile."));
  if(operation&&Number.isFinite(raster.power)&&raster.power>rasterPowerLimit)errors.push(issue("artifact.raster-power-limit","Raster power exceeds the machine or material profile."));
 }
 const metrics=toolpaths?measureToolpathResult(toolpaths):null,bounds=metrics?.bounds,area=machine?.workAreaMm;
 if(area&&Number.isFinite(area.width)&&Number.isFinite(area.height)){
  if(bounds&&(bounds.x<0||bounds.y<0||bounds.x+bounds.w>area.width||bounds.y+bounds.h>area.height))errors.push(issue("artifact.out-of-bounds","Read-back toolpath exceeds the machine work area."));
  for(const raster of toolpaths?.rasters||[])if([raster.x,raster.y,raster.w,raster.h].every(Number.isFinite)&&
   (raster.x<0||raster.y<0||raster.x+raster.w>area.width||raster.y+raster.h>area.height))errors.push(issue("artifact.raster-out-of-bounds","Raster exceeds the machine work area."));
 }
 return Object.freeze({valid:errors.length===0,errors:Object.freeze(errors),warnings:Object.freeze(warnings),metrics,jobId:artifact?.jobId||null,pathCount:pathCheck.pathCount||0,rasterCount:pathCheck.rasterCount||0});
}
