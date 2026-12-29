/**
 * M07.8 – editable SVG DOM import adapter.
 * Supports SVG geometry, viewBox alignment, simple embedded CSS, text,
 * embedded PNGs, local use references, nested transforms and compound holes.
 * External resources and advanced paint/filter effects are never fetched.
 */
import {parseSvgPathData} from "./svgPathParser.js";
import {pointInRing,signedArea,flattenCubicBezier} from "./geometry.js";

const finite=n=>Number.isFinite(n);
const IDENTITY=[1,0,0,1,0,0];
const PRESENTATION=["fill","stroke","stroke-width","fill-rule","visibility","display","opacity","fill-opacity","stroke-opacity","stroke-linecap","stroke-linejoin","color","font-family","font-size","font-weight","font-style","text-anchor","dominant-baseline","clip-path"];
const INHERITED=new Set(PRESENTATION.filter(key=>!["opacity","display","clip-path"].includes(key)));
const multiply=(a,b)=>[
 a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],
 a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],
 a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]
];
const point=(p,m)=>({x:m[0]*p.x+m[2]*p.y+m[4],y:m[1]*p.x+m[3]*p.y+m[5]});
const magnitude=(x,y)=>Math.hypot(x,y);
function parseTransform(value=""){
 let matrix=IDENTITY.slice(),match,re=/([a-zA-Z]+)\s*\(([^)]*)\)/g,last=0;
 while((match=re.exec(value))){
  if(value.slice(last,match.index).trim().replace(/,/g,""))throw new SyntaxError("Hibás SVG transzformáció.");
  last=re.lastIndex;
  const values=match[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
  if(!values.every(finite))throw new SyntaxError("Hibás SVG transzformáció.");
  let next=IDENTITY.slice();
  switch(match[1]){
   case "matrix":if(values.length!==6)throw new SyntaxError("A matrix transzformáció 6 értéket igényel.");next=values;break;
   case "translate":if(!values.length||values.length>2)throw new SyntaxError("Hibás translate transzformáció.");next[4]=values[0]||0;next[5]=values[1]||0;break;
   case "scale":if(!values.length||values.length>2)throw new SyntaxError("Hibás scale transzformáció.");next[0]=values[0];next[3]=values.length>1?values[1]:values[0];break;
   case "rotate":{if(!values.length||values.length===2||values.length>3)throw new SyntaxError("Hibás rotate transzformáció.");const a=values[0]*Math.PI/180,c=Math.cos(a),s=Math.sin(a);next=[c,s,-s,c,0,0];if(values.length===3)next=multiply(multiply([1,0,0,1,values[1],values[2]],next),[1,0,0,1,-values[1],-values[2]]);break;}
   case "skewX":if(values.length!==1)throw new SyntaxError("Hibás skewX transzformáció.");next[2]=Math.tan(values[0]*Math.PI/180);break;
   case "skewY":if(values.length!==1)throw new SyntaxError("Hibás skewY transzformáció.");next[1]=Math.tan(values[0]*Math.PI/180);break;
   default:throw new SyntaxError("Nem támogatott SVG transzformáció: "+match[1]);
  }
  matrix=multiply(matrix,next);
 }
 if(value.slice(last).trim().replace(/,/g,""))throw new SyntaxError("Hibás SVG transzformáció.");
 return matrix;
}
function length(value,fallback=0){
 if(value==null||value==="")return fallback;
 const match=String(value).trim().match(/^([-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?)(mm|cm|in|pt|pc|px)?$/i);
 if(!match)throw new SyntaxError("Nem támogatott SVG méret: "+value);
 const scale={mm:1,cm:10,in:25.4,pt:25.4/72,pc:25.4/6,px:25.4/96}[String(match[2]||"px").toLowerCase()];
 const result=Number(match[1])*scale;if(!finite(result))throw new SyntaxError("Nem véges SVG méret.");return result;
}
function coordinate(value,fallback=0){if(value==null||value==="")return fallback;const numeric=Number(value);return finite(numeric)?numeric:length(value);}
function declarations(source=""){
 const result={};
 for(const part of String(source).split(";")){
  const at=part.indexOf(":");if(at<0)continue;
  const key=part.slice(0,at).trim().toLowerCase(),value=part.slice(at+1).trim().replace(/\s*!important\s*$/i,"");
  if(key&&value)result[key]=value;
 }
 return result;
}
function parseStylesheets(root,warnings){
 const rules=[];let order=0;
 for(const node of root.querySelectorAll("style")){
  const css=(node.textContent||"").replace(/\/\*[\s\S]*?\*\//g,"");
  if(/@import|@font-face|@media|@supports/i.test(css))warnings.push("A beágyazott CSS @import/@font-face/@media/@supports szabályai kimaradtak.");
  const clean=css.replace(/@[^{}]*\{[^{}]*\}/g,"");
  for(const match of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
   const values=declarations(match[2]);
   for(const selector of match[1].split(",")){
    const text=selector.trim();
    if(!text)continue;
    if(!/^[\w*#.\-\s>:[\]=~|^$*'"()+]+$/.test(text)){warnings.push("Nem támogatott CSS szelektor: "+text);continue;}
    const specificity=(text.match(/#[\w-]+/g)||[]).length*100+((text.match(/\.[\w-]+/g)||[]).length+(text.match(/\[[^\]]+\]/g)||[]).length+(text.match(/:(?!:)[\w-]+(?:\([^)]*\))?/g)||[]).length)*10+(text.match(/(?:^|[\s>])(?:[a-zA-Z][\w-]*)/g)||[]).length;
    rules.push({selector:text,specificity,order:order++,values});
   }
  }
 }
 return rules;
}
function splitSelector(selector){
 const parts=[];let token="",pending=null,brackets=0,quote=null;
 const flush=()=>{if(!token.trim())return;parts.push({compound:token.trim(),before:parts.length?(pending||" "):null});token="";pending=null;};
 for(const char of selector){
  if(quote){token+=char;if(char===quote)quote=null;continue;}
  if((char==="'"||char==='"')&&brackets){quote=char;token+=char;continue;}
  if(char==="["){brackets++;token+=char;continue;}
  if(char==="]"){brackets=Math.max(0,brackets-1);token+=char;continue;}
  if(!brackets&&char===">"){flush();pending=">";continue;}
  if(!brackets&&/\s/.test(char)){flush();if(parts.length&&!pending)pending=" ";continue;}
  token+=char;
 }
 flush();return parts;
}
function matchesCompound(node,selector){
 if(!node||node.nodeType!==1)return false;
 let rest=selector,tag=rest.match(/^([a-zA-Z][\w-]*|\*)/);
 if(tag){if(tag[1]!=="*"&&node.localName!==tag[1])return false;rest=rest.slice(tag[0].length);}
 while(rest){
  let match;
  if((match=rest.match(/^#([\w-]+)/))){if(node.getAttribute("id")!==match[1])return false;rest=rest.slice(match[0].length);continue;}
  if((match=rest.match(/^\.([\w-]+)/))){if(!(node.getAttribute("class")||"").split(/\s+/).includes(match[1]))return false;rest=rest.slice(match[0].length);continue;}
  if((match=rest.match(/^\[\s*([\w:-]+)\s*(?:(~=|\|=|\^=|\$=|\*=|=)\s*(?:"([^"]*)"|'([^']*)'|([^\]]+?))\s*)?\]/))){
   const actual=node.getAttribute(match[1]),operator=match[2],expected=(match[3]??match[4]??match[5]??"").trim();
   if(actual===null)return false;
   if(operator==="="&&actual!==expected)return false;
   if(operator==="~="&&!actual.split(/\s+/).includes(expected))return false;
   if(operator==="|="&&actual!==expected&&!actual.startsWith(expected+"-"))return false;
   if(operator==="^="&&!actual.startsWith(expected))return false;
   if(operator==="$="&&!actual.endsWith(expected))return false;
   if(operator==="*="&&!actual.includes(expected))return false;
   rest=rest.slice(match[0].length);continue;
  }
  if((match=rest.match(/^:root/))){if(node.parentElement)return false;rest=rest.slice(match[0].length);continue;}
  if((match=rest.match(/^:first-child/))){if(node.parentElement?.firstElementChild!==node)return false;rest=rest.slice(match[0].length);continue;}
  if((match=rest.match(/^:last-child/))){if(node.parentElement?.lastElementChild!==node)return false;rest=rest.slice(match[0].length);continue;}
  if((match=rest.match(/^:nth-child\((odd|even|\d+)\)/))){
   const index=[...node.parentElement?.children||[]].indexOf(node)+1,rule=match[1];
   if(rule==="odd"&&index%2!==1||rule==="even"&&index%2!==0||/^\d+$/.test(rule)&&index!==Number(rule))return false;
   rest=rest.slice(match[0].length);continue;
  }
  if((match=rest.match(/^:not\(([^()]*)\)/))){if(matchesCompound(node,match[1]))return false;rest=rest.slice(match[0].length);continue;}
  return false;
 }
 return true;
}
function matchesSelector(node,selector){
 const parts=splitSelector(selector);if(!parts.length)return false;
 let current=node;
 if(!matchesCompound(current,parts.at(-1).compound))return false;
 for(let index=parts.length-1;index>0;index--){
  const relation=parts[index].before;
  if(relation===">"){current=current.parentElement;if(!matchesCompound(current,parts[index-1].compound))return false;}
  else{let ancestor=current.parentElement;while(ancestor&&!matchesCompound(ancestor,parts[index-1].compound))ancestor=ancestor.parentElement;if(!ancestor)return false;current=ancestor;}
 }
 return true;
}
function styleFor(node,parent,rules){
 const style={};
 for(const key of INHERITED)if(parent[key]!==undefined)style[key]=parent[key];
 const matched=rules.filter(rule=>matchesSelector(node,rule.selector)).sort((a,b)=>a.specificity-b.specificity||a.order-b.order);
 for(const key of PRESENTATION){const value=node.getAttribute(key);if(value!==null)style[key]=value;}
 for(const rule of matched)Object.assign(style,rule.values);
 Object.assign(style,declarations(node.getAttribute("style")||""));
 if(style.visibility==="hidden")style.__hidden=true;
 style.__opacity=(parent.__opacity??1)*Math.max(0,Math.min(1,Number(style.opacity??1)||0));
 return style;
}
function cssColor(value,fallback="none"){
 if(!value||value==="none"||value==="transparent")return "none";
 if(value==="currentColor")value=fallback==="none"?"#000000":fallback;
 if(/^url\(/i.test(value))return "none";
 const match=String(value).match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/i);
 if(match){const rgb=match.slice(1,4).map(v=>Math.max(0,Math.min(255,Math.round(Number(v)))));return "#"+rgb.map(v=>v.toString(16).padStart(2,"0")).join("")+(match[4]!==undefined?Math.round(Math.max(0,Math.min(1,Number(match[4])))*255).toString(16).padStart(2,"0"):"");}
 if(/^#[\da-f]{3,8}$/i.test(value))return value;
 try{
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
  if(ctx){ctx.fillStyle="#010203";ctx.fillStyle=value;const normalized=ctx.fillStyle;if(normalized!== "#010203"||value.toLowerCase()==="#010203")return normalized;}
 }catch{}
 return fallback;
}
function fontLength(value){const raw=String(value??"16").trim();return /^[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?$/i.test(raw)?Number(raw):length(raw);}
function opacity(value,fallback=1){const n=Number(value);return finite(n)?Math.max(0,Math.min(1,n)):fallback;}
function box(points){
 const xs=points.flatMap(p=>[p.x,p.in?.x,p.out?.x].filter(finite)),ys=points.flatMap(p=>[p.y,p.in?.y,p.out?.y].filter(finite));
 if(!xs.length||!ys.length)return{x:0,y:0,w:1e-6,h:1e-6};
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 return{x,y,w:Math.max(w,1e-6),h:Math.max(h,1e-6)};
}
function shapePoints(node){
 const tag=node.localName,a=node.getAttribute.bind(node);
 if(tag==="path")return parseSvgPathData(a("d")||"");
 if(tag==="line")return [{points:[{x:coordinate(a("x1")),y:coordinate(a("y1"))},{x:coordinate(a("x2")),y:coordinate(a("y2"))}],closed:false}];
 if(tag==="polyline"||tag==="polygon"){
  const values=(a("points")||"").trim().split(/[\s,]+/).filter(Boolean).map(Number);
  if(values.length<4||values.length%2||!values.every(finite))throw new SyntaxError("Hibás SVG pontlista.");
  return [{points:Array.from({length:values.length/2},(_,i)=>({x:values[i*2],y:values[i*2+1]})),closed:tag==="polygon"}];
 }
 if(tag==="rect"){
  const x=coordinate(a("x")),y=coordinate(a("y")),w=coordinate(a("width")),h=coordinate(a("height"));
  if(w<=0||h<=0)throw new SyntaxError("Az SVG téglalap mérete pozitív legyen.");
  const rx=Math.min(coordinate(a("rx")),w/2),ry=Math.min(coordinate(a("ry"),rx),h/2);
  if(rx>0||ry>0){const k=.5522847498307936,xx=rx||ry,yy=ry||rx;
   return [{closed:true,points:[
    {x:x+xx,y,in:{x:x+xx-k*xx,y},out:{x:x+xx+k*xx,y}},
    {x:x+w-xx,y,in:{x:x+w-xx-k*xx,y},out:{x:x+w-xx+k*xx,y}},
    {x:x+w,y:y+yy,in:{x:x+w,y:y+yy-k*yy},out:{x:x+w,y:y+yy+k*yy}},
    {x:x+w-xx,y:y+h,in:{x:x+w-xx+k*xx,y:y+h},out:{x:x+w-xx-k*xx,y:y+h}},
    {x:x+xx,y:y+h,in:{x:x+xx+k*xx,y:y+h},out:{x:x+xx-k*xx,y:y+h}},
    {x,y:y+h-yy,in:{x,y:y+h-yy+k*yy},out:{x,y:y+h-yy-k*yy}},
    {x:x,y:y+yy,in:{x:x,y:y+yy+k*yy},out:{x:x,y:y+yy-k*yy}},
    {x:x+xx,y,in:{x:x+xx-k*xx,y},out:{x:x+xx+k*xx,y}}
   ]}];
  }
  return [{closed:true,points:[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]}];
 }
 if(tag==="circle"||tag==="ellipse"){
  const cx=coordinate(a("cx")),cy=coordinate(a("cy")),rx=coordinate(a(tag==="circle"?"r":"rx")),ry=coordinate(a(tag==="circle"?"r":"ry"));
  if(rx<=0||ry<=0)throw new SyntaxError("Az SVG ellipszis sugarai pozitívak legyenek.");
  const k=.5522847498307936;
  return [{closed:true,points:[
   {x:cx+rx,y:cy,in:{x:cx+rx,y:cy-k*ry},out:{x:cx+rx,y:cy+k*ry}},
   {x:cx,y:cy+ry,in:{x:cx+k*rx,y:cy+ry},out:{x:cx-k*rx,y:cy+ry}},
   {x:cx-rx,y:cy,in:{x:cx-rx,y:cy+k*ry},out:{x:cx-rx,y:cy-k*ry}},
   {x:cx,y:cy-ry,in:{x:cx-k*rx,y:cy-ry},out:{x:cx+k*rx,y:cy-ry}}
  ]}];
 }
 return null;
}
function flattenPath(points){
 const result=[];
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],p0={x:a.x,y:a.y},p3={x:b.x,y:b.y};
  if(a.out||b.in){const segment=flattenCubicBezier(p0,a.out||p0,b.in||p3,p3,{tolerance:.1});result.push(...segment.slice(0,-1));}
  else result.push(p0);
 }
 return result;
}
function compoundFromClosedPaths(paths){
 const flat=paths.map(path=>flattenPath(path.points)),areas=flat.map(ring=>Math.abs(signedArea(ring)));
 const parents=flat.map((ring,index)=>{
  let parent=-1,parentArea=Infinity;const sample=ring[0];
  for(let candidate=0;candidate<flat.length;candidate++){
   if(candidate===index||areas[candidate]<=areas[index]||areas[candidate]>=parentArea)continue;
   if(pointInRing(sample,flat[candidate])==="inside"){parent=candidate;parentArea=areas[candidate];}
  }
  return parent;
 });
 const depth=index=>{let count=0,parent=parents[index],guard=0;while(parent>=0&&guard++<parents.length){count++;parent=parents[parent];}return count;};
 return paths.map((path,index)=>({id:"svg-ring-"+(index+1),role:depth(index)%2?"hole":"outer",parentRingId:parents[index]>=0?"svg-ring-"+(parents[index]+1):null,points:path.points}));
}
function viewportMatrix(root,width,height,view){
 const preserve=(root.getAttribute("preserveAspectRatio")||"xMidYMid meet").trim().replace(/^defer\s+/,"");
 if(preserve==="none")return [width/view[2],0,0,height/view[3],-view[0]*width/view[2],-view[1]*height/view[3]];
 const match=preserve.match(/^(xMin|xMid|xMax)(YMin|YMid|YMax)?\s*(meet|slice)?$/);
 if(!match)throw new SyntaxError("Nem támogatott preserveAspectRatio érték: "+preserve);
 const mode=match[3]||"meet",scale=mode==="slice"?Math.max(width/view[2],height/view[3]):Math.min(width/view[2],height/view[3]);
 const spareX=width-view[2]*scale,spareY=height-view[3]*scale;
 const alignX=match[1]==="xMin"?0:match[1]==="xMax"?1:.5,alignY=match[2]==="YMin"?0:match[2]==="YMax"?1:.5;
 return [scale,0,0,scale,spareX*alignX-view[0]*scale,spareY*alignY-view[1]*scale];
}
function collectIds(root){
 const ids=new Map();
 for(const node of root.querySelectorAll("[id]")){const id=node.getAttribute("id");if(id){if(ids.has(id))throw new SyntaxError("Duplikált SVG azonosító: "+id);ids.set(id,node);}}
 return ids;
}
function resolveGradient(id,ids,warnings,seen=new Set()){
 if(seen.has(id)){warnings.push("Ciklikus SVG gradient hivatkozás: #"+id);return null;}
 const node=ids.get(id);if(!node||!["linearGradient","radialGradient"].includes(node.localName))return null;
 seen.add(id);
 const href=node.getAttribute("href")||node.getAttributeNS("http://www.w3.org/1999/xlink","href")||"";
 const inherited=href.startsWith("#")?resolveGradient(href.slice(1),ids,warnings,seen):null;
 const tag=node.localName,attrs={...(inherited?.attributes||{})};
 for(const key of ["x1","y1","x2","y2","cx","cy","r","fx","fy","fr","gradientUnits","gradientTransform","spreadMethod"])if(node.hasAttribute(key))attrs[key]=node.getAttribute(key);
 const ownStops=[...node.children].filter(child=>child.localName==="stop");
 const sourceStops=ownStops.length?ownStops:(inherited?.stops||[]);
 const stops=ownStops.length?ownStops.map(stop=>{
  const style={...declarations(stop.getAttribute("style")||{})};
  const color=cssColor(style["stop-color"]||stop.getAttribute("stop-color")||"black","#000000");
  const raw=style["stop-opacity"]??stop.getAttribute("stop-opacity")??1;
  const offsetRaw=stop.getAttribute("offset")||"0",percent=offsetRaw.trim().match(/^([-+]?\d*\.?\d+)%$/);
  const offset=Math.max(0,Math.min(1,percent?Number(percent[1])/100:Number(offsetRaw)));
  return{offset,color,opacity:opacity(raw,1)};
 }):sourceStops;
 seen.delete(id);
 if(!stops.length)return null;
 let previous=0;for(const stop of stops){stop.offset=Math.max(previous,stop.offset);previous=stop.offset;}
 const defaults=tag==="linearGradient"?{x1:"0%",y1:"0%",x2:"100%",y2:"0%"}:{cx:"50%",cy:"50%",r:"50%",fx:attrs.cx||"50%",fy:attrs.cy||"50%",fr:"0%"};
 return{type:tag,attributes:{...defaults,...attrs},stops};
}
function gradientForPaint(value,ids,warnings){
 const match=String(value||"").trim().match(/^url\(\s*['"]?#([\w:.-]+)['"]?\s*\)$/i);
 if(!match)return null;
 const target=ids.get(match[1]);
 if(!target||!["linearGradient","radialGradient"].includes(target.localName))return null;
 const gradient=resolveGradient(match[1],ids,warnings);
 if(!gradient)warnings.push("A hivatkozott SVG gradient nem található vagy nem támogatott: "+value);
 return gradient;
}
function patternChild(node,parentStyle,rules,warnings){
 const tag=node.localName,allowed=new Set(["g","rect","circle","ellipse","line","path","polygon","polyline"]);
 if(!allowed.has(tag)){warnings.push("A mintázat nem támogatott eleme kimaradt: "+tag);return null;}
 const style=styleFor(node,parentStyle,rules);if(style.display==="none"||style.__hidden)return null;
 const attributes={};
 for(const key of ["x","y","width","height","rx","ry","cx","cy","r","x1","y1","x2","y2","points","d","transform"])if(node.hasAttribute(key))attributes[key]=node.getAttribute(key);
 for(const key of ["fill","stroke","stroke-width","stroke-linecap","stroke-linejoin","fill-rule","opacity","fill-opacity","stroke-opacity"]){
  if(style[key]===undefined)continue;
  let value=style[key];
  if((key==="fill"||key==="stroke")&&/^url\(/i.test(String(value))){warnings.push("Beágyazott mintázat/gradient hivatkozás a pattern tartalmában kimaradt.");value="none";}
  else if(key==="fill"||key==="stroke")value=cssColor(value,key==="fill"?"#000000":"none");
  attributes[key]=String(value);
 }
 const children=tag==="g"?[...node.children].map(child=>patternChild(child,style,rules,warnings)).filter(Boolean):[];
 return {tag,attributes,children};
}
function resolvePattern(id,ids,rules,warnings,seen=new Set()){
 if(seen.has(id)){warnings.push("Ciklikus SVG pattern hivatkozás: #"+id);return null;}
 const node=ids.get(id);if(!node||node.localName!=="pattern")return null;
 seen.add(id);
 const href=node.getAttribute("href")||node.getAttributeNS("http://www.w3.org/1999/xlink","href")||"";
 const inherited=href.startsWith("#")?resolvePattern(href.slice(1),ids,rules,warnings,seen):null;
 const attributes={...(inherited?.attributes||{})};
 for(const key of ["x","y","width","height","patternUnits","patternContentUnits","patternTransform","viewBox","preserveAspectRatio"])if(node.hasAttribute(key))attributes[key]=node.getAttribute(key);
 attributes.patternUnits=attributes.patternUnits||"objectBoundingBox";
 attributes.patternContentUnits=attributes.patternContentUnits||"userSpaceOnUse";
 const own=[...node.children].filter(child=>!["title","desc","metadata","style"].includes(child.localName));
 const baseStyle={fill:"black",stroke:"none","stroke-width":"0.5","fill-rule":"nonzero",color:"black",opacity:"1"};
 const children=own.length?own.map(child=>patternChild(child,baseStyle,rules,warnings)).filter(Boolean):(inherited?.children||[]);
 seen.delete(id);
 if(!attributes.width||!attributes.height||!children.length){warnings.push("Az SVG pattern hiányos vagy nem tartalmaz támogatott vektorelemet: #"+id);return null;}
 if(!["objectBoundingBox","userSpaceOnUse"].includes(attributes.patternUnits)||!["objectBoundingBox","userSpaceOnUse"].includes(attributes.patternContentUnits)){warnings.push("Az SVG pattern mértékegysége nem támogatott: #"+id);return null;}
 return {attributes,children};
}
function patternForPaint(value,ids,rules,warnings){
 const match=String(value||"").trim().match(/^url\(\s*['"]?#([\w:.-]+)['"]?\s*\)$/i);
 if(!match)return null;
 const target=ids.get(match[1]);
 if(!target||target.localName!=="pattern")return null;
 const pattern=resolvePattern(match[1],ids,rules,warnings);
 if(!pattern)warnings.push("A hivatkozott SVG pattern nem található vagy nem támogatott: "+value);
 return pattern;
}
function resolveClipPath(value,ids,matrix,warnings){
 const match=String(value||"").trim().match(/^url\(\s*['"]?#([\w:.-]+)['"]?\s*\)$/i);
 if(!match)return null;
 const node=ids.get(match[1]);
 if(!node||node.localName!=="clipPath"){warnings.push("A clipPath hivatkozás nem található: "+value);return null;}
 if((node.getAttribute("clipPathUnits")||"userSpaceOnUse")!=="userSpaceOnUse"){warnings.push("A clipPath objectBoundingBox mértékegysége még nem támogatott.");return null;}
 const clipMatrix=multiply(matrix,parseTransform(node.getAttribute("transform")||"")),paths=[];
 for(const child of node.children){
  const shapes=shapePoints(child);if(!shapes){warnings.push("A clipPath csak alapvető vektor alakzatokból állhat; egy elem kimaradt.");continue;}
  const childMatrix=multiply(clipMatrix,parseTransform(child.getAttribute("transform")||""));
  for(const shape of shapes){
   const points=shape.points.map(p=>point(p,childMatrix));
   if(points.length<2)continue;
   paths.push("M"+points.map(p=>p.x.toFixed(5)+" "+p.y.toFixed(5)).join(" L")+(shape.closed?" Z":""));
  }
 }
 if(!paths.length){warnings.push("A clipPath nem tartalmaz exportálható geometriát.");return null;}
 return{pathD:paths.join(" "),clipRule:node.getAttribute("clip-rule")||"nonzero"};
}
function parseSvg(source,warnings){
 const xml=new DOMParser().parseFromString(String(source),"image/svg+xml"),root=xml.documentElement;
 if(xml.querySelector("parsererror")||root?.localName!=="svg")throw new SyntaxError("Nem érvényes SVG dokumentum.");
 const view=(root.getAttribute("viewBox")||"0 0 300 200").trim().split(/[\s,]+/).map(Number);
 if(view.length!==4||!view.every(finite)||view[2]<=0||view[3]<=0)throw new SyntaxError("Hibás SVG viewBox.");
 const width=length(root.getAttribute("width"),view[2]),height=length(root.getAttribute("height"),view[3]);
 if(width<=0||height<=0)throw new SyntaxError("Az SVG dokumentum mérete pozitív legyen.");
 const rootMatrix=multiply(viewportMatrix(root,width,height,view),parseTransform(root.getAttribute("transform")||""));
 return {root,width,height,rootMatrix,ids:collectIds(root),rules:parseStylesheets(root,warnings)};
}
export function parseSvgToVectorObjects(source,{layerId="l1"}={}){
 const warnings=[],{root,width,height,rootMatrix,ids,rules}=parseSvg(source,warnings),objects=[],useStack=new Set();
 const warnUnsupported=new Set();
 const visit=(node,parentMatrix,parentStyle,parentOpacity=1)=>{
  const tag=node.localName;
  if(["title","desc","metadata","style","linearGradient","radialGradient","pattern","filter","clipPath","mask"].includes(tag))return;
  if(tag==="defs"||tag==="symbol")return;
  const matrix=multiply(parentMatrix,parseTransform(node.getAttribute("transform")||"")),style=styleFor(node,parentStyle,rules);
  if(style.display==="none")return;
  const totalOpacity=parentOpacity*opacity(style.opacity,1);
  if(tag==="g"||tag==="svg"){for(const child of node.children)visit(child,matrix,style,totalOpacity);return;}
  if(style.__hidden)return;
  if(tag==="use"){
   const href=node.getAttribute("href")||node.getAttributeNS("http://www.w3.org/1999/xlink","href")||"";
   if(!href.startsWith("#")){warnings.push("Külső SVG use hivatkozás biztonsági okból kimaradt.");return;}
   const id=href.slice(1),target=ids.get(id);
   if(!target){warnings.push("Fel nem oldható SVG use hivatkozás: "+href);return;}
   if(useStack.has(id)){warnings.push("Ciklikus SVG use hivatkozás kimaradt: "+href);return;}
   useStack.add(id);
   const translated=multiply(matrix,[1,0,0,1,coordinate(node.getAttribute("x")),coordinate(node.getAttribute("y"))]);
   if(target.localName==="symbol"){
    const symbolStyle=styleFor(target,style,rules),symbolOpacity=totalOpacity*opacity(symbolStyle.opacity,1);
    const symbolView=(target.getAttribute("viewBox")||"").trim().split(/[\s,]+/).filter(Boolean).map(Number);
    let symbolMatrix=multiply(translated,parseTransform(target.getAttribute("transform")||""));
    if(symbolView.length===4&&symbolView.every(finite)&&symbolView[2]>0&&symbolView[3]>0){
     const symbolWidth=coordinate(node.getAttribute("width"),symbolView[2]),symbolHeight=coordinate(node.getAttribute("height"),symbolView[3]);
     symbolMatrix=multiply(symbolMatrix,viewportMatrix(target,symbolWidth,symbolHeight,symbolView));
    }
    for(const child of target.children)visit(child,symbolMatrix,symbolStyle,symbolOpacity);
   }else visit(target,translated,style,totalOpacity);
   useStack.delete(id);return;
  }
  if(tag==="text"||tag==="tspan"){
   if(tag==="tspan")return;
   const fontScale=Math.sqrt(Math.abs(matrix[0]*matrix[3]-matrix[1]*matrix[2]));
   const rootX=coordinate(node.getAttribute("x")),rootY=coordinate(node.getAttribute("y"));
   const emit=(textNode,textStyle,x,y,extraOpacity=1,rotationOverride=null)=>{
    const rawText=textNode;if(!String(rawText).trim())return;
    const fontSize=Math.max(.1,fontLength(textStyle["font-size"]||"16")*fontScale);
    const anchor=textStyle["text-anchor"]||"start",textWidth=Math.max(fontSize*.25,String(rawText).length*fontSize*.58);
    const baseline=point({x,y},matrix),rotation=rotationOverride??Math.atan2(matrix[1],matrix[0])*180/Math.PI;
    const fill=cssColor(textStyle.fill,cssColor(textStyle.color,"#000000"));
    objects.push({type:"text",x:baseline.x,y:baseline.y-fontSize,w:textWidth,h:fontSize*1.25,rotation,layerId,text:String(rawText),fontSize,fontFamily:textStyle["font-family"]||"Arial",fontWeight:textStyle["font-weight"]||"normal",fontStyle:textStyle["font-style"]||"normal",textAnchor:["start","middle","end"].includes(anchor)?anchor:"start",dominantBaseline:textStyle["dominant-baseline"]||"alphabetic",fill,stroke:cssColor(textStyle.stroke,"none"),strokeWidth:Math.max(0,coordinate(textStyle["stroke-width"],.5)*fontScale),opacity:totalOpacity*extraOpacity,fillOpacity:opacity(textStyle["fill-opacity"],1),strokeOpacity:opacity(textStyle["stroke-opacity"],1)});
   };
   const walk=(container,containerStyle,position)=>{
    let x=position.x,y=position.y;
    for(const child of container.childNodes){
     if(child.nodeType===3){emit(child.nodeValue,containerStyle,x,y);continue;}
     if(child.nodeType!==1)continue;
     const childStyle=styleFor(child,containerStyle,rules),dx=coordinate(child.getAttribute("dx")),dy=coordinate(child.getAttribute("dy"));
     x=child.hasAttribute("x")?coordinate(child.getAttribute("x")):x+dx;
     y=child.hasAttribute("y")?coordinate(child.getAttribute("y")):y+dy;
     if(child.localName==="textPath"){
      const href=child.getAttribute("href")||child.getAttributeNS("http://www.w3.org/1999/xlink","href")||"";
      const target=href.startsWith("#")?ids.get(href.slice(1)):null,paths=target&&target.localName==="path"?shapePoints(target):null;
      if(!paths?.length){warnings.push("A textPath hivatkozott útvonala nem található vagy nem támogatott: "+href);continue;}
      let pts=flattenPath(paths[0].points);
      const targetTransform=parseTransform(target.getAttribute("transform")||"");
      pts=pts.map(p=>point(p,targetTransform));
      if((child.getAttribute("side")||"left")==="right")pts=pts.slice().reverse();
      const lengths=[];let total=0;
      for(let i=1;i<pts.length;i++){const segmentLength=magnitude(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);lengths.push(segmentLength);total+=segmentLength;}
      if(total<=1e-8){warnings.push("A textPath útvonala nulla hosszúságú.");continue;}
      const offset=child.getAttribute("startOffset")||"0";
      const percent=String(offset).trim().match(/^([-+]?\d*\.?\d+)%$/);
      const fontSize=Math.max(.1,fontLength(childStyle["font-size"]||"16")*fontScale);
      const content=String(child.textContent||"");
      const advance=fontSize*.58;
      let distance=percent?total*Number(percent[1])/100:coordinate(offset);
      const anchor=childStyle["text-anchor"]||"start";
      if(anchor==="middle")distance-=content.length*advance/2;
      else if(anchor==="end")distance-=content.length*advance;
      const pointAt=at=>{
       let remaining=Math.max(0,Math.min(total,at)),index=0;
       while(index<lengths.length-1&&remaining>lengths[index]){remaining-=lengths[index];index++;}
       const a=pts[index],b=pts[index+1],segment=lengths[index]||1,t=remaining/segment;
       const tangentX=b.x-a.x,tangentY=b.y-a.y;
       const transformedTangent=point({x:tangentX,y:tangentY},[matrix[0],matrix[1],matrix[2],matrix[3],0,0]);return{x:a.x+tangentX*t,y:a.y+tangentY*t,angle:Math.atan2(transformedTangent.y,transformedTangent.x)*180/Math.PI};
      };
      for(let charIndex=0;charIndex<content.length;charIndex++){
       const glyph=content[charIndex],glyphPoint=pointAt(distance+charIndex*advance);
       emit(glyph,childStyle,glyphPoint.x,glyphPoint.y,1,glyphPoint.angle);
      }
      if(child.getAttribute("method")==="stretch"||child.hasAttribute("spacing")&&child.getAttribute("spacing")!=="exact")
       warnings.push("A textPath stretch/auto spacing beállítása közelítő karakterközzel lett importálva.");
      continue;
     }
     if(child.localName==="tspan"){walk(child,childStyle,{x,y});continue;}
     if(child.localName==="textPath")continue;
     if(child.textContent)emit(child.textContent,childStyle,x,y);
    }
   };
   if(node.children.length||node.childNodes.length>1)walk(node,style,{x:rootX,y:rootY});
   else emit(node.textContent||"",style,rootX,rootY);
   return;
  }
  if(tag==="image"){
   const href=node.getAttribute("href")||node.getAttributeNS("http://www.w3.org/1999/xlink","href")||"";
   if(!/^data:image\/(?:png|jpeg|webp|gif|bmp);base64,/i.test(href)){warnings.push("Csak beágyazott PNG/JPEG/WebP/GIF/BMP SVG képek importálhatók; külső kép kimaradt.");return;}
   const x=coordinate(node.getAttribute("x")),y=coordinate(node.getAttribute("y")),w=coordinate(node.getAttribute("width")),h=coordinate(node.getAttribute("height"));
   if(w<=0||h<=0){warnings.push("Nulla vagy negatív méretű SVG kép kimaradt.");return;}
   const ex={x:matrix[0],y:matrix[1]},ey={x:matrix[2],y:matrix[3]},dot=ex.x*ey.x+ex.y*ey.y;
   if(Math.abs(dot)>1e-7*magnitude(ex.x,ex.y)*magnitude(ey.x,ey.y)){warnings.push("A nyírást tartalmazó SVG képtranszformáció nem támogatott; a kép kimaradt.");return;}
   const sx=magnitude(ex.x,ex.y),sy=magnitude(ey.x,ey.y),center=point({x:x+w/2,y:y+h/2},matrix),scaledW=w*sx,scaledH=h*sy,rotation=Math.atan2(ex.y,ex.x)*180/Math.PI;
   objects.push({type:"image",x:center.x-scaledW/2,y:center.y-scaledH/2,w:scaledW,h:scaledH,rotation,layerId,imageSource:href,imageData:/^data:image\/png;base64,/i.test(href)?href:"",imagePreserveAspectRatio:node.getAttribute("preserveAspectRatio")||"xMidYMid meet",sourceWidth:scaledW,sourceHeight:scaledH,opacity:totalOpacity});
   return;
  }
  const paths=shapePoints(node);
  if(!paths){if(!warnUnsupported.has(tag)){warnings.push("Nem támogatott SVG elem: "+tag);warnUnsupported.add(tag);}return;}
  const transformed=paths.map(path=>({...path,points:path.points.map(p=>{const out=point(p,matrix),copy={...out};if(p.in)copy.in=point(p.in,matrix);if(p.out)copy.out=point(p.out,matrix);return copy;})}));
  const strokeWidth=Math.max(0,coordinate(style["stroke-width"],.5)*Math.sqrt(Math.abs(matrix[0]*matrix[3]-matrix[1]*matrix[2])));
  const fillGradient=gradientForPaint(style.fill,ids,warnings),fillPattern=patternForPaint(style.fill,ids,rules,warnings),clipPathData=resolveClipPath(style["clip-path"],ids,matrix,warnings);
  const fill=fillPattern?"#000000":fillGradient?(fillGradient.stops[0]?.color||"#000000"):cssColor(style.fill,cssColor(style.color,"#000000")),stroke=cssColor(style.stroke,"none");
  if(/^url\(/i.test(style.stroke||"")&&!warnUnsupported.has("stroke-paint-server")){warnings.push("Az SVG stroke gradient/pattern hivatkozás megőrzése még nem támogatott.");warnUnsupported.add("stroke-paint-server");}
  const shared={layerId,fill,fillGradient,fillPattern,clipPathData,stroke,strokeWidth,opacity:totalOpacity,fillOpacity:opacity(style["fill-opacity"],1),strokeOpacity:opacity(style["stroke-opacity"],1),strokeLinecap:style["stroke-linecap"]||"butt",strokeLinejoin:style["stroke-linejoin"]||"miter"};
  if(tag==="path"&&transformed.length>1&&transformed.every(path=>path.closed)){
   const rings=compoundFromClosedPaths(transformed),allPoints=rings.flatMap(ring=>ring.points),b=box(allPoints);
   objects.push({type:"compoundPath",x:b.x,y:b.y,w:b.w,h:b.h,rings,fillRule:style["fill-rule"]||"nonzero",...shared});
  }else for(const path of transformed){
   const points=path.points;if(points.length<2)continue;
   const b=box(points),hasCurve=points.some(p=>p.in||p.out),type=path.closed?(hasCurve?"bezier":"polygon"):(hasCurve?"bezier":"polyline");
   objects.push({type,x:b.x,y:b.y,w:b.w,h:b.h,points,closed:path.closed,fillRule:style["fill-rule"]||"nonzero",...shared});
  }
 };
 const base={fill:"black",stroke:"none","stroke-width":"0.5","fill-rule":"nonzero",color:"black","font-size":"16"};
 const rootStyle=styleFor(root,base,rules),rootOpacity=opacity(rootStyle.opacity,1);
 if(rootStyle.display!=="none")for(const child of root.children)visit(child,rootMatrix,rootStyle,rootOpacity);
 if(root.querySelector("filter"))warnings.push("Az SVG filter effektusai nem szerkeszthető vektorként kerülnek importálásra; a filter hatás kimarad.");
 if(root.querySelector("mask"))warnings.push("Az SVG mask effektusai nem szerkeszthető vektorként kerülnek importálásra; a maszkhatás kimarad.");
 return {width,height,objects,warnings};
}
