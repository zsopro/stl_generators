/**
 * M07.7 – pure Vector Document to SVG serialization.
 * No DOM/XMLSerializer dependency; supported document geometry remains editable SVG.
 */
import {svgPathData,compoundPathData} from "./svgPath.js";
const finite=value=>Number.isFinite(value);
const esc=value=>String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");
const n=value=>{if(!finite(Number(value)))throw new TypeError("Az SVG dokumentum nem véges geometriai értéket tartalmaz.");const v=Number(Number(value).toFixed(6));return Object.is(v,-0)?"0":String(v);};
const attrs=values=>Object.entries(values).filter(([,v])=>v!==undefined&&v!==null).map(([key,value])=>` ${key}="${esc(value)}"`).join("");
function style(object){
  const common={opacity:n(object.opacity??1),"fill-opacity":n(object.fillOpacity??1),"stroke-opacity":n(object.strokeOpacity??1),...(object.clipPathData?{"clip-path":"url(#clip-"+object.id+")"}:{})};
  if(object.type==="image")return common;
  if(object.type==="text")return {...common,fill:object.fillPattern?("url(#pattern-"+object.id+")"):object.fillGradient?("url(#gradient-"+object.id+")"):object.fill==="none"?object.stroke:object.fill,stroke:object.stroke,"stroke-width":n(object.strokeWidth??.5)};
  const fill=object.fillPattern?("url(#pattern-"+object.id+")"):object.fillGradient?("url(#gradient-"+object.id+")"):(["polygon","star","compoundPath"].includes(object.type)?object.fill:
    (["line","polyline","freehand","bezier"].includes(object.type)?"none":object.fill));
  return {...common,fill,stroke:object.stroke,"stroke-width":n(object.strokeWidth??.5),"stroke-linejoin":object.strokeLinejoin||"round","stroke-linecap":object.strokeLinecap||"round","fill-rule":object.fillRule||"nonzero","vector-effect":"non-scaling-stroke"};
}
function gradientMarkup(object){
 const gradient=object.fillGradient;if(!gradient)return "";
 const id="gradient-"+object.id,attrs=gradient.attributes||{},tag=gradient.type==="radialGradient"?"radialGradient":"linearGradient";
 const allowed=tag==="linearGradient"?["x1","y1","x2","y2","gradientUnits","gradientTransform","spreadMethod"]:["cx","cy","r","fx","fy","fr","gradientUnits","gradientTransform","spreadMethod"];
 const attributes=allowed.filter(key=>attrs[key]!==undefined).map(key=>" "+key+"=\""+esc(attrs[key])+"\"").join("");
 const stops=(gradient.stops||[]).map(stop=>"<stop offset=\""+n(stop.offset)+"\" stop-color=\""+esc(stop.color)+"\" stop-opacity=\""+n(stop.opacity??1)+"\"/>").join("");
 return "<"+tag+" id=\""+esc(id)+"\""+attributes+">"+stops+"</"+tag+">";
}
function patternNodeMarkup(node){const allowed=new Set(["g","rect","circle","ellipse","line","path","polygon","polyline"]);if(!node||!allowed.has(node.tag))return "";return "<"+node.tag+attrs(node.attributes||{})+">"+(node.children||[]).map(patternNodeMarkup).join("")+"</"+node.tag+">";}
function patternMarkup(object){const pattern=object.fillPattern;if(!pattern)return "";const allowed=["x","y","width","height","patternUnits","patternContentUnits","patternTransform","viewBox","preserveAspectRatio"],values={id:"pattern-"+object.id};for(const key of allowed)if(pattern.attributes?.[key]!==undefined)values[key]=pattern.attributes[key];return "<pattern"+attrs(values)+">"+(pattern.children||[]).map(patternNodeMarkup).join("")+"</pattern>";}
function clipPathMarkup(object){
 const clip=object.clipPathData;if(!clip)return "";
 return "<clipPath id=\"clip-"+esc(object.id)+"\"><path d=\""+esc(clip.pathD)+"\" clip-rule=\""+esc(clip.clipRule||"nonzero")+"\"/></clipPath>";
}
function geometryMarkup(object){
  const common=style(object),transform=object.rotation?{transform:`rotate(${n(object.rotation)} ${n(object.x+object.w/2)} ${n(object.y+object.h/2)})`}:{};
  const a={...common,...transform};
  if(object.type==="image"&&(object.imageData||object.imageSource))return `<image${attrs({x:n(object.x),y:n(object.y),width:n(object.w),height:n(object.h),href:object.imageData||object.imageSource,preserveAspectRatio:object.imagePreserveAspectRatio||"xMidYMid meet",...a})}/>`;
  if(object.type==="text")return `<text${attrs({x:n(object.x),y:n(object.y+(object.fontSize||12)),"font-size":n(object.fontSize||12),"font-family":object.fontFamily||"Arial","font-weight":object.fontWeight||"normal","font-style":object.fontStyle||"normal","text-anchor":object.textAnchor||"start","dominant-baseline":object.dominantBaseline||"alphabetic",...style(object),...(object.rotation?{transform:`rotate(${n(object.rotation)} ${n(object.x)} ${n(object.y+(object.fontSize||12))})`}:{})})}>${esc(object.text||"")}</text>`;
  if(object.type==="rect")return `<rect${attrs({x:n(object.x),y:n(object.y),width:n(object.w),height:n(object.h),...a})}/>`;
  if(object.type==="roundedRect"){const radius=Math.min(object.cornerRadius||4,Math.abs(object.w)/2,Math.abs(object.h)/2);return `<rect${attrs({x:n(object.x),y:n(object.y),width:n(object.w),height:n(object.h),rx:n(radius),ry:n(radius),...a})}/>`;}
  if(object.type==="ellipse")return `<ellipse${attrs({cx:n(object.x+object.w/2),cy:n(object.y+object.h/2),rx:n(Math.abs(object.w/2)),ry:n(Math.abs(object.h/2)),...a})}/>`;
  if(object.type==="line")return `<line${attrs({x1:n(object.x),y1:n(object.y),x2:n(object.x+object.w),y2:n(object.y+object.h),...a})}/>`;
  if(object.type==="compoundPath")return `<path${attrs({d:compoundPathData(object.rings||[]),"fill-rule":object.fillRule||"evenodd",...a})}/>`;
  if(["bezier","polygon","star"].includes(object.type)||(object.type==="polyline"&&object.closed))return `<path${attrs({d:svgPathData(object.points||[],{closed:object.closed||["polygon","star"].includes(object.type)}),...a})}/>`;
  if(object.type==="polyline"||object.type==="freehand")return `<polyline${attrs({points:(object.points||[]).map(point=>n(point.x)+","+n(point.y)).join(" "),...a})}/>`;
  return "";
}
export function serializeVectorDocumentToSvg(document){
  if(!document||!Array.isArray(document.objects)||!Array.isArray(document.layers)||!finite(document.width)||!finite(document.height)||document.width<=0||document.height<=0)
    throw new TypeError("Érvényes Vector Document szükséges az SVG exporthoz.");
  const layerMap=new Map(document.layers.map(layer=>[layer.id,layer]));
  const objects=[...document.objects].sort((a,b)=>document.layers.findIndex(layer=>layer.id===a.layerId)-document.layers.findIndex(layer=>layer.id===b.layerId));
  const visible=objects.filter(object=>object.visible!==false&&layerMap.get(object.layerId)?.visible!==false);
  const definitions=visible.map(object=>gradientMarkup(object)+patternMarkup(object)+clipPathMarkup(object)).join("");
  const body=visible.map(geometryMarkup).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(document.width)}mm" height="${n(document.height)}mm" viewBox="0 0 ${n(document.width)} ${n(document.height)}">${definitions?"<defs>"+definitions+"</defs>":""}${body}</svg>`;
}
