export const VERSION=4;

const makeLayer=(id,name,color="#60a5fa")=>({id,name,color,visible:true,locked:false});
export const createDocument=()=>({
  version:VERSION,name:"Új vektorterv",width:300,height:200,units:"mm",
  layers:[makeLayer("l1","1. réteg")],activeLayerId:"l1",nextLayerId:2,
  objects:[],nextId:1,nextGroupId:1
});

export function clone(value){return JSON.parse(JSON.stringify(value));}

export function addObject(doc,obj){
  const fallbackLayer=doc.layers?.[0]?.id||"l1";
  const layerId=doc.layers?.some(layer=>layer.id===obj.layerId)?obj.layerId:(doc.activeLayerId||fallbackLayer);
  const item={
    id:"v"+doc.nextId++,type:obj.type,x:obj.x??0,y:obj.y??0,w:obj.w??0,h:obj.h??0,
    points:Array.isArray(obj.points)?obj.points:[],fill:obj.fill??"none",
    stroke:obj.stroke??"#111827",strokeWidth:obj.strokeWidth??.5,
    visible:obj.visible!==false,groupId:obj.groupId??null,closed:obj.closed===true,layerId
  };
  doc.objects.push(item);return item;
}

const num=v=>Number.isFinite(+v)?+v:0;
const clamp=(v,a,b,f)=>Math.max(a,Math.min(b,Number.isFinite(+v)?+v:f));
const safeColor=(v,f)=>typeof v==="string"&&(/^(#[0-9a-f]{3,8}|none|transparent)$/i.test(v))?v:f;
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
    id:String(o.id||"v"+(i+1)),type:["rect","ellipse","line","polyline","freehand","bezier"].includes(o.type)?o.type:"rect",
    x:num(o.x),y:num(o.y),w:num(o.w),h:num(o.h),
    points:Array.isArray(o.points)?o.points.filter(p=>Number.isFinite(+p.x)&&Number.isFinite(+p.y)).map(normalizePoint):[],
    fill:safeColor(o.fill,"none"),stroke:safeColor(o.stroke,"#111827"),strokeWidth:clamp(o.strokeWidth,0,20,.5),
    visible:o.visible!==false,groupId:o.groupId?String(o.groupId):null,closed:o.closed===true,
    layerId:validLayerIds.has(String(o.layerId||""))?String(o.layerId):d.layers[0].id
  }));
  d.nextId=Math.max(d.objects.length+1,...d.objects.map(o=>parseInt(o.id.slice(1),10)+1||1));
  d.nextGroupId=Math.max(1,...d.objects.map(o=>parseInt(String(o.groupId||"").replace("g",""),10)+1||1));
  d.nextLayerId=Math.max(d.layers.length+1,...d.layers.map(layer=>parseInt(layer.id.replace(/^l/,""),10)+1||1));
  d.version=VERSION;return d;
}

export function bounds(o){
  if(o.points?.length){
    const pts=[];for(const p of o.points){pts.push(p);if(p.in)pts.push(p.in);if(p.out)pts.push(p.out);}
    const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
    return{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
  }
  return{x:o.x,y:o.y,w:o.w,h:o.h};
}
