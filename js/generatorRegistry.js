/**
 * Shared generator registry.
 * Generator-specific algorithms and Inspector renderers are owned by generator modules.
 */
import { buildLithophaneHeightData } from "./generators/lithophane/model.js";
import { renderLithophaneInspector } from "./generators/lithophane/inspector.js";
import { buildEmbossHeightData } from "./generators/emboss/model.js";
import { renderEmbossInspector } from "./generators/emboss/inspector.js";
import { buildGeneratorHeightData } from "./generatorParameterEngine.js";
import { mountGeneratorParameterForm } from "./generatorParameterForm.js";
import { buildPrimitiveGeometry } from "./parametric3d/primitiveGeometry.js";
import { createGenericAsset } from "./genericAssetCore.js";
import { validateGeneratorParameters } from "./generatorParameterEngine.js";

const definitions = new Map();

function normalizeDefinition(definition) {
  if (!definition || typeof definition !== "object") throw new TypeError("Generator Registry: definition is required.");
  const id = String(definition.id || "").trim();
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(id)) throw new Error("Generator Registry: invalid generator id.");
  if (!definition.labelKey || typeof definition.labelKey !== "string") throw new Error(`Generator Registry: ${id} requires a labelKey.`);
  return Object.freeze({
    ...definition,
    id,
    contractVersion: Number.isInteger(definition.contractVersion) ? definition.contractVersion : 1,
    capabilities: Object.freeze([...(definition.capabilities || [])]),
    parameterSchema: definition.parameterSchema || null,
    engine: definition.engine || null,
    assetAdapter: definition.assetAdapter || null,
    buildHeightData: typeof definition.buildHeightData === "function" ? definition.buildHeightData : null,
    buildAsset: typeof definition.buildAsset === "function" ? definition.buildAsset : null,
    renderInspector: typeof definition.renderInspector === "function" ? definition.renderInspector : null
  });
}

function addBuiltIn(definition) { const normalized = normalizeDefinition(definition); definitions.set(normalized.id, normalized); }

addBuiltIn({
  id: "lithophane", labelKey: "tool.lithophane", settingsTitleKey: "group.litho",
  capabilities: ["image-input", "heightmap", "mesh", "stl", "3mf"],
  parameterSchema:{version:1,parameters:[
    {key:"minThicknessMm",label:"Minimális vastagság",type:"number",min:.2,max:5,default:.8,unit:"mm"},
    {key:"maxThicknessMm",label:"Maximális vastagság",type:"number",min:.3,max:10,default:3.2,unit:"mm"},
    {key:"invertRelief",label:"Domborítás invertálása",type:"boolean",default:false}
  ]},
  engine: "legacy-studio", assetAdapter: "studio-model-v1",
  buildHeightData: buildLithophaneHeightData, renderInspector: renderLithophaneInspector
});
addBuiltIn({
  id: "emboss", labelKey: "tool.emboss", settingsTitleKey: "group.emboss",
  capabilities: ["image-input", "heightmap", "relief", "mesh", "stl", "3mf"],
  parameterSchema:{version:1,parameters:[
    {key:"baseThicknessMm",label:"Alapvastagság",type:"number",min:.2,max:20,default:1.8,unit:"mm"},
    {key:"reliefDepthMm",label:"Domborítás mélysége",type:"number",min:0,max:10,default:2.2,unit:"mm"},
    {key:"twoSided",label:"Kétoldalas dombormű",type:"boolean",default:true},
    {key:"mirrorBack",label:"Hátoldal tükrözése",type:"boolean",default:true,visibleWhen:{twoSided:true}},
    {key:"invertRelief",label:"Domborítás invertálása",type:"boolean",default:false}
  ]},
  engine: "legacy-studio", assetAdapter: "studio-model-v1",
  buildHeightData: buildEmbossHeightData, renderInspector: renderEmbossInspector
});
addBuiltIn({
  id: "keychain", labelKey: "tool.keychain", settingsTitleKey: "group.keychain",
  capabilities: ["parametric-geometry", "holes", "multi-text", "mesh", "stl", "3mf"],
  parameterSchema:{version:1,parameters:[
    {key:"shape",label:"Alapforma",type:"enum",options:["rounded","rectangle","pill","circle","ellipse","hexagon","octagon","shield","tag","diamond","star"],default:"rounded"},
    {key:"width",label:"Szélesség",type:"number",min:25,max:100,default:60,unit:"mm"},
    {key:"height",label:"Magasság",type:"number",min:18,max:70,default:28,unit:"mm"},
    {key:"thickness",label:"Alapvastagság",type:"number",min:2,max:8,step:.2,default:3,unit:"mm"},
    {key:"relief",label:"Felirat Z-magassága",type:"number",min:.4,max:3,step:.1,default:1,unit:"mm"},
    {key:"showHole",label:"Kulcskarikának való furat",type:"boolean",default:true},
    {key:"holeX",label:"Furat vízszintes pozíciója",type:"integer",min:-80,max:80,default:-60,unit:"%"},
    {key:"holeY",label:"Furat függőleges pozíciója",type:"integer",min:-80,max:80,default:0,unit:"%"},
    {key:"holeDiameter",label:"Furat átmérője",type:"number",min:3,max:10,step:.5,default:6.5,unit:"mm"}
  ]},
  engine: "threejs-keychain", assetAdapter: "three-object-v1"
});

