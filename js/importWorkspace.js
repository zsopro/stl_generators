import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { import3DModel } from "./meshImport.js";
import { inspectStudioMesh } from "./exportDiagnostics.js";
import { repairMeshConservatively } from "./meshRepair.js";
import { exportSolidModelToBinarySTL } from "./stlExporter.js";
import { exportSolidModelTo3MF } from "./threeMFExporter.js";

const $ = id => document.getElementById(id);
let imported = null, activeMesh = null, repaired = null, scene, camera, renderer, controls, modelObject = null;
const preview = $("preview");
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
  if(modelObject){scene.remove(modelObject);modelObject.geometry.dispose();modelObject.material.dispose();}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.BufferAttribute(mesh.positions,3));geometry.setIndex(new THREE.BufferAttribute(mesh.indices,1));geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const material=new THREE.MeshStandardMaterial({color:0xcbd5e1,roughness:.48,metalness:.12,side:THREE.DoubleSide});
  modelObject=new THREE.Mesh(geometry,material);scene.add(modelObject);
  const box=geometry.boundingBox,size=new THREE.Vector3();box.getSize(size);const center=new THREE.Vector3();box.getCenter(center);
  modelObject.position.sub(center);
  const span=Math.max(size.x,size.y,size.z,1),distance=span*2.35;
  camera.near=Math.max(.001,span/10000);camera.far=span*100;camera.position.set(distance,-distance,distance*.78);camera.updateProjectionMatrix();controls.target.set(0,0,0);controls.minDistance=span*.05;controls.maxDistance=span*30;controls.update();
}
function setStatus(message,error=false){$("status").textContent=message;$("status").dataset.error=String(error);}
function fmt(n){return Number(n).toLocaleString("hu-HU");}
function showMetadata(result){
  const m=result.mesh;$("fileName").textContent=m.sourceName;$("fileFormat").textContent=m.format.toUpperCase();$("formatChip").textContent=m.format.toUpperCase();
  $("vertexCount").textContent=fmt(m.vertexCount);$("triangleCount").textContent=fmt(m.triangleCount);
  $("bounds").textContent=m.bounds.size.map(v=>v.toFixed(2)).join(" × ")+" mm";$("materials").textContent=m.materials.length?fmt(m.materials.length):"Nincs beágyazott anyagadat";
  $("previewMeta").textContent=fmt(m.triangleCount)+" háromszög";
  const warnings=[...result.warnings];const host=$("warnings");host.hidden=!warnings.length;host.replaceChildren();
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
  if(!file)return;setStatus("Fájl beolvasása és ellenőrzése folyamatban…");$("runDiagnostics").disabled=true;$("exportStl").disabled=true;
  try{const result=await import3DModel(file);imported=result;repaired=null;showMesh(result.mesh);showMetadata(result);$("runDiagnostics").disabled=false;setStatus("Sikeres import: "+file.name);}
  catch(error){imported=null;activeMesh=null;setStatus(error.message||"A fájl beolvasása nem sikerült.",true);$("formatChip").textContent="Hibás fájl";}
}
function runDiagnostics(){
  if(!imported)return;const checks=inspectStudioMesh(imported.mesh);let exportMesh=imported.mesh;
  if($("repairToggle").checked){
    try{const result=repairMeshConservatively(imported.mesh);repaired=result.mesh;exportMesh=result.mesh;checks.push({name:"Biztonságos javítás",status:result.changed?"warn":"pass",detail:result.changed?`Eltávolítva: ${result.changes.removedDegenerate} degenerált, ${result.changes.removedDuplicate} duplikált háromszög és ${result.changes.removedUnusedVertices} nem használt csúcs.`:"Nem volt szükség javításra."});}
    catch(error){checks.push({name:"Biztonságos javítás",status:"fail",detail:error.message});}
  }else{repaired=null;checks.push({name:"Biztonságos javítás",status:"pass",detail:"Kikapcsolva – az importált háló változatlan marad."});}
  if(checks.some(x=>x.status==="fail")){$("exportStl").disabled=true;renderChecks(checks);return;}
  if(repaired){
    showMesh(repaired);$("vertexCount").textContent=fmt(repaired.vertexCount);$("triangleCount").textContent=fmt(repaired.triangleCount);$("previewMeta").textContent=fmt(repaired.triangleCount)+" háromszög · javított nézet";
    const after=inspectStudioMesh(repaired);
    checks.push({name:"Javítás utáni visszaellenőrzés",status:after.some(x=>x.status==="fail")?"fail":after.some(x=>x.status==="warn")?"warn":"pass",detail:"A javított háló újbóli vizsgálata:"});
    for(const item of after)checks.push({name:"Javítás után · "+item.name,status:item.status,detail:item.detail});
  }else showMesh(imported.mesh);
  renderChecks(checks);$("exportStl").disabled=checks.some(x=>x.status==="fail");
}
$("modelFile").addEventListener("change",e=>loadFile(e.target.files?.[0]));
$("runDiagnostics").addEventListener("click",runDiagnostics);
$("repairToggle").addEventListener("change",()=>{if(imported)runDiagnostics();});
$("exportStl").addEventListener("click",async()=>{
  const mesh=repaired||imported?.mesh;if(!mesh)return;
  const sourceName=imported.mesh.sourceName||"modell";
  const base=sourceName.replace(/\.[^.]+$/,"");
  const extension=imported.mesh.format;
  const suffix=repaired?"_javított":"_ellenőrzött";
  const filename=base+suffix+"."+extension;
  try{
    if(extension==="stl"){
      const result=exportSolidModelToBinarySTL({},filename,{mesh,download:false});
      if(result?.blob){const url=URL.createObjectURL(result.blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);setStatus("Az ellenőrzött STL letöltése elindult.");}
    }else if(extension==="3mf"){
      const modelData={rgbGrid:new Uint8Array(3),paletteColors:[]};
      const result=await exportSolidModelTo3MF(modelData,filename,"generic","material",{download:false,mesh});
      if(result?.blob){const url=URL.createObjectURL(result.blob),a=document.createElement("a");a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);setStatus("A javított 3MF letöltése elindult.");}
    }else throw new Error("Nem támogatott exportformátum.");
  }catch(error){setStatus("Export hiba: "+error.message,true);}
});
const dz=$("dropZone");for(const event of ["dragenter","dragover"])dz.addEventListener(event,e=>{e.preventDefault();dz.style.borderColor="#f08a45";});
for(const event of ["dragleave","drop"])dz.addEventListener(event,e=>{e.preventDefault();dz.style.borderColor="";});
dz.addEventListener("drop",e=>loadFile(e.dataTransfer.files?.[0]));
initViewer();
