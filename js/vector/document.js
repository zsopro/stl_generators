import {normalizeOperation} from "./operationModel.js";
import {normalizePattern} from "./paint.js";
export const VERSION=9;

const makeLayer=(id,name,color="#60a5fa")=>({id,name,color,visible:true,locked:false});
export const createDocument=()=>({
  version:VERSION,name:"Új vektorterv",width:300,height:200,units:"mm",
  layers:[makeLayer("l1","1. réteg")],activeLayerId:"l1",nextLayerId:2,
  objects:[],nextId:1,nextGroupId:1
});

const num=v=>Number.isFinite(+v)?+v:0;
const clamp=(v,a,b,f)=>Math.max(a,Math.min(b,Number.isFinite(+v)?+v:f));
const safeColor=(v,f)=>typeof v==="string"&&(/^(#[0-9a-f]{3,8}|none|transparent)$/i.test(v))?v:f;
function normalizeGradient(value){
  if(!value||typeof value!=="object"||!["linearGradient","radialGradient"].includes(value.type))return null;
  const allowed=value.type==="linearGradient"?["x1","y1","x2","y2","gradientUnits","gradientTransform","spreadMethod"]:["cx","cy","r","fx","fy","fr","gradientUnits","gradientTransform","spreadMethod"];
  const attributes={};
  for(const key of allowed){const raw=value.attributes?.[key];if(typeof raw==="string"&&raw.length<=128&&!/[<>]/.test(raw))attributes[key]=raw;}
  const stops=Array.isArray(value.stops)?value.stops.slice(0,32).map(stop=>({
    offset:clamp(stop.offset,0,1,0),color:safeColor(stop.color,"#000000"),opacity:clamp(stop.opacity,0,1,1)
  })):[];
  return stops.length>=2?{type:value.type,attributes,stops}:null;
}
function normalizeAnalysisSource(value){
  if(!value||typeof value!=="object"||value.kind!=="m06-image-analysis")return null;
  const finite=(v,min,max,fallback)=>Number.isFinite(+v)?Math.max(min,Math.min(max,+v)):fallback;
  const positiveId=v=>Number.isInteger(+v)&&+v>0?+v:null;
  return {
    kind:"m06-image-analysis",engineVersion:String(value.engineVersion||"").slice(0,32),
    regionId:positiveId(value.regionId),ringId:positiveId(value.ringId),
    role:["outer","hole"].includes(value.role)?value.role:"outer",parentRingId:positiveId(value.parentRingId),
    sourceWidth:finite(value.sourceWidth,1,100000,1),sourceHeight:finite(value.sourceHeight,1,100000,1),
    areaPixels:finite(value.areaPixels,0,1e12,0),meanLuminance:finite(value.meanLuminance,0,255,0),
    meanRgb:Array.isArray(value.meanRgb)?[0,1,2].map(i=>finite(value.meanRgb[i],0,255,0)):[0,0,0],
    topologyValid:value.topologyValid===true,contourSimplified:value.contourSimplified===true,
    rawPointCount:Math.round(finite(value.rawPointCount,0,1000000,0)),
    vectorPointCount:Math.round(finite(value.vectorPointCount,0,1000000,0))
  };
}
function normalizePoint(p){
  return {
    x:num(p.x),y:num(p.y),
    in:p.in&&Number.isFinite(+p.in.x)&&Number.isFinite(+p.in.y)?{x:+p.in.x,y:+p.in.y}:null,
    out:p.out&&Number.isFinite(+p.out.x)&&Number.isFinite(+p.out.y)?{x:+p.out.x,y:+p.out.y}:null,
    mode:["corner","smooth","symmetric"].includes(p.mode)?p.mode:"corner"
  };
}

export function normalizeDocument(data){
  if(!data||!Array.isArray(data.objects))throw new Error("Érvénytelen vektorprojekt.");
  const d=createDocument();
  d.name=String(data.name||d.name).slice(0,80);
  d.width=clamp(data.width,10,2000,300);d.height=clamp(data.height,10,2000,200);
  const rawLayers=Array.isArray(data.layers)?data.layers:[];
  const ids=new Set();
  d.layers=rawLayers.map((layer,index)=>{
    let id=String(layer.id||"l"+(index+1));if(ids.has(id)){id="l"+(index+1);while(ids.has(id))id="l"+(ids.size+1);}ids.add(id);
    return {id,name:String(layer.name||("Réteg "+(index+1))).slice(0,60),color:safeColor(layer.color,"#60a5fa"),visible:layer.visible!==false,locked:layer.locked===true};
  });
  if(!d.layers.length)d.layers=[makeLayer("l1","1. réteg")];
  const validLayerIds=new Set(d.layers.map(layer=>layer.id));
  d.activeLayerId=validLayerIds.has(String(data.activeLayerId||""))?String(data.activeLayerId):d.layers[0].id;
  d.objects=data.objects.map((o,i)=>({
    id:String(o.id||"v"+(i+1)),type:["rect","roundedRect","ellipse","line","polyline","polygon","star","freehand","bezier","compoundPath","text","image"].includes(o.type)?o.type:"rect",
    x:num(o.x),y:num(o.y),w:num(o.w),h:num(o.h),rotation:clamp(o.rotation,-36000,36000,0),
    points:Array.isArray(o.points)?o.points.filter(p=>Number.isFinite(+p.x)&&Number.isFinite(+p.y)).map(normalizePoint):[],
    rings:Array.isArray(o.rings)?o.rings.map((ring,index)=>({id:String(ring.id||index+1),role:ring.role==="hole"?"hole":"outer",parentRingId:ring.parentRingId??null,points:Array.isArray(ring.points)?ring.points.filter(p=>Number.isFinite(+p.x)&&Number.isFinite(+p.y)).map(normalizePoint):[],analysisSource:ring.analysisSource&&typeof ring.analysisSource==="object"?{...ring.analysisSource}:null})):[],
    fill:safeColor(o.fill,"none"),fillGradient:normalizeGradient(o.fillGradient),fillPattern:normalizePattern(o.fillPattern),clipPathData:o.clipPathData&&typeof o.clipPathData.pathD==="string"&&o.clipPathData.pathD.length<=100000&&/^[MLZmlz0-9eE+.,\s-]+$/.test(o.clipPathData.pathD)?{pathD:o.clipPathData.pathD,clipRule:o.clipPathData.clipRule==="evenodd"?"evenodd":"nonzero"}:null,stroke:safeColor(o.stroke,"#111827"),strokeWidth:clamp(o.strokeWidth,0,20,.5),fillRule:o.fillRule==="evenodd"?"evenodd":o.fillRule==="nonzero"?"nonzero":o.type==="compoundPath"?"evenodd":"nonzero",opacity:clamp(o.opacity,0,1,1),fillOpacity:clamp(o.fillOpacity,0,1,1),strokeOpacity:clamp(o.strokeOpacity,0,1,1),strokeLinecap:["butt","round","square"].includes(o.strokeLinecap)?o.strokeLinecap:"round",strokeLinejoin:["miter","round","bevel"].includes(o.strokeLinejoin)?o.strokeLinejoin:"round",
    visible:o.visible!==false,groupId:o.groupId?String(o.groupId):null,closed:o.closed===true,
    layerId:validLayerIds.has(String(o.layerId||""))?String(o.layerId):d.layers[0].id,
    operation:normalizeOperation(o.operation),analysisSource:normalizeAnalysisSource(o.analysisSource),
    text:typeof o.text==="string"?o.text.slice(0,2000):"",fontSize:clamp(o.fontSize,.1,500,12),fontFamily:typeof o.fontFamily==="string"?o.fontFamily.slice(0,80):"Arial",fontWeight:typeof o.fontWeight==="string"?o.fontWeight.slice(0,24):"normal",fontStyle:["normal","italic","oblique"].includes(o.fontStyle)?o.fontStyle:"normal",textAnchor:["start","middle","end"].includes(o.textAnchor)?o.textAnchor:"start",dominantBaseline:typeof o.dominantBaseline==="string"?o.dominantBaseline.slice(0,24):"alphabetic",cornerRadius:clamp(o.cornerRadius,0,500,4),
    imageSource:typeof o.imageSource==="string"&&/^data:image\/(png|jpeg|webp|gif|bmp);base64,/i.test(o.imageSource)?o.imageSource:"",imagePreserveAspectRatio:typeof o.imagePreserveAspectRatio==="string"?o.imagePreserveAspectRatio.slice(0,40):"xMidYMid meet",imageData:typeof o.imageData==="string"&&/^data:image\/png;base64,/i.test(o.imageData)?o.imageData:"",rasterWidth:clamp(o.rasterWidth,1,4096,0),rasterHeight:clamp(o.rasterHeight,1,4096,0),sourceWidth:clamp(o.sourceWidth,1,100000,0),sourceHeight:clamp(o.sourceHeight,1,100000,0),rasterOptions:o.rasterOptions&&typeof o.rasterOptions==="object"?{brightness:clamp(o.rasterOptions.brightness,-100,100,0),contrast:clamp(o.rasterOptions.contrast,-100,100,0),gamma:clamp(o.rasterOptions.gamma,.1,4,1),threshold:clamp(o.rasterOptions.threshold,0,255,128),dither:["none","threshold","floyd-steinberg","bayer"].includes(o.rasterOptions.dither)?o.rasterOptions.dither:"floyd-steinberg",maxSide:clamp(o.rasterOptions.maxSide,64,4096,1800),colorMode:o.rasterOptions.colorMode==="color"?"color":"grayscale",rotation:((Math.round(clamp(o.rasterOptions.rotation,0,270,0)/90)*90)%360),flipX:o.rasterOptions.flipX===true,flipY:o.rasterOptions.flipY===true,crop:(()=>{const c=o.rasterOptions.crop||{};const x=clamp(c.x,0,.99,0),y=clamp(c.y,0,.99,0);return{x,y,width:clamp(c.width,.01,1-x,1-x),height:clamp(c.height,.01,1-y,1-y)};})()}:null
  }));
  d.nextId=Math.max(d.objects.length+1,...d.objects.map(o=>parseInt(o.id.slice(1),10)+1||1));
  d.nextGroupId=Math.max(1,...d.objects.map(o=>parseInt(String(o.groupId||"").replace("g",""),10)+1||1));
  d.nextLayerId=Math.max(d.layers.length+1,...d.layers.map(layer=>parseInt(layer.id.replace(/^l/,""),10)+1||1));
  d.version=VERSION;return d;
}

export {clone,addObject,bounds} from "./objectModel.js";
