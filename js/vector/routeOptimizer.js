const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const keyNumber=n=>Math.round(n*1000)/1000;
function pathLength(points,closed=false){let total=0;for(let i=1;i<points.length;i++)total+=distance(points[i-1],points[i]);if(closed&&points.length>2)total+=distance(points.at(-1),points[0]);return total;}
function signedArea(points){let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y;}return area/2;}
function polygonArea(points){return Math.abs(signedArea(points));}
function pointInPolygon(point,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
function interiorPoint(points){
 const area=signedArea(points);let cx=0,cy=0;
 if(Math.abs(area)>1e-9){for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],cross=a.x*b.y-b.x*a.y;cx+=(a.x+b.x)*cross;cy+=(a.y+b.y)*cross;}const p={x:cx/(6*area),y:cy/(6*area)};if(pointInPolygon(p,points))return p;}
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y),epsilon=Math.max(1e-5,Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))*1e-5),orientation=Math.sign(area)||1;
 for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<1e-9)continue;const p={x:(a.x+b.x)/2-orientation*dy/len*epsilon,y:(a.y+b.y)/2+orientation*dx/len*epsilon};if(pointInPolygon(p,points))return p;}
 return points[0];
}
function contourDepth(path,cutPaths){
 if(!path.closed||path.points.length<3)return 0;
 const p=interiorPoint(path.points),area=polygonArea(path.points);let depth=0;
 for(const other of cutPaths){if(other===path||!other.closed||other.points.length<3)continue;const otherArea=polygonArea(other.points);if(otherArea>area+1e-6&&pointInPolygon(p,other.points))depth++;}
 return depth;
}
function canonicalPathKey(path){
 const pts=path.points||[];if(pts.length<2)return "";
 const forward=pts.map(p=>keyNumber(p.x)+","+keyNumber(p.y)),reverse=[...forward].reverse();
 const rotations=path.closed?arr=>arr.map((_,i)=>arr.slice(i).concat(arr.slice(0,i)).join(";")):arr=>[arr.join(";")];
 const variants=[...rotations(forward),...rotations(reverse)];variants.sort();
 return [path.mode,path.pass,path.closed?1:0,variants[0]].join("|");
}
function orientPath(path,current){
 const points=(path.points||[]).map(p=>({...p}));if(points.length<2)return {...path,points};
 if(path.closed&&points.length>2){
  let best={distance:Infinity,index:0,reverse:false};
  for(let i=0;i<points.length;i++)for(const reverse of [false,true]){const d=distance(current,points[i]);if(d<best.distance)best={distance:d,index:i,reverse};}
  const ordered=Array.from({length:points.length},(_,n)=>points[(best.index+(best.reverse?-n:n)+points.length*2)%points.length]);
  return {...path,points:ordered};
 }
 const first=distance(current,points[0]),last=distance(current,points.at(-1));
 return first<=last?{...path,points}:{...path,points:points.reverse()};
}
function pathPhase(path){return path.mode==="cut"?2:path.mode==="image"?1:0;}
function routeEnd(path){return path.closed&&path.points?.length?path.points[0]:path.points?.at(-1);}
function optimizeGroup(items,start){
 const remaining=[...items],ordered=[];let cursor=start;
 while(remaining.length){
  let bestIndex=-1,bestDistance=Infinity;
  for(let i=0;i<remaining.length;i++){
   const pts=remaining[i].points||[];if(!pts.length)continue;
   const d=Math.min(distance(cursor,pts[0]),remaining[i].closed?Infinity:distance(cursor,pts.at(-1)));
   if(d<bestDistance){bestDistance=d;bestIndex=i;}
  }
  if(bestIndex<0){ordered.push(...remaining);break;}
  const next=remaining.splice(bestIndex,1)[0],oriented=orientPath(next,cursor);ordered.push(oriented);
  if(oriented.points.length)cursor=routeEnd(oriented);
 }
 return {paths:ordered,end:cursor};
}
export function optimizeToolpaths(objects,generated,options={}){
 const width=Number(options.width),height=Number(options.height),rapidSpeed=Math.max(1,Number(options.rapidSpeed)||3000),startupSeconds=Math.max(0,Number(options.startupSeconds??.2));
 const source=Array.isArray(generated?.paths)?generated.paths:[],warnings=[],duplicates=[],outOfBounds=[],invalidCoordinates=[];
 const objectMap=new Map((objects||[]).map(o=>[o.id,o]));
 const seen=new Map(),paths=[];
 for(const path of source){
  const object=objectMap.get(path.objectId),op=object?.operation||{};
  const signature=[op.speed??1000,op.power??30,op.frequency??20000,op.lineInterval??.1,op.airAssist===true,op.direction??"both"].join(":");
  const key=path.mode==="image"?"":canonicalPathKey(path)+"|"+signature;
  if(key&&seen.has(key)){duplicates.push({duplicateOf:seen.get(key),objectId:path.objectId,mode:path.mode,pass:path.pass});continue;}
  if(key)seen.set(key,path.objectId);
  const pts=path.points||[];
  if(pts.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.y))){invalidCoordinates.push({objectId:path.objectId,mode:path.mode});continue;}
  paths.push(path);
 }
 const outIds=new Set();
 for(const object of objects||[]){
  if(!Number.isFinite(width)||!Number.isFinite(height))break;
  const x=Number(object.x)||0,y=Number(object.y)||0,w=Number(object.w)||0,h=Number(object.h)||0,points=object.points||[];
  const xs=points.map(p=>p.x).filter(Number.isFinite),ys=points.map(p=>p.y).filter(Number.isFinite);
  const minX=xs.length?Math.min(...xs):Math.min(x,x+w),maxX=xs.length?Math.max(...xs):Math.max(x,x+w),minY=ys.length?Math.min(...ys):Math.min(y,y+h),maxY=ys.length?Math.max(...ys):Math.max(y,y+h);
  if(minX<-.001||minY<-.001||maxX>width+.001||maxY>height+.001){outOfBounds.push({objectId:object.id,bounds:{minX,minY,maxX,maxY}});outIds.add(object.id);}
 }
 for(const path of paths){if(outIds.has(path.objectId))continue;for(const p of path.points||[]){if(Number.isFinite(width)&&Number.isFinite(height)&&(p.x<-.001||p.y<-.001||p.x>width+.001||p.y>height+.001)){outOfBounds.push({objectId:path.objectId,x:p.x,y:p.y});outIds.add(path.objectId);break;}}}
 const cutPaths=paths.filter(p=>p.mode==="cut"&&p.closed),depths=new Map(cutPaths.map(p=>[p,contourDepth(p,cutPaths)]));
 const buckets=new Map();
 for(const path of paths){const phase=pathPhase(path),pass=Number(path.pass)||1,depth=phase===2?-(depths.get(path)||0):0,key=phase+":"+pass+":"+depth;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(path);}
 const sortedKeys=[...buckets.keys()].sort((a,b)=>{
  const [ap,an,ad]=a.split(":").map(Number),[bp,bn,bd]=b.split(":").map(Number);
  return ap-bp||(ap===2?ad-bd||an-bn:an-bn||ad-bd);
 });
 let cursor={x:0,y:0},travelMm=0,workMm=0,ordered=[];
 for(const key of sortedKeys){
  const result=optimizeGroup(buckets.get(key),cursor);
  for(const path of result.paths){if(path.points?.length){travelMm+=distance(cursor,path.points[0]);workMm+=pathLength(path.points,path.closed);cursor=routeEnd(path);}}
  ordered.push(...result.paths);
 }
 const operationTimeSeconds=ordered.reduce((sum,p)=>{
  const object=objectMap.get(p.objectId),speed=Math.max(1,Number(object?.operation?.speed)||1000);
  return sum+pathLength(p.points||[],p.closed)/(speed/60)+startupSeconds;
 },0);
 const travelTimeSeconds=travelMm/(rapidSpeed/60),estimatedSeconds=Math.ceil(operationTimeSeconds+travelTimeSeconds);
 if(duplicates.length)warnings.push(`${duplicates.length} pontosan ismétlődő útvonal kihagyva.`);
 if(outOfBounds.length)warnings.push(`${outOfBounds.length} útvonalszakasz kilóg a munkaterületről.`);
 if(invalidCoordinates.length)warnings.push(`${invalidCoordinates.length} útvonalszakasz érvénytelen koordináta miatt kihagyva.`);
 return {paths:ordered,stats:{inputPaths:source.length,outputPaths:ordered.length,duplicateCount:duplicates.length,outOfBoundsCount:outOfBounds.length,invalidCoordinateCount:invalidCoordinates.length,travelMm:+travelMm.toFixed(2),workMm:+workMm.toFixed(2),rapidSpeed,estimatedSeconds},duplicates,outOfBounds,invalidCoordinates,warnings};
}
