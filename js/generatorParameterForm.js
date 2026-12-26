import {validateGeneratorParameters} from "./generatorParameterEngine.js";
export function getVisibleGeneratorParameters(schema,values={}){
 if(!schema||schema.version!==1||!Array.isArray(schema.parameters))throw new TypeError("Generator parameter schema v1 is required.");
 return schema.parameters.filter(parameter=>!parameter.visibleWhen||Object.entries(parameter.visibleWhen).every(([key,expected])=>Array.isArray(expected)?expected.includes(values[key]):values[key]===expected));
}
function normalizeVisibleInput(schema,values,validateValues){
 const visible=getVisibleGeneratorParameters(schema,values),input={};
 for(const parameter of visible)if(Object.hasOwn(values,parameter.key))input[parameter.key]=values[parameter.key];
 const normalized=validateGeneratorParameters(schema,input);\n if(typeof validateValues==="function")validateValues(normalized);\n return normalized;
}
/** Mounts accessible schema-driven controls; values are validated before onChange is called. */
export function mountGeneratorParameterForm(container,{schema,values={},onChange=()=>{},validateValues,documentRef=globalThis.document}={}){
 if(!container||typeof container.replaceChildren!=="function")throw new TypeError("A parameter form container is required.");
 if(!documentRef?.createElement)throw new TypeError("A DOM document is required to render generator parameters.");
 let current={...normalizeVisibleInput(schema,values,validateValues)};
 const form=documentRef.createElement("div");form.className="generator-parameter-form";
 const status=documentRef.createElement("p");status.className="generator-parameter-status";status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const controls=new Map();
 for(const parameter of schema.parameters){
  const label=documentRef.createElement("label");label.className="generator-parameter-field";label.dataset.parameterKey=parameter.key;
  const caption=documentRef.createElement("span");caption.textContent=parameter.label||parameter.key;
  let input;
  if(parameter.type==="boolean"){
   input=documentRef.createElement("input");input.type="checkbox";input.checked=current[parameter.key]??Boolean(parameter.default);
  }else if(parameter.type==="enum"){
   input=documentRef.createElement("select");
   for(const optionValue of parameter.options||[]){const option=documentRef.createElement("option");option.value=String(optionValue);option.textContent=String(optionValue);input.append(option);}
   input.value=String(current[parameter.key]??parameter.default??"");
  }else{
   input=documentRef.createElement("input");input.type=parameter.type==="string"?"text":"number";
   if(parameter.type==="number"||parameter.type==="integer"){if(parameter.min!==undefined)input.min=String(parameter.min);if(parameter.max!==undefined)input.max=String(parameter.max);input.step=String(parameter.step??(parameter.type==="integer"?1:"any"));}
   input.value=String(current[parameter.key]??parameter.default??"");
  }
  input.name=parameter.key;input.id="generator-param-"+parameter.key;input.setAttribute("aria-label",parameter.label||parameter.key);
  if(parameter.required)input.required=true;
  label.append(caption,input);
  if(parameter.unit){const unit=documentRef.createElement("small");unit.textContent=parameter.unit;label.append(unit);}
  form.append(label);controls.set(parameter.key,{parameter,label,input});
 }
 form.append(status);container.replaceChildren(form);
 const syncVisibility=()=>{const visible=new Set(getVisibleGeneratorParameters(schema,current).map(p=>p.key));for(const [key,item] of controls)item.label.hidden=!visible.has(key);};
 const commit=()=>{
  const candidate={...current};
  for(const [key,{parameter,input}] of controls){
   if(!getVisibleGeneratorParameters(schema,current).some(item=>item.key===key))continue;
   candidate[key]=parameter.type==="boolean"?input.checked:parameter.type==="number"||parameter.type==="integer"?input.value===""?undefined:Number(input.value):input.value;
  }
  for(const key of Object.keys(candidate))if(!getVisibleGeneratorParameters(schema,candidate).some(p=>p.key===key))delete candidate[key];
  try{
   const next=normalizeVisibleInput(schema,candidate,validateValues);
   current={...next};status.textContent="";status.dataset.error="false";syncVisibility();onChange(Object.freeze({...current}));return true;
  }catch(error){status.textContent=error.message||String(error);status.dataset.error="true";return false;}
 };
 for(const {input} of controls.values())input.addEventListener("change",commit);
 syncVisibility();
 return Object.freeze({
  getValues:()=>Object.freeze({...current}),
  setValues(nextValues={}){current={...normalizeVisibleInput(schema,nextValues,validateValues)};for(const [key,{parameter,input}] of controls){if(parameter.type==="boolean")input.checked=Boolean(current[key]??parameter.default);else input.value=String(current[key]??parameter.default??"");}syncVisibility();status.textContent="";},
  validate:()=>normalizeVisibleInput(schema,current),
  destroy(){container.replaceChildren();}
 });
}
