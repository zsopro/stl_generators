/**
 * M07.7 – browser SVG DOM import adapter.
 * Imports editable primitive and path geometry, inherited presentation attributes,
 * nested groups and affine transforms. Unsupported SVG features are reported.
 */
import {parseSvgPathData} from "./svgPathParser.js";
import {pointInRing,signedArea,flattenCubicBezier} from "./geometry.js";

const finite=n=>Number.isFinite(n);
const IDENTITY=[1,0,0,1,0,0];
const multiply=(a,b)=>[
 a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],
 a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],
 a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]
];
const point=(p,m)=>({x:m[0]*p.x+m[2]*p.y+m[4],y:m[1]*p.x+m[3]*p.y+m[5]});
function parseTransform(value=""){
 let matrix=IDENTITY.slice(),match,re=/([a-zA-Z]+)\s*\(([^)]*)\)/g;
 while((match=re.exec(value))){
  const values=match[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
  if(!values.every(finite))throw new SyntaxError("Hibás SVG transzformáció.");
  let next=IDENTITY.slice();
  switch(match[1]){
   case "matrix":if(values.length!==6)throw new SyntaxError("A matrix transzformáció 6 értéket igényel.");next=values;break;
   case "translate":next[4]=values[0]||0;next[5]=values[1]||0;break;
   case "scale":next[0]=values[0];next[3]=values.length>1?values[1]:values[0];break;
   case "rotate":{const a=(values[0]||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);next=[c,s,-s,c,0,0];if(values.length>=3)next=multiply(multiply([1,0,0,1,values[1],values[2]],next),[1,0,0,1,-values[1],-values[2]]);break;}
   case "skewX":{const t=Math.tan((values[0]||0)*Math.PI/180);next[2]=t;break;}
   case "skewY":{const t=Math.tan((values[0]||0)*Math.PI/180);next[1]=t;break;}
   default:throw new SyntaxError("Nem támogatott SVG transzformáció: "+match[1]);
  }
  matrix=multiply(matrix,next);
 }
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
function styleFor(node,parent){
 const style={...parent};
 for(const key of ["fill","stroke","stroke-width","fill-rule","visibility","display","opacity","stroke-linecap","stroke-linejoin"]){
  const value=node.getAttribute(key);if(value!==null)style[key]=value;
 }
 for(const part of (node.getAttribute("style")||"").split(";")){
  const at=part.indexOf(":");if(at<0)continue;const key=part.slice(0,at).trim(),value=part.slice(at+1).trim();if(key)style[key]=value;
 }
 if(style.display==="none"||style.visibility==="hidden")style.__hidden=true;
 return style;
}
function box(points){
 const xs=points.flatMap(p=>[p.x,p.in?.x,p.out?.x].filter(finite)),ys=points.flatMap(p=>[p.y,p.in?.y,p.out?.y].filter(finite));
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
  const rx=Math.min(coordinate(a("rx")),w/2),ry=Math.min(length(a("ry"),rx),h/2);
  if(rx>0||ry>0){const k=.5522847498307936,xx=rx||ry,yy=ry||rx;
   return [{closed:true,points:[
    {x:x+xx,y,in:{x:x+xx-k*xx,y},out:{x:x+xx+k*xx,y}},
    {x:x+w-xx,y,in:{x:x+w-xx-k*xx,y},out:{x:x+w-xx+k*xx,y}},
    {x:x+w,y:y+yy,in:{x:x+w,y:y+yy-k*yy},out:{x:x+w,y:y+yy+k*yy}},
    {x:x+w-xx,y:y+h,in:{x:x+w-xx+k*xx,y:y+h},out:{x:x+w-xx-k*xx,y:y+h}},
    {x:x+xx,y:y+h,in:{x:x+xx+k*xx,y:y+h},out:{x:x+xx-k*xx,y:y+h}},
    {x,y:y+h-yy,in:{x,y:y+h-yy+k*yy},out:{x,y:y+h-yy-k*yy}},
    {x:x,y:y+yy,in:{x,y:y+yy+k*yy},out:{x,y:y+yy-k*yy}},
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
  if(a.out||b.in){
   const segment=flattenCubicBezier(p0,a.out||p0,b.in||p3,p3,{tolerance:.1});
   result.push(...segment.slice(0,-1));
  }else result.push(p0);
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
function parseSvg(source){
 const xml=new DOMParser().parseFromString(String(source),"image/svg+xml"),root=xml.documentElement;
 if(xml.querySelector("parsererror")||root?.localName!=="svg")throw new SyntaxError("Nem érvényes SVG dokumentum.");
 const view=(root.getAttribute("viewBox")||"0 0 300 200").trim().split(/[\s,]+/).map(Number);
 if(view.length!==4||!view.every(finite)||view[2]<=0||view[3]<=0)throw new SyntaxError("Hibás SVG viewBox: "+String(root.getAttribute("viewBox"))+" → "+JSON.stringify(view));
 const width=length(root.getAttribute("width"),view[2]),height=length(root.getAttribute("height"),view[3]);
 if(width<=0||height<=0)throw new SyntaxError("Az SVG dokumentum mérete pozitív legyen.");
 const rootMatrix=multiply([width/view[2],0,0,height/view[3],-view[0]*width/view[2],-view[1]*height/view[3]],parseTransform(root.getAttribute("transform")||""));
 return {xml,root,width,height,rootMatrix};
}
export function parseSvgToVectorObjects(source,{layerId="l1"}={}){
 const {root,width,height,rootMatrix}=parseSvg(source),objects=[],warnings=[];
 const visit=(node,parentMatrix,parentStyle)=>{
  const tag=node.localName;
  if(["defs","title","desc","metadata","clipPath","mask","linearGradient","radialGradient","pattern","filter"].includes(tag))return;
  const matrix=multiply(parentMatrix,parseTransform(node.getAttribute("transform")||"")),style=styleFor(node,parentStyle);
  if(style.__hidden)return;
  if(tag==="g"||tag==="svg"){for(const child of node.children)visit(child,matrix,style);return;}
  if(tag==="text"||tag==="image"||tag==="use"){warnings.push("Nem importált SVG elem: "+tag);return;}
  const paths=shapePoints(node);
  if(!paths){warnings.push("Nem támogatott SVG elem: "+tag);return;}
  const transformed=paths.map(path=>({...path,points:path.points.map(p=>{const out=point(p,matrix),copy={...out};if(p.in)copy.in=point(p.in,matrix);if(p.out)copy.out=point(p.out,matrix);return copy;})}));
  const strokeWidth=Math.max(0,coordinate(style["stroke-width"],.5)*Math.sqrt(Math.abs(matrix[0]*matrix[3]-matrix[1]*matrix[2])));
  if(tag==="path"&&transformed.length>1&&transformed.every(path=>path.closed)){
   const rings=compoundFromClosedPaths(transformed),allPoints=rings.flatMap(ring=>ring.points),b=box(allPoints);
   objects.push({type:"compoundPath",x:b.x,y:b.y,w:b.w,h:b.h,rings,layerId,fill:style.fill||"none",stroke:style.stroke||"#111827",strokeWidth});
  }else for(const path of transformed){
   const points=path.points;if(points.length<2)continue;
   const b=box(points),hasCurve=points.some(p=>p.in||p.out),type=path.closed?(hasCurve?"bezier":"polygon"):(hasCurve?"bezier":"polyline");
   objects.push({type,x:b.x,y:b.y,w:b.w,h:b.h,points,closed:path.closed,layerId,fill:style.fill||"none",stroke:style.stroke||"#111827",strokeWidth});
  }
 };
 const base={fill:"black",stroke:"none","stroke-width":"0.5","fill-rule":"nonzero"};
 for(const child of root.children)visit(child,rootMatrix,base);
 return {width,height,objects,warnings};
}
