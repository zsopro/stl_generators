import { addObject as addVectorObject } from "../vector/engine.js";
/**
 * M12 – CAD Sketch v1 model with multi-contour CAD extensions and deterministic geometric constraint solver.
 * Coordinates are millimetres. VectorEngine remains the persistent 2D owner.
 */
import {addObject} from "../vector/objectModel.js";
const clone=value=>JSON.parse(JSON.stringify(value));
const finite=(value,label)=>{const n=Number(value);if(!Number.isFinite(n))throw new TypeError("M12: "+label+" must be finite.");return n;};
export function createSketch({id="sketch-1",name="Új vázlat",points=[],constraints=[],contours=null,circles=[]}={}) {
 const sketch={schemaVersion:1,id:String(id),name:String(name),unit:"mm",points:[],constraints:[],contours:[],circles:[]};
 const sourceContours=Array.isArray(contours)&&contours.length?contours:[{id:"outer-1",role:"outer"}];
 for(const contour of sourceContours)addSketchContour(sketch,contour);
 for(const point of points)addSketchPoint(sketch,{...point,contourId:point.construction?null:(point.contourId||sketch.contours[0].id)});
 for(const circle of circles)addSketchCircle(sketch,circle);
 for(const constraint of constraints)addSketchConstraint(sketch,constraint);
 return sketch;
}

/** Store a true analytic circle, independent of polygon control points. */
export function addSketchCircle(sketch,{id,x=0,y=0,radius=1}={}) {
 if(!sketch||![1,2].includes(sketch.schemaVersion)||sketch.unit!=="mm")throw new TypeError("M12: érvényes Sketch dokumentum szükséges.");
 if(!Array.isArray(sketch.circles))sketch.circles=[];
 const key=String(id??"").trim();
 if(!key||sketch.circles.some(circle=>circle.id===key))throw new Error("M12: a kör azonosítója legyen egyedi és nem üres.");
 const cx=finite(x,"circle.x"),cy=finite(y,"circle.y"),r=finite(radius,"circle.radius");
 if(r<=0)throw new RangeError("M12: az analitikus kör sugara legyen pozitív.");
 sketch.circles.push({id:key,type:"circle",cx,cy,radius:r});
 return key;
}

