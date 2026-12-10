import { buildStudioMesh, validateStudioModelData } from "./studioCore.js";
import { repairMeshConservatively } from "./meshRepair.js";

function faceAreaSquared(p,a,b,c){const ia=a*3,ib=b*3,ic=c*3;const ux=p[ib]-p[ia],uy=p[ib+1]-p[ia+1],uz=p[ib+2]-p[ia+2],vx=p[ic]-p[ia],vy=p[ic+1]-p[ia+1],vz=p[ic+2]-p[ia+2];const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;return x*x+y*y+z*z;}
export function inspectStudioMesh(mesh) {
  const checks=[],add=(name,status,detail)=>checks.push({name,status,detail});
  add("Csúcsok száma",mesh.vertexCount>0?"data":"fail",`${mesh.vertexCount.toLocaleString("hu-HU")} csúcs`);
  add("Háromszögek száma",mesh.triangleCount>0?"data":"fail",`${mesh.triangleCount.toLocaleString("hu-HU")} háromszög`);
  if(mesh.triangleCount>250000) { add("Részletes topológiai vizsgálat","warn","A háló túl nagy a részletes él- és duplikátumvizsgálathoz; a böngésző védelmében ez a lépés kimaradt."); return checks; }
  let invalid=0,nonFinite=0,degenerate=0,duplicate=0;const faceSet=new Set(),edges=new Map(),used=new Set();
  for(const v of mesh.positions)if(!Number.isFinite(v))nonFinite++;
  for(let i=0;i<mesh.indices.length;i+=3){
    const a=mesh.indices[i],b=mesh.indices[i+1],c=mesh.indices[i+2];
    if(![a,b,c].every(v=>Number.isInteger(v)&&v>=0&&v<mesh.vertexCount)){invalid++;continue;}
    used.add(a);used.add(b);used.add(c);
    if(faceAreaSquared(mesh.positions,a,b,c)<=1e-16)degenerate++;
    const fk=[a,b,c].sort((x,y)=>x-y).join(":");if(faceSet.has(fk))duplicate++;else faceSet.add(fk);
    for(const [u,v] of [[a,b],[b,c],[c,a]]){const key=u<v?`${u}:${v}`:`${v}:${u}`;const e=edges.get(key)||{count:0,direction:0};e.count++;e.direction+=u<v?1:-1;edges.set(key,e);}
  }
  add("Érvényes hálóindexek",invalid?"fail":"pass",`${invalid} hibás index`);
  add("Véges koordináták",nonFinite?"fail":"pass",`${nonFinite} nem véges koordináta`);
  add("Degenerált háromszögek",degenerate?"warn":"pass",`${degenerate} degenerált háromszög`);
  add("Duplikált háromszögek",duplicate?"warn":"pass",`${duplicate} ismétlődő háromszög`);
  add("Fel nem használt csúcsok",used.size<mesh.vertexCount?"warn":"pass",`${mesh.vertexCount-used.size} nem hivatkozott csúcs`);
  let open=0,overused=0,inconsistent=0;for(const e of edges.values()){if(e.count===1)open++;else if(e.count>2)overused++;if(e.count===2&&e.direction!==0)inconsistent++;}
  add("Nyitott élek",open?"warn":"pass",`${open} határél`);
  add("Nem-manifold élek",overused?"fail":"pass",`${overused} olyan él, amelyhez kettőnél több háromszög kapcsolódik`);
  add("Élirányok konzisztenciája",inconsistent?"warn":"pass",`${inconsistent} azonos irányban bejáratott közös él`);
  add("Háromszögindex-lista teljessége",mesh.indices.length%3===0?"pass":"fail",`${mesh.indices.length} index · ${mesh.indices.length%3} maradék elem`);
  add("Csúcsadatok teljessége",mesh.positions.length===mesh.vertexCount*3?"pass":"fail",`${mesh.positions.length} koordinátaelem · ${mesh.vertexCount} csúcs`);
  const p=mesh.positions;let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++){min[k]=Math.min(min[k],p[i+k]);max[k]=Math.max(max[k],p[i+k]);}
  const size=min.map((v,k)=>max[k]-v);
  add("Befoglaló méret",size.every(Number.isFinite)?"data":"fail",size.map(v=>Number.isFinite(v)?v.toFixed(2)+" mm":"nem véges").join(" × "));
  return checks;
}
export async function validateBinarySTLBlob(blob) {
  const buffer=await blob.arrayBuffer(),view=new DataView(buffer);
  if(buffer.byteLength<84)throw new Error("Az STL fájl rövidebb a minimális 84 bájtnál.");
  const count=view.getUint32(80,true),expected=84+count*50;
  if(expected!==buffer.byteLength)throw new Error(`STL mérethiba: ${buffer.byteLength} bájt, elvárt ${expected}.`);
  let nonFinite=0,degenerate=0;
  for(let i=0;i<count;i++){const o=84+i*50,pts=[];for(let q=0;q<3;q++){const pt=[];for(let k=0;k<3;k++){const v=view.getFloat32(o+12+q*12+k*4,true);pt.push(v);if(!Number.isFinite(v))nonFinite++;}pts.push(pt);}
    const [a,b,c]=pts,u=b.map((v,k)=>v-a[k]),v=c.map((x,k)=>x-a[k]),cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    if(cross.reduce((s,x)=>s+x*x,0)<=1e-16)degenerate++;
  }
  if(nonFinite||degenerate)throw new Error(`STL tartalmi hiba: ${nonFinite} nem véges koordináta, ${degenerate} degenerált háromszög.`);
  return {valid:true,triangleCount:count,byteLength:buffer.byteLength,nonFinite,degenerate};
}
export async function buildExportDiagnostics(modelData,format,options={}) {
  validateStudioModelData(modelData);
  const original=buildStudioMesh(modelData),checks=inspectStudioMesh(original);
  options.onProgress?.(checks.slice(),"A geometriai háló részletes vizsgálata befejeződött.");
  if(checks.some(x=>x.status==="fail"))throw new Error("A háló blokkoló hibát tartalmaz; export nem készíthető.");
  let mesh=original,repairInfo=null;
  if(options.repair){
    const result=repairMeshConservatively(original);mesh=result.mesh;repairInfo=result.changes;
    checks.push({name:"Opcionális biztonságos javítás",status:result.changed?"warn":"pass",detail:result.changed?`Eltávolítva: ${repairInfo.removedDegenerate} degenerált, ${repairInfo.removedDuplicate} duplikált háromszög; ${repairInfo.removedUnusedVertices} nem használt csúcs.`:"Nem volt szükség javításra."});
    if(!mesh.triangleCount)throw new Error("A javítás üres hálót eredményezett.");
  } else checks.push({name:"Automatikus javítás",status:"pass",detail:"Kikapcsolva – a forrásgeometria változatlan marad."});
  options.onProgress?.(checks.slice(),"Exportfájl előállítása…");
  const exported=await options.createBlob(mesh);
  const fileResult=format==="stl"?await validateBinarySTLBlob(exported.blob):format==="3mf"?(exported.validation||await options.validate3mf(exported.blob)):null;
  if(!fileResult)throw new Error("Nem támogatott diagnosztikai exportformátum.");
  checks.push({name:"Exportfájl létrejött",status:"pass",detail:`${format.toUpperCase()} · ${exported.blob.size.toLocaleString("hu-HU")} bájt`});
  checks.push({name:"Exportfájl szerkezeti visszaolvasása",status:"pass",detail:`${fileResult.triangleCount.toLocaleString("hu-HU")} háromszög${fileResult.vertexCount? " · "+fileResult.vertexCount.toLocaleString("hu-HU")+" csúcs":""}`});
  const match=fileResult.triangleCount===mesh.triangleCount&&(format==="stl"||fileResult.vertexCount===mesh.vertexCount);
  checks.push({name:"Exportált geometria egyezése",status:match?"pass":"fail",detail:`Forrás: ${mesh.vertexCount} csúcs / ${mesh.triangleCount} háromszög · export: ${fileResult.vertexCount??"—"} / ${fileResult.triangleCount}`});
  if(format==="3mf")checks.push({name:"3MF anyagindexek",status:"pass",detail:`${fileResult.materialCount} anyagbejegyzés; a validátor minden hivatkozást ellenőrzött.`});
  options.onProgress?.(checks.slice(),"A visszaellenőrzés befejeződött.");
  return {checks,blob:exported.blob,filename:exported.filename,mesh,fileResult,repairInfo};
}
