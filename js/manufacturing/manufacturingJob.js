/** M09.1 – Reproducible, versioned manufacturing job contract. */
export const MANUFACTURING_JOB_SCHEMA_VERSION = 1;
const allowedProcesses=new Set(["laser","3d-print"]);
const requiredText=(value,label)=>{const text=String(value??"").trim();if(!text)throw new TypeError(`M09: ${label} is required.`);return text;};

function normalizeSource(source) {
  if(!source||!["vector-document","parametric-scene","generic-asset"].includes(source.type))throw new TypeError("M09: unsupported or missing manufacturing source type.");
  const version=Number(source.version);
  if(!Number.isInteger(version)||version<1)throw new RangeError("M09: source schema version must be a positive integer.");
  const hash=requiredText(source.hash,"source content hash").toLowerCase();
  if(!/^[a-f0-9]{64}$/.test(hash))throw new TypeError("M09: source hash must be a SHA-256 hexadecimal digest.");
  return {type:source.type,id:requiredText(source.id,"source id"),version,hash};
}
function normalizeProfileRef(profile,label) {
  if(!profile||typeof profile!=="object")throw new TypeError(`M09: ${label} reference is required.`);
  return {id:requiredText(profile.id,`${label} id`),version:requiredText(profile.version,`${label} version`)};
}
function normalizeOperation(operation,index) {
  if(!operation||typeof operation!=="object")throw new TypeError(`M09: operation ${index+1} is invalid.`);
  const type=requiredText(operation.type,`operation ${index+1} type`);
  if(!["laser-cut","laser-engrave","3d-print"].includes(type))throw new TypeError(`M09: unsupported operation type ${type}.`);
  const objectIds=Array.isArray(operation.objectIds)?[...new Set(operation.objectIds.map(String))]:[];
  if(!objectIds.length||objectIds.some(id=>!id.trim()))throw new TypeError(`M09: operation ${index+1} must reference at least one source object.`);
  return {id:requiredText(operation.id||`op-${index+1}`,`operation ${index+1} id`),type,objectIds,
    settings:operation.settings&&typeof operation.settings==="object"?JSON.parse(JSON.stringify(operation.settings)):{},
    order:Number.isInteger(operation.order)?operation.order:index};
}
export function createManufacturingJob(input={}) {
  const process=String(input.process||"");
  if(!allowedProcesses.has(process))throw new TypeError("M09: process must be laser or 3d-print.");
  if(!Array.isArray(input.operations)||!input.operations.length)throw new TypeError("M09: at least one manufacturing operation is required.");
  const operations=input.operations.map(normalizeOperation).sort((a,b)=>a.order-b.order);
  if(process==="laser"&&operations.some(op=>!op.type.startsWith("laser-")))throw new TypeError("M09: laser jobs may only contain laser operations.");
  if(process==="3d-print"&&operations.some(op=>op.type!=="3d-print"))throw new TypeError("M09: 3D print jobs may only contain 3D print operations.");
  const job={schemaVersion:MANUFACTURING_JOB_SCHEMA_VERSION,id:requiredText(input.id,"job id"),
    name:String(input.name||"Manufacturing job").slice(0,120),process,createdAt:String(input.createdAt||new Date().toISOString()),
    source:normalizeSource(input.source),machineProfile:normalizeProfileRef(input.machineProfile,"machine profile"),
    materialProfile:normalizeProfileRef(input.materialProfile,"material profile"),operations,
    artifacts:Array.isArray(input.artifacts)?input.artifacts.map(item=>({format:requiredText(item.format,"artifact format"),
      filename:requiredText(item.filename,"artifact filename"),sha256:requiredText(item.sha256,"artifact hash").toLowerCase()})):[]};
  for(const artifact of job.artifacts)if(!/^[a-f0-9]{64}$/.test(artifact.sha256))throw new TypeError("M09: artifact hash must be a SHA-256 hexadecimal digest.");
  return job;
}
export function validateManufacturingJob(job) {
  try {
    const normalized=createManufacturingJob(job);
    return {valid:true,errors:[],job:normalized};
  } catch(error) {
    return {valid:false,errors:[error.message],job:null};
  }
}
export function serializeManufacturingJob(job) {
  const validation=validateManufacturingJob(job);
  if(!validation.valid)throw new Error("Érvénytelen Manufacturing Job: "+validation.errors.join(" "));
  return JSON.stringify(validation.job,null,2);
}
export function parseManufacturingJob(source) {
  let parsed;
  try{parsed=typeof source==="string"?JSON.parse(source):source;}
  catch(error){throw new Error("A Manufacturing Job fájl nem érvényes JSON: "+error.message);}
  return createManufacturingJob(parsed);
}
