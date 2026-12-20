/**
 * M12 – Small, deterministic 2D sketch constraint solver (millimetres).
 * The sketch is a separate document model; rendering remains owned by the editor.
 */
const clone=value=>JSON.parse(JSON.stringify(value));
const finite=(value,label)=>{const n=Number(value);if(!Number.isFinite(n))throw new TypeError(`M12: ${label} must be finite.`);return n;};
export function createSketch({id="sketch-1",name="Új vázlat",points=[],constraints=[]}={}) {
  const sketch={schemaVersion:1,id:String(id),name:String(name),unit:"mm",points:[],constraints:[]};
  for(const point of points)addSketchPoint(sketch,point);
  for(const constraint of constraints)addSketchConstraint(sketch,constraint);
  return sketch;
}
export function addSketchPoint(sketch,{id,x=0,y=0}={}) {
  if(!sketch||sketch.schemaVersion!==1||sketch.unit!=="mm")throw new TypeError("M12: érvényes Sketch v1 dokumentum szükséges.");
  const key=String(id??"").trim();if(!key||sketch.points.some(point=>point.id===key))throw new Error("M12: a pontazonosító legyen egyedi és nem üres.");
  sketch.points.push({id:key,x:finite(x,"x"),y:finite(y,"y")});return key;
}
const pointKeys={coincident:["a","b"],horizontal:["a","b"],vertical:["a","b"],distance:["a","b"],fixed:["point"],equalLength:["a","b","c","d"],parallel:["a","b","c","d"],perpendicular:["a","b","c","d"]};
export function addSketchConstraint(sketch,constraint={}) {
  if(!sketch||sketch.schemaVersion!==1)throw new TypeError("M12: érvényes Sketch v1 dokumentum szükséges.");
  const type=constraint.type;if(!pointKeys[type])throw new TypeError(`M12: nem támogatott kényszertípus: ${type}.`);
  const ids=new Set(sketch.points.map(point=>point.id));
  for(const key of pointKeys[type])if(!ids.has(String(constraint[key])))throw new Error(`M12: a(z) ${key} pont nem található.`);
  const normalized={id:String(constraint.id||`constraint-${sketch.constraints.length+1}`),type};
  for(const key of pointKeys[type])normalized[key]=String(constraint[key]);
  if(type==="distance")normalized.value=finite(constraint.value,"distance");
  if(type==="fixed"){normalized.x=finite(constraint.x,"fixed.x");normalized.y=finite(constraint.y,"fixed.y");}
  if(type==="distance"&&normalized.value<=0)throw new RangeError("M12: a távolság legyen pozitív.");
  if(sketch.constraints.some(item=>item.id===normalized.id))throw new Error("M12: duplikált kényszerazonosító.");
  sketch.constraints.push(normalized);return normalized.id;
}
function residuals(sketch,vector) {
  const index=new Map(sketch.points.map((point,i)=>[point.id,i*2]));
  const xy=id=>{const i=index.get(id);return [vector[i],vector[i+1]];};
  const segment=(a,b)=>{const p=xy(a),q=xy(b);return [q[0]-p[0],q[1]-p[1]];};
  const output=[];
  for(const c of sketch.constraints){
    if(c.type==="coincident"){const a=xy(c.a),b=xy(c.b);output.push(a[0]-b[0],a[1]-b[1]);}
    else if(c.type==="horizontal")output.push(xy(c.a)[1]-xy(c.b)[1]);
    else if(c.type==="vertical")output.push(xy(c.a)[0]-xy(c.b)[0]);
    else if(c.type==="distance"){const [x,y]=segment(c.a,c.b);output.push(Math.hypot(x,y)-c.value);}
    else if(c.type==="fixed"){const p=xy(c.point);output.push(p[0]-c.x,p[1]-c.y);}
    else {
      const u=segment(c.a,c.b),v=segment(c.c,c.d),lu=Math.hypot(...u),lv=Math.hypot(...v);
      if(c.type==="equalLength")output.push(lu-lv);
      else if(lu<1e-12||lv<1e-12)output.push(1);
      else output.push(c.type==="parallel"?(u[0]*v[1]-u[1]*v[0])/(lu*lv):(u[0]*v[0]+u[1]*v[1])/(lu*lv));
    }
  }
  return output;
}
function solveLinear(matrix,vector) {
  const n=vector.length,a=matrix.map((row,i)=>[...row,vector[i]]);
  for(let col=0;col<n;col++){
    let pivot=col;for(let row=col+1;row<n;row++)if(Math.abs(a[row][col])>Math.abs(a[pivot][col]))pivot=row;
    if(Math.abs(a[pivot][col])<1e-14)continue;
    [a[col],a[pivot]]=[a[pivot],a[col]];
    const scale=a[col][col];for(let j=col;j<=n;j++)a[col][j]/=scale;
    for(let row=0;row<n;row++)if(row!==col){const f=a[row][col];for(let j=col;j<=n;j++)a[row][j]-=f*a[col][j];}
  }
  return a.map(row=>Number.isFinite(row[n])?row[n]:0);
}
function matrixRank(matrix,tolerance=1e-8) {
  if(!matrix.length)return 0;const a=matrix.map(row=>[...row]),rows=a.length,cols=a[0].length;let rank=0;
  for(let col=0;col<cols&&rank<rows;col++){
    let pivot=rank;for(let row=rank+1;row<rows;row++)if(Math.abs(a[row][col])>Math.abs(a[pivot][col]))pivot=row;
    if(Math.abs(a[pivot][col])<tolerance)continue;
    [a[rank],a[pivot]]=[a[pivot],a[rank]];
    const d=a[rank][col];for(let j=col;j<cols;j++)a[rank][j]/=d;
    for(let row=0;row<rows;row++)if(row!==rank){const f=a[row][col];for(let j=col;j<cols;j++)a[row][j]-=f*a[rank][j];}
    rank++;
  }
  return rank;
}
export function solveSketch(source,{maxIterations=120,tolerance=1e-5,damping=1e-4}={}) {
  if(!source||source.schemaVersion!==1||source.unit!=="mm"||!Array.isArray(source.points)||!Array.isArray(source.constraints))throw new TypeError("M12: érvényes Sketch v1 dokumentum szükséges.");
  if(!Number.isInteger(maxIterations)||maxIterations<1||maxIterations>2000)throw new RangeError("M12: maxIterations 1 és 2000 közötti egész legyen.");
  const sketch=clone(source),vector=sketch.points.flatMap(point=>[finite(point.x,"point.x"),finite(point.y,"point.y")]);
  if(!vector.length)throw new Error("M12: a vázlat legalább egy pontot tartalmazzon.");
  let current=residuals(sketch,vector),error=Math.max(0,...current.map(Math.abs)),iteration=0,lambda=damping;
  for(;iteration<maxIterations&&error>tolerance;iteration++){
    const jacobian=current.map(()=>Array(vector.length).fill(0)),step=1e-5;
    for(let col=0;col<vector.length;col++){
      const changed=[...vector];changed[col]+=step;const next=residuals(sketch,changed);
      for(let row=0;row<current.length;row++)jacobian[row][col]=(next[row]-current[row])/step;
    }
    const normal=Array.from({length:vector.length},()=>Array(vector.length).fill(0)),gradient=Array(vector.length).fill(0);
    for(let row=0;row<current.length;row++)for(let i=0;i<vector.length;i++){
      gradient[i]-=jacobian[row][i]*current[row];
      for(let j=0;j<vector.length;j++)normal[i][j]+=jacobian[row][i]*jacobian[row][j];
    }
    for(let i=0;i<vector.length;i++)normal[i][i]+=lambda;
    const delta=solveLinear(normal,gradient),candidate=vector.map((value,i)=>value+delta[i]),next=residuals(sketch,candidate),nextError=Math.max(0,...next.map(Math.abs));
    if(nextError<error){for(let i=0;i<vector.length;i++)vector[i]=candidate[i];current=next;error=nextError;lambda=Math.max(1e-10,lambda*.35);}
    else lambda=Math.min(1e8,lambda*10);
  }
  const finalJacobian=current.map(()=>Array(vector.length).fill(0)),step=1e-5;
  for(let col=0;col<vector.length;col++){const changed=[...vector];changed[col]+=step;const next=residuals(sketch,changed);for(let row=0;row<current.length;row++)finalJacobian[row][col]=(next[row]-current[row])/step;}
  sketch.points=sketch.points.map((point,i)=>({...point,x:vector[i*2],y:vector[i*2+1]}));
  const rank=matrixRank(finalJacobian),degreesOfFreedom=Math.max(0,vector.length-rank),solved=error<=tolerance;
  return {sketch,solved,status:solved?(degreesOfFreedom?"under-constrained":"fully-constrained"):"inconsistent",
    iterations:iteration,maxResidual:error,degreesOfFreedom,constraintCount:sketch.constraints.length,rank};
}

/** Commit a solved sketch as a normal editable object in the existing VectorEngine. */
export function commitSketchToVectorEngine(engine,source,{objectId=null,name="Sketch profil",closed=true,layerId}={}) {
  if(!engine||typeof engine.createObject!=="function")throw new TypeError("M12: a VectorEngine is required.");
  const result=solveSketch(source);
  if(!result.solved)throw new Error(`M12: sketch constraints are inconsistent (max residual ${result.maxResidual}).`);
  const points=result.sketch.points.map(point=>({x:point.x,y:point.y}));
  if(closed&&points.length<3)throw new Error("M12: a closed sketch requires at least three points.");
  const xs=points.map(point=>point.x),ys=points.map(point=>point.y);
  const object=engine.createObject({
    ...(objectId?{id:objectId}:{}),type:closed?"polygon":"polyline",name,
    points,closed:closed===true,x:Math.min(...xs),y:Math.min(...ys),
    w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys),
    ...(layerId?{layerId}:{})
  });
  return {objectId:object.id,object,result};
}
