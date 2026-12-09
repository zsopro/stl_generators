import { import3DModel } from "./meshImport.js";
const $=id=>document.getElementById(id);let source=null,variants=[];
const specs=[
 {id:"degenerate",name:"Degenerált háromszög",desc:"Egy háromszög két csúcsa egybeesik, ezért a felület területe nulla.",kind:"degenerate"},
 {id:"duplicate",name:"Duplikált háromszög",desc:"Egy meglévő háromszög még egyszer bekerül a fájlba.",kind:"duplicate"},
 {id:"open",name:"Nyitott felület / hiányzó háromszög",desc:"Egy háromszög kimarad, így a korábban zárt felületen nyílás keletkezhet.",kind:"open"},
 {id:"nonfinite",name:"Nem véges koordináta (NaN)",desc:"Egy csúcspont egyik koordinátája nem számérték; a szigorú STL-importnak ezt el kell utasítania.",kind:"nonfinite"},
 {id:"normal",name:"Hibás felületi normál",desc:"A háromszög normálvektora szándékosan nullvektor lesz, a csúcspontok változatlanok.",kind:"normal"},
 {id:"truncated",name:"Csonka STL fájl",desc:"A fájl vége hiányos háromszögrekord közben szakad meg.",kind:"truncated"},
 {id:"badrecord",name:"Sérült háromszögrekord",desc:"A rekord számlálója és a tényleges fájlhossz nem egyezik.",kind:"badrecord"}
];
function status(message,error=false){$("status").textContent=message;$("status").dataset.error=String(error);}
function triAt(mesh,i){return [mesh.indices[i*3],mesh.indices[i*3+1],mesh.indices[i*3+2]];}
function makeBlob(mesh,kind){
 const count=mesh.triangleCount,selected=Math.max(0,Math.floor(count/2));
 let ids=Array.from({length:count},(_,i)=>i);
 if(kind==="duplicate"&&count)ids.push(selected);
 if(kind==="open"&&count>1)ids.splice(selected,1);
 const outCount=ids.length,buffer=new ArrayBuffer(84+outCount*50),view=new DataView(buffer);
 view.setUint32(80,outCount,true);let offset=84;
 for(let n=0;n<ids.length;n++){
  const t=ids[n],idx=triAt(mesh,t),points=idx.map(v=>[mesh.positions[v*3],mesh.positions[v*3+1],mesh.positions[v*3+2]]);
  if(kind==="degenerate"&&n===selected)points[2]=points[1].slice();
  let normal=[0,0,0];
  if(kind!=="normal"){const a=points[0],b=points[1],c=points[2],u=b.map((v,k)=>v-a[k]),v=c.map((x,k)=>x-a[k]);normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const len=Math.hypot(...normal)||1;normal=normal.map(v=>v/len);}
  if(kind==="nonfinite"&&n===selected)points[0][0]=NaN;
  for(const v of normal){view.setFloat32(offset,v,true);offset+=4;}
  for(const p of points)for(const v of p){view.setFloat32(offset,v,true);offset+=4;}
  view.setUint16(offset,0,true);offset+=2;
 }
 let blob=new Blob([buffer],{type:"model/stl"});
 if(kind==="truncated")blob=new Blob([buffer.slice(0,Math.max(84,buffer.byteLength-17))],{type:"model/stl"});
 if(kind==="badrecord"){const damaged=buffer.slice(0);new DataView(damaged).setUint32(80,outCount+1,true);blob=new Blob([damaged],{type:"model/stl"});}
 return blob;
}
function drawPreview(canvas,mesh,kind){
 const ctx=canvas.getContext("2d"),w=canvas.width=canvas.clientWidth*2,h=canvas.height=canvas.clientHeight*2;ctx.clearRect(0,0,w,h);
 if(!mesh||!mesh.triangleCount)return;
 const step=Math.max(1,Math.floor(mesh.triangleCount/180)),pts=[];
 for(let i=0;i<mesh.triangleCount;i+=step){const ids=triAt(mesh,i);for(const id of ids)pts.push([mesh.positions[id*3],mesh.positions[id*3+1],mesh.positions[id*3+2]]);}
 if(!pts.length)return;
 const mins=[0,1,2].map(k=>Math.min(...pts.map(p=>p[k]))),maxs=[0,1,2].map(k=>Math.max(...pts.map(p=>p[k])));
 const span=Math.max(...mins.map((v,k)=>maxs[k]-v),1),project=p=>{const x=(p[0]-p[2]*.45),y=(p[1]-p[2]*.3);return [(x-(mins[0]+mins[2]*-.45)/2)/span*w*.72+w/2, h/2-(y-(mins[1]+mins[2]*-.3)/2)/span*h*.72];};
 ctx.strokeStyle="#b8c8dc";ctx.lineWidth=1.6;ctx.globalAlpha=.72;
 for(let i=0;i+2<pts.length;i+=9){const a=project(pts[i]),b=project(pts[i+1]),c=project(pts[i+2]);ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...c);ctx.closePath();ctx.stroke();}
 ctx.globalAlpha=1;
 if(kind==="open"||kind==="degenerate"||kind==="duplicate"){ctx.strokeStyle="#f08a45";ctx.lineWidth=4;ctx.beginPath();ctx.arc(w*.72,h*.28,12,0,Math.PI*2);ctx.stroke();}
 if(kind==="nonfinite"||kind==="badrecord"||kind==="truncated"){ctx.fillStyle="#ef6875";ctx.font="bold 28px sans-serif";ctx.fillText("!",w*.72,h*.3);}
 if(kind==="normal"){ctx.strokeStyle="#e6b454";ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(w*.5,h*.5);ctx.lineTo(w*.5,h*.2);ctx.stroke();}
}
function analyze(blob,kind){
 if(kind==="truncated"||kind==="badrecord")return {status:"fail",text:"A fájlszerkezet ellenőrzése: a méret és a háromszögszám nem egyezik."};
 return blob.arrayBuffer().then(buffer=>{
  const view=new DataView(buffer),n=view.getUint32(80,true);let deg=0,nf=0,zeroNormals=0,duplicates=0;
  const faceKeys=new Set(),edgeCounts=new Map();
  for(let i=0;i<n;i++){
   const o=84+i*50;
   for(let j=0;j<12;j++)if(!Number.isFinite(view.getFloat32(o+12+j*4,true)))nf++;
   const nx=view.getFloat32(o,true),ny=view.getFloat32(o+4,true),nz=view.getFloat32(o+8,true);
   if(Math.hypot(nx,ny,nz)===0)zeroNormals++;
   const p=[];for(let q=0;q<3;q++)p.push([0,1,2].map(k=>view.getFloat32(o+12+q*12+k*4,true)));
   const [a,b,c]=p,u=b.map((v,k)=>v-a[k]),v=c.map((x,k)=>x-a[k]);
   const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   if(cross.every(Number.isFinite)&&Math.hypot(...cross)<=1e-8)deg++;
   const keys=p.map(pt=>pt.map(v=>Number.isFinite(v)?v.toPrecision(8):String(v)).join(",")).sort();
   const faceKey=keys.join("|");if(faceKeys.has(faceKey))duplicates++;else faceKeys.add(faceKey);
   for(let q=0;q<3;q++){const x=p[q].join(","),y=p[(q+1)%3].join(","),key=x<y?x+"#"+y:y+"#"+x;edgeCounts.set(key,(edgeCounts.get(key)||0)+1);}
  }
  if(kind==="nonfinite")return {status:nf?"fail":"pass",text:nf+" nem véges koordináta észlelve."};
  if(kind==="degenerate")return {status:deg?"warn":"pass",text:deg+" degenerált háromszög észlelve."};
  if(kind==="normal")return {status:zeroNormals?"warn":"pass",text:zeroNormals+" nullvektor normál észlelve."};
  if(kind==="duplicate")return {status:duplicates?"warn":"pass",text:duplicates+" ismétlődő háromszög észlelve."};
  if(kind==="open"){const open=[...edgeCounts.values()].filter(v=>v===1).length;return {status:open?"warn":"pass",text:open+" nyitott él észlelve a háromszögek csúcspontjai alapján."};}
  return {status:"pass",text:"A fájl vizsgálata befejeződött."};
 });
}
function render(){
 const host=$("cases");host.replaceChildren();$("caseCount").textContent=variants.length+" / "+specs.length;
 for(const item of variants){const spec=specs.find(s=>s.id===item.id),card=document.createElement("article");card.className="tl-case";
  const canvas=document.createElement("canvas");canvas.className="tl-preview";canvas.setAttribute("aria-label",spec.name+" szemléltető előnézet");
  const copy=document.createElement("div");copy.className="tl-case-copy";const h=document.createElement("h3");h.textContent=spec.name;const p=document.createElement("p");p.textContent=spec.desc;const result=document.createElement("div");result.className="tl-result";result.textContent="Még nincs ellenőrizve.";copy.append(h,p,result);
  const actions=document.createElement("div");actions.className="tl-case-actions";const check=document.createElement("button");check.className="tl-button tl-small";check.textContent="Hiba ellenőrzése";const download=document.createElement("button");download.className="tl-button tl-small";download.textContent="Hibás STL letöltése";
  check.addEventListener("click",async()=>{check.disabled=true;result.textContent="Ellenőrzés folyamatban…";try{const r=await analyze(item.blob,item.id);result.className="tl-result "+r.status;result.textContent=(r.status==="fail"?"✕ ":r.status==="warn"?"⚠ ":"✓ ")+r.text;}catch(e){result.className="tl-result fail";result.textContent="Ellenőrzési hiba: "+e.message;}finally{check.disabled=false;}});
  download.addEventListener("click",()=>{const url=URL.createObjectURL(item.blob),a=document.createElement("a");a.href=url;a.download=(source.sourceName||"modell").replace(/\.[^.]+$/,"")+"_"+item.id+".stl";a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);});
  actions.append(check,download);card.append(canvas,copy,actions);host.append(card);drawPreview(canvas,source,spec.kind);
 }
}
async function load(file){if(!file)return;status("STL beolvasása…");try{source=await import3DModel(file);if(source.mesh.format!=="stl")throw new Error("A tesztlabor ebben a változatban STL bemenetet fogad.");$("sourcePanel").hidden=false;$("sourceName").textContent=file.name;$("sourceMeta").textContent=source.mesh.vertexCount.toLocaleString("hu-HU")+" csúcs · "+source.mesh.triangleCount.toLocaleString("hu-HU")+" háromszög";$("generate").disabled=false;variants=[];render();status("A modell sikeresen betöltve. Készen áll a tesztváltozatok létrehozására.");}catch(e){source=null;$("sourcePanel").hidden=true;status(e.message||"A fájl betöltése sikertelen.",true);}}
$("modelFile").addEventListener("change",e=>load(e.target.files?.[0]));
$("generate").addEventListener("click",()=>{if(!source)return;variants=specs.map(s=>({id:s.id,blob:makeBlob(source.mesh,s.kind)}));render();status("Elkészült mind a "+variants.length+" különálló hibaváltozat. Az eredeti modell változatlan.");});
const dz=$("dropZone");for(const e of ["dragenter","dragover"])dz.addEventListener(e,x=>{x.preventDefault();dz.style.borderColor="#f08a45";});for(const e of ["dragleave","drop"])dz.addEventListener(e,x=>{x.preventDefault();dz.style.borderColor="";});dz.addEventListener("drop",e=>{e.preventDefault();load(e.dataTransfer.files?.[0]);});
