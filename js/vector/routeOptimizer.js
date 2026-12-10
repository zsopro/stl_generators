const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const keyNumber=n=>Math.round(n*1000)/1000;
function pathLength(points,closed=false){let total=0;for(let i=1;i<points.length;i++)total+=distance(points[i-1],points[i]);if(closed&&points.length>2)total+=distance(points.at(-1),points[0]);return total;}
function polygonArea(points){let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.y-b.x*a.y;}return Math.abs(area/2);}
function pointInPolygon(point,points){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[i],b=points[j];if((a.y>point.y)!==(b.y>point.y)&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}
function contourDepth(path,cutPaths){if(!path.closed||path.points.length<3)return 0;const p=path.points[0],area=polygonArea(path.points);let depth=0;for(const other of cutPaths){if(other===path||!other.closed||other.points.length<3)continue;const otherArea=polygonArea(other.points);if(otherArea>area+1e-6&&pointInPolygon(p,other.points))depth++;}return depth;}
function canonicalPathKey(path){const pts=path.points||[];if(pts.length<2)return "";const forward=pts.map(p=>keyNumber(p.x)+","+keyNumber(p.y));const reverse=[...forward].reverse();const rotations=path.closed?arr=>arr.map((_,i)=>arr.slice(i).concat(arr.slice(0,i)).join(";")):arr=>[arr.join(";")];const variants=[...rotations(forward),...rotations(reverse)];variants.sort();return [path.mode,path.pass,path.closed?1:0,variants[0]].join("|");}
function orientPath(path,current){const points=(path.points||[]).map(p=>({...p}));if(points.length<2)return {...path,points};if(path.closed&&points.length>2){let best={distance:Infinity,index:0,reverse:false};for(let i=0;i<points.length;i++)for(const reverse of [false,true]){const p=points[reverse?(points.length-i)%points.length:i];const d=distance(current,p);if(d<best.distance)best={distance:d,index:i,reverse};}const ordered=Array.from({length:points.length},(_,n)=>points[(best.index+(best.reverse?-n:n)+points.length*2)%points.length]);return {...path,points:ordered};}const first=distance(current,points[0]),last=distance(current,points.at(-1));return first<=last?{...path,points}:{...path,points:points.reverse()};}
function pathPhase(path){return path.mode==="cut"?2:path.mode==="image"?1:0;}
function optimizeGroup(items,start){const remaining=[...items],ordered=[];let cursor=start;while(remaining.length){let bestIndex=0,bestDistance=Infinity;for(let i=0;i<remaining.length;i++){const pts=remaining[i].points||[];if(!pts.length)continue;const d=Math.min(distance(cursor,pts[0]),remaining[i].closed?Infinity:distance(cursor,pts.at(-1)));if(d<bestDistance){bestDistance=d;bestIndex=i;}}const next=remaining.splice(bestIndex,1)[0],oriented=orientPath(next,cursor);ordered.push(oriented);if(oriented.points.length)cursor=oriented.points.at(-1);}return {paths:ordered,end:cursor};}
export function optimizeToolpaths(objects,generated,options={}){
 const width=Number(options.width),height=Number(options.height),rapidSpeed=Math.max(1,Number(options.rapidSpeed)||3000),startupSeconds=Math.max(0,Number(options.startupSeconds??.2));
 const source=Array.isArray(generated?.paths)?generated.paths:[],warnings=[],duplicates=[],outOfBounds=[];
 const objectMap=new Map((objects||[]).map(o=>[o.id,o]));
 const seen=new Map(),paths=[];
 for(const path of source){const key=canonicalPathKey(path);if(key&&seen.has(key)){duplicates.push({duplicateOf:seen.get(key),objectId:path.objectId,mode:path.mode,pass:path.pass});continue;}if(key)seen.set(key,path.objectId);paths.push(path);}
 for(const path of paths){for(const p of path.points||[]){if(Number.isFinite(width)&&Number.isFinite(height)&&(p.x<-.001||p.y<-.001||p.x>width+.001||p.y>height+.001)){outOfBounds.push({objectId:path.objectId,x:p.x,y:p.y});break;}}}
 const cutPaths=paths.filter(p=>p.mode==="cut"&&p.closed),depths=new Map(cutPaths.map(p=>[p,contourDepth(p,cutPaths)]));
 const buckets=new Map();for(const path of paths){const phase=pathPhase(path),pass=Number(path.pass)||1,depth=phase===2?-(depths.get(path)||0):0,key=phase+":"+pass+":"+depth;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(path);}
 const sortedKeys=[...buckets.keys()].sort((a,b)=>{const [ap,an,ad]=a.split(":").map(Number),[bp,bn,bd]=b.split(":").map(Number);return ap-bp||an-bn||ad-bd;});
 let cursor={x:0,y:0},travelMm=0,workMm=0,ordered=[];
 for(const key of sortedKeys){const result=optimizeGroup(buckets.get(key),cursor);for(const path of result.paths){if(path.points?.length){travelMm+=distance(cursor,path.points[0]);workMm+=pathLength(path.points,path.closed);cursor=path.points.at(-1);}}ordered.push(...result.paths);}
 const operationTimeSeconds=ordered.reduce((sum,p)=>{const object=objectMap.get(p.objectId),speed=Math.max(1,Number(object?.operation?.speed)||1000);return sum+pathLength(p.points||[],p.closed)/(speed/60)+startupSeconds;},0);
 const travelTimeSeconds=travelMm/(rapidSpeed/60),estimatedSeconds=Math.ceil(operationTimeSeconds+travelTimeSeconds);
 if(duplicates.length)warnings.push(`${duplicates.length} pontosan ismétlődő útvonal kihagyva.`);
 if(outOfBounds.length)warnings.push(`${outOfBounds.length} útvonalszakasz kilóg a munkaterületről.`);
 return {paths:ordered,stats:{inputPaths:source.length,outputPaths:ordered.length,duplicateCount:duplicates.length,outOfBoundsCount:outOfBounds.length,travelMm:+travelMm.toFixed(2),workMm:+workMm.toFixed(2),rapidSpeed,estimatedSeconds},duplicates,outOfBounds,warnings};
}
