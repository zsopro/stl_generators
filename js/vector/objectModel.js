import {normalizeOperation} from "./operationModel.js";
export function clone(value){return JSON.parse(JSON.stringify(value));}

export function addObject(doc,obj){
  const fallbackLayer=doc.layers?.[0]?.id||"l1";
  const layerId=doc.layers?.some(layer=>layer.id===obj.layerId)?obj.layerId:(doc.activeLayerId||fallbackLayer);
  const item={
    id:"v"+doc.nextId++,type:obj.type,x:obj.x??0,y:obj.y??0,w:obj.w??0,h:obj.h??0,rotation:obj.rotation??0,
    points:Array.isArray(obj.points)?obj.points:[],rings:Array.isArray(obj.rings)?obj.rings:[],fill:obj.fill??"none",fillGradient:obj.fillGradient??null,fillPattern:obj.fillPattern??null,clipPathData:obj.clipPathData??null,
    stroke:obj.stroke??"#111827",strokeWidth:obj.strokeWidth??.5,fillRule:obj.fillRule??(obj.type==="compoundPath"?"evenodd":"nonzero"),opacity:obj.opacity??1,fillOpacity:obj.fillOpacity??1,strokeOpacity:obj.strokeOpacity??1,strokeLinecap:obj.strokeLinecap??"round",strokeLinejoin:obj.strokeLinejoin??"round",
    visible:obj.visible!==false,groupId:obj.groupId??null,closed:obj.closed===true,operation:normalizeOperation(obj.operation),analysisSource:obj.analysisSource??null,text:obj.text??"",fontSize:obj.fontSize??12,fontFamily:obj.fontFamily??"Arial",fontWeight:obj.fontWeight??"normal",fontStyle:obj.fontStyle??"normal",textAnchor:obj.textAnchor??"start",dominantBaseline:obj.dominantBaseline??"alphabetic",cornerRadius:obj.cornerRadius??4,imageSource:obj.imageSource??"",imageData:obj.imageData??"",imagePreserveAspectRatio:obj.imagePreserveAspectRatio??"xMidYMid meet",rasterWidth:obj.rasterWidth??0,rasterHeight:obj.rasterHeight??0,sourceWidth:obj.sourceWidth??0,sourceHeight:obj.sourceHeight??0,rasterOptions:obj.rasterOptions??null,layerId
  };
  doc.objects.push(item);return item;
}

export function bounds(object){
  if(object.type==="text")return{x:object.x-(object.textAnchor==="middle"?(object.w||0)/2:object.textAnchor==="end"?(object.w||0):0),y:object.y,w:object.w||0,h:object.h||object.fontSize||12};
  if(object.points?.length||object.rings?.length){
    const points=[];
    const source=object.rings?.length?object.rings.flatMap(ring=>ring.points||[]):(object.points||[]);
    for(const point of source){points.push(point);if(point.in)points.push(point.in);if(point.out)points.push(point.out);}
    const xs=points.map(point=>point.x),ys=points.map(point=>point.y);
    return{x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
  }
  return{x:object.x,y:object.y,w:object.w,h:object.h};
}
