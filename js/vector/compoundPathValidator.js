import { DEFAULT_GEOMETRY_TOLERANCE } from "./geometry.js";
const EPSILON=DEFAULT_GEOMETRY_TOLERANCE.linear;
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const same=(a,b)=>Math.abs(a.x-b.x)<=EPSILON&&Math.abs(a.y-b.y)<=EPSILON;
function onSegment(a,b,p){return Math.abs(cross(a,b,p))<=EPSILON&&p.x>=Math.min(a.x,b.x)-EPSILON&&p.x<=Math.max(a.x,b.x)+EPSILON&&p.y>=Math.min(a.y,b.y)-EPSILON&&p.y<=Math.max(a.y,b.y)+EPSILON;}
function intersects(a,b,c,d){
 if(Math.max(a.x,b.x)<Math.min(c.x,d.x)-EPSILON||Math.max(c.x,d.x)<Math.min(a.x,b.x)-EPSILON||Math.max(a.y,b.y)<Math.min(c.y,d.y)-EPSILON||Math.max(c.y,d.y)<Math.min(a.y,b.y)-EPSILON)return false;
 const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);
 if(((ab1>EPSILON&&ab2< -EPSILON)||(ab1< -EPSILON&&ab2>EPSILON))&&((cd1>EPSILON&&cd2< -EPSILON)||(cd1< -EPSILON&&cd2>EPSILON)))return true;
 return onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b);
}
function signedArea(points){let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y;}return area/2;}
function pointInPolygon(point,points){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[i],b=points[j];if(onSegment(a,b,point))return 0;
  if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;
 }
 return inside?1:-1;
}
function makeSegmentGrid(aPoints,bPoints){
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(const points of [aPoints,bPoints])for(const point of points){if(point.x<minX)minX=point.x;if(point.x>maxX)maxX=point.x;if(point.y<minY)minY=point.y;if(point.y>maxY)maxY=point.y;}
 const count=Math.max(1,aPoints.length+bPoints.length),target=Math.max(1,Math.min(256,Math.ceil(Math.sqrt(count))));
 const aspect=Math.max(1e-6,(maxX-minX)/Math.max(EPSILON,maxY-minY));
 const columns=Math.max(1,Math.min(256,Math.round(target*Math.sqrt(aspect))));
 const rows=Math.max(1,Math.min(256,Math.ceil(target*target/columns)));
 const cellW=Math.max(EPSILON,(maxX-minX)/columns),cellH=Math.max(EPSILON,(maxY-minY)/rows);
 const range=(p,q)=>[
  Math.max(0,Math.min(columns-1,Math.floor((Math.min(p.x,q.x)-minX)/cellW))),
  Math.max(0,Math.min(columns-1,Math.floor((Math.max(p.x,q.x)-minX)/cellW))),
  Math.max(0,Math.min(rows-1,Math.floor((Math.min(p.y,q.y)-minY)/cellH))),
  Math.max(0,Math.min(rows-1,Math.floor((Math.max(p.y,q.y)-minY)/cellH)))
 ];
 return {columns,rows,range};
}
function segmentIntersections(aPoints,bPoints=aPoints,sameRing=true){
 const grid=makeSegmentGrid(aPoints,bPoints),buckets=new Map(),found=[];
 const key=(x,y)=>y*grid.columns+x;
 for(let j=0;j<bPoints.length;j++){
  const p=bPoints[j],q=bPoints[(j+1)%bPoints.length],[x0,x1,y0,y1]=grid.range(p,q);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=key(x,y),list=buckets.get(k)||[];list.push(j);buckets.set(k,list);}
 }
 const tested=new Set();
 for(let i=0;i<aPoints.length;i++){
  const a=aPoints[i],b=aPoints[(i+1)%aPoints.length],[x0,x1,y0,y1]=grid.range(a,b);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)for(const j of buckets.get(key(x,y))||[]){
   if(sameRing&&(j<=i||j===(i+1)%aPoints.length||i===(j+1)%aPoints.length))continue;
   const pair=i+":"+j;if(tested.has(pair))continue;tested.add(pair);
   if(intersects(a,b,bPoints[j],bPoints[(j+1)%bPoints.length]))found.push([i,j]);
  }
 }
 return found;
}
function validateRingPoints(ring){
 const points=Array.isArray(ring?.points)?ring.points:[];
 if(points.length<3||!points.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)))return {points,valid:false,reason:"A gyűrűnek legalább három véges koordinátájú pontot kell tartalmaznia."};
 for(let i=0;i<points.length;i++)if(same(points[i],points[(i+1)%points.length]))return {points,valid:false,reason:"A gyűrű nulla hosszúságú vagy ismétlődő szomszédos élt tartalmaz."};
 return {points,valid:true};
}
export function validateCompoundPath(compound,options={}){
 const errors=[],warnings=[],rings=Array.isArray(compound?.rings)?compound.rings:[];
 if(compound?.type!=="compoundPath")errors.push("A vizsgált objektum nem compoundPath.");
 if(!rings.length)errors.push("A compound path nem tartalmaz gyűrűt.");
 const ids=new Set(),byId=new Map(),outerRings=[],holeRings=[],reports=[];
 for(const ring of rings){
  const id=String(ring?.id??"").trim();
  if(!id)errors.push("Minden gyűrűnek egyedi, nem üres azonosítóval kell rendelkeznie.");
  else if(ids.has(id))errors.push("Duplikált gyűrűazonosító: "+id+".");
  else {ids.add(id);byId.set(id,ring);}
  if(ring?.role==="outer")outerRings.push(ring);else if(ring?.role==="hole")holeRings.push(ring);
 }
 for(const ring of rings){
  if(!ring||typeof ring!=="object"){errors.push("A compound path érvénytelen gyűrűbejegyzést tartalmaz.");reports.push({id:null,valid:false});continue;}
  const id=String(ring.id??""),checked=validateRingPoints(ring),points=checked.points;
  if(!checked.valid){errors.push("A(z) "+id+" gyűrű hibás: "+checked.reason);reports.push({id,valid:false});continue;}
  const area=signedArea(points),selfHits=segmentIntersections(points,points,true);
  if(Math.abs(area)<=EPSILON)errors.push("A(z) "+id+" gyűrű területe nulla.");
  if(selfHits.length)errors.push("A(z) "+id+" gyűrű önmetsző ("+selfHits.length+" metszés).");
  if(!["outer","hole"].includes(ring.role))errors.push("A(z) "+id+" gyűrű szerepe érvénytelen.");
  if(ring.role==="hole"){
   const parent=byId.get(String(ring.parentRingId));
   if(!parent||parent.role!=="outer")errors.push("A(z) "+id+" lyukhoz nem tartozik külső szülőgyűrű.");
   else if(validateRingPoints(parent).valid&&points.some(point=>pointInPolygon(point,parent.points)!==1))errors.push("A(z) "+id+" lyuk nem teljes egészében a megadott külső kontúron belül található.");
   const containers=outerRings.filter(outer=>validateRingPoints(outer).valid&&points.every(point=>pointInPolygon(point,outer.points)===1));
   if(containers.length!==1)errors.push("A(z) "+id+" lyukat pontosan egy külső kontúrnak kell teljesen befoglalnia.");
   else if(String(containers[0].id)!==String(ring.parentRingId))errors.push("A(z) "+id+" lyuk szülőazonosítója nem a befoglaló külső kontúrra mutat.");
   if(holeRings.some(other=>other!==ring&&validateRingPoints(other).valid&&(
     points.some(point=>pointInPolygon(point,other.points)===1)||other.points.some(point=>pointInPolygon(point,points)===1)
   )))errors.push("A(z) "+id+" lyuk nem ágyazódhat másik lyukba.");
  }else if(ring.role==="outer"&&ring.parentRingId!==null&&ring.parentRingId!==undefined)errors.push("Külső kontúr nem hivatkozhat szülőgyűrűre.");
  reports.push({id,role:ring.role,area,pointCount:points.length,selfIntersectionCount:selfHits.length,valid:Math.abs(area)>EPSILON&&!selfHits.length});
 }
 for(let i=0;i<outerRings.length;i++)for(let j=i+1;j<outerRings.length;j++){
  const a=outerRings[i],b=outerRings[j];if(!validateRingPoints(a).valid||!validateRingPoints(b).valid)continue;
  if(pointInPolygon(a.points[0],b.points)===1||pointInPolygon(b.points[0],a.points)===1)errors.push("Külső kontúrok nem ágyazódhatnak egymásba egy compound path objektumon belül.");
 }
 for(let i=0;i<rings.length;i++)for(let j=i+1;j<rings.length;j++){
  const a=rings[i],b=rings[j];if(!validateRingPoints(a).valid||!validateRingPoints(b).valid)continue;
  if(segmentIntersections(a.points,b.points,false).length)errors.push("A(z) "+a.id+" és "+b.id+" gyűrű határa metszi vagy érinti egymást.");
 }
 const minEdge=Number(options.minEdgeLengthMm);
 if(Number.isFinite(minEdge)&&minEdge>0)for(const ring of rings)if(validateRingPoints(ring).valid){
  for(let i=0;i<ring.points.length;i++){const a=ring.points[i],b=ring.points[(i+1)%ring.points.length];if(Math.hypot(b.x-a.x,b.y-a.y)<minEdge){warnings.push("A(z) "+ring.id+" gyűrű "+i+". éle a megadott minimális élhossznál rövidebb.");break;}}
 }
 return {valid:errors.length===0,errors,warnings,rings:reports};
}
