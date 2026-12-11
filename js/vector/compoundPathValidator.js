const EPSILON=1e-8;
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const same=(a,b)=>Math.abs(a.x-b.x)<=EPSILON&&Math.abs(a.y-b.y)<=EPSILON;
function onSegment(a,b,p){return Math.abs(cross(a,b,p))<=EPSILON&&p.x>=Math.min(a.x,b.x)-EPSILON&&p.x<=Math.max(a.x,b.x)+EPSILON&&p.y>=Math.min(a.y,b.y)-EPSILON&&p.y<=Math.max(a.y,b.y)+EPSILON;}
function intersects(a,b,c,d){
 const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);
 if(((ab1>EPSILON&&ab2< -EPSILON)||(ab1< -EPSILON&&ab2>EPSILON))&&((cd1>EPSILON&&cd2< -EPSILON)||(cd1< -EPSILON&&cd2>EPSILON)))return true;
 return onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b);
}
function signedArea(points){let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y;}return area/2;}
function pointInPolygon(point,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if(onSegment(a,b,point))return true;if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
function selfIntersections(points){const found=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];for(let j=i+1;j<points.length;j++){if(j===i||j===(i+1)%points.length||i===(j+1)%points.length)continue;const c=points[j],d=points[(j+1)%points.length];if(intersects(a,b,c,d))found.push([i,j]);}}return found;}
export function validateCompoundPath(compound,options={}){
 const errors=[],warnings=[],rings=Array.isArray(compound?.rings)?compound.rings:[];
 if(compound?.type!=="compoundPath")errors.push("A vizsgált objektum nem compoundPath.");
 if(!rings.length)errors.push("A compound path nem tartalmaz gyűrűt.");
 const byId=new Map(rings.map(ring=>[String(ring.id),ring]));
 const outerRings=rings.filter(ring=>ring.role==="outer"),holeRings=rings.filter(ring=>ring.role==="hole");
 const reports=[];
 for(const ring of rings){
  const points=ring.points||[],valid=points.length>=3&&points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(!valid){errors.push("A(z) "+ring.id+" gyűrűnek legalább három véges koordinátájú pontot kell tartalmaznia.");reports.push({id:ring.id,valid:false});continue;}
  const area=signedArea(points),intersections=selfIntersections(points);
  if(Math.abs(area)<=EPSILON)errors.push("A(z) "+ring.id+" gyűrű területe nulla.");
  if(intersections.length)errors.push("A(z) "+ring.id+" gyűrű önmetsző ("+intersections.length+" metszés).");
  if(!["outer","hole"].includes(ring.role))errors.push("A(z) "+ring.id+" gyűrű szerepe érvénytelen.");
  if(ring.role==="hole"){
   const parent=byId.get(String(ring.parentRingId));
   if(!parent||parent.role!=="outer")errors.push("A(z) "+ring.id+" lyukhoz nem tartozik külső szülőgyűrű.");
   else if(parent.points?.length>=3&&!pointInPolygon(points[0],parent.points))errors.push("A(z) "+ring.id+" lyuk a megadott külső kontúron kívül található.");
   const containers=outerRings.filter(outer=>outer.points?.length>=3&&pointInPolygon(points[0],outer.points));
   if(containers.length!==1)errors.push("A(z) "+ring.id+" lyukat pontosan egy külső kontúrnak kell befoglalnia.");
   else if(String(containers[0].id)!==String(ring.parentRingId))errors.push("A(z) "+ring.id+" lyuk szülőazonosítója nem a befoglaló külső kontúrra mutat.");
   if(holeRings.some(other=>other!==ring&&other.points?.length>=3&&pointInPolygon(points[0],other.points)))errors.push("A(z) "+ring.id+" lyuk nem ágyazódhat másik lyukba.");
  }
  reports.push({id:ring.id,role:ring.role,area,pointCount:points.length,selfIntersectionCount:intersections.length,valid:Math.abs(area)>EPSILON&&!intersections.length});
 }
 for(let i=0;i<outerRings.length;i++)for(let j=i+1;j<outerRings.length;j++){
  const a=outerRings[i],b=outerRings[j];
  if(a.points?.length>=3&&b.points?.length>=3&&(pointInPolygon(a.points[0],b.points)||pointInPolygon(b.points[0],a.points)))errors.push("Külső kontúrok nem ágyazódhatnak egymásba egy compound path objektumon belül.");
 }
 for(let i=0;i<rings.length;i++)for(let j=i+1;j<rings.length;j++){
  const a=rings[i],b=rings[j];if(a.points?.length<3||b.points?.length<3)continue;
  let crossing=false;
  for(let x=0;x<a.points.length&&!crossing;x++)for(let y=0;y<b.points.length;y++)if(intersects(a.points[x],a.points[(x+1)%a.points.length],b.points[y],b.points[(y+1)%b.points.length])){crossing=true;break;}
  if(crossing)errors.push("A(z) "+a.id+" és "+b.id+" gyűrű határa metszi egymást.");
 }
 const minEdge=Number(options.minEdgeLengthMm);
 if(Number.isFinite(minEdge)&&minEdge>0)for(const ring of rings)for(let i=0;i<(ring.points||[]).length;i++){
  const a=ring.points[i],b=ring.points[(i+1)%(ring.points||[]).length],length=Math.hypot(b.x-a.x,b.y-a.y);
  if(length<minEdge){warnings.push("A(z) "+ring.id+" gyűrű "+i+". éle a megadott minimális élhossznál rövidebb.");break;}
 }
 return {valid:errors.length===0,errors,warnings,rings:reports};
}