export function updateSketchCircle(sketch,id,patch={}) {
 if(!sketch||!Array.isArray(sketch.circles))throw new TypeError("M12: érvényes Sketch körlista szükséges.");
 const circle=sketch.circles.find(item=>item.id===String(id));
 if(!circle)throw new Error("M12: a módosítandó kör nem található.");
 const next={...circle};
 if(Object.hasOwn(patch,"x"))next.cx=finite(patch.x,"circle.x");
 if(Object.hasOwn(patch,"y"))next.cy=finite(patch.y,"circle.y");
 if(Object.hasOwn(patch,"radius")){next.radius=finite(patch.radius,"circle.radius");if(next.radius<=0)throw new RangeError("M12: az analitikus kör sugara legyen pozitív.");}
 Object.assign(circle,next);return circle;
}
export function addSketchContour(sketch,{id,role="outer",parentContourId=null}={}) {
 if(!sketch||![1,2].includes(sketch.schemaVersion)||sketch.unit!=="mm")throw new TypeError("M12: érvényes Sketch dokumentum szükséges.");
 const key=String(id||"contour-"+(sketch.contours.length+1));
 if(sketch.contours.some(item=>item.id===key))throw new Error("M12: duplikált kontúrazonosító.");
 if(!["outer","hole"].includes(role))throw new TypeError("M12: a kontúr szerepe outer vagy hole lehet.");
 if(role==="hole"&&!sketch.contours.some(item=>item.id===String(parentContourId)&&item.role==="outer"))throw new Error("M12: a lyukhoz létező külső kontúrt kell választani.");
 sketch.contours.push({id:key,role,parentContourId:role==="hole"?String(parentContourId):null,pointIds:[]});
 return key;
}
export function addSketchPoint(sketch,{id,x=0,y=0,contourId=null,construction=false}={}) {
 if(!sketch||![1,2].includes(sketch.schemaVersion)||sketch.unit!=="mm")throw new TypeError("M12: érvényes Sketch dokumentum szükséges.");
 const key=String(id??"").trim();if(!key||sketch.points.some(point=>point.id===key))throw new Error("M12: a pontazonosító legyen egyedi és nem üres.");
 if(!Array.isArray(sketch.contours))sketch.contours=[{id:"outer-1",role:"outer",parentContourId:null,pointIds:[]}];
 const contour=construction?null:sketch.contours.find(item=>item.id===String(contourId||sketch.contours[0]?.id));
 if(!construction&&!contour)throw new Error("M12: a célkontúr nem található.");
 sketch.points.push({id:key,x:finite(x,"x"),y:finite(y,"y"),contourId:contour?.id??null,construction:Boolean(construction)});
 if(contour)contour.pointIds.push(key);
 return key;
}
const pointKeys={
 coincident:["a","b"],horizontal:["a","b"],vertical:["a","b"],distance:["a","b"],fixed:["point"],
 equalLength:["a","b","c","d"],parallel:["a","b","c","d"],perpendicular:["a","b","c","d"],
 midpoint:["a","b","point"],horizontalDistance:["a","b"],verticalDistance:["a","b"],
 angle:["a","b","c","d"],pointOnLine:["a","b","point"],collinear:["a","b","point"],
 symmetric:["a","b","c","d"],concentric:["centerA","centerB"],tangent:["a","b","center","radiusPoint"]
};
const numericValues=new Set(["distance","horizontalDistance","verticalDistance","angle","circleRadius","circleDiameter","analyticCircleRadius","analyticCircleDiameter"]);
export function addSketchConstraint(sketch,constraint={}) {
 if(!sketch||![1,2].includes(sketch.schemaVersion))throw new TypeError("M12: érvényes Sketch dokumentum szükséges.");
 const type=constraint.type,keys=pointKeys[type],ids=new Set(sketch.points.map(point=>point.id));
 if(!keys&&type!=="circleRadius"&&type!=="circleDiameter"&&type!=="analyticCircleRadius"&&type!=="analyticCircleDiameter")throw new TypeError("M12: nem támogatott kényszertípus: "+type+".");
 if(type==="analyticCircleRadius"||type==="analyticCircleDiameter"){
  if(!Array.isArray(sketch.circles)||!sketch.circles.some(circle=>circle.id===String(constraint.circleId)))throw new Error("M12: az analitikus kör nem található.");
 }
 if(type==="circleRadius"||type==="circleDiameter"){
  if(!ids.has(String(constraint.center)))throw new Error("M12: a kör középpontja nem található.");
  if(!Array.isArray(constraint.pointIds)||constraint.pointIds.length<3||new Set(constraint.pointIds.map(String)).size!==constraint.pointIds.length)throw new Error("M12: a kör méretkényszer legalább három egyedi kerületi pontot igényel.");
  for(const pointId of constraint.pointIds)if(!ids.has(String(pointId))||String(pointId)===String(constraint.center))throw new Error("M12: a kör kerületi pontja nem található vagy hibás.");
 }else for(const key of keys)if(!ids.has(String(constraint[key])))throw new Error("M12: a(z) "+key+" pont nem található.");
 const normalized={id:String(constraint.id||"constraint-"+(sketch.constraints.length+1)),type};
 if(type==="circleRadius"||type==="circleDiameter"){normalized.center=String(constraint.center);normalized.pointIds=constraint.pointIds.map(String);}
 else if(type==="analyticCircleRadius"||type==="analyticCircleDiameter")normalized.circleId=String(constraint.circleId);
 else for(const key of keys)normalized[key]=String(constraint[key]);
 if(numericValues.has(type))normalized.value=finite(constraint.value,type);
 if(type==="fixed"){normalized.x=finite(constraint.x,"fixed.x");normalized.y=finite(constraint.y,"fixed.y");}
 if(type==="concentric"){
  const a=sketch.points.find(point=>point.id===normalized.centerA),b=sketch.points.find(point=>point.id===normalized.centerB);
  if(!a.construction||!b.construction)throw new TypeError("M12: koncentrikus kényszerhez két konstrukciós körközéppont szükséges.");
 }
 if(type==="tangent"){
  const pointById=id=>sketch.points.find(point=>point.id===id);
  const a=pointById(normalized.a),b=pointById(normalized.b),center=pointById(normalized.center),radial=pointById(normalized.radiusPoint);
  if(!center.construction||!radial.contourId)throw new TypeError("M12: érintő kényszerhez konstrukciós körközéppont és kerületi pont szükséges.");
  const dx=b.x-a.x,dy=b.y-a.y,signed=dx*(center.y-a.y)-dy*(center.x-a.x);
  const lineLength=Math.hypot(dx,dy),radius=Math.hypot(radial.x-center.x,radial.y-center.y);
  if(lineLength<1e-9||radius<1e-9)throw new RangeError("M12: az érintő kényszerhez nem degenerált egyenes és körsugár szükséges.");
  normalized.side=constraint.side===-1?-1:constraint.side===1?1:(signed<0?-1:1);
 }
 if((type==="distance"||type==="circleRadius"||type==="circleDiameter"||type==="analyticCircleRadius"||type==="analyticCircleDiameter")&&normalized.value<=0)throw new RangeError("M12: a távolság, sugár és átmérő legyen pozitív.");
 if(sketch.constraints.some(item=>item.id===normalized.id))throw new Error("M12: duplikált kényszerazonosító.");
 sketch.constraints.push(normalized);return normalized.id;
}
function residuals(sketch,vector) {
 const index=new Map(sketch.points.map((point,i)=>[point.id,i*2]));
 const circleIndex=new Map((sketch.circles||[]).map((circle,i)=>[circle.id,sketch.points.length*2+i*3]));
 const xy=id=>{const i=index.get(id);if(i===undefined)throw new Error("M12: hiányzó pontreferencia: "+id);return [vector[i],vector[i+1]];};
 const segment=(a,b)=>{const p=xy(a),q=xy(b);return [q[0]-p[0],q[1]-p[1]];};
 const length=v=>Math.hypot(v[0],v[1]);
 const cross=(a,b)=>a[0]*b[1]-a[1]*b[0],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
 const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
 const output=[];
 for(const c of sketch.constraints){
  if(c.type==="coincident"){const a=xy(c.a),b=xy(c.b);output.push(a[0]-b[0],a[1]-b[1]);}
  else if(c.type==="horizontal")output.push(xy(c.a)[1]-xy(c.b)[1]);
  else if(c.type==="vertical")output.push(xy(c.a)[0]-xy(c.b)[0]);
  else if(c.type==="distance")output.push(length(segment(c.a,c.b))-c.value);
  else if(c.type==="circleRadius"||c.type==="circleDiameter"){const center=xy(c.center),factor=c.type==="circleDiameter"?2:1;for(const pointId of c.pointIds){const point=xy(pointId);output.push(factor*Math.hypot(point[0]-center[0],point[1]-center[1])-c.value);}}
  else if(c.type==="analyticCircleRadius"||c.type==="analyticCircleDiameter"){const i=circleIndex.get(c.circleId);if(i===undefined)throw new Error("M12: hiányzó analitikus körreferencia: "+c.circleId);output.push((c.type==="analyticCircleDiameter"?2:1)*vector[i+2]-c.value);}
  else if(c.type==="concentric"){const a=xy(c.centerA),b=xy(c.centerB);output.push(a[0]-b[0],a[1]-b[1]);}
  else if(c.type==="tangent"){const a=xy(c.a),line=segment(c.a,c.b),center=xy(c.center),radial=xy(c.radiusPoint),lineLength=length(line);if(lineLength<1e-9)throw new Error("M12: érintő kényszerben az egyenes hossza nulla.");const signed=(line[0]*(center[1]-a[1])-line[1]*(center[0]-a[0]))/lineLength;output.push(signed-c.side*length([radial[0]-center[0],radial[1]-center[1]]));}
  else if(c.type==="fixed"){const p=xy(c.point);output.push(p[0]-c.x,p[1]-c.y);}
  else if(c.type==="midpoint"){const a=xy(c.a),b=xy(c.b),p=xy(c.point);output.push(p[0]-(a[0]+b[0])/2,p[1]-(a[1]+b[1])/2);}
  else if(c.type==="horizontalDistance")output.push(segment(c.a,c.b)[0]-c.value);
  else if(c.type==="verticalDistance")output.push(segment(c.a,c.b)[1]-c.value);
  else if(c.type==="angle"){const u=segment(c.a,c.b),v=segment(c.c,c.d);output.push(wrap(Math.atan2(v[1],v[0])-Math.atan2(u[1],u[0])-c.value*Math.PI/180)*10);}
  else if(c.type==="pointOnLine"||c.type==="collinear"){const u=segment(c.a,c.b),p=segment(c.a,c.point),lu=length(u);output.push(lu<1e-12?1:cross(u,p)/lu);}
  else if(c.type==="symmetric"){const axis=segment(c.a,c.b),cPoint=xy(c.c),dPoint=xy(c.d),mid=[(cPoint[0]+dPoint[0])/2,(cPoint[1]+dPoint[1])/2],from=xy(c.a),half=[mid[0]-from[0],mid[1]-from[1]],lu=length(axis),ld=length([dPoint[0]-cPoint[0],dPoint[1]-cPoint[1]]);output.push(lu<1e-12?1:cross(axis,half)/lu,lu<1e-12||ld<1e-12?1:dot(axis,[dPoint[0]-cPoint[0],dPoint[1]-cPoint[1]])/(lu*ld));}
  else {const u=segment(c.a,c.b),v=segment(c.c,c.d),lu=length(u),lv=length(v);if(c.type==="equalLength")output.push(lu-lv);else if(lu<1e-12||lv<1e-12)output.push(1);else output.push(c.type==="parallel"?cross(u,v)/(lu*lv):dot(u,v)/(lu*lv));}
 }
 return output;
}
function solveLinear(matrix,vector) {
 const n=vector.length,a=matrix.map((row,i)=>[...row,vector[i]]);
 for(let col=0;col<n;col++){let pivot=col;for(let row=col+1;row<n;row++)if(Math.abs(a[row][col])>Math.abs(a[pivot][col]))pivot=row;if(Math.abs(a[pivot][col])<1e-14)continue;[a[col],a[pivot]]=[a[pivot],a[col]];const scale=a[col][col];for(let j=col;j<=n;j++)a[col][j]/=scale;for(let row=0;row<n;row++)if(row!==col){const f=a[row][col];for(let j=col;j<=n;j++)a[row][j]-=f*a[col][j];}}
 return a.map(row=>Number.isFinite(row[n])?row[n]:0);
}
function matrixRank(matrix,tolerance=1e-8) {
 if(!matrix.length)return 0;const a=matrix.map(row=>[...row]),rows=a.length,cols=a[0].length;let rank=0;
 for(let col=0;col<cols&&rank<rows;col++){let pivot=rank;for(let row=rank+1;row<rows;row++)if(Math.abs(a[row][col])>Math.abs(a[pivot][col]))pivot=row;if(Math.abs(a[pivot][col])<tolerance)continue;[a[rank],a[pivot]]=[a[pivot],a[rank]];const d=a[rank][col];for(let j=col;j<cols;j++)a[rank][j]/=d;for(let row=0;row<rows;row++)if(row!==rank){const f=a[row][col];for(let j=col;j<cols;j++)a[row][j]-=f*a[rank][j];}rank++;}
 return rank;
}
export function solveSketch(source,{maxIterations=160,tolerance=1e-5,damping=1e-4}={}) {
 if(!source||![1,2].includes(source.schemaVersion)||source.unit!=="mm"||!Array.isArray(source.points)||!Array.isArray(source.constraints))throw new TypeError("M12: érvényes Sketch dokumentum szükséges.");
 if(!Number.isInteger(maxIterations)||maxIterations<1||maxIterations>2000)throw new RangeError("M12: maxIterations 1 és 2000 közötti egész legyen.");
 if(!Number.isFinite(tolerance)||tolerance<=0||!Number.isFinite(damping)||damping<=0)throw new RangeError("M12: a tolerancia és csillapítás pozitív véges szám legyen.");
 const sketch=clone(source);
 if(!Array.isArray(sketch.circles))sketch.circles=[];
 for(const circle of sketch.circles){if(!Number.isFinite(circle.cx)||!Number.isFinite(circle.cy)||!Number.isFinite(circle.radius)||circle.radius<=0)throw new Error("M12: hibás analitikus körgeometria.");}
 const pointVariableCount=sketch.points.length*2;
 const vector=[...sketch.points.flatMap(point=>[finite(point.x,"point.x"),finite(point.y,"point.y")]),...sketch.circles.flatMap(circle=>[circle.cx,circle.cy,circle.radius])];
 if(!vector.length)throw new Error("M12: a vázlat legalább egy pontot vagy analitikus kört tartalmazzon.");
 let current=residuals(sketch,vector),error=Math.max(0,...current.map(Math.abs)),iteration=0,lambda=damping;
 for(;iteration<maxIterations&&error>tolerance;iteration++){
  const jacobian=current.map(()=>Array(vector.length).fill(0)),step=1e-5;
  for(let col=0;col<vector.length;col++){const changed=[...vector];changed[col]+=step;const next=residuals(sketch,changed);for(let row=0;row<current.length;row++)jacobian[row][col]=(next[row]-current[row])/step;}
  const normal=Array.from({length:vector.length},()=>Array(vector.length).fill(0)),gradient=Array(vector.length).fill(0);
  for(let row=0;row<current.length;row++)for(let i=0;i<vector.length;i++){gradient[i]-=jacobian[row][i]*current[row];for(let j=0;j<vector.length;j++)normal[i][j]+=jacobian[row][i]*jacobian[row][j];}
  for(let i=0;i<vector.length;i++)normal[i][i]+=lambda;
  const delta=solveLinear(normal,gradient),candidate=vector.map((value,i)=>value+delta[i]),next=residuals(sketch,candidate),nextError=Math.max(0,...next.map(Math.abs));
  if(nextError<error){for(let i=0;i<vector.length;i++)vector[i]=candidate[i];current=next;error=nextError;lambda=Math.max(1e-10,lambda*.35);}else lambda=Math.min(1e8,lambda*10);
 }
 const finalJacobian=current.map(()=>Array(vector.length).fill(0)),step=1e-5;
 for(let col=0;col<vector.length;col++){const changed=[...vector];changed[col]+=step;const next=residuals(sketch,changed);for(let row=0;row<current.length;row++)finalJacobian[row][col]=(next[row]-current[row])/step;}
 sketch.points=sketch.points.map((point,i)=>({...point,x:vector[i*2],y:vector[i*2+1]}));
 sketch.circles=sketch.circles.map((circle,i)=>({...circle,cx:vector[pointVariableCount+i*3],cy:vector[pointVariableCount+i*3+1],radius:vector[pointVariableCount+i*3+2]}));
 const rank=matrixRank(finalJacobian),degreesOfFreedom=Math.max(0,vector.length-rank),solved=error<=tolerance;
 return {sketch,solved,status:solved?(degreesOfFreedom?"under-constrained":"fully-constrained"):"inconsistent",iterations:iteration,maxResidual:error,degreesOfFreedom,constraintCount:sketch.constraints.length,rank};
}
export function commitSketchToVectorEngine(engine,source,{objectId=null,name="Sketch profil",closed=true,layerId}={}) {
 if(!engine||typeof engine.createObject!=="function")throw new TypeError("M12: VectorEngine szükséges.");
 const result=solveSketch(source);if(!result.solved)throw new Error("M12: a kényszerrendszer ellentmondásos (max. maradék "+result.maxResidual+").");
 const sketch=result.sketch;
 if(!sketch.points.length&&sketch.circles?.length){
  const objects=[];
  engine.transact(document=>{for(const circle of sketch.circles){const item=addObject(document,{type:"ellipse",name:sketch.circles.length===1?name:`${name} – ${circle.id}`,x:circle.cx-circle.radius,y:circle.cy-circle.radius,w:circle.radius*2,h:circle.radius*2,rotation:0,closed:true,...(layerId?{layerId}:{})});item.name=sketch.circles.length===1?name:`${name} – ${circle.id}`;if(sketch.circles.length===1&&objectId)item.id=objectId;objects.push(item);}});
  return {objectId:objects[0].id,object:objects[0],objects,result};
 }
 if(sketch.circles?.length)throw new Error("M12: a vegyes pont- és körentitású Sketch exportja még nem támogatott; a köröket külön kell exportálni.");
 const contours=Array.isArray(sketch.contours)&&sketch.contours.length?sketch.contours:[{id:"outer-1",role:"outer",parentContourId:null,pointIds:sketch.points.map(point=>point.id)}];
 const byId=new Map(sketch.points.map(point=>[point.id,point]));
 if(!closed){if(contours.length!==1)throw new Error("M12: nyitott Sketch csak egy kontúrt tartalmazhat.");const points=contours[0].pointIds.map(id=>byId.get(id)).filter(Boolean);if(points.length<2)throw new Error("M12: nyitott Sketch legalább két pontot igényel.");return {object:engine.createObject({...(objectId?{id:objectId}:{}),type:"polyline",name,points:points.map(({x,y})=>({x,y})),closed:false,...(layerId?{layerId}:{})}),result};}
 const rings=contours.map((contour,index)=>{const points=contour.pointIds.map(id=>byId.get(id)).filter(Boolean);if(points.length<3)throw new Error("M12: minden zárt kontúr legalább három pontot igényel ("+contour.id+").");return {id:contour.id||"ring-"+(index+1),role:contour.role||"outer",parentRingId:contour.parentContourId??null,points:points.map(({x,y})=>({x,y}))};});
 if(!rings.some(ring=>ring.role==="outer"))throw new Error("M12: a Sketch legalább egy külső kontúrt igényel.");
 const all=rings.flatMap(ring=>ring.points),xs=all.map(point=>point.x),ys=all.map(point=>point.y),bounds={x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
 const data=rings.length===1&&rings[0].role==="outer"?{type:"polygon",points:rings[0].points,closed:true}:{type:"compoundPath",rings,closed:true};
 const object=engine.createObject({...(objectId?{id:objectId}:{}),...data,name,...bounds,...(layerId?{layerId}:{})});
 return {objectId:object.id,object,result};
}