function weldPrimitiveGeometry(geometry){
 const positions=[],indices=[],lookup=new Map();
 for(const sourceIndex of geometry.indices){
  const point=[geometry.positions[sourceIndex*3],geometry.positions[sourceIndex*3+1],geometry.positions[sourceIndex*3+2]];
  const key=point.map(value=>Math.round(Number(value)*1e6)).join(":");
  let target=lookup.get(key);
  if(target===undefined){target=positions.length/3;lookup.set(key,target);positions.push(...point);}
  indices.push(target);
 }
 return {positions:Float32Array.from(positions),indices:Uint32Array.from(indices)};
}
const primitiveSchemas={
 "parametric-box":{version:1,parameters:[
  {key:"widthMm",label:"Szélesség",type:"number",min:1,max:1000,default:20,unit:"mm"},
  {key:"depthMm",label:"Mélység",type:"number",min:1,max:1000,default:20,unit:"mm"},
  {key:"heightMm",label:"Magasság",type:"number",min:1,max:1000,default:20,unit:"mm"}
 ]},
 "parametric-cylinder":{version:1,parameters:[
  {key:"radiusBottomMm",label:"Alsó sugár",type:"number",min:.5,max:500,default:10,unit:"mm"},
  {key:"radiusTopMm",label:"Felső sugár",type:"number",min:0,max:500,default:10,unit:"mm"},
  {key:"heightMm",label:"Magasság",type:"number",min:1,max:1000,default:20,unit:"mm"},
  {key:"radialSegments",label:"Körfelbontás",type:"integer",min:8,max:256,step:1,default:48}
 ]},
 "parametric-sphere":{version:1,parameters:[
  {key:"radiusMm",label:"Sugár",type:"number",min:.5,max:500,default:10,unit:"mm"},
  {key:"widthSegments",label:"Vízszintes felbontás",type:"integer",min:8,max:256,default:48},
  {key:"heightSegments",label:"Függőleges felbontás",type:"integer",min:4,max:256,default:24}
 ]},
 "parametric-cone":{version:1,parameters:[
  {key:"radiusMm",label:"Sugár",type:"number",min:.5,max:500,default:10,unit:"mm"},
  {key:"heightMm",label:"Magasság",type:"number",min:1,max:1000,default:20,unit:"mm"},
  {key:"radialSegments",label:"Körfelbontás",type:"integer",min:8,max:256,default:48}
 ]}
};
for(const [id,parameterSchema] of Object.entries(primitiveSchemas)){
 const type=id.slice("parametric-".length);
 addBuiltIn({id,labelKey:"generator."+type,settingsTitleKey:"generator."+type,
  capabilities:["parametric-geometry","mesh","stl","3mf"],parameterSchema,engine:"primitive-geometry-v1",assetAdapter:"generic-asset-v1",
  buildAsset(input={}){const values=validateGeneratorParameters(parameterSchema,input);const geometry=weldPrimitiveGeometry(buildPrimitiveGeometry(type,values));
   return createGenericAsset({id:"generated-"+type,name:type[0].toUpperCase()+type.slice(1),source:{type:"parametric-generator",generatorId:id,contractVersion:1},unit:"mm",
    meshes:[{id:type,name:type,positions:geometry.positions,indices:geometry.indices,metadata:{generatorId:id,parameters:values}}],metadata:{generatorId:id,parameters:values}});
  }
 });
}
export const GENERATOR_REGISTRY = new Proxy(Object.create(null), {
  get: (_, id) => definitions.get(String(id)),
  ownKeys: () => [...definitions.keys()],
  getOwnPropertyDescriptor: (_, id) => definitions.has(String(id))
    ? { enumerable: true, configurable: true, value: definitions.get(String(id)), writable: false } : undefined,
  set: () => false,
  deleteProperty: () => false
});

export function registerGeneratorDefinition(definition, { replace = false } = {}) {
  const normalized = normalizeDefinition(definition);
  if (definitions.has(normalized.id) && !replace) throw new Error(`Generator Registry: ${normalized.id} is already registered.`);
  definitions.set(normalized.id, normalized);
  return normalized;
}
export function unregisterGeneratorDefinition(id) {
  if (id === "lithophane" || id === "emboss" || id === "keychain" || Object.hasOwn(primitiveSchemas,String(id))) return false;
  return definitions.delete(String(id));
}
export function getGeneratorDefinition(id) { return definitions.get(String(id)) || null; }
export function buildRegisteredGeneratorAsset(id,input={}) { const definition=getGeneratorDefinition(id); if(!definition?.buildAsset)throw new Error("Generator Registry: "+id+" has no Generic Asset builder."); return definition.buildAsset(input); }
export function isRegisteredGenerator(id) { return definitions.has(String(id)); }
export function listGeneratorDefinitions() { return [...definitions.values()]; }
export function buildRegisteredGeneratorHeightData(id,input={}) {
  const definition=getGeneratorDefinition(id);
  if(!definition)throw new Error("Generator Registry: unknown generator "+id+".");
  return buildGeneratorHeightData(definition,input);
}

/** Mount the shared, schema-driven editor for any registered generator. */
export function mountRegisteredGeneratorParameterForm(id,container,{values={},onChange=()=>{},validateValues,documentRef=globalThis.document}={}){
  const definition=getGeneratorDefinition(id);
  if(!definition)throw new Error("Generator Registry: unknown generator "+id+".");
  if(!definition.parameterSchema)throw new Error("Generator Registry: "+id+" has no parameter schema.");
  return mountGeneratorParameterForm(container,{schema:definition.parameterSchema,values,onChange,validateValues,documentRef});
}
