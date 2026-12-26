/** LSCM conformal parameterization for a single connected manifold disk. */
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function addEdge(map,a,b){const k=a<b?a+":"+b:b+":"+a,e=map.get(k)||{a:Math.min(a,b),b:Math.max(a,b),count:0};e.count++;map.set(k,e);}
function boundaryLoop(edges){
 const boundary=edges.filter(e=>e.count===1),adj=new Map();
 for(const e of boundary)for(const [a,b] of [[e.a,e.b],[e.b,e.a]]){const list=adj.get(a)||[];list.push(b);adj.set(a,list);}
 if(boundary.length<3||[...adj.values()].some(list=>list.length!==2))throw new Error("LSCM requires one simple boundary loop.");
 const start=adj.keys().next().value,loop=[start];let previous=-1,current=start;
 while(true){const next=adj.get(current).find(v=>v!==previous);if(next===start)break;if(loop.includes(next)||loop.length>boundary.length)throw new Error("LSCM boundary is not simple.");loop.push(next);previous=current;current=next;}
 if(loop.length!==boundary.length)throw new Error("LSCM found multiple boundary loops.");return loop;
}
function cg(rows,n,maxIterations,tolerance){
 const diag=new Float64Array(n),rhs=new Float64Array(n);
 for(const row of rows){let fixed=0;for(const t of row)if(t.i<0)fixed+=t.c*t.value;for(const t of row)if(t.i>=0){rhs[t.i]-=t.c*fixed;diag[t.i]+=t.c*t.c;}}
 const mul=x=>{const out=new Float64Array(n);for(const row of rows){let v=0;for(const t of row)if(t.i>=0)v+=t.c*x[t.i];for(const t of row)if(t.i>=0)out[t.i]+=t.c*v;}return out;};
 const x=new Float64Array(n),r=rhs.slice(),z=new Float64Array(n),p=new Float64Array(n);
 for(let i=0;i<n;i++)z[i]=r[i]/Math.max(diag[i],1e-14);p.set(z);
 let rz=dot(r,z),initial=Math.sqrt(dot(r,r)),res=initial,it=0;
 for(;it<maxIterations&&res>tolerance*Math.max(1,initial);it++){
  const ap=mul(p),den=dot(p,ap);if(!(den>1e-24))break;
  const alpha=rz/den;for(let i=0;i<n;i++){x[i]+=alpha*p[i];r[i]-=alpha*ap[i];}
  res=Math.sqrt(dot(r,r));if(res<=tolerance*Math.max(1,initial)){it++;break;}
  for(let i=0;i<n;i++)z[i]=r[i]/Math.max(diag[i],1e-14);
  const next=dot(r,z),beta=next/Math.max(rz,1e-30);for(let i=0;i<n;i++)p[i]=z[i]+beta*p[i];rz=next;
 }
 return{x,residual:res,iterations:it};
}
export function unwrapUvLscm(mesh,{padding=.02,maxIterations=12000,tolerance=1e-9}={}){
 if(!mesh?.positions||!mesh?.indices||mesh.positions.length%3||mesh.indices.length%3||mesh.indices.length<3)throw new TypeError("LSCM requires indexed triangle geometry.");
 if(!Number.isFinite(padding)||padding<0||padding>=.25)throw new RangeError("LSCM padding must be in [0,.25).");
 if(!Number.isInteger(maxIterations)||maxIterations<1||maxIterations>100000)throw new RangeError("LSCM maxIterations must be an integer in [1,100000].");
 if(!Number.isFinite(tolerance)||tolerance<=0||tolerance>=1)throw new RangeError("LSCM tolerance must be in (0,1).");
 const count=mesh.positions.length/3,faces=[],edges=new Map(),points=Array.from({length:count},(_,i)=>Array.from(mesh.positions.slice(i*3,i*3+3),Number));
 if(points.some(p=>p.some(v=>!Number.isFinite(v))))throw new TypeError("LSCM positions must be finite.");
 for(let f=0;f<mesh.indices.length/3;f++){
  const ids=[mesh.indices[3*f],mesh.indices[3*f+1],mesh.indices[3*f+2]];
  if(ids.some(i=>!Number.isInteger(i)||i<0||i>=count)||new Set(ids).size!==3)throw new RangeError("LSCM invalid triangle indices.");
  for(let k=0;k<3;k++)addEdge(edges,ids[k],ids[(k+1)%3]);
  const [a,b,c]=ids.map(i=>points[i]),ab=d(a,b),ac=d(a,c),bc=d(b,c);
  if(ab<1e-12)throw new Error("LSCM degenerate triangle.");
  const x=(ac*ac+ab*ab-bc*bc)/(2*ab),y=Math.sqrt(Math.max(0,ac*ac-x*x)),area=ab*y/2;
  if(y<1e-12)throw new Error("LSCM degenerate triangle.");
  const p=[[0,0],[ab,0],[x,y]],gx=[p[1][1]-p[2][1],p[2][1]-p[0][1],p[0][1]-p[1][1]].map(v=>v/(2*area)),gy=[p[2][0]-p[1][0],p[0][0]-p[2][0],p[1][0]-p[0][0]].map(v=>v/(2*area));
  faces.push({ids,gx,gy,area});
 }
 const es=[...edges.values()];if(es.some(e=>e.count>2))throw new Error("LSCM requires manifold edges.");
 const loop=boundaryLoop(es),adj=Array.from({length:count},()=>[]);
 for(const e of es){adj[e.a].push(e.b);adj[e.b].push(e.a);}
 const seen=new Set([loop[0]]),queue=[loop[0]];for(let i=0;i<queue.length;i++)for(const v of adj[queue[i]])if(!seen.has(v)){seen.add(v);queue.push(v);}
 if(seen.size!==count)throw new Error("LSCM requires one connected mesh component.");
 let pinA=loop[0],pinB=loop[1],far=-1;for(const v of loop){const len=d(points[pinA],points[v]);if(len>far){far=len;pinB=v;}}
 far=-1;for(const v of loop){const len=d(points[pinB],points[v]);if(len>far){far=len;pinA=v;}}
 const fixed=new Map([[2*pinA,0],[2*pinA+1,0],[2*pinB,far],[2*pinB+1,0]]),map=new Int32Array(count*2);map.fill(-1);let n=0;
 for(let i=0;i<map.length;i++)if(!fixed.has(i))map[i]=n++;
 const rows=[];
 for(const face of faces){
  const w=Math.sqrt(face.area),r1=[],r2=[];
  face.ids.forEach((id,k)=>{r1.push({v:2*id,c:face.gx[k]*w},{v:2*id+1,c:-face.gy[k]*w});r2.push({v:2*id,c:face.gy[k]*w},{v:2*id+1,c:face.gx[k]*w});});
  for(const src of [r1,r2])rows.push(src.map(t=>fixed.has(t.v)?{i:-1,value:fixed.get(t.v),c:t.c}:{i:map[t.v],c:t.c}));
 }
 const solved=cg(rows,n,Math.min(maxIterations,Math.max(500,n*4)),tolerance),values=new Float64Array(count*2);
 for(const [i,v] of fixed)values[i]=v;for(let i=0;i<values.length;i++)if(map[i]>=0)values[i]=solved.x[map[i]];
 let minU=Infinity,minV=Infinity,maxU=-Infinity,maxV=-Infinity;
 for(let i=0;i<count;i++){minU=Math.min(minU,values[2*i]);maxU=Math.max(maxU,values[2*i]);minV=Math.min(minV,values[2*i+1]);maxV=Math.max(maxV,values[2*i+1]);}
 const su=maxU-minU,sv=maxV-minV;if(su<1e-12||sv<1e-12)throw new Error("LSCM produced collapsed UVs.");
 const scale=Math.min((1-2*padding)/su,(1-2*padding)/sv),uvs=[];
 for(let i=0;i<count;i++)uvs.push(padding+(values[2*i]-minU)*scale,padding+(values[2*i+1]-minV)*scale);
 let flipped=0,degenerate=0;for(const f of faces){const [a,b,c]=f.ids.map(i=>[uvs[2*i],uvs[2*i+1]]),area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(area<0)flipped++;if(Math.abs(area)<1e-12)degenerate++;}
 const solverConverged=solved.residual<=tolerance*Math.max(1,Math.sqrt(rows.length));
 return Object.freeze({mesh:{...mesh,uvs},report:Object.freeze({method:"least-squares-conformal-map",status:flipped||degenerate||!solverConverged?"incomplete":"pass",solverConverged,boundaryVertexCount:loop.length,pinnedVertices:[pinA,pinB],iterations:solved.iterations,solverResidual:solved.residual,flippedTriangles:flipped,degenerateUvTriangles:degenerate,triangleCount:faces.length,limitations:["Only one connected manifold disk with one boundary loop is supported.","Closed surfaces and multi-loop meshes must be split into charts first."]})});
}
