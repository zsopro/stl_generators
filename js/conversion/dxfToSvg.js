/**
 * DXF R2000/R12 ASCII -> editable SVG converter.
 * Supports LINE, LWPOLYLINE (including bulges), CIRCLE, ARC, SPLINE,
 * polyline-boundary HATCH, TEXT/MTEXT and nested BLOCK/INSERT instances.
 * Coordinates are normalized to millimetres. Unsupported records are reported,
 * never silently interpreted as geometry. No network or DOM dependency.
 */
import { parseSvgPathData } from "../vector/svgPathParser.js";
import { boundsOfPoints,cubicBezierBounds } from "../vector/geometry.js";
import { aciToHex,trueColorToHex } from "./dxfColors.js";
import { decodeDxfText } from "./dxfText.js";
const finite = Number.isFinite;
const DEFAULT_STROKE_MM=.25;
// Szerkezeti rekordok; a VERTEX/SEQEND szülője (POLYLINE) külön figyelmeztetést ad.
const STRUCTURAL=new Set(["ENDSEC","ENDBLK","SEQEND","VERTEX","VIEWPORT"]);
const apply=(m,p)=>({x:m[0]*p.x+m[2]*p.y+m[4],y:m[1]*p.x+m[3]*p.y+m[5]});
const multiply=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const rotation=deg=>{const a=deg*Math.PI/180;return[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0];};
/** Pontos befoglaló méret: ívek, görbék és blokktranszformációk tényleges szélsőértékeivel. */
function addPathExtents(d,matrix,extents){
  for(const {points,closed} of parseSvgPathData(d)){
    const at=p=>apply(matrix,p);
    for(const p of points)extents.push(at(p));
    for(let i=0;i<(closed?points.length:points.length-1);i++){
      const a=points[i],b=points[(i+1)%points.length];if(!a.out&&!b.in)continue;
      const box=cubicBezierBounds(at(a),at(a.out||a),at(b.in||b),at(b));
      extents.push({x:box.minX,y:box.minY},{x:box.maxX,y:box.maxY});
    }
  }
}
const UNIT_TO_MM = {1:25.4,2:304.8,3:1609344,4:1,5:10,6:1000,7:1000000,8:0.0000254,9:0.0254,10:914.4,11:1e-7,12:1e-6,13:0.001,14:100,15:10000,16:100000,17:1e12,18:1e9,19:1e10,20:1e11,21:1e-8,22:1e-9,23:1e-10,24:1e-11,25:1609347.258};
const esc = value => String(value ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&apos;");
const fmt = value => { if (!finite(value)) throw new TypeError("Nem véges DXF koordináta."); const n=Number(value.toFixed(5)); return Object.is(n,-0)?"0":String(n); };
function parsePairs(source) {
  const lines=String(source).replace(/^\uFEFF/,"").trim().split(/\r?\n/);
  if(lines.length%2) throw new SyntaxError("A DXF fájl páratlan számú csoportsort tartalmaz.");
  const pairs=[];
  for(let i=0;i<lines.length;i+=2){const code=Number(lines[i].trim());if(!Number.isInteger(code))throw new SyntaxError("Hibás DXF csoportkód a(z) "+(i+1)+". sorban.");pairs.push([code,lines[i+1].trim()]);}
  if(!pairs.some(([c,v])=>c===0&&v==="EOF"))throw new SyntaxError("A DXF fájlból hiányzik az EOF lezárás.");
  return pairs;
}
function sections(pairs) {
  const result=new Map();let section=null;
  for(let i=0;i<pairs.length;i++){
    const [code,value]=pairs[i];
    if(code===0&&value==="SECTION"){if(pairs[i+1]?.[0]!==2)throw new SyntaxError("Hibás DXF SECTION fejléc.");section=pairs[++i][1];if(!result.has(section))result.set(section,[]);continue;}
    if(code===0&&value==="ENDSEC"){section=null;continue;}
    if(section)result.get(section).push([code,value]);
  }
  return result;
}
function records(pairs) {
  const out=[];let current=null;
  for(const [code,value] of pairs){if(code===0){if(current)out.push(current);current={type:value,pairs:[]};}else if(current)current.pairs.push([code,value]);}
  if(current)out.push(current);return out;
}
const vals=(record,code)=>record.pairs.filter(p=>p[0]===code).map(p=>p[1]);
const first=(record,code,fallback="")=>vals(record,code)[0]??fallback;
const num=(record,code,fallback=0)=>{const v=Number(first(record,code,String(fallback)));if(!finite(v))throw new SyntaxError("Nem véges DXF érték ("+code+").");return v;};
const xy=(x,y)=>({x:Number(x),y:Number(y)});
function pointsFromPolyline(record,scale) {
  const vertices=[];let current=null;
  for(const [code,value] of record.pairs){
    if(code===10){if(current)vertices.push(current);current={x:Number(value),y:0,bulge:0};}
    else if(current&&code===20)current.y=Number(value);
    else if(current&&code===42)current.bulge=Number(value);
  }
  if(current)vertices.push(current);
  if(vertices.some(p=>!finite(p.x)||!finite(p.y)||!finite(p.bulge)))throw new SyntaxError("Hibás LWPOLYLINE koordináta.");
  return vertices.map(p=>({x:p.x*scale,y:p.y*scale,bulge:p.bulge}));
}
function bulgeSegment(a,b,bulge) {
  if(Math.abs(bulge)<1e-10)return "L"+fmt(b.x)+" "+fmt(b.y);
  const dx=b.x-a.x,dy=b.y-a.y,chord=Math.hypot(dx,dy),sweep=4*Math.atan(bulge),radius=chord*(1+bulge*bulge)/(4*Math.abs(bulge));
  const large=Math.abs(sweep)>Math.PI?1:0,sweepFlag=sweep>0?0:1;
  return "A"+fmt(radius)+" "+fmt(radius)+" 0 "+large+" "+sweepFlag+" "+fmt(b.x)+" "+fmt(b.y);
}
function polylinePath(vertices,closed) {
  if(vertices.length<2)return "";
  let d="M"+fmt(vertices[0].x)+" "+fmt(vertices[0].y);
  const count=closed?vertices.length:vertices.length-1;
  for(let i=0;i<count;i++){const a=vertices[i],b=vertices[(i+1)%vertices.length];d+=bulgeSegment(a,b,a.bulge);}
  return d+(closed?" Z":"");
}
function splinePoints(record,scale) {
  const degree=num(record,71,3),knots=vals(record,40).map(Number),xs=vals(record,10).map(Number),ys=vals(record,20).map(Number),zs=vals(record,30).map(Number);
  if(degree<1||degree>5||xs.length<degree+1||xs.length!==ys.length||knots.length!==xs.length+degree+1||!knots.every(finite)||!xs.every(finite)||!ys.every(finite))throw new SyntaxError("A DXF SPLINE fokszáma, csomóvektora vagy kontrollpontjai hibásak/nem támogatottak.");
  const weights=vals(record,41).map(Number),w=weights.length===xs.length?weights:Array(xs.length).fill(1);
  if(!w.every(v=>finite(v)&&v>0))throw new SyntaxError("A DXF SPLINE súlyai hibásak.");
  const controls=xs.map((x,i)=>({x:x*w[i],y:ys[i]*w[i],w:w[i]}));
  const start=knots[degree],end=knots[controls.length],samples=Math.max(32,Math.min(512,controls.length*24)),out=[];
  for(let sample=0;sample<=samples;sample++){
    const u=start+(end-start)*sample/samples;
    let span=controls.length-1;
    if(u<end){span=degree;while(span<controls.length-1&&u>=knots[span+1])span++;}
    const d=[];
    for(let j=0;j<=degree;j++)d[j]={...controls[span-degree+j]};
    for(let r=1;r<=degree;r++)for(let j=degree;j>=r;j--){
      const i=span-degree+j,den=knots[i+degree-r+1]-knots[i],alpha=den===0?0:(u-knots[i])/den;
      d[j]={x:(1-alpha)*d[j-1].x+alpha*d[j].x,y:(1-alpha)*d[j-1].y+alpha*d[j].y,w:(1-alpha)*d[j-1].w+alpha*d[j].w};
    }
    const p=d[degree];out.push({x:p.x/p.w*scale,y:-p.y/p.w*scale});
  }
  return out;
}
function ownColor(record){
  if(vals(record,420).length)return trueColorToHex(first(record,420));
  const aci=Number(first(record,62,"256"));return aci>0&&aci<256?aciToHex(aci):null;
}
function entitySvg(record,context,matrix,stack,layerOverride) {
  const {scale,warnings,blocks,layers,extents}=context;
  const type=record.type,layer=layerOverride||first(record,8,"0"),id="dxf-"+esc(first(record,5,"entity"));
  const own=ownColor(record),color=own||aciToHex(layers.get(layer)),weight=Number(first(record,370,"-1"));
  const strokeStyle=(own||stack.length?'stroke="'+color+'" ':"")+(weight>0?'stroke-width="'+fmt(weight/100)+'" ':"");
  const path=(d,extra=strokeStyle)=>{if(!d)return "";addPathExtents(d,matrix,extents);return '<path id="'+id+'" d="'+d+'" data-dxf-layer="'+esc(layer)+'" '+extra+'/>';};
  if(type==="LINE"){const x1=num(record,10)*scale,y1=-num(record,20)*scale,x2=num(record,11)*scale,y2=-num(record,21)*scale;return path("M"+fmt(x1)+" "+fmt(y1)+" L"+fmt(x2)+" "+fmt(y2));}
  if(type==="LWPOLYLINE"){const pts=pointsFromPolyline(record,scale).map(p=>({...p,y:-p.y}));return path(polylinePath(pts,(num(record,70)&1)!==0));}
  if(type==="CIRCLE"){const x=num(record,10)*scale,y=-num(record,20)*scale,r=num(record,40)*scale;if(r<=0)throw new SyntaxError("A DXF CIRCLE sugara nem pozitív.");return path("M"+fmt(x-r)+" "+fmt(y)+" A"+fmt(r)+" "+fmt(r)+" 0 1 0 "+fmt(x+r)+" "+fmt(y)+" A"+fmt(r)+" "+fmt(r)+" 0 1 0 "+fmt(x-r)+" "+fmt(y)+" Z");}
  if(type==="ARC"){const x=num(record,10)*scale,y=-num(record,20)*scale,r=num(record,40)*scale,a=num(record,50)*Math.PI/180,b=num(record,51)*Math.PI/180;let sweep=b-a;while(sweep<=0)sweep+=Math.PI*2;const p1={x:x+r*Math.cos(a),y:y-r*Math.sin(a)},p2={x:x+r*Math.cos(b),y:y-r*Math.sin(b)};return path("M"+fmt(p1.x)+" "+fmt(p1.y)+" A"+fmt(r)+" "+fmt(r)+" 0 "+(sweep>Math.PI?1:0)+" 0 "+fmt(p2.x)+" "+fmt(p2.y));}
  if(type==="SPLINE"){const pts=splinePoints(record,scale);return path(pts.map((p,i)=>(i?"L":"M")+fmt(p.x)+" "+fmt(p.y)).join(" ")+(num(record,70)&1?" Z":""));}
  if(type==="HATCH"){
    // Csak a polivonalas hurok (92-es kód, 2-es bit) csúcsai kontúrpontok; a 98 utáni magpontok nem.
    const d=[];let current=null,skippedEdges=0,collecting=false;
    const close=()=>{if(current?.length)d.push(polylinePath(current,true));current=null;collecting=false;};
    for(const [code,value] of record.pairs){
      if(code===92){close();if(Number(value)&2)current=[];else skippedEdges++;}
      else if(code===93)collecting=!!current;
      else if(code===97||code===98)close();
      else if(!collecting)continue;
      else if(code===10)current.push({x:Number(value)*scale,y:0,bulge:0});
      else if(code===20&&current.length)current.at(-1).y=-Number(value)*scale;
      else if(code===42&&current.length)current.at(-1).bulge=Number(value);
    }
    close();
    if(d.length&&skippedEdges)warnings.push({code:"DXF_HATCH_EDGE_UNSUPPORTED",entity:id,message:"A HATCH nem polivonalas határgörbéje kimaradt."});
    if(!d.length){warnings.push({code:"DXF_HATCH_EDGE_UNSUPPORTED",entity:id,message:"A HATCH nem polivonalas határgörbéje kimaradt."});return "";}
    if(num(record,70,0)===1)return path(d.join(" "),'fill="'+color+'" stroke="none" fill-rule="evenodd" data-dxf-hatch="solid"');
    warnings.push({code:"DXF_HATCH_PATTERN_NOT_RENDERED",entity:id,message:"A mintázott HATCH csak a határkontúrjaival jelenik meg; a kitöltési minta nem kerül rasterizálásra."});
    return path(d.join(" "),strokeStyle+'data-dxf-hatch="boundary"');
  }
  if(type==="TEXT"||type==="MTEXT"){
    const aligned=type==="TEXT"&&num(record,72)!==0&&vals(record,11).length>0,x=num(record,aligned?11:10)*scale,y=-num(record,aligned?21:20)*scale,height=Math.max(.1,num(record,40,2.5)*scale),text=type==="TEXT"?first(record,1):vals(record,3).join("")+first(record,1);
    const angle=-num(record,50),anchor=num(record,72)===1?"middle":num(record,72)===2?"end":"start";
    const label=decodeDxfText(text).replace(/\\P/g,"\n"),width=label.length*height*.58,left=anchor==="middle"?-width/2:anchor==="end"?-width:0;
    const local=multiply(matrix,multiply([1,0,0,1,x,y],rotation(angle)));
    for(const p of [{x:left,y:-height},{x:left+width,y:-height},{x:left+width,y:height*.25},{x:left,y:height*.25}])extents.push(apply(local,p));
    return '<text id="'+id+'" x="'+fmt(x)+'" y="'+fmt(y)+'" font-size="'+fmt(height)+'" text-anchor="'+anchor+'" transform="rotate('+fmt(angle)+' '+fmt(x)+' '+fmt(y)+')" fill="'+color+'" stroke="none" data-dxf-layer="'+esc(layer)+'">'+esc(label)+'</text>';
  }
  if(type==="INSERT"){
    const name=first(record,2);if(stack.includes(name)){warnings.push({code:"DXF_BLOCK_CYCLE",entity:id,message:"Ciklikus BLOCK/INSERT hivatkozás kimaradt: "+name});return "";}
    const block=blocks.get(name);if(!block){warnings.push({code:"DXF_BLOCK_MISSING",entity:id,message:"Nem található BLOCK definíció: "+name});return "";}
    const x=num(record,10)*scale,y=-num(record,20)*scale,sx=num(record,41,1),sy=num(record,42,1),angle=-num(record,50);
    const baseX=-block.base.x*scale,baseY=block.base.y*scale;
    const local=multiply(matrix,multiply(multiply([1,0,0,1,x,y],rotation(angle)),multiply([sx,0,0,sy,0,0],[1,0,0,1,baseX,baseY])));
    // A 0-s rétegen definiált blokkelem a beillesztés rétegét örökli, a többi megtartja a sajátját.
    const children=block.items.map(child=>{const childLayer=first(child,8,"0");return entitySvg(child,context,local,[...stack,name],childLayer==="0"?layer:childLayer);});
    return '<g id="'+id+'" data-dxf-block="'+esc(name)+'" data-dxf-layer="'+esc(layer)+'" transform="translate('+fmt(x)+' '+fmt(y)+') rotate('+fmt(angle)+') scale('+fmt(sx)+' '+fmt(sy)+') translate('+fmt(baseX)+' '+fmt(baseY)+')">'+children.join("")+'</g>';
  }
  if(!STRUCTURAL.has(type))warnings.push({code:"DXF_ENTITY_UNSUPPORTED",entity:id,message:"Nem támogatott DXF entitás: "+type});
  return "";
}
export function convertDxfToSvg(source,{title="DXF import"}={}) {
  const pairs=parsePairs(source),parts=sections(pairs),header=parts.get("HEADER")||[];
  let insunits=null;
  for(let i=0;i<header.length;i++)if(header[i][0]===9&&header[i][1]==="$INSUNITS"){insunits=Number(header[i+1]?.[1]??NaN);break;}
  const scale=UNIT_TO_MM[insunits];if(!finite(scale))throw new SyntaxError("A DXF $INSUNITS értéke nem támogatott: "+insunits);
  const layers=new Map([["0",7]]);
  for(const r of records(parts.get("TABLES")||[]))if(r.type==="LAYER")layers.set(first(r,2,"0"),num(r,62,7));
  const blocks=new Map();
  for(const r of records(parts.get("BLOCKS")||[])){
    if(r.type!=="BLOCK")continue;
    const name=first(r,2);if(!name)continue;
    const block=[];const blockStart=(parts.get("BLOCKS")||[]).findIndex(p=>p[0]===2&&p[1]===name);
    if(blockStart>=0){let active=null;for(let i=blockStart+1;i<(parts.get("BLOCKS")||[]).length;i++){const [c,v]=parts.get("BLOCKS")[i];if(c===0&&v==="ENDBLK"){if(active)block.push(active);break;}if(c===0){if(active)block.push(active);active={type:v,pairs:[]};}else if(active)active.pairs.push([c,v]);}}
    blocks.set(name,{items:block,base:{x:num(r,10),y:num(r,20)}});
  }
  const warnings=[],extents=[],context={scale,warnings,blocks,layers,extents},entities=records(parts.get("ENTITIES")||[]),byLayer=new Map();
  for(const item of entities){const layer=first(item,8,"0");if(!byLayer.has(layer))byLayer.set(layer,[]);byLayer.get(layer).push(item);}
  const renderLayer=(layer,items)=>'<g id="layer-'+esc(layer).replace(/[^\w-]/g,"-")+'" data-dxf-layer="'+esc(layer)+'" data-dxf-aci="'+(layers.get(layer)??7)+'" fill="none" stroke="'+aciToHex(layers.get(layer))+'" stroke-width="'+DEFAULT_STROKE_MM+'">'+items.map(item=>entitySvg(item,context,[1,0,0,1,0,0],[],layer)).join("")+'</g>';
  const content=[...byLayer].map(([layer,items])=>renderLayer(layer,items)).join("");
  const box=boundsOfPoints(extents);
  if(!box){
    const skipped=[...new Set(warnings.map(item=>item.message))].join(" ");
    throw new SyntaxError("A DXF nem tartalmaz SVG-be átvihető geometriát."+(skipped?" "+skipped:""));
  }
  const {minX,minY,maxX,maxY}=box,width=maxX-minX,height=maxY-minY;
  const pageWidth=width>1e-5?width:1,pageHeight=height>1e-5?height:1; // egyenes vonalnál az oldalméret nem lehet nulla
  const svg='<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+fmt(pageWidth)+'mm" height="'+fmt(pageHeight)+'mm" viewBox="'+fmt(minX)+' '+fmt(minY)+' '+fmt(pageWidth)+' '+fmt(pageHeight)+'" role="img" aria-label="'+esc(title)+'">\n<title>'+esc(title)+'</title>\n'+content+'\n</svg>';
  return {svg,entityCount:entities.length,layerCount:byLayer.size,units:"mm",sourceUnits:insunits,warnings,boundsMm:{minX,minY,maxX,maxY,width,height}};
}
