/** M08: reusable, versioned parametric component definitions.
 * Definitions contain declarative primitives only; generated meshes remain derived data.
 */
export const PARAMETRIC_COMPONENT_SCHEMA_VERSION = 1;
const clone = value => JSON.parse(JSON.stringify(value));
const TYPES = new Set(["box","cylinder","sphere","cone"]);
const finite = (value,label) => {
  const n=Number(value);
  if(!Number.isFinite(n)) throw new TypeError(`Component: ${label} must be finite.`);
  return n;
};
export function createComponentDefinition(input) {
  if(!input || input.schemaVersion!==PARAMETRIC_COMPONENT_SCHEMA_VERSION) throw new Error("Component: unsupported schema version.");
  const id=String(input.id||"").trim(),name=String(input.name||"").trim();
  if(!id||!name) throw new TypeError("Component: id and name are required.");
  if(!Array.isArray(input.parameters)||!input.parameters.length) throw new TypeError("Component: at least one parameter is required.");
  const parameterNames=new Set();
  const parameters=input.parameters.map(p=>{
    const key=String(p.key||"").trim();
    if(!key||parameterNames.has(key)) throw new Error("Component: parameter keys must be unique and non-empty.");
    parameterNames.add(key);
    const min=finite(p.min,key+".min"),max=finite(p.max,key+".max"),defaultValue=finite(p.default,key+".default");
    if(min>max||defaultValue<min||defaultValue>max) throw new RangeError(`Component: invalid range for ${key}.`);
    return {key,label:String(p.label||key),unit:String(p.unit||"mm"),min,max,default:defaultValue};
  });
  if(!Array.isArray(input.objects)||!input.objects.length) throw new TypeError("Component: at least one object is required.");
  const objects=input.objects.map((object,index)=>{
    if(!TYPES.has(object.type)) throw new TypeError(`Component: unsupported primitive ${object.type}.`);
    const parametersMap={};
    for(const [key,value] of Object.entries(object.parameters||{})) {
      if(value&&typeof value==="object"&&Object.hasOwn(value,"param")) {
        if(!parameterNames.has(value.param)) throw new Error(`Component: unknown parameter reference ${value.param}.`);
        parametersMap[key]={param:value.param};
      } else parametersMap[key]=finite(value,`object ${index+1}.${key}`);
    }
    const transform=object.transform||{};
    const vector=(v,fallback,label)=>{const a=v??fallback;if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))throw new TypeError(`Component: ${label} must be a finite XYZ vector.`);return [...a];};
    return {id:String(object.id||`part-${index+1}`),name:String(object.name||`Elem ${index+1}`),type:object.type,parameters:parametersMap,
      transform:{position:vector(transform.position,[0,0,0],"position"),rotationDeg:vector(transform.rotationDeg,[0,0,0],"rotation"),scale:vector(transform.scale,[1,1,1],"scale")}};
  });
  return {schemaVersion:1,id,name,description:String(input.description||""),parameters,objects};
}
export function instantiateComponent(definition,overrides={}, {idPrefix="component",groupId=null}={}) {
  const def=createComponentDefinition(definition),values={};
  for(const p of def.parameters) {
    const value=finite(overrides[p.key]??p.default,p.key);
    if(value<p.min||value>p.max) throw new RangeError(`Component: ${p.label} must be between ${p.min} and ${p.max} ${p.unit}.`);
    values[p.key]=value;
  }
  const suffix=String(idPrefix).trim();
  if(!suffix) throw new TypeError("Component: idPrefix is required.");
  return def.objects.map((part,index)=>{
    const parameters={};
    for(const [key,value] of Object.entries(part.parameters)) parameters[key]=value&&typeof value==="object"?values[value.param]:value;
    return {id:`${suffix}-${part.id||index+1}`,name:part.name,type:part.type,parameters,
      transform:clone(part.transform),visible:true,locked:false,groupId,color:"#B7C94A",
      metadata:{componentId:def.id,componentSchemaVersion:def.schemaVersion,componentParameterValues:clone(values)}};
  });
}
