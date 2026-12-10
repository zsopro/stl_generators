import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { import3DModel } from "./meshImport.js";
import { inspectStudioMesh } from "./exportDiagnostics.js";
import { repairMeshConservatively } from "./meshRepair.js";
import { exportSolidModelToBinarySTL } from "./stlExporter.js";
import { exportSolidModelTo3MF } from "./threeMFExporter.js";

const $ = id => document.getElementById(id);
let imported=null, activeMesh=null, repaired=null, scene, camera, renderer, controls, modelObject=null, busy=false;
const preview=$("preview");
function initViewer(){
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
}
function showMesh(mesh){
  activeMesh=mesh;
  if(modelObject){scene.remove(modelObject);modelObject.geometry.dispose();modelObject.material.dispose();modelObject=null;}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.BufferAttribute(mesh.positions,3));geometry.setIndex(new THREE.BufferAttribute(mesh.indices,1));geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const material=new THREE.MeshStandardMaterial({color:0xcbd5e1,roughness:.48,metalness:.12,side:THREE.DoubleSide});
  modelObject=new THREE.Mesh(geometry,material);scene.add(modelObject);
  const box=geometry.boundingBox,size=new THREE.Vector3();box.getSize(size);const center=new THREE.Vector3();box.getCenter(center);modelObject.position.sub(center);
  const span=Math.max(size.x,size.y,size.z,1),distance=span*2.35;
  camera.near=Math.max(.001,span/10000);camera.far=span*100;camera.position.set(distance,-distance,distance*.78);camera.updateProjectionMatrix();controls.target.set(0,0,0);controls.minDistance=span*.05;controls.maxDistance=span*30;controls.update();
}
function showEmptyPreview(){if(modelObject){scene.remove(modelObject);modelObject.geometry.dispose();modelObject.material.dispose();modelObject=null;}activeMesh=null;if(renderer){preview.replaceChildren(renderer.domElement);return;}preview.replaceChildren();const empty=document.createElement("div");empty.className="iw-empty";empty.innerHTML='<div class="iw-cube">◇</div><strong>Itt jelenik meg a modelled</strong><span>Forgatás: húzás · Nagyítás: görgetés vagy kétujjas mozdulat</span>';preview.append(empty);}
function setStatus(message,error=false){$("status").textContent=message;$("status").dataset.error=String(error);}
function fmt(n){return Number(n).toLocaleString("hu-HU");}
function resetResults(){
  imported=null;repaired=null;
  for(const id of ["fileName","fileFormat","vertexCount","triangleCount","bounds","materials"])$(id).textContent="—";
  $("formatChip").textContent="Nincs fájl";$("previewMeta").textContent="—";$("warnings").hidden=true;$("warnings").replaceChildren();
  $("diagnosticSummary").textContent="Még nem futott";
  const list=$("diagnosticList");list.replaceChildren();const li=document.createElement("li");li.className="iw-placeholder";li.textContent="Tölts be egy modellt, majd indítsd el az ellenőrzést.";list.append(li);
  $("runDiagnostics").disabled=true;$("repairMesh").disabled=true;$("repairMesh").textContent="Javítás";$("repairMesh").className="iw-button iw-repair-action";
  $("exportStl").disabled=true;showEmptyPreview();
}
function showMetadata(result){
  const m=result.mesh;$("fileName").textContent=m.sourceName;$("fileFormat").textContent=m.format.toUpperCase();$("formatChip").textContent=m.format.toUpperCase();
  $("vertexCount").textContent=fmt(m.vertexCount);$("triangleCount").textContent=fmt(m.triangleCount);$("bounds").textContent=m.bounds.size.map(v=>v.toFixed(2)).join(" × ")+" mm";
  $("materials").textContent=m.materials.length?fmt(m.materials.length):"Nincs beágyazott anyagadat";$("previewMeta").textContent=fmt(m.triangleCount)+" háromszög";
  const warnings=[...result.warnings],host=$("warnings");host.hidden=!warnings.length;host.replaceChildren();
  if(warnings.length){const ul=document.createElement("ul");for(const w of warnings){const li=document.createElement("li");li.textContent=w;ul.append(li);}host.append(ul);}
}
function renderChecks(checks,summary){
  const list=$("diagnosticList");list.replaceChildren();let pass=0,warn=0,fail=0;
  for(const item of checks){if(item.status==="pass")pass++;else if(item.status==="warn")warn++;else fail++;
    const li=document.createElement("li");li.className=item.status;const strong=document.createElement("strong");strong.textContent=(item.status==="pass"?"✓ ":item.status==="warn"?"⚠ ":"✕ ")+item.name;
    const detail=document.createElement("span");detail.textContent=item.detail||"";li.append(strong,detail);list.append(li);}
  $("diagnosticSummary").textContent=summary||`${pass} rendben · ${warn} figyelmeztetés · ${fail} hiba`;
}
async function loadFile(file){
  if(!file||busy)return;
  resetResults();busy=true;$("modelFile").disabled=true;setStatus("Fájl beolvasása folyamatban…");
  try{
    const result=await import3DModel(file);imported=result;showMesh(result.mesh);showMetadata(result);
    $("runDiagnostics").disabled=false;$("repairMesh").disabled=true;setStatus("Sikeres import: "+file.name+" · indítsd el az ellenőrzést.");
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
    const result=repairMeshConservatively(imported.mesh),after=inspectStudioMesh(result.mesh);
    const topology=after.find(x=>x.name==="Élzártság és iránykonzisztencia");
    const blockers=after.filter(x=>x.status==="fail");
    if(topology&&topology.status!=="pass")blockers.push({name:topology.name,status:"fail",detail:"A háló továbbra sem zárt és/vagy nem konzisztens élirányú; 3MF-ként nem tölthető le biztonságosan. "+topology.detail});
    const checks=[...after,{name:"Javítási művelet",status:result.changed?"pass":"warn",detail:result.changed?`Eltávolítva: ${result.changes.removedDegenerate} degenerált, ${result.changes.removedDuplicate} duplikált háromszög; ${result.changes.removedUnusedVertices} nem használt csúcs.`:"A javító nem talált olyan eltávolítható hibát, amelyet kezelni tud."}];
    if(blockers.length){
      checks.push({name:"Javítás eredménye",status:"fail",detail:"A javítás nem igazolta a háló exportálhatóságát. A letöltés letiltva."});
      repaired=null;renderChecks(checks,"Javítás sikertelen");$("repairMesh").textContent="Javítás sikertelen";$("repairMesh").className="iw-button iw-repair-action is-failed";showMesh(result.mesh);
      setStatus("A javítás nem volt elegendő. A részleteket a vizsgálati listában látod; letöltés nem engedélyezett.",true);
    }else{
      repaired=result.mesh;checks.push({name:"Javítás utáni visszaellenőrzés",status:"pass",detail:"A geometriai és él-topológiai ellenőrzés sikeres."});
      renderChecks(checks,"Javítás sikeres");showMesh(repaired);$("vertexCount").textContent=fmt(repaired.vertexCount);$("triangleCount").textContent=fmt(repaired.triangleCount);$("previewMeta").textContent=fmt(repaired.triangleCount)+" háromszög · javított nézet";
      $("repairMesh").textContent="✓ Javítva";$("repairMesh").className="iw-button iw-repair-action is-success";$("exportStl").disabled=false;setStatus("A javítás és a visszaellenőrzés sikeres. A letöltés engedélyezve.");
    }
  }catch(error){
    repaired=null;renderChecks([{name:"Javítás",status:"fail",detail:error.message||String(error)}],"Javítás sikertelen");
    $("repairMesh").textContent="Javítás sikertelen";$("repairMesh").className="iw-button iw-repair-action is-failed";setStatus("Javítási hiba: "+(error.message||String(error)),true);
  }finally{busy=false;$("runDiagnostics").disabled=false;$("repairMesh").disabled=!imported;$("exportStl").disabled=!repaired;}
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
resetResults();initViewer();
