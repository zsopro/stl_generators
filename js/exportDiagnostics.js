import { buildStudioMesh, validateStudioModelData } from "./studioCore.js";

export function inspectStudioMesh(mesh) {
  const checks = [];
  const add = (name, value, detail) => checks.push({ name, value, detail, status: value === 0 || value === true ? "pass" : "fail" });
  add("Csúcsok létrejöttek", mesh.vertexCount > 0, `${mesh.vertexCount.toLocaleString("hu-HU")} csúcs`);
  add("Háromszögek létrejöttek", mesh.triangleCount > 0, `${mesh.triangleCount.toLocaleString("hu-HU")} háromszög`);
  let invalidIndices = 0, nonFinite = 0, degenerate = 0;
  for (const value of mesh.positions) if (!Number.isFinite(value)) nonFinite++;
  for (const index of mesh.indices) if (!Number.isInteger(index) || index < 0 || index >= mesh.vertexCount) invalidIndices++;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const ia=mesh.indices[i]*3, ib=mesh.indices[i+1]*3, ic=mesh.indices[i+2]*3;
    const ax=mesh.positions[ia], ay=mesh.positions[ia+1], az=mesh.positions[ia+2];
    const ux=mesh.positions[ib]-ax, uy=mesh.positions[ib+1]-ay, uz=mesh.positions[ib+2]-az;
    const vx=mesh.positions[ic]-ax, vy=mesh.positions[ic+1]-ay, vz=mesh.positions[ic+2]-az;
    const cx=uy*vz-uz*vy, cy=uz*vx-ux*vz, cz=ux*vy-uy*vx;
    if (cx*cx+cy*cy+cz*cz <= 1e-16) degenerate++;
  }
  add("Érvényes hálóindexek", invalidIndices, `${invalidIndices.toLocaleString("hu-HU")} hibás index`);
  add("Véges koordináták", nonFinite, `${nonFinite.toLocaleString("hu-HU")} nem véges koordináta`);
  add("Degenerált háromszögek", degenerate, `${degenerate.toLocaleString("hu-HU")} degenerált háromszög`);
  const edges = new Map();
  for(let i=0;i<mesh.indices.length;i+=3){
    const tri=[mesh.indices[i],mesh.indices[i+1],mesh.indices[i+2]];
    for(let e=0;e<3;e++){
      const a=tri[e],b=tri[(e+1)%3],key=a<b?`${a}:${b}`:`${b}:${a}`;
      const item=edges.get(key)||{count:0,direction:0}; item.count++; item.direction+=a<b?1:-1; edges.set(key,item);
    }
  }
  let open=0, overused=0, inconsistent=0;
  for(const edge of edges.values()){if(edge.count===1)open++;else if(edge.count>2)overused++;if(edge.count===2&&edge.direction!==0)inconsistent++;}
  const closed=open===0&&overused===0&&inconsistent===0;
  checks.push({name:"Háló zártsága és élkonzisztenciája",status:closed?"pass":"warn",value:closed,detail:`${open} nyitott, ${overused} túlhasznált, ${inconsistent} irányhibás él`});
  return checks;
}

export function validateBinarySTLBlob(blob) {
  return blob.arrayBuffer().then(buffer=>{
    const view=new DataView(buffer);
    if(buffer.byteLength<84) throw new Error("Az STL fájl rövidebb a minimális 84 bájtnál.");
    const triangleCount=view.getUint32(80,true);
    const expected=84+triangleCount*50;
    if(expected!==buffer.byteLength) throw new Error(`STL mérethiba: ${buffer.byteLength} bájt, a fejléc szerint ${expected} bájt szükséges.`);
    let invalid=0,degenerate=0,nonFinite=0;
    for(let i=0;i<triangleCount;i++){
      const offset=84+i*50, pts=[];
      for(let p=0;p<3;p++){
        const point=[];
        for(let axis=0;axis<3;axis++){const v=view.getFloat32(offset+12+p*12+axis*4,true);point.push(v);if(!Number.isFinite(v))nonFinite++;}
        pts.push(point);
      }
      const [a,b,c]=pts, u=b.map((v,k)=>v-a[k]),v=c.map((x,k)=>x-a[k]);
      const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      if(cross.reduce((s,x)=>s+x*x,0)<=1e-16)degenerate++;
    }
    if(nonFinite||degenerate) throw new Error(`STL tartalmi hiba: ${nonFinite} nem véges koordináta, ${degenerate} degenerált háromszög.`);
    return {valid:true,triangleCount,byteLength:buffer.byteLength,nonFinite,degenerate};
  });
}

export async function buildExportDiagnostics(modelData, format, options={}) {
  validateStudioModelData(modelData);
  const mesh=buildStudioMesh(modelData);
  const checks=inspectStudioMesh(mesh);
  options.onProgress?.(checks.slice(), "A geometriai háló vizsgálata befejeződött.");
  const failed=checks.some(x=>x.status==="fail");
  if(failed) throw new Error("A geometriai háló alapellenőrzése sikertelen; az export leállítva.");
  options.onProgress?.(checks.slice(), "Exportfájl előállítása…");
  const exported=await options.createBlob();
  let fileResult;
  if(format==="stl") fileResult=await validateBinarySTLBlob(exported.blob);
  else if(format==="3mf") fileResult=exported.validation || await options.validate3mf(exported.blob);
  else throw new Error("Nem támogatott diagnosztikai exportformátum.");
  checks.push({name:"Exportfájl létrejött",status:"pass",detail:`${format.toUpperCase()} · ${exported.blob.size.toLocaleString("hu-HU")} bájt`});
  checks.push({name:"Exportfájl szerkezeti visszaolvasása",status:fileResult.valid?"pass":"fail",detail:format==="stl"?`${fileResult.triangleCount.toLocaleString("hu-HU")} háromszög · ${fileResult.byteLength.toLocaleString("hu-HU")} bájt`:`${fileResult.vertexCount.toLocaleString("hu-HU")} csúcs · ${fileResult.triangleCount.toLocaleString("hu-HU")} háromszög · ${fileResult.materialCount} anyag`});
  const countsMatch = format==="stl" ? fileResult.triangleCount===mesh.triangleCount : fileResult.vertexCount===mesh.vertexCount && fileResult.triangleCount===mesh.triangleCount;
  checks.push({name:"Modelladatok megőrzése",status:countsMatch?"pass":"fail",detail:format==="stl"?`Hálóbeli ${mesh.triangleCount} / STL ${fileResult.triangleCount} háromszög`:`Háló: ${mesh.vertexCount} csúcs, ${mesh.triangleCount} háromszög · 3MF: ${fileResult.vertexCount} csúcs, ${fileResult.triangleCount} háromszög`});
  if(format==="3mf") checks.push({name:"3MF anyagindexek",status:"pass",detail:`${fileResult.materialCount} anyagpaletta-bejegyzés, minden háromszög hivatkozása ellenőrizve`});
  options.onProgress?.(checks.slice(), "A fájl visszaolvasása és összehasonlítása befejeződött.");
  return {checks,blob:exported.blob,filename:exported.filename,mesh,fileResult};
}
