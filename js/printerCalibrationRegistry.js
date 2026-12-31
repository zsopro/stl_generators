import {validateGeneratorParameters} from "./generatorParameterEngine.js";
import {
 createDimensionalCube,createTemperatureTower,createRetractionTower,createFlowWall,createBridgingTest
} from "./printerCalibrationModels.js";

const definitions=[
 {id:"dimensional-cube",label:"Dimensional accuracy cube",description:"Hollow dimensional coupon for X/Y/Z and wall checks.",build:createDimensionalCube,schema:{version:1,parameters:[
  {key:"size",label:"Élhossz",type:"number",min:10,max:100,step:1,default:20,unit:"mm"},
  {key:"wall",label:"Falvastagság",type:"number",min:.4,max:5,step:.1,default:1.2,unit:"mm"},
  {key:"height",label:"Magasság",type:"number",min:10,max:100,step:1,default:20,unit:"mm"}
 ]}},
 {id:"temperature-tower",label:"Temperature tower",description:"Stacked bands for recording a material temperature sweep.",build:createTemperatureTower,schema:{version:1,parameters:[
  {key:"base",label:"Kiinduló hőmérséklet",type:"number",min:180,max:300,step:5,default:220,unit:"°C"},
  {key:"step",label:"Lépésköz",type:"number",min:1,max:20,step:1,default:5,unit:"°C"},
  {key:"levels",label:"Szintek száma",type:"integer",min:2,max:20,step:1,default:6},
  {key:"section",label:"Szelvény mérete",type:"number",min:10,max:40,step:1,default:18,unit:"mm"},
  {key:"heightPerLevel",label:"Szintmagasság",type:"number",min:4,max:20,step:1,default:8,unit:"mm"},
  {key:"wall",label:"Falvastagság",type:"number",min:.4,max:3,step:.1,default:1.2,unit:"mm"}
 ]}},
 {id:"retraction-tower",label:"Retraction tower",description:"Stacked bands for retraction tuning.",build:createRetractionTower,schema:{version:1,parameters:[
  {key:"section",label:"Szelvény mérete",type:"number",min:10,max:40,step:1,default:20,unit:"mm"},
  {key:"height",label:"Teljes magasság",type:"number",min:20,max:120,step:1,default:40,unit:"mm"},
  {key:"wall",label:"Falvastagság",type:"number",min:.4,max:3,step:.1,default:1.2,unit:"mm"},
  {key:"levels",label:"Szintek száma",type:"integer",min:2,max:12,step:1,default:4}
 ]}},
 {id:"flow-wall",label:"Flow wall",description:"Single-wall extrusion-width and flow coupon.",build:createFlowWall,schema:{version:1,parameters:[
  {key:"length",label:"Hossz",type:"number",min:20,max:150,step:1,default:60,unit:"mm"},
  {key:"height",label:"Magasság",type:"number",min:5,max:60,step:1,default:20,unit:"mm"},
  {key:"thickness",label:"Falvastagság",type:"number",min:.4,max:3,step:.1,default:1.2,unit:"mm"},
  {key:"base",label:"Talp vastagsága",type:"number",min:.8,max:5,step:.1,default:2,unit:"mm"}
 ]}},
 {id:"bridging-test",label:"Bridging test",description:"Bridge span coupon with two supports.",build:createBridgingTest,schema:{version:1,parameters:[
  {key:"span",label:"Áthidalt távolság",type:"number",min:5,max:100,step:1,default:20,unit:"mm"},
  {key:"width",label:"Szélesség",type:"number",min:4,max:30,step:1,default:8,unit:"mm"},
  {key:"thickness",label:"Vastagság",type:"number",min:.4,max:3,step:.1,default:1.2,unit:"mm"},
  {key:"supportHeight",label:"Támaszok magassága",type:"number",min:3,max:20,step:1,default:8,unit:"mm"}
 ]}}
];
const registry=new Map(definitions.map(definition=>[definition.id,Object.freeze({...definition,schema:Object.freeze(definition.schema)})]));
export function listPrinterCalibrationModels(){return [...registry.values()].map(({id,label,description,schema})=>Object.freeze({id,label,description,schema}));}
export function getPrinterCalibrationModelDefinition(id){return registry.get(String(id))||null;}
export function buildPrinterCalibrationModel(id,input={}){
 const definition=getPrinterCalibrationModelDefinition(id);
 if(!definition)throw new Error("Unknown printer calibration model: "+id);
 const parameters=validateGeneratorParameters(definition.schema,input);
 const mesh=definition.build(parameters);
 return Object.freeze({...mesh,parameters,metadata:Object.freeze({...mesh.metadata,calibrationModelId:definition.id,parameterSchemaVersion:definition.schema.version})});
}
