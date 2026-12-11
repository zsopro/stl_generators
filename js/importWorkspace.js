let THREE = null, OrbitControls = null;
import { importAny3DModel } from "./meshImportAdapters.js";
import { inspectStudioMesh } from "./exportDiagnostics.js";
import { repairMeshConservatively } from "./meshRepair.js";
import { buildRepairReport } from "./intelligentMeshRepair/repairReport.js";
import { exportSolidModelToBinarySTL } from "./stlExporter.js";
import { exportSolidModelTo3MF } from "./threeMFExporter.js";
import { openDiagnosticHelpCenter } from "./diagnosticHelpCenter.js";
import { createAssetFromImportedMesh } from "./studioAssetAdapters.js";
import { registerThreeGltfExporters } from "./threeGltfAdapter.js";
import { ExportManagerUI, mountExportManagerDialog } from "./exportManagerUI.js";

const $ = id => document.getElementById(id);
let imported=null, activeMesh=null, repaired=null, scene, camera, renderer, controls, modelObject=null, busy=false, lastChecks=[];
const preview=$("preview");
async function initViewer(){
  try{
  // A 3D nézet külső CDN-függőség. Ha nem tölthető le, az importfelület akkor is működjön.
  const threeModule = await import("three");
  const controlsModule = await import("three/addons/controls/OrbitControls.js");
  THREE = threeModule;
  OrbitControls = controlsModule.OrbitControls;
  const width=Math.max(1,preview.clientWidth),height=Math.max(1,preview.clientHeight);
  scene=new THREE.Scene();scene.background=new THREE.Color(0x101a29);
  camera=new THREE.PerspectiveCamera(42,width/height,.01,1e7);camera.position.set(100,-130,100);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(width,height);renderer.outputColorSpace=THREE.SRGBColorSpace;preview.replaceChildren(renderer.domElement);
  controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.075;
  scene.add(new THREE.HemisphereLight(0xdceaff,0x263244,2));
  const key=new THREE.DirectionalLight(0xffffff,2.4);key.position.set(1,-2,3);scene.add(key);
  const grid=new THREE.GridHelper(200,20,0x42536b,0x26364b);grid.rotation.x=Math.PI/2;grid.position.z=-.01;scene.add(grid);
  const resize=new ResizeObserver(()=>{const w=Math.max(1,preview.clientWidth),h=Math.max(1,preview.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);});resize.observe(preview);
  const animate=()=>{requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);};animate();
  }catch(error){renderer=null;controls=null;setStatus("A WebGL nem érhető el; egyszerűsített előnézetet használunk. "+error.message,true);}
}
function drawFallbackMesh(mesh){
  const canvas=document.createElement("canvas");canvas.className="iw-fallback-canvas";preview.replaceChildren(canvas);
  const ctx=canvas.getContext("2d");if(!ctx){preview.textContent="A 3D előnézet nem támogatott ebben a böngészőben.";return;}
  let rx=-0.65,ry=0.65,zoom=1,drag=false,lastX=0,lastY=0;
  const render=()=>{
    const w=Math.max(1,preview.clientWidth),h=Math.max(1,preview.clientHeight),dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+"px";canvas.style.height=h+"px";ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const p=mesh.positions,idx=mesh.indices,step=Math.max(1,Math.ceil(idx.length/60000)),c=Math.cos(rx),s=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry);
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;const pts=new Array(p.length/3);
    for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2],x1=x*cy-z*sy,z1=x*sy+z*cy,y1=y*c-z1*s,z2=y*s+z1*c;pts[i/3]=[x1,y1,z2];minX=Math.min(minX,x1);maxX=Math.max(maxX,x1);minY=Math.min(minY,y1);maxY=Math.max(maxY,y1);}
    const scale=Math.min((w-36)/Math.max(maxX-minX,1e-6),(h-36)/Math.max(maxY-minY,1e-6))*zoom,ox=w/2-(minX+maxX)/2*scale,oy=h/2+(minY+maxY)/2*scale;
    ctx.strokeStyle="#cbd5e1";ctx.globalAlpha=.48;ctx.lineWidth=.65;ctx.beginPath();
    for(let i=0;i<idx.length;i+=3*step){const a=pts[idx[i]],b=pts[idx[i+1]],c0=pts[idx[i+2]];if(!a||!b||!c0)continue;ctx.moveTo(ox+a[0]*scale,oy-a[1]*scale);ctx.lineTo(ox+b[0]*scale,oy-b[1]*scale);ctx.lineTo(ox+c0[0]*scale,oy-c0[1]*scale);ctx.closePath();}
    ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle="#9aa9bd";ctx.font="12px system-ui";ctx.fillText("Egyszerűsített 2D előnézet · húzással forgatható",12,h-12);
  };
  canvas.addEventListener("pointerdown",e=>{drag=true;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{if(!drag)return;ry+=(e.clientX-lastX)*.009;rx+=(e.clientY-lastY)*.009;lastX=e.clientX;lastY=e.clientY;render();});
  canvas.addEventListener("pointerup",()=>drag=false);canvas.addEventListener("pointercancel",()=>drag=false);
  canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=Math.max(.2,Math.min(8,zoom*(e.deltaY<0?1.12:.89)));render();},{passive:false});
  render();return canvas;
}
function showMesh(mesh){
  activeMesh=mesh;
  if(modelObject&&renderer){scene.remove(modelObject);modelObject.geometry.dispose();modelObject.material.dispose();modelObject=null;}
  if(!renderer){drawFallbackMesh(mesh);return;}
  try{
    const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.BufferAttribute(mesh.positions,3));geometry.setIndex(new THREE.BufferAttribute(mesh.indices,1));geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const material=new THREE.MeshStandardMaterial({color:0xcbd5e1,roughness:.48,metalness:.12,side:THREE.DoubleSide});
    modelObject=new THREE.Mesh(geometry,material);scene.add(modelObject);
    const box=geometry.boundingBox,size=new THREE.Vector3();box.getSize(size);const center=new THREE.Vector3();box.getCenter(center);modelObject.position.sub(center);
    const span=Math.max(size.x,size.y,size.z,1),distance=span*2.35;
    camera.near=Math.max(.001,span/10000);camera.far=span*100;camera.position.set(distance,-distance,distance*.78);camera.updateProjectionMatrix();controls.target.set(0,0,0);controls.minDistance=span*.05;controls.maxDistance=span*30;controls.update();
  }catch(error){if(modelObject){scene.remove(modelObject);modelObject=null;}drawFallbackMesh(mesh);setStatus("A WebGL előnézet nem indult el; egyszerűsített nézet látható. "+error.message,true);}
}
function showEmptyPreview(){if(modelObject){scene.remove(modelObject);modelObject.geometry.dispose();modelObject.material.dispose();modelObject=null;}activeMesh=null;if(renderer){preview.replaceChildren(renderer.domElement);return;}preview.replaceChildren();const empty=document.createElement("div");empty.className="iw-empty";empty.innerHTML='<div class="iw-cube">◇</div><strong>Itt jelenik meg a modelled</strong><span>Forgatás: húzás · Nagyítás: görgetés vagy kétujjas mozdulat</span>';preview.append(empty);}
function setStatus(message,error=false){$("status").textContent=message;$("status").dataset.error=String(error);}
function fmt(n){return Number(n).toLocaleString("hu-HU");}
function resetResults(){
  imported=null;repaired=null;lastChecks=[];$("diagnosticHelp").disabled=true;
  for(const id of ["fileName","fileFormat","vertexCount","triangleCount","bounds","materials"])$(id).textContent="—";
  $("formatChip").textContent="Nincs fájl";$("previewMeta").textContent="—";$("warnings").hidden=true;$("warnings").replaceChildren();
  $("diagnosticSummary").textContent="Még nem futott";
  const list=$("diagnosticList");list.replaceChildren();const li=document.createElement("li");li.className="iw-placeholder";li.textContent="Tölts be egy modellt, majd indítsd el az ellenőrzést.";list.append(li);
  $("runDiagnostics").disabled=true;$("repairMesh").disabled=true;$("repairMesh").textContent="Javítás";$("repairMesh").className="iw-button iw-repair-action";
  $("exportStl").disabled=true;const advanced=$("openExportManagerBtn");if(advanced)advanced.disabled=true;showEmptyPreview();
}
function showMetadata(result){
  const m=result.mesh;$("fileName").textContent=m.sourceName;$("fileFormat").textContent=m.format.toUpperCase();$("formatChip").textContent=m.format.toUpperCase();
  $("vertexCount").textContent=fmt(m.vertexCount);$("triangleCount").textContent=fmt(m.triangleCount);$("bounds").textContent=m.bounds.size.map(v=>v.toFixed(2)).join(" × ")+" mm";
  $("materials").textContent=m.materials.length?fmt(m.materials.length):"Nincs beágyazott anyagadat";$("previewMeta").textContent=fmt(m.triangleCount)+" háromszög";
  const warnings=[...result.warnings],host=$("warnings");host.hidden=!warnings.length;host.replaceChildren();
  if(warnings.length){const ul=document.createElement("ul");for(const w of warnings){const li=document.createElement("li");li.textContent=w;ul.append(li);}host.append(ul);}
}
function renderChecks(checks,summary){
  lastChecks=checks.slice();$("diagnosticHelp").disabled=false;
  const list=$("diagnosticList");list.replaceChildren();let pass=0,warn=0,fail=0,data=0;
  for(const item of checks){if(item.status==="pass")pass++;else if(item.status==="warn")warn++;else if(item.status==="data")data++;else fail++;
    const li=document.createElement("li");li.className=item.status;const strong=document.createElement("strong");strong.textContent=(item.status==="data"?"● ":item.status==="pass"?"✓ ":item.status==="warn"?"⚠ ":"✕ ")+item.name;
    const detail=document.createElement("span");detail.textContent=item.detail||"";li.append(strong,detail);
    if(item.status==="fail"){const help=document.createElement("button");help.type="button";help.className="iw-check-help";help.textContent="További információk";help.addEventListener("click",()=>openDiagnosticHelpCenter({title:item.name,checks:lastChecks,selected:item}));li.append(help);}
    list.append(li);}
  $("diagnosticSummary").textContent=summary||`${pass} sikeres · ${data} adat · ${warn} figyelmeztetés · ${fail} hiba`;
}
async function loadFile(file){
  if(!file||busy)return;
  resetResults();busy=true;$("modelFile").disabled=true;setStatus("Fájl beolvasása folyamatban…");
  try{
    const result=await importAny3DModel(file,{tolerant:true});imported=result;showMesh(result.mesh);showMetadata(result);
    $("runDiagnostics").disabled=false;$("repairMesh").disabled=true;setStatus((result.mesh.partial?"Részleges helyreállítás":"Sikeres import")+": "+file.name+" · indítsd el az ellenőrzést.",!!result.mesh.partial);
  }catch(error){resetResults();$("formatChip").textContent="Hibás fájl";setStatus(error.message||"A fájl beolvasása nem sikerült.",true);}
  finally{busy=false;$("modelFile").disabled=false;}
}
function runDiagnostics(){
  if(!imported||busy)return;
  repaired=null;$("repairMesh").disabled=false;$("repairMesh").textContent="Javítás";$("repairMesh").className="iw-button iw-repair-action";$("exportStl").disabled=true;
  const checks=inspectStudioMesh(imported.mesh);showMesh(imported.mesh);renderChecks(checks,"Eredeti háló ellenőrzése kész");
  setStatus("Ellenőrzés kész. A háló nem módosult; a javításhoz külön nyomd meg a Javítás gombot.");
}
async function repairMesh(){
  if(!imported||busy)return;
  busy=true;$("runDiagnostics").disabled=true;$("repairMesh").disabled=true;$("repairMesh").textContent="Javítás folyamatban…";$("repairMesh").className="iw-button iw-repair-action is-busy";$("exportStl").disabled=true;setStatus("A javítás folyamatban…");
  try{
    const before=inspectStudioMesh(imported.mesh);
    const result=repairMeshConservatively(imported.mesh),after=inspectStudioMesh(result.mesh);
    const report=buildRepairReport({sourceMesh:imported.mesh,candidateMesh:result.mesh,changes:result.changes,beforeChecks:before,afterChecks:after,format:imported.mesh.format});
    const topology=after.find(x=>x.name==="Nyitott élek");
    const nonManifold=after.find(x=>x.name==="Nem-manifold élek");
    const winding=after.find(x=>x.name==="Élirányok konzisztenciája");
    const blockers=after.filter(x=>x.status==="fail");
    const topologySkipped=after.some(x=>x.name==="Részletes topológiai vizsgálat"&&x.status==="warn");
    if(topologySkipped)blockers.push({name:"Teljes topológiai lefedettség",status:"fail",detail:"A részletes topológiai vizsgálat kimaradt; a javítás nem tekinthető teljesen visszaellenőrzöttnek."});
    if(imported.mesh.format==="3mf"&&topologySkipped)blockers.push({name:"3MF topológiai visszaellenőrzés",status:"fail",detail:"A háló mérete miatt a részletes élvizsgálat kimaradt; zártság igazolása nélkül a 3MF-letöltés nem engedélyezett."});
    if(imported.mesh.format==="3mf"&&topology&&topology.status!=="pass")blockers.push({name:topology.name,status:"fail",detail:"A 3MF háló továbbra is nyitott; "+topology.detail});
    if(nonManifold&&nonManifold.status==="fail")blockers.push(nonManifold);
    if(imported.mesh.format==="3mf"&&winding&&winding.status!=="pass")blockers.push(winding);
    const checks=[...after,
      {name:"Javítás előtti / utáni geometria",status:"data",detail:`Csúcsok: ${report.before.vertexCount.toLocaleString("hu-HU")} → ${report.after.vertexCount.toLocaleString("hu-HU")} (${report.delta.vertices>=0?"+":""}${report.delta.vertices}); háromszögek: ${report.before.triangleCount.toLocaleString("hu-HU")} → ${report.after.triangleCount.toLocaleString("hu-HU")} (${report.delta.triangles>=0?"+":""}${report.delta.triangles}).`},
      {name:"Megszűnt diagnosztikai hibák",status:report.checks.resolvedIssues.length?"pass":"data",detail:report.checks.resolvedIssues.length?report.checks.resolvedIssues.map(x=>x.name).join(", "):"Nem igazoltunk megszűnt hibát."},
      {name:"Megmaradt figyelmeztetések / hibák",status:report.checks.remainingIssues.length?"warn":"pass",detail:report.checks.remainingIssues.length?report.checks.remainingIssues.map(x=>x.name+": "+x.detail).join(" · "):"Nem maradt jelzett figyelmeztetés vagy blokkoló hiba."},
      {name:"Kihagyott vizsgálatok",status:report.checks.skippedChecks.length||!report.checks.topologyComplete?"warn":"pass",detail:report.checks.skippedChecks.length?report.checks.skippedChecks.map(x=>x.name+": "+x.detail).join(" · "):report.checks.topologyComplete?"Nem maradt kihagyott vizsgálat.":"A teljes topológiai lefedettség nem igazolt."},
      {name:"Javítási művelet",status:result.changed?"pass":"warn",detail:result.changed?`Eltávolítva: ${result.changes.removedDegenerate} degenerált, ${result.changes.removedDuplicate} duplikált háromszög; ${result.changes.removedUnusedVertices} nem használt csúcs; ${result.changes.filledLoops||0} kis síkbeli nyílás lezárva (${result.changes.filledTriangles||0} új háromszög), ${result.changes.skippedLoops||0} nyílás kihagyva.`:"A javító nem talált olyan eltávolítható hibát, amelyet kezelni tud."}];
    if(blockers.length){
      checks.push({name:"Javítás eredménye",status:"fail",detail:"A javítás nem igazolta a háló exportálhatóságát. A letöltés letiltva."});
      repaired=null;renderChecks(checks,"Javítás sikertelen");$("repairMesh").textContent="Javítás sikertelen";$("repairMesh").className="iw-button iw-repair-action is-failed";showMesh(result.mesh);
      setStatus("A javítás nem volt elegendő. A részleteket a vizsgálati listában látod; letöltés nem engedélyezett.",true);
    }else{
      repaired=result.mesh;const advanced=$("openExportManagerBtn");if(advanced)advanced.disabled=false;checks.push({name:"Javítás utáni visszaellenőrzés",status:"pass",detail:"A geometriai és él-topológiai ellenőrzés sikeres."});
      renderChecks(checks,"Javítás sikeres");showMesh(repaired);$("vertexCount").textContent=fmt(repaired.vertexCount);$("triangleCount").textContent=fmt(repaired.triangleCount);$("previewMeta").textContent=fmt(repaired.triangleCount)+" háromszög · javított nézet";
      $("repairMesh").textContent="✓ Javítva";$("repairMesh").className="iw-button iw-repair-action is-success";$("exportStl").disabled=!(imported.mesh.format==="stl"||imported.mesh.format==="3mf");setStatus("A javítás és a visszaellenőrzés sikeres. A további formátumok az Export Managerben érhetők el.");
    }
  }catch(error){
    repaired=null;renderChecks([{name:"Javítás",status:"fail",detail:error.message||String(error)}],"Javítás sikertelen");
    $("repairMesh").textContent="Javítás sikertelen";$("repairMesh").className="iw-button iw-repair-action is-failed";setStatus("Javítási hiba: "+(error.message||String(error)),true);
  }finally{busy=false;$("runDiagnostics").disabled=false;$("repairMesh").disabled=!imported;$("exportStl").disabled=!repaired||!(imported?.mesh?.format==="stl"||imported?.mesh?.format==="3mf");}
}
$("modelFile").addEventListener("change",e=>{loadFile(e.target.files?.[0]);e.target.value="";});
$("runDiagnostics").addEventListener("click",runDiagnostics);
$("repairMesh").addEventListener("click",repairMesh);
$("exportStl").addEventListener("click",async()=>{
  const mesh=repaired;if(!mesh||!imported||busy)return;
  $("exportStl").disabled=true;const sourceName=imported.mesh.sourceName||"modell",base=sourceName.replace(/\.[^.]+$/,""),extension=imported.mesh.format,filename=base+"_javított."+extension;
  try{
    if(extension==="stl"){
      const result=exportSolidModelToBinarySTL({},filename,{mesh,download:false});
      if(!result?.blob)throw new Error("Az STL exportáló nem adott vissza fájlt.");
      const url=URL.createObjectURL(result.blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
    }else if(extension==="3mf"){
      const modelData={rgbGrid:new Uint8Array(3),paletteColors:[]};
      const result=await exportSolidModelTo3MF(modelData,filename,"generic","material",{download:false,mesh});
      if(!result?.blob)throw new Error("A 3MF exportáló nem adott vissza fájlt.");
      const url=URL.createObjectURL(result.blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
    }else throw new Error("Nem támogatott exportformátum.");
    setStatus("A javított "+extension.toUpperCase()+" letöltése elindult.");
  }catch(error){setStatus("Export hiba: "+error.message,true);$("exportStl").disabled=false;}
});
const dz=$("dropZone");for(const event of ["dragenter","dragover"])dz.addEventListener(event,e=>{e.preventDefault();dz.style.borderColor="#f08a45";});
for(const event of ["dragleave","drop"])dz.addEventListener(event,e=>{e.preventDefault();dz.style.borderColor="";});
dz.addEventListener("drop",e=>loadFile(e.dataTransfer.files?.[0]));
$("diagnosticHelp").addEventListener("click",()=>openDiagnosticHelpCenter({title:"Háló importálás és javítás",checks:lastChecks,context:"3D STL Stúdió – Háló importálás és javítás"}));
resetResults();
registerThreeGltfExporters();
mountExportManagerDialog();
const importedExportUI=new ExportManagerUI({}, {genericOnly:true,getAsset:()=>{if(!repaired)throw new Error("A közös exporthoz előbb sikeresen javítsd és ellenőrizd a hálót.");return createAssetFromImportedMesh(repaired,{name:repaired.sourceName||"Importált modell"});}});
importedExportUI.bind();
initViewer();
