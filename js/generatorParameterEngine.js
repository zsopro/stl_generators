/** Versioned parameter validation and dependency resolution for parametric generators. */
const TYPES=new Set(["number","integer","boolean","string","enum"]);
function visible(parameter,values){
 const rule=parameter.visibleWhen;if(!rule)return true;
 return Object.entries(rule).every(([key,expected])=>Array.isArray(expected)?expected.includes(values[key]):values[key]===expected);
}
export function validateGeneratorParameters(schema,input={}, {allowUnknown=false}={}){
 if(!schema||schema.version!==1||!Array.isArray(schema.parameters))throw new TypeError("Generator parameter schema v1 is required.");
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("Generator parameters must be an object.");
 const definitions=new Map();
 for(const parameter of schema.parameters){
  if(!parameter||typeof parameter.key!=="string"||!parameter.key.trim()||definitions.has(parameter.key))throw new TypeError("Generator parameter keys must be unique non-empty strings.");
  if(!TYPES.has(parameter.type||"number"))throw new TypeError("Unsupported generator parameter type.");
  definitions.set(parameter.key,parameter);
 }
 if(!allowUnknown)for(const key of Object.keys(input))if(!definitions.has(key))throw new Error("Unknown generator parameter: "+key);
 const values={};
 for(const parameter of schema.parameters){
  const supplied=Object.hasOwn(input,parameter.key),raw=supplied?input[parameter.key]:parameter.default;
  if(!visible(parameter,{...values,...input})){if(supplied)throw new Error(parameter.key+" is not available for the selected parameter state.");continue;}
  if(raw===undefined||raw===null){if(parameter.required)throw new TypeError("Missing required generator parameter: "+parameter.key);continue;}
  let value=raw;
  if(parameter.type==="number"||parameter.type==="integer"){
   value=Number(raw);if(!Number.isFinite(value))throw new TypeError(parameter.key+" must be finite.");
   if(parameter.type==="integer"&&!Number.isInteger(value))throw new TypeError(parameter.key+" must be an integer.");
   if(parameter.min!==undefined&&value<parameter.min||parameter.max!==undefined&&value>parameter.max)throw new RangeError(parameter.key+" is outside its allowed range.");
   if(parameter.step!==undefined&&Math.abs((value-(parameter.min||0))/parameter.step-Math.round((value-(parameter.min||0))/parameter.step))>1e-8)throw new RangeError(parameter.key+" does not match the required step.");
  }else if(parameter.type==="boolean"){if(typeof value!=="boolean")throw new TypeError(parameter.key+" must be boolean.");}
  else if(parameter.type==="enum"){if(!Array.isArray(parameter.options)||!parameter.options.includes(value))throw new RangeError(parameter.key+" has an unsupported option.");}
  else if(typeof value!=="string")throw new TypeError(parameter.key+" must be a string.");
  values[parameter.key]=value;
 }
 for(const parameter of schema.parameters){
  if(!visible(parameter,values))continue;
  if(parameter.requires&&values[parameter.key]!==undefined){
   for(const [key,expected] of Object.entries(parameter.requires)){
    if(Array.isArray(expected)?!expected.includes(values[key]):values[key]!==expected)throw new Error(parameter.key+" requires "+key+" to match its dependency.");
   }
  }
 }
 return Object.freeze(values);
}
export function buildGeneratorHeightData(definition,input={}){
 if(!definition||typeof definition.buildHeightData!=="function")throw new TypeError("A generator with buildHeightData is required.");
 const values=definition.parameterSchema?validateGeneratorParameters(definition.parameterSchema,input,{allowUnknown:true}):input;
 return definition.buildHeightData({...input,...values});
}
