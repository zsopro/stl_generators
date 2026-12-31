/**
 * SVG → DXF R2000 conversion adapter.
 * Reuses the platform SVG geometry importer; internal dimensions are mm.
 * DXF coordinates are inches (INSUNITS=1).
 */
import { parseSvgToVectorObjects } from "../vector/svgImport.js";
import { flattenCubicBezier,boundsOfPoints } from "../vector/geometry.js";
import { nearestAci } from "./dxfColors.js";
import { encodeDxfText as esc } from "./dxfText.js";
const MM_PER_INCH=25.4, finite=Number.isFinite;
const FIRST_FREE_HANDLE=0x100;
// Exportonként újraindul (lásd convertVectorAnalysisToDxf): azonos SVG-ből bájtra azonos DXF készül.
let nextEntityHandle=FIRST_FREE_HANDLE;
const newHandle=()=>{const value=nextEntityHandle.toString(16).toUpperCase();nextEntityHandle++;return value;};
const pair=(c,v)=>String(c)+"\n"+String(v)+"\n";
const n=v=>{if(!finite(v))throw new TypeError("Nem véges koordináta került a DXF exportba.");return Number((v/MM_PER_INCH).toFixed(8));};
const ny=(v,height)=>n(height-v);
function layerFor(o){
 const color=o.stroke&&o.stroke!=="none"?o.stroke:o.fill,raw=String(color||"DEFAULT").replace("#","");
 return{name:"SVG_"+raw.replace(/[^a-z0-9_-]/gi,"").slice(0,24).toUpperCase()||"DEFAULT",color:nearestAci(raw)};
}
/** Zárt területként exportálandó-e: az SVG a kitöltött, nyitott görbét is lezárja. */
function closesArea(o){
 const points=o.points||[];
 return !!o.closed||o.type==="polygon"||(!!o.fill&&o.fill!=="none"&&(points.length>=3||(points.length===2&&!!(points[0].out||points[1].in))));
}
function flatten(points,closed){const out=[];const segments=closed?points.length:Math.max(0,points.length-1);for(let i=0;i<segments;i++){const a=points[i],b=points[(i+1)%points.length],p0={x:a.x,y:a.y},p3={x:b.x,y:b.y};if(a.out||b.in){const seg=flattenCubicBezier(p0,a.out||p0,b.in||p3,p3,{linear:.08});out.push(...seg.slice(0,-1));}else out.push(p0);}if(!closed&&points.length)out.push({...points.at(-1)});return out;}
const entity=(type,layer,body)=>pair(0,type)+pair(5,newHandle())+pair(330,"16")+pair(100,"AcDbEntity")+pair(8,layer)+body;
function header(){return pair(0,"SECTION")+pair(2,"HEADER")+pair(9,"$ACADVER")+pair(1,"AC1015")+pair(9,"$INSUNITS")+pair(70,1)+pair(9,"$MEASUREMENT")+pair(70,0)+pair(9,"$HANDSEED")+pair(5,(nextEntityHandle+1).toString(16).toUpperCase())+pair(0,"ENDSEC");}
function tables(layers){
 let s=pair(0,"SECTION")+pair(2,"TABLES");
 s+=pair(0,"TABLE")+pair(2,"LTYPE")+pair(5,"10")+pair(330,"C")+pair(100,"AcDbSymbolTable")+pair(70,1);
 s+=pair(0,"LTYPE")+pair(5,"11")+pair(330,"10")+pair(100,"AcDbSymbolTableRecord")+pair(100,"AcDbLinetypeTableRecord")+pair(2,"CONTINUOUS")+pair(70,0)+pair(3,"Solid line")+pair(72,65)+pair(73,0)+pair(40,0)+pair(0,"ENDTAB");
 s+=pair(0,"TABLE")+pair(2,"LAYER")+pair(5,"12")+pair(330,"C")+pair(100,"AcDbSymbolTable")+pair(70,layers.size+1);
 const records=[{name:"0",color:7},...layers.values()];
 records.forEach(l=>s+=pair(0,"LAYER")+pair(5,newHandle())+pair(330,"12")+pair(100,"AcDbSymbolTableRecord")+pair(100,"AcDbLayerTableRecord")+pair(2,l.name)+pair(70,0)+pair(62,l.color)+pair(6,"CONTINUOUS"));
 s+=pair(0,"ENDTAB");
 s+=pair(0,"TABLE")+pair(2,"STYLE")+pair(5,"13")+pair(330,"C")+pair(100,"AcDbSymbolTable")+pair(70,1)+pair(0,"STYLE")+pair(5,"14")+pair(330,"13")+pair(100,"AcDbSymbolTableRecord")+pair(100,"AcDbTextStyleTableRecord")+pair(2,"STANDARD")+pair(70,0)+pair(40,0)+pair(41,1)+pair(50,0)+pair(71,0)+pair(42,2.5)+pair(3,"txt")+pair(4,"")+pair(0,"ENDTAB");
 s+=pair(0,"TABLE")+pair(2,"BLOCK_RECORD")+pair(5,"15")+pair(330,"C")+pair(100,"AcDbSymbolTable")+pair(70,2);
 s+=pair(0,"BLOCK_RECORD")+pair(5,"16")+pair(330,"15")+pair(100,"AcDbSymbolTableRecord")+pair(100,"AcDbBlockTableRecord")+pair(2,"*Model_Space")+pair(70,0);
 s+=pair(0,"BLOCK_RECORD")+pair(5,"17")+pair(330,"15")+pair(100,"AcDbSymbolTableRecord")+pair(100,"AcDbBlockTableRecord")+pair(2,"*Paper_Space")+pair(70,0);
 return s+pair(0,"ENDTAB")+pair(0,"ENDSEC");
}
function blocks(){
 let s=pair(0,"SECTION")+pair(2,"BLOCKS");
 s+=pair(0,"BLOCK")+pair(5,"18")+pair(330,"16")+pair(100,"AcDbEntity")+pair(8,"0")+pair(100,"AcDbBlockBegin")+pair(2,"*Model_Space")+pair(70,0)+pair(10,0)+pair(20,0)+pair(30,0);
 s+=pair(0,"ENDBLK")+pair(5,"19")+pair(330,"16")+pair(100,"AcDbEntity")+pair(8,"0")+pair(100,"AcDbBlockEnd");
 s+=pair(0,"BLOCK")+pair(5,"1A")+pair(330,"17")+pair(100,"AcDbEntity")+pair(8,"0")+pair(100,"AcDbBlockBegin")+pair(2,"*Paper_Space")+pair(70,0)+pair(10,0)+pair(20,0)+pair(30,0);
 s+=pair(0,"ENDBLK")+pair(5,"1B")+pair(330,"17")+pair(100,"AcDbEntity")+pair(8,"0")+pair(100,"AcDbBlockEnd");
 return s+pair(0,"ENDSEC");
}
function objects(){
 return pair(0,"SECTION")+pair(2,"OBJECTS")+pair(0,"DICTIONARY")+pair(5,"C")+pair(330,"0")+pair(100,"AcDbDictionary")+pair(280,0)+pair(281,1)+pair(0,"ENDSEC");
}
function toEntity(o,layers,issues){const layer=layerFor(o);layers.set(layer.name,layer);const add=(type,body)=>entity(type,layer.name,body);
 if(o.type==="text")return add("TEXT",pair(100,"AcDbText")+pair(10,n(o.x))+pair(20,ny(o.y+(Number(o.fontSize)||12),layers.heightMm))+pair(30,0)+pair(40,n(Math.max(.1,Number(o.fontSize)||12)))+pair(1,esc(o.text))+pair(50,-(Number(o.rotation)||0))+pair(7,"STANDARD")+pair(72,o.textAnchor==="middle"?1:o.textAnchor==="end"?2:0)+pair(73,0)+pair(11,n(o.x))+pair(21,ny(o.y+(Number(o.fontSize)||12),layers.heightMm))+pair(31,0));
 if(o.type==="image"){issues.push({severity:"blocking",code:"SVG_IMAGE_UNSUPPORTED",element:"image",message:"A beágyazott raszterkép nem alakítható át vektoros DXF-entitássá.",action:"Távolítsd el a képet, vagy előbb vektorizáld."});return "";}
 if(o.type==="compoundPath"){
  const rings=(o.rings||[]).filter(r=>Array.isArray(r.points)&&r.points.length>=3);
  let out="";
  if(o.fill&&o.fill!=="none"&&rings.length){
   const fillLayer=layerFor({fill:o.fill,stroke:o.fill});layers.set(fillLayer.name,fillLayer);
   let hatch=pair(100,"AcDbHatch")+pair(10,0)+pair(20,0)+pair(30,0)+pair(210,0)+pair(220,0)+pair(230,1)+pair(2,"SOLID")+pair(70,1)+pair(71,0)+pair(91,rings.length);
   for(const ring of rings){const pts=flatten(ring.points,true);hatch+=pair(92,ring.role==="hole"?2:3)+pair(72,0)+pair(73,1)+pair(93,pts.length);for(const p of pts)hatch+=pair(10,n(p.x))+pair(20,ny(p.y,layers.heightMm));hatch+=pair(97,0);}
   hatch+=pair(75,0)+pair(76,1)+pair(98,0);out+=entity("HATCH",fillLayer.name,hatch);
  }
  for(const ring of rings){const pts=flatten(ring.points,true);if(pts.length<2)continue;let body=pair(100,"AcDbPolyline")+pair(90,pts.length)+pair(70,1)+pair(38,0)+pair(370,Math.min(211,Math.max(0,Math.round((Number(o.strokeWidth)||.5)*100))));for(const p of pts)body+=pair(10,n(p.x))+pair(20,ny(p.y,layers.heightMm));out+=add("LWPOLYLINE",body);}
  return out;
 }
 if(["polyline","polygon","bezier","freehand"].includes(o.type)){
  const closePath=closesArea(o),points=o.points||[];
  if(points.length<2)return "";
  let out="";
  if(o.fill&&o.fill!=="none"&&closePath){
   const fillLayer=layerFor({fill:o.fill,stroke:o.fill});layers.set(fillLayer.name,fillLayer);
   const pts=flatten(points,true);let hatch=pair(100,"AcDbHatch")+pair(10,0)+pair(20,0)+pair(30,0)+pair(210,0)+pair(220,0)+pair(230,1)+pair(2,"SOLID")+pair(70,1)+pair(71,0)+pair(91,1)+pair(92,3)+pair(72,0)+pair(73,1)+pair(93,pts.length);
   for(const p of pts)hatch+=pair(10,n(p.x))+pair(20,ny(p.y,layers.heightMm));
   hatch+=pair(97,0)+pair(75,0)+pair(76,1)+pair(98,0);out+=entity("HATCH",fillLayer.name,hatch);
  }
  const hasCurves=points.some((p,i)=>p.out||points[(i+1)%points.length]?.in);
  if(hasCurves){
   const segments=closePath?points.length:points.length-1;
   for(let i=0;i<segments;i++){
    const a=points[i],b=points[(i+1)%points.length],p0={x:a.x,y:a.y},p3={x:b.x,y:b.y};
    if(a.out||b.in){
     const p1=a.out||p0,p2=b.in||p3,controls=[p0,p1,p2,p3];
     let body=pair(100,"AcDbSpline")+pair(70,8)+pair(71,3)+pair(72,8)+pair(73,4)+pair(74,0);
     for(const knot of [0,0,0,0,1,1,1,1])body+=pair(40,knot);
     for(const p of controls)body+=pair(10,n(p.x))+pair(20,ny(p.y,layers.heightMm))+pair(30,0);
     out+=add("SPLINE",body);
    }else{
     const body=pair(100,"AcDbLine")+pair(10,n(p0.x))+pair(20,ny(p0.y,layers.heightMm))+pair(30,0)+pair(11,n(p3.x))+pair(21,ny(p3.y,layers.heightMm))+pair(31,0);
     out+=add("LINE",body);
    }
   }
   return out;
  }
  const pts=flatten(points,closePath);if(pts.length<2)return "";
  let body=pair(100,"AcDbPolyline")+pair(90,pts.length)+pair(70,closePath?1:0)+pair(38,0)+pair(370,Math.min(211,Math.max(0,Math.round((Number(o.strokeWidth)||.5)*100))));
  for(const p of pts)body+=pair(10,n(p.x))+pair(20,ny(p.y,layers.heightMm));
  return out+add("LWPOLYLINE",body);
 }
 issues.push({severity:"blocking",code:"DXF_ENTITY_UNSUPPORTED",element:o.type||"unknown",message:"A geometria nem rendelhető támogatott DXF-entitáshoz.",action:"Ellenőrizd vagy alakítsd át az érintett SVG-objektumot."});return "";
}
export function analyzeSvgForDxf(source){const parsed=parseSvgToVectorObjects(source,{layerId:"svg"});const elements=[...String(source).matchAll(/<([a-zA-Z][\w:-]*)\b/g)].map(m=>m[1]).filter(x=>!["svg","g","defs","title","desc","metadata","style"].includes(x));const counts={};for(const o of parsed.objects)counts[o.type]=(counts[o.type]||0)+1;const ids=[...String(source).matchAll(/<([\w:-]+)\b[^>]*\bid=["']([^"']+)["']/g)].map(m=>({tag:m[1],id:m[2]}));const warningDetails=parsed.warnings.map(message=>{let element="SVG";if(message.includes("Nem támogatott SVG elem:"))element=message.split(":").at(-1).trim();else if(/kép|image/i.test(message))element="image";else if(message.includes("transzformáció"))element="transform";const id=ids.find(item=>item.tag===element)?.id||null;return{code:/kép|image/i.test(message)?"SVG_IMAGE_UNSUPPORTED":"SVG_FEATURE_NOT_PRESERVED",element,id,message};}).concat(parsed.objects.filter(o=>o.fillPattern).map(o=>({code:"SVG_PATTERN_UNSUPPORTED",element:o.type,id:null,message:"Az SVG pattern kitöltés DXF R2000-ben nem őrizhető meg a jelenlegi konverterrel; a mintázott objektum exportja blokkolva van."})),parsed.objects.filter(o=>o.clipPathData).map(o=>({code:"SVG_CLIP_UNSUPPORTED",element:o.type,id:null,message:"A clipPath vágás nem vihető át DXF-be; az objektum levágott részei is megjelennének."})),parsed.objects.filter(o=>o.type==="image").map(()=>({code:"SVG_IMAGE_UNSUPPORTED",element:"image",id:ids.find(item=>item.tag==="image")?.id||null,message:"A beágyazott raszterkép nem exportálható vektoros DXF-entitásként."})),parsed.objects.filter(o=>o.type!=="image"&&((o.fill==="none"&&o.stroke==="none")||(o.opacity??1)<=0)).map(o=>({code:"SVG_INVISIBLE_OBJECT",element:o.type,id:null,message:"A forrás SVG-ben ez az objektum nem látható, de DXF-geometriaként megjelenne."})));const reviewWarnings=parsed.objects.flatMap(o=>{const warnings=[];const hasFillArea=o.type==="compoundPath"||closesArea(o);if(hasFillArea&&o.fill&&o.fill!=="none"&&o.type!=="image"&&!o.fillPattern)warnings.push({severity:"review",code:"SVG_FILL_TO_HATCH",element:o.type,message:"A kitöltés DXF R2000 HATCH entitássá alakul; a cél CAD-program kitöltésmegjelenítése és a határhurkok értelmezése eltérhet.",action:"Ellenőrizd a kitöltést a cél CAD-programban, és csak ennek elfogadása után exportálj."});if(o.fillGradient)warnings.push({severity:"review",code:"SVG_GRADIENT_FLATTENED",element:o.type,message:"A színátmenetes kitöltés egyetlen színű HATCH kitöltéssé egyszerűsödik.",action:"Folytasd csak akkor, ha az egyszínű kitöltés elfogadható, vagy cseréld a színátmenetet a forrásban."});const alphaLost=[o.fill,o.stroke].some(color=>/^#[\da-f]{8}$/i.test(String(color||""))&&parseInt(String(color).slice(7,9),16)<255);if(alphaLost||(o.opacity??1)<.999||(o.fillOpacity??1)<.999||(o.strokeOpacity??1)<.999)warnings.push({severity:"review",code:"SVG_TRANSPARENCY_LOSS",element:o.type,message:"Az SVG átlátszósága nem őrizhető meg az R2000 DXF-exportban.",action:"Folytasd csak akkor, ha az objektumok teljesen fedőként való megjelenése elfogadható."});if(o.type==="text"&&(o.fontFamily||o.fontWeight!=="normal"||o.fontStyle!=="normal"||o.dominantBaseline!=="alphabetic"))warnings.push({severity:"review",code:"SVG_TEXT_STYLE_FALLBACK",element:"text",message:"A DXF TEXT entitás STANDARD betűstílust használ; a forrás betűtípusa, vastagsága, dőlt stílusa vagy alapvonal-igazítása eltérhet.",action:"Ellenőrizd a szöveg megjelenését a cél CAD-programban."});return warnings;});return{widthMm:parsed.width,heightMm:parsed.height,objectCount:parsed.objects.length,counts,elements,ids,warnings:parsed.warnings,warningDetails,reviewWarnings,sourceBoundsMm:geometryBounds(parsed.objects,parsed.height),objects:parsed.objects};}

function geometryBounds(objects,heightMm){
 const points=[];
 for(const o of objects||[]){
  if(o.type==="text"){points.push({x:o.x,y:o.y+(Number(o.fontSize)||12)});continue;}
  if(o.type==="compoundPath"){for(const ring of o.rings||[])for(const p of flatten(ring.points||[],true))points.push(p);continue;}
  if(Array.isArray(o.points))for(const p of flatten(o.points,closesArea(o)))points.push(p);
 }
 return extentsOf(points);
}
function extentsOf(points){const b=boundsOfPoints(points);return b&&{minX:b.minX,minY:b.minY,maxX:b.maxX,maxY:b.maxY,width:b.w,height:b.h};}

export function validateDxf(content,analysis){
 const issues=[],lines=String(content).trim().split(/\r?\n/);
 if(lines.length%2)issues.push({severity:"blocking",code:"DXF_PAIR_COUNT",message:"A DXF csoportkód/érték sorpárok száma hibás."});
 const pairs=[];for(let i=0;i+1<lines.length;i+=2)pairs.push([lines[i].trim(),lines[i+1].trim()]);
 const has=(code,value)=>pairs.some(([a,b])=>a===String(code)&&b===String(value));
 const handseedIndex=pairs.findIndex(([code,value])=>code==="9"&&value==="$HANDSEED");const handseed=handseedIndex>=0?pairs[handseedIndex+1]?.[1]:null;const handles=pairs.filter((p,index)=>p[0]==="5"&&index!==handseedIndex+1).map(p=>p[1]);if(new Set(handles).size!==handles.length)issues.push({severity:"blocking",code:"DXF_DUPLICATE_HANDLE",message:"A DXF fájlban ismétlődő objektum-handle található."});if(!handseed||!Number.isFinite(parseInt(handseed,16))||parseInt(handseed,16)<=handles.reduce((max,v)=>Math.max(max,parseInt(v,16)||0),0))issues.push({severity:"blocking",code:"DXF_HANDSEED",message:"A DXF $HANDSEED értéke hiányzik vagy nem nagyobb a használt handle-öknél."});
 const variable=name=>{const index=pairs.findIndex(([code,value])=>code==="9"&&value===name);return index>=0?pairs[index+1]:null;};
 const version=variable("$ACADVER"),units=variable("$INSUNITS");
 if(!version||version[0]!=="1"||version[1]!=="AC1015")issues.push({severity:"blocking",code:"DXF_VERSION",message:"A DXF fejléc nem R2000 (AC1015)."});
 if(!units||units[0]!=="70"||units[1]!=="1")issues.push({severity:"blocking",code:"DXF_UNITS",message:"A DXF $INSUNITS változója nem inch (1)."});
 if(!pairs.length||pairs.at(-1)[0]!=="0"||pairs.at(-1)[1]!=="EOF")issues.push({severity:"blocking",code:"DXF_EOF",message:"A DXF fájl utolsó rekordja nem a lezáró EOF."});
 const entities=[];let inEntities=false,current=null;
 for(const pairValue of pairs){
  const [code,value]=pairValue;
  if(code==="0"&&value==="SECTION"){current=null;continue;}
  if(code==="2"&&value==="ENTITIES"){inEntities=true;continue;}
  if(code==="0"&&value==="ENDSEC"){inEntities=false;current=null;continue;}
  if(!inEntities)continue;
  if(code==="0"){current={type:value,pairs:[]};entities.push(current);}
  else if(current)current.pairs.push(pairValue);
 }
 const layerNames=new Set(["0"]);for(let i=0;i<pairs.length;i++){if(pairs[i][0]==="0"&&pairs[i][1]==="LAYER"){for(let j=i+1;j<pairs.length&&pairs[j][0]!=="0";j++)if(pairs[j][0]==="2")layerNames.add(pairs[j][1]);}}
 const supported=new Set(["LWPOLYLINE","TEXT","LINE","CIRCLE","ARC","SPLINE","HATCH"]);
 const outputPoints=[];
 for(const item of entities){
  if(!supported.has(item.type))continue;
  const get=code=>item.pairs.filter(p=>p[0]===String(code)).map(p=>p[1]);
  if(!get(8).length||!layerNames.has(get(8)[0]))issues.push({severity:"blocking",code:"DXF_ENTITY_LAYER",element:item.type,message:"A DXF entitás rétegazonosítója hiányzik vagy a réteg nincs definiálva a LAYER táblában."});
  if(!get(5).length||!get(330).length)issues.push({severity:"blocking",code:"DXF_ENTITY_OWNERSHIP",element:item.type,message:"Az R2000 entitásból hiányzik a handle vagy a modelspace tulajdonosi hivatkozás."});
  if(!get(100).includes("AcDbEntity"))issues.push({severity:"blocking",code:"DXF_SUBCLASS_MARKERS",element:item.type,message:"Hiányzik az AcDbEntity altípusjelölő."});
  if(item.type==="LWPOLYLINE"){
   const declared=Number(get(90)[0]),xs=get(10).map(Number),ys=get(20).map(Number);
   if(!Number.isInteger(declared)||declared<2||xs.length!==declared||ys.length!==declared)issues.push({severity:"blocking",code:"DXF_POLYLINE_VERTEX_COUNT",element:item.type,message:"A polivonal deklarált pontszáma nem egyezik a tényleges koordinátapárokkal."});
   if(!get(100).includes("AcDbPolyline"))issues.push({severity:"blocking",code:"DXF_SUBCLASS_MARKERS",element:item.type,message:"Hiányzik az AcDbPolyline altípusjelölő."});
   for(let i=0;i<Math.min(xs.length,ys.length);i++){if(!finite(xs[i])||!finite(ys[i]))issues.push({severity:"blocking",code:"DXF_COORDINATE_INVALID",element:item.type,message:"A polivonal nem véges koordinátát tartalmaz."});else outputPoints.push({x:xs[i]*MM_PER_INCH,y:analysis.heightMm-ys[i]*MM_PER_INCH});}
  }else if(item.type==="SPLINE"){
   const degree=Number(get(71)[0]),knots=get(40).map(Number),xs=get(10).map(Number),ys=get(20).map(Number);
   if(degree!==3||xs.length!==4||ys.length!==4||knots.length!==8||!xs.every(finite)||!ys.every(finite)||!knots.every(finite))issues.push({severity:"blocking",code:"DXF_SPLINE_INVALID",element:item.type,message:"A DXF SPLINE csak érvényes köbös Bézier-kontrollpontokkal fogadható el."});
   else{const sampled=flattenCubicBezier({x:xs[0]*MM_PER_INCH,y:analysis.heightMm-ys[0]*MM_PER_INCH},{x:xs[1]*MM_PER_INCH,y:analysis.heightMm-ys[1]*MM_PER_INCH},{x:xs[2]*MM_PER_INCH,y:analysis.heightMm-ys[2]*MM_PER_INCH},{x:xs[3]*MM_PER_INCH,y:analysis.heightMm-ys[3]*MM_PER_INCH},{linear:.08});outputPoints.push(...sampled);}
   if(!get(100).includes("AcDbSpline"))issues.push({severity:"blocking",code:"DXF_SUBCLASS_MARKERS",element:item.type,message:"Hiányzik az AcDbSpline altípusjelölő."});
  }else if(item.type==="HATCH"){
   const xs=[],ys=[];let collecting=false,pendingX=null;
   for(const [code,value] of item.pairs){
    if(code==="92"){collecting=false;pendingX=null;}
    else if(code==="93"){collecting=true;pendingX=null;}
    else if(code==="97"){collecting=false;pendingX=null;}
    else if(collecting&&code==="10")pendingX=Number(value);
    else if(collecting&&code==="20"&&pendingX!==null){xs.push(pendingX);ys.push(Number(value));pendingX=null;}
   }
   if(xs.length<3||xs.length!==ys.length||!xs.every(finite)||!ys.every(finite))issues.push({severity:"blocking",code:"DXF_HATCH_BOUNDARY_INVALID",element:item.type,message:"A HATCH polivonalas határkontúrja hibás vagy hiányos."});
   else for(let i=0;i<xs.length;i++)outputPoints.push({x:xs[i]*MM_PER_INCH,y:analysis.heightMm-ys[i]*MM_PER_INCH});
   if(!get(100).includes("AcDbHatch"))issues.push({severity:"blocking",code:"DXF_SUBCLASS_MARKERS",element:item.type,message:"Hiányzik az AcDbHatch altípusjelölő."});
  }else if(item.type==="TEXT"){
   const xx=Number(get(10)[0]),yy=Number(get(20)[0]),height=Number(get(40)[0]);
   if(!finite(xx)||!finite(yy)||!finite(height)||height<=0||!get(1).length)issues.push({severity:"blocking",code:"DXF_TEXT_INVALID",element:item.type,message:"A DXF szövegelem koordinátája, magassága vagy tartalma hibás."});
   else outputPoints.push({x:xx*MM_PER_INCH,y:analysis.heightMm-yy*MM_PER_INCH});
   if(!get(100).includes("AcDbText"))issues.push({severity:"blocking",code:"DXF_SUBCLASS_MARKERS",element:item.type,message:"Hiányzik az AcDbText altípusjelölő."});
  }
 }
 if(!entities.some(e=>supported.has(e.type)))issues.push({severity:"blocking",code:"DXF_NO_ENTITIES",message:"A DXF nem tartalmaz exportálható geometriai entitást."});
 const sourceBounds=analysis.sourceBoundsMm||geometryBounds(analysis.objects,analysis.heightMm);
 let physicalSizePreserved=null,outputBoundsMm=null;
 if(!sourceBounds||!outputPoints.length)issues.push({severity:"blocking",code:"DXF_GEOMETRY_EXTENTS_UNAVAILABLE",message:"A forrás vagy az exportált geometria kiterjedése nem állapítható meg; a fizikai méretmegőrzés nem igazolható."});
 else{
  outputBoundsMm=extentsOf(outputPoints);
  const tolerance=.02;
  physicalSizePreserved=["minX","minY","maxX","maxY"].every(k=>Math.abs(sourceBounds[k]-outputBoundsMm[k])<=tolerance);
  if(!physicalSizePreserved)issues.push({severity:"blocking",code:"DXF_GEOMETRY_EXTENTS_MISMATCH",message:"Az exportált DXF geometriai kiterjedése eltér az SVG-forrásétól.",action:"Ellenőrizd a transzformációkat és a mértékegységeket; a fájl letöltése blokkolva maradt."});
 }
 return{valid:!issues.length,issues,entityCount:entities.filter(e=>supported.has(e.type)).length,dxfUnits:"inch",sourceSizeMm:{width:analysis.widthMm,height:analysis.heightMm},expectedSizeIn:{width:analysis.widthMm/MM_PER_INCH,height:analysis.heightMm/MM_PER_INCH},sourceBoundsMm:sourceBounds,outputBoundsMm,physicalSizePreserved};
}
export function convertVectorAnalysisToDxf(analysis,{acceptLossy=false}={}){
 if(analysis.reviewWarnings?.length&&!acceptLossy){const e=new Error("A kitöltött SVG-geometria DXF R2000 HATCH entitássá alakul; a cél CAD-program kitöltésmegjelenítését ellenőrizd, majd erősítsd meg a kompatibilitási kompromisszumot.");e.code="DXF_REVIEW_REQUIRED";e.issues=analysis.reviewWarnings;throw e;}
 const issues=(analysis.warningDetails||[]).map(w=>({severity:"blocking",code:w.code||"SVG_FEATURE_NOT_PRESERVED",element:w.element+(w.id?"#"+w.id:""),message:w.message,action:"Javítsd vagy távolítsd el a jelzett SVG-funkciót, majd futtasd újra az ellenőrzést."}));
 if(!analysis.objectCount)issues.push({severity:"blocking",code:"SVG_EMPTY_GEOMETRY",element:"SVG",message:"Az SVG nem tartalmaz exportálható vektorgeometriát.",action:"Ellenőrizd, hogy a fájl valódi SVG-alakzatokat tartalmaz-e."});
 nextEntityHandle=FIRST_FREE_HANDLE;
 const layers=new Map(),entities=[];layers.heightMm=analysis.heightMm;
 for(const o of analysis.objects){const d=toEntity(o,layers,issues);if(d)entities.push(d);}
 if(issues.some(x=>x.severity==="blocking")){const e=new Error("A DXF export leállt, mert egy vagy több forráselem nem őrizhető meg biztonságosan.");e.code="DXF_PREFLIGHT_FAILED";e.issues=issues;throw e;}
 const tableSection=tables(layers); // a rétegek is handle-t foglalnak, ezért a $HANDSEED előtt készül
 const content=header()+tableSection+blocks()+pair(0,"SECTION")+pair(2,"ENTITIES")+entities.join("")+pair(0,"ENDSEC")+objects()+pair(0,"EOF");
 const validation=validateDxf(content,analysis);
 if(!validation.valid){const e=new Error("Az elkészült DXF nem ment át az export utáni szerkezeti és geometriai ellenőrzésen.");e.code="DXF_VALIDATION_FAILED";e.issues=validation.issues;throw e;}
 return{content,analysis,validation,filename:"converted-r2000-inch.dxf"};
}
export function convertSvgToDxf(source,options={}){return convertVectorAnalysisToDxf(analyzeSvgForDxf(source),options);}

