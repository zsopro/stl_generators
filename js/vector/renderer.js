import {bounds} from "./objectModel.js";
import {getSelectionHandles,getRotatedBounds} from "../interaction/selectionHandles.js";
import {svgPathData} from "./svgPath.js";
import {serializeVectorDocumentToSvg} from "./svgDocument.js";
const NS="http://www.w3.org/2000/svg";
const el=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
export function pathData(points,closed=false){return svgPathData(points,{closed});}
function makeObjectNode(o){
 if(o.type==="image"&&(o.imageData||o.imageSource)){const node=el("image",{x:o.x,y:o.y,width:o.w,height:o.h,href:o.imageData||o.imageSource,preserveAspectRatio:o.imagePreserveAspectRatio||"xMidYMid meet"});if(o.rotation)node.setAttribute("transform",`rotate(${o.rotation} ${o.x+o.w/2} ${o.y+o.h/2})`);return node;}
 if(o.type==="compoundPath"){const rings=o.rings||[];return el("path",{d:rings.map(ring=>pathData(ring.points,true)).join(" "), "fill-rule":o.fillRule||"evenodd"});}
 if(o.type==="text"){const n=el("text",{x:o.x,y:o.y+o.fontSize,"font-size":o.fontSize,"font-family":o.fontFamily||"Arial","font-weight":o.fontWeight||"normal","font-style":o.fontStyle||"normal","text-anchor":o.textAnchor||"start","dominant-baseline":o.dominantBaseline||"alphabetic",fill:o.fillPattern?("url(#pattern-"+o.id+")"):o.fillGradient?("url(#gradient-"+o.id+")"):o.fill==="none"?o.stroke:o.fill,stroke:o.stroke==="none"?"none":o.stroke,"stroke-width":o.strokeWidth});if(o.rotation)n.setAttribute("transform",`rotate(${o.rotation} ${o.x} ${o.y+o.fontSize})`);n.textContent=o.text||"";return n;}
 if(o.type==="rect")return el("rect",{x:o.x,y:o.y,width:o.w,height:o.h});
 if(o.type==="roundedRect")return el("rect",{x:o.x,y:o.y,width:o.w,height:o.h,rx:Math.min(o.cornerRadius||4,Math.abs(o.w)/2,Math.abs(o.h)/2),ry:Math.min(o.cornerRadius||4,Math.abs(o.w)/2,Math.abs(o.h)/2)});
 if(o.type==="ellipse")return el("ellipse",{cx:o.x+o.w/2,cy:o.y+o.h/2,rx:Math.abs(o.w/2),ry:Math.abs(o.h/2)});
 if(o.type==="line")return el("line",{x1:o.x,y1:o.y,x2:o.x+o.w,y2:o.y+o.h});
 if(o.type==="bezier"||o.type==="polygon"||o.type==="star"||o.type==="polyline"&&o.closed)return el("path",{d:pathData(o.points,o.closed||o.type==="polygon"||o.type==="star")});
 return el("polyline",{points:(o.points||[]).map(p=>p.x+","+p.y).join(" ")});
}
function styleObject(n,o){n.setAttribute("opacity",o.opacity??1);if(o.type!=="image"){if(o.type!=="text")n.setAttribute("fill",o.fillPattern?("url(#pattern-"+o.id+")"):o.fillGradient?("url(#gradient-"+o.id+")"):(["polygon","star","compoundPath"].includes(o.type)?o.fill:(["line","polyline","freehand","bezier"].includes(o.type)?"none":o.fill)));if(o.clipPathData)n.setAttribute("clip-path","url(#clip-"+o.id+")");n.setAttribute("fill-opacity",o.fillOpacity??1);n.setAttribute("stroke-opacity",o.strokeOpacity??1);if(o.type!=="text"||o.stroke!=="none"){n.setAttribute("stroke",o.stroke);n.setAttribute("stroke-width",o.strokeWidth);}n.setAttribute("stroke-linejoin",o.strokeLinejoin||"round");n.setAttribute("stroke-linecap",o.strokeLinecap||"round");n.setAttribute("vector-effect","non-scaling-stroke");}return n;}
function appendPatternNode(parent,item){const node=el(item.tag,item.attributes||{});for(const child of item.children||[])appendPatternNode(node,child);parent.append(node);}
function appendGradientDefs(host,objects){
 const definitions=objects.filter(object=>object.fillGradient||object.fillPattern||object.clipPathData);
 if(!definitions.length)return;
 const defs=el("defs");
 for(const object of definitions){
  if(object.clipPathData){const clip=el("clipPath",{id:"clip-"+object.id});clip.append(el("path",{d:object.clipPathData.pathD,"clip-rule":object.clipPathData.clipRule||"nonzero"}));defs.append(clip);}
  if(object.fillPattern){const pattern=object.fillPattern,node=el("pattern",{id:"pattern-"+object.id,...(pattern.attributes||{})});for(const child of pattern.children||[])appendPatternNode(node,child);defs.append(node);}
  if(!object.fillGradient)continue;
  const gradient=object.fillGradient,attrs=gradient.attributes||{},tag=gradient.type==="radialGradient"?"radialGradient":"linearGradient";
  const allowed=tag==="linearGradient"?["x1","y1","x2","y2","gradientUnits","gradientTransform","spreadMethod"]:["cx","cy","r","fx","fy","fr","gradientUnits","gradientTransform","spreadMethod"];
  const values={id:"gradient-"+object.id};
  for(const key of allowed)if(attrs[key]!==undefined)values[key]=attrs[key];
  const node=el(tag,values);
  for(const stop of gradient.stops||[])node.append(el("stop",{offset:stop.offset,"stop-color":stop.color,"stop-opacity":stop.opacity??1}));
  defs.append(node);
 }
 host.append(defs);
}
export function render(doc,art,selection,selectedIds=[],activeNode=null){
 const hitLayer=document.getElementById("hitLayer");
 const selected=new Set(Array.isArray(selectedIds)?selectedIds:[selectedIds]),layers=doc.layers||[],layerMap=new Map(layers.map((layer,index)=>[layer.id,{...layer,index}]));
 art.replaceChildren();selection.replaceChildren();hitLayer?.replaceChildren();
 appendGradientDefs(art,doc.objects||[]);
 const objects=[...doc.objects].sort((a,b)=>(layerMap.get(a.layerId)?.index??0)-(layerMap.get(b.layerId)?.index??0));
 for(const o of objects){
  const layer=layerMap.get(o.layerId);if(o.visible===false||layer?.visible===false)continue;
  const n=styleObject(makeObjectNode(o),o);if(o.rotation)n.setAttribute("transform",`rotate(${o.rotation} ${o.x+o.w/2} ${o.y+o.h/2})`);n.dataset.id=o.id;n.dataset.layerId=o.layerId||"";if(layer?.locked)n.setAttribute("opacity",".55");art.append(n);
  if(hitLayer){
   const hit=["image","text"].includes(o.type)?el("rect",{x:o.x,y:o.y,width:Math.max(.01,Math.abs(o.w||0)),height:Math.max(.01,Math.abs(o.h||0))}):makeObjectNode(o);if(o.rotation)hit.setAttribute("transform",`rotate(${o.rotation} ${o.x+o.w/2} ${o.y+o.h/2})`);
   const closed=["rect","roundedRect","ellipse","polygon","star","compoundPath"].includes(o.type)||(o.closed&&["polyline","bezier","freehand"].includes(o.type));
   hit.setAttribute("fill",closed||["image","text"].includes(o.type)?"transparent":"none");
   hit.setAttribute("stroke","transparent");hit.setAttribute("stroke-width","14");hit.setAttribute("stroke-linecap","round");hit.setAttribute("stroke-linejoin","round");hit.setAttribute("vector-effect","non-scaling-stroke");hit.setAttribute("pointer-events","all");hit.dataset.id=o.id;hit.dataset.hitTarget="true";hitLayer.append(hit);
  }
  if(selected.has(o.id)){
   const rawBounds=bounds(o),b=getRotatedBounds(rawBounds,o.rotation||0),svg=selection.ownerSVGElement,screenScale=svg?.getBoundingClientRect().width/Math.max(1,doc.width)||1;
   selection.append(el("rect",{x:b.x-1,y:b.y-1,width:Math.max(2,b.w+2),height:Math.max(2,b.h+2),fill:"none",stroke:"#1683ff","stroke-width":.7,"stroke-dasharray":"2 1","pointer-events":"none","vector-effect":"non-scaling-stroke"}));
   if(selected.size===1&&!activeNode&&svg?.dataset.tool!=="node"){for(const handle of getSelectionHandles(b,{zoom:screenScale})){const node=el("circle",{cx:handle.x,cy:handle.y,r:handle.r,fill:handle.kind==="rotate"?"#f59e0b":"#fff",stroke:handle.kind==="rotate"?"#b45309":"#0878e8","stroke-width":Math.max(.45,1/screenScale),"pointer-events":"all","vector-effect":"non-scaling-stroke"});node.dataset.id=o.id;node.dataset.transformHandle=handle.name;node.dataset.transformKind=handle.kind;selection.append(node);}}
   if(["polyline","polygon","star","freehand","bezier"].includes(o.type))for(let i=0;i<o.points.length;i++){const p=o.points[i];if(o.type==="bezier")for(const side of ["in","out"])if(p[side]){const h=p[side];selection.append(el("line",{x1:p.x,y1:p.y,x2:h.x,y2:h.y,stroke:"#1683ff","stroke-width":.45,"pointer-events":"none"}));const handle=el("circle",{cx:h.x,cy:h.y,r:1.5,fill:"#60a5fa",stroke:"#0756a5","stroke-width":.5});handle.dataset.handle=side;handle.dataset.node=i;handle.dataset.id=o.id;selection.append(handle);}
    const isActive=activeNode&&activeNode.id===o.id&&activeNode.index===i,h=el("circle",{cx:p.x,cy:p.y,r:isActive?2.8:2.1,fill:isActive?"#f59e0b":"#fff",stroke:"#0878e8","stroke-width":.8});h.dataset.node=i;h.dataset.id=o.id;selection.append(h);
   }
  }
 }
}
export function exportSvg(doc){return serializeVectorDocumentToSvg(doc);}
