import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { importMeshInWorker } from "./meshImportWorkerClient.js";
import { createAssetFromImportedMesh } from "./genericAssetAdapters.js";
import { optimizeGenericAsset, decimateGenericAsset } from "./meshOptimization.js";
import { generateMeshLods } from "./meshLodGenerator.js";
import { ExportManagerUI, mountExportManagerDialog } from "./exportManagerUI.js";
import { registerThreeGltfExporters } from "./threeGltfAdapter.js";
import { captureMeshImpostorAtlas } from "./meshImpostorBaker.js";
import { estimateMeshWorkingSet, formatWorkingSetBytes, benchmarkMeshAsset } from "./meshWorkingSetBenchmark.js";

const $=id=>document.getElementById(id);
let renderer,scene,camera,controls,modelRoot=null,sourceAsset=null,optimizedAsset=null,importedMesh=null,busy=false,lodLevels=[],optimizationController=null,importController=null,currentModelBounds=null,activeLodId=null,autoLod=false,runtimeLod=null,runtimeLodPixelThresholds=null,runtimeLodRadius=0,runtimeImpostor=null,runtimeImpostorLevelIndex=-1,deviceBenchmarkController=null;
const viewport=$("optimizerViewport");

function setStatus(message,error=false){const node=$("optimizerStatus");node.textContent=message;node.style.color=error?"#ff9292":"#aab8ca";}
function disposeObject(root){root?.traverse?.(object=>{object.geometry?.dispose?.();if(object===runtimeImpostor?.sprite)return;if(Array.isArray(object.material))object.material.forEach(m=>m.dispose?.());else object.material?.dispose?.();});}
function initViewer(){
  scene=new THREE.Scene();scene.background=new THREE.Color(0x0a111d);
  camera=new THREE.PerspectiveCamera(42,1,.01,1e7);camera.position.set(100,-130,100);
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));viewport.replaceChildren(renderer.domElement);
  controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.addEventListener("change",()=>{selectAutomaticLod();runtimeLod?.update(camera);updateRuntimeImpostorFrame();});
  scene.add(new THREE.HemisphereLight(0xffffff,0x26354a,2));
  const key=new THREE.DirectionalLight(0xffffff,2.1);key.position.set(80,-100,130);scene.add(key);
  const grid=new THREE.GridHelper(200,20,0x40516a,0x26364b);grid.rotation.x=0;scene.add(grid);
  const resize=()=>{const w=Math.max(1,viewport.clientWidth),h=Math.max(1,viewport.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);updateRuntimeLodDistances();};
  new ResizeObserver(resize).observe(viewport);resize();
  const animate=()=>{requestAnimationFrame(animate);controls.update();if(autoLod)selectAutomaticLod();runtimeLod?.update(camera);updateRuntimeImpostorFrame();renderer.render(scene,camera);};animate();
}
function buildAssetGroup(asset){
  const root=new THREE.Group();
  for(const mesh of asset.meshes){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(mesh.positions,3));
    geometry.setIndex(Array.from(mesh.indices));
    if(mesh.normals)geometry.setAttribute("normal",new THREE.Float32BufferAttribute(mesh.normals,3));else geometry.computeVertexNormals();
    if(mesh.uvs)geometry.setAttribute("uv",new THREE.Float32BufferAttribute(mesh.uvs,2));
    let vertexColors=false;
    if(mesh.vertexColors){
      const count=mesh.positions.length/3,width=mesh.vertexColors.length/count,rgb=new Uint8Array(count*3);
      for(let i=0;i<count;i++){rgb[i*3]=mesh.vertexColors[i*width];rgb[i*3+1]=mesh.vertexColors[i*width+1];rgb[i*3+2]=mesh.vertexColors[i*width+2];}
      geometry.setAttribute("color",new THREE.Uint8BufferAttribute(rgb,3,true));vertexColors=true;
    }
    const sourceMaterials=mesh.materials?.length?mesh.materials:[{name:"Default",color:"#B8C5D6"}];
    const materials=sourceMaterials.map(item=>new THREE.MeshStandardMaterial({
      color:item.color||"#B8C5D6",vertexColors,roughness:Number.isFinite(item.roughnessFactor)?item.roughnessFactor:.72,
      metalness:Number.isFinite(item.metallicFactor)?item.metallicFactor:.05,side:THREE.DoubleSide
    }));
    if(mesh.triangleMaterials?.length===mesh.indices.length/3){
      let active=Number(mesh.triangleMaterials[0]),groupStart=0;
      for(let triangle=1;triangle<=mesh.triangleMaterials.length;triangle++){
        const next=triangle<mesh.triangleMaterials.length?Number(mesh.triangleMaterials[triangle]):-1;
        if(next!==active){
          geometry.addGroup(groupStart*3,(triangle-groupStart)*3,Number.isInteger(active)&&active>=0&&active<materials.length?active:0);
          groupStart=triangle;active=next;
        }
      }
    }else geometry.addGroup(0,mesh.indices.length,0);
    const object=new THREE.Mesh(geometry,materials.length===1?materials[0]:materials);
    object.name=mesh.name||mesh.id||"Mesh";object.userData.assetMeshId=mesh.id;
    root.add(object);
  }
  return root;
}
function fitModelCamera(bounds){
  const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3()),span=Math.max(size.x,size.y,size.z,1);
  camera.position.set(span*1.6,-span*2.0,span*1.45);controls.target.copy(center);
  camera.near=Math.max(.001,span/10000);camera.far=span*100;camera.updateProjectionMatrix();controls.update();
}
function renderAsset(asset,{fitCamera=true}={}){
  disposeObject(modelRoot);if(modelRoot)scene.remove(modelRoot);
  runtimeLod=null;runtimeLodPixelThresholds=null;runtimeLodRadius=0;runtimeImpostorLevelIndex=-1;viewport.dataset.runtimeLod="false";viewport.dataset.runtimeImpostor="false";
  modelRoot=buildAssetGroup(asset);scene.add(modelRoot);
  const box=new THREE.Box3().setFromObject(modelRoot),center=box.getCenter(new THREE.Vector3());
  modelRoot.position.sub(center);
  const centeredBox=new THREE.Box3().setFromObject(modelRoot);
  if(fitCamera)fitModelCamera(centeredBox);
  currentModelBounds=centeredBox.getBoundingSphere(new THREE.Sphere());
}
function updateRuntimeLodDistances(){
  if(!runtimeLod||!camera.isPerspectiveCamera)return;
  const height=Math.max(1,viewport.clientHeight),tan=Math.tan(camera.fov*Math.PI/360);
  for(let i=0;i<runtimeLodPixelThresholds.length;i++){
    runtimeLod.levels[i+1].distance=runtimeLodRadius*height/(2*Math.max(tan,1e-6)*runtimeLodPixelThresholds[i]);
  }
  if(runtimeImpostor&&runtimeImpostorLevelIndex>=0){
    runtimeLod.levels[runtimeImpostorLevelIndex].distance=runtimeLodRadius*height/(2*Math.max(tan,1e-6)*runtimeImpostor.pixelThreshold);
  }
}
function renderRuntimeLods(source,levels=[],{fitCamera=true}={}){
  if(!source?.meshes?.length||!Array.isArray(levels))throw new TypeError("Runtime LOD rendering requires a source asset and level array.");
  const sourceIds=new Set(source.meshes.map(mesh=>mesh.id));
  for(const level of levels)for(const mesh of level.asset.meshes)if(!sourceIds.has(mesh.id))throw new Error("LOD mesh id does not match source asset: "+mesh.id);
  disposeObject(modelRoot);if(modelRoot)scene.remove(modelRoot);
  const sourceGroup=buildAssetGroup(source),sourceBounds=new THREE.Box3().setFromObject(sourceGroup);
  const center=sourceBounds.getCenter(new THREE.Vector3()),radius=Math.max(sourceBounds.getBoundingSphere(new THREE.Sphere()).radius,1e-6);
  sourceGroup.position.sub(center);
  const lod=new THREE.LOD();lod.name="optimizer-runtime-screen-space-lod";lod.addLevel(sourceGroup,0);
  for(let index=0;index<levels.length;index++){
    const group=buildAssetGroup(levels[index].asset);
    group.position.copy(sourceGroup.position);group.name=levels[index].id;
    lod.addLevel(group,1+index);
  }
  modelRoot=lod;runtimeLod=lod;runtimeLodRadius=radius;viewport.dataset.runtimeLod="true";
  runtimeLodPixelThresholds=levels.map((_,index)=>Math.max(48,265-index*65));
  runtimeImpostorLevelIndex=-1;
  if(runtimeImpostor?.sprite){
    runtimeImpostor.sprite.removeFromParent();runtimeImpostor.sprite.position.set(0,0,0);
    runtimeImpostor.sprite.scale.set(radius*2.24,radius*2.24,1);
    const height=Math.max(1,viewport.clientHeight),tan=Math.tan(camera.fov*Math.PI/360);
    lod.addLevel(runtimeImpostor.sprite,radius*height/(2*Math.max(tan,1e-6)*runtimeImpostor.pixelThreshold));
    runtimeImpostorLevelIndex=lod.levels.length-1;viewport.dataset.runtimeImpostor="true";
  }else viewport.dataset.runtimeImpostor="false";
  scene.add(modelRoot);
  const centeredBounds=new THREE.Box3().setFromObject(modelRoot);
  currentModelBounds=new THREE.Sphere(new THREE.Vector3(0,0,0),radius);
  if(fitCamera)fitModelCamera(centeredBounds);
  updateRuntimeLodDistances();runtimeLod.update(camera);updateRuntimeImpostorFrame();
}
function updateRuntimeImpostorFrame(){
  if(!runtimeImpostor||!camera||!controls)return;
  const view=camera.position.clone().sub(controls.target).normalize();let selected=0,best=-Infinity;
  for(const item of runtimeImpostor.directions){const score=view.x*item.direction[0]+view.y*item.direction[1]+view.z*item.direction[2];if(score>best){best=score;selected=item.index;}}
  if(selected===runtimeImpostor.activeFrame)return;
  runtimeImpostor.activeFrame=selected;
  const column=selected%runtimeImpostor.columns,row=Math.floor(selected/runtimeImpostor.columns);
  const xOffset=(column*runtimeImpostor.frameWidth+1)/runtimeImpostor.width;
  const yOffset=runtimeImpostor.bitmap?(row*runtimeImpostor.frameHeight+1)/runtimeImpostor.height:1-((row+1)*runtimeImpostor.frameHeight-1)/runtimeImpostor.height;
  runtimeImpostor.texture.offset.set(xOffset,yOffset);
}
async function createImpostorTexture(blob){
  let image=null,bitmap=null;
  if(typeof globalThis.createImageBitmap==="function"){try{bitmap=await globalThis.createImageBitmap(blob);image=bitmap;}catch(_){}}
  if(!image){const url=URL.createObjectURL(blob);try{image=await new Promise((resolve,reject)=>{const element=new Image();element.onload=()=>resolve(element);element.onerror=()=>reject(new Error("Impostor atlas image could not be decoded."));element.src=url;});}finally{URL.revokeObjectURL(url);}}
  const texture=new THREE.Texture(image);texture.flipY=!bitmap;texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=THREE.ClampToEdgeWrapping;texture.wrapT=THREE.ClampToEdgeWrapping;
  texture.needsUpdate=true;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
  return {texture,bitmap};
}
function selectAutomaticLod(){
 if(!autoLod||!lodLevels.length||!currentModelBounds)return;
 const distance=Math.max(camera.position.distanceTo(controls.target),1e-6);
 const fov=camera.fov*Math.PI/180;
 const projectedRadius=(currentModelBounds.radius/(2*distance*Math.tan(fov/2)))*viewport.clientHeight;
 let selectedAsset=sourceAsset,selectedId="source",selectedReport=null;
 for(let index=0;index<lodLevels.length;index++){
   const threshold=Math.max(48,265-index*65);
   if(projectedRadius<=threshold){
     const level=lodLevels[index];selectedAsset=level.asset;selectedId=level.id;selectedReport=level.report;
   }
 }
 updateRuntimeLodDistances();runtimeLod?.update(camera);
 if(selectedId!==activeLodId){
   activeLodId=selectedId;optimizedAsset=selectedAsset;
   updateCounts(optimizedAsset,selectedId==="source"?"Automatikus LOD: eredeti":"Automatikus LOD: "+selectedId);
   if(selectedReport)renderReport(selectedReport);
 }
}
function optimizeInWorker(asset,action="cleanup",options={}, {signal,onProgress=()=>{}}={}){
 if(typeof Worker==="undefined"){
  if(signal?.aborted)return Promise.reject(new DOMException("A feldolgozás megszakítva.","AbortError"));
  onProgress({progress:0,stage:"started",message:"Főszálas tartalékfeldolgozás."});
  const result=action==="decimate"?decimateGenericAsset(asset,options):action==="generate-lods"?generateMeshLods(asset,options):optimizeGenericAsset(asset,options);
  onProgress({progress:100,stage:"completed",message:"A feldolgozás befejeződött."});
  return Promise.resolve(result);
 }
 return new Promise((resolve,reject)=>{
  const worker=new Worker(new URL("./meshOptimizationWorker.js",import.meta.url),{type:"module"});
  const requestId=globalThis.crypto?.randomUUID?.()||String(Date.now())+"-"+Math.random();
  let settled=false;
  const finish=()=>{worker.terminate();signal?.removeEventListener("abort",abort);};
  const fail=(error)=>{if(settled)return;settled=true;finish();reject(error);};
  const abort=()=>fail(new DOMException("A háttérfeldolgozás felhasználói kérésre megszakadt.","AbortError"));
  if(signal?.aborted){abort();return;}
  signal?.addEventListener("abort",abort,{once:true});
  worker.addEventListener("message",event=>{
   const message=event.data||{};
   if(message.requestId!==requestId)return;
   if(message.type==="progress"){onProgress(message);return;}
   if(message.type!=="result")return;
   if(settled)return;settled=true;finish();
   if(message.ok)resolve(message.result);
   else reject(new Error(message.error?.message||"A háttérfeldolgozás nem sikerült."));
  });
  worker.addEventListener("error",event=>fail(new Error(event.message||"A háttérfeldolgozó hibát jelzett.")),{once:true});
  worker.postMessage({requestId,asset,action,options});
 });
}
function updateCounts(asset,state){
  const vertices=asset.meshes.reduce((sum,m)=>sum+m.positions.length/3,0),triangles=asset.meshes.reduce((sum,m)=>sum+m.indices.length/3,0);
  $("vertexCount").textContent=vertices.toLocaleString("hu-HU");$("triangleCount").textContent=triangles.toLocaleString("hu-HU");
  $("modelFormat").textContent=importedMesh?.format?.toUpperCase()||"–";$("optimizationState").textContent=state;
}
function renderWorkingSetEstimate(){
 if(!sourceAsset)return null;
 const estimate=estimateMeshWorkingSet(sourceAsset,{lodAssets:lodLevels.map(level=>level.asset),rendererCopies:1,temporaryCopies:1});
 const host=$("optimizerReport");
 const heading=document.createElement("h4");heading.textContent="Becsült memóriaigény";heading.className="optimizer-note";
 const note=document.createElement("p");note.className="optimizer-note";note.textContent="Determinista pufferbecslés; nem eszköz által mért RAM/VRAM.";
 const rows=[
  ["Forrás CPU pufferek",estimate.sourceCpuBytes],
  ["LOD CPU pufferek",estimate.lodCpuBytes],
  ["GPU feltöltési becslés",estimate.gpuUploadBytes],
  ["Ideiglenes másolatok",estimate.temporaryCpuBytes],
  ["Becsült csúcsterhelés",estimate.estimatedPeakBytes]
 ];
 const panel=document.createElement("section");panel.className="optimizer-report";
 for(const [label,bytes] of rows){const box=document.createElement("div"),small=document.createElement("small"),strong=document.createElement("strong");small.textContent=label;strong.textContent=formatWorkingSetBytes(bytes);box.append(small,strong);panel.append(box);}
 host.append(heading,note,panel);
 return estimate;
}
function renderReport(report){
  const values=[
    ["Csúcsok összevonva",report.weldedVertices],["Degenerált lapok törölve",report.removedDegenerateFaces],
    ["Duplikált lapok törölve",report.removedDuplicateFaces],["Nem használt csúcsok",report.removedUnusedVertices],
    ["Csúcsok · előtte / utána",report.beforeVertices.toLocaleString("hu-HU")+" / "+report.afterVertices.toLocaleString("hu-HU")],
    ["Háromszögek · előtte / utána",report.beforeTriangles.toLocaleString("hu-HU")+" / "+report.afterTriangles.toLocaleString("hu-HU")],
    ["Megmaradt mesh-ek",report.meshCount??"–"],["Változás","Attribútumkímélő tisztítás"]
  ];
  const host=$("optimizerReport");host.replaceChildren(...values.map(([label,value])=>{const box=document.createElement("div"),small=document.createElement("small"),strong=document.createElement("strong");small.textContent=label;strong.textContent=String(value);box.append(small,strong);return box;}));
}
async function loadFile(file){
  if(busy)return;deviceBenchmarkController?.abort();busy=true;runtimeImpostor?.texture?.dispose?.();runtimeImpostor?.bitmap?.close?.();runtimeImpostor?.sprite?.material?.dispose?.();runtimeImpostor=null;runtimeImpostorLevelIndex=-1;viewport.dataset.runtimeImpostor="false";importController=new AbortController();$("cancelImportButton").disabled=false;$("optimizerProgressWrap").hidden=false;$("optimizerProgress").value=0;$("optimizerProgressLabel").textContent="Fájl ellenőrzése";$("optimizeButton").disabled=true;$("openExportManagerBtn").disabled=true;optimizedAsset=null;sourceAsset=null;lodLevels=[];autoLod=false;activeLodId=null;$("deviceBenchmarkButton").disabled=true;$("lodLevelSelect").hidden=true;$("lodLevelSelect").disabled=true;$("lodLevelSelect").replaceChildren(new Option("Válassz LOD-szintet",""));
  setStatus("Háttérszálas fájlbetöltés és formátumvizsgálat…");
  try{
    const imported=await importMeshInWorker(file,{}, {signal:importController.signal,onProgress:message=>{$("optimizerProgress").value=message.progress??0;$("optimizerProgressLabel").textContent=[message.stage,message.detail].filter(Boolean).join(" · ");setStatus((message.stage||"Importálás")+" · "+(message.progress??0)+"%");}});importedMesh=imported.mesh;
    sourceAsset=createAssetFromImportedMesh(importedMesh,{id:"optimizer-source",name:file.name});
    renderAsset(sourceAsset);updateCounts(sourceAsset,"Betöltve");$("optimizerReport").replaceChildren();renderWorkingSetEstimate();
    const notes=imported.warnings?.length?" Figyelmeztetés: "+imported.warnings.join(" "):"";
    setStatus("Sikeres import: "+file.name+"."+notes);
    $("optimizeButton").disabled=false;$("decimateButton").disabled=false;$("lodButton").disabled=false;$("deviceBenchmarkButton").disabled=false;
  }catch(error){setStatus(error.name==="AbortError"?"Az importálás megszakítva.":"Import hiba: "+(error.message||String(error)),error.name!=="AbortError");$("vertexCount").textContent="–";$("triangleCount").textContent="–";$("modelFormat").textContent="–";$("deviceBenchmarkButton").disabled=true;}
  finally{busy=false;importController=null;$("cancelImportButton").disabled=true;$("optimizerProgressWrap").hidden=true;}
}
async function optimize(action="cleanup"){
  if(!sourceAsset||busy)return;
  busy=true;$("cancelOptimizationButton").disabled=false;
  for(const id of ["optimizeButton","decimateButton","lodButton","openExportManagerBtn"])$(id).disabled=true;
  setStatus(action==="decimate"?"Háttérszál: korlátozott geometriai decimálás…":action==="generate-lods"?"Háttérszál: három LOD-szint generálása…":"Háttérszál: attribútumkímélő hálótisztítás…");
  try{
    optimizationController=new AbortController();
    await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
    const options=action==="decimate"?{targetRatio:.5,maxErrorMm:.05}:action==="generate-lods"?{levels:[{id:"lod1",targetRatio:.75,maxErrorMm:.025},{id:"lod2",targetRatio:.5,maxErrorMm:.05},{id:"lod3",targetRatio:.25,maxErrorMm:.1}]}:{};
    const result=await optimizeInWorker(sourceAsset,action,options,{signal:optimizationController.signal,onProgress:message=>setStatus(message.message||"Háttérfeldolgozás: "+message.progress+"%")});
    if(action==="generate-lods"){
      lodLevels=result.levels;
      const selector=$("lodLevelSelect");selector.replaceChildren(...lodLevels.map(level=>{const option=document.createElement("option");option.value=level.id;option.textContent=level.id+" · "+level.report.afterTriangles.toLocaleString("hu-HU")+" háromszög";return option;}),new Option("Automatikus (képernyőméret alapján)","auto"));
      selector.hidden=false;selector.disabled=false;selector.value="auto";autoLod=true;activeLodId=null;
      optimizedAsset=sourceAsset;activeLodId=null;
      renderRuntimeLods(sourceAsset,lodLevels);updateCounts(optimizedAsset,"Runtime LOD generálva");selectAutomaticLod();renderReport(lodLevels[0].report);renderWorkingSetEstimate();
      setStatus("LOD szintek elkészültek. Válaszd ki, melyik szintet szeretnéd előnézetben megjeleníteni és exportálni: "+lodLevels.map(x=>x.id+" "+x.report.afterTriangles+"/"+x.report.beforeTriangles+" háromszög").join("; "));
    }else{
      lodLevels=[];$("lodLevelSelect").hidden=true;$("lodLevelSelect").disabled=true;$("lodLevelSelect").value="";
      optimizedAsset=result.asset;renderAsset(optimizedAsset);
      updateCounts(optimizedAsset,result.changed?"Optimalizálva":"Nincs módosítás");renderReport(result.report);renderWorkingSetEstimate();
      setStatus(action==="decimate"?"Decimálás kész. A jelentés mutatja a tényleges csökkentést és mért csúcselmozdulást.":"Hálótisztítás kész. Az eredeti modell változatlan maradt.");
    }
    $("openExportManagerBtn").disabled=false;$("impostorButton").disabled=false;
  }catch(error){setStatus(error.name==="AbortError"?"Az optimalizálás megszakítva.":"Optimalizálási hiba: "+(error.message||String(error)),error.name!=="AbortError");}
  finally{
    busy=false;optimizationController=null;$("cancelOptimizationButton").disabled=true;
    $("optimizeButton").disabled=!sourceAsset;$("decimateButton").disabled=!sourceAsset;$("lodButton").disabled=!sourceAsset;
  }
}
$("optimizerFile").addEventListener("change",event=>{const file=event.target.files?.[0];event.target.value="";if(file){$("impostorButton").disabled=true;void Promise.resolve(loadFile(file)).then(()=>{$("impostorButton").disabled=!sourceAsset;});}});
$("optimizeButton").addEventListener("click",()=>void optimize("cleanup"));
$("decimateButton").addEventListener("click",()=>void optimize("decimate"));
$("lodButton").addEventListener("click",()=>void optimize("generate-lods"));
$("cancelOptimizationButton").addEventListener("click",()=>optimizationController?.abort());
$("cancelImportButton").addEventListener("click",()=>importController?.abort());

registerThreeGltfExporters();mountExportManagerDialog();
const exportUI=new ExportManagerUI({}, {genericOnly:true,getAsset:()=>{if(!optimizedAsset)throw new Error("Először futtasd az optimalizálást.");return optimizedAsset;}});
exportUI.bind();
initViewer();

$("lodLevelSelect").addEventListener("change",()=>{
 const value=$("lodLevelSelect").value;
 if(value==="auto"){autoLod=true;if(!runtimeLod)renderRuntimeLods(sourceAsset,lodLevels,{fitCamera:false});activeLodId=null;selectAutomaticLod();return;}
 autoLod=false;const level=lodLevels.find(item=>item.id===value);if(!level)return;
 activeLodId=level.id;optimizedAsset=level.asset;renderAsset(optimizedAsset,{fitCamera:false});updateCounts(optimizedAsset,"Kézi LOD: "+level.id);renderReport(level.report);setStatus("Kiválasztott LOD: "+level.id+" · "+level.report.afterTriangles.toLocaleString("hu-HU")+" háromszög. Ez a szint kerül exportálásra.");
});

$("impostorButton").addEventListener("click",async()=>{
 if(!modelRoot||busy)return;
 const button=$("impostorButton");button.disabled=true;setStatus("Többnézetes impostor sprite-atlasz renderelése…");
 try{
  const captureRoot=buildAssetGroup(sourceAsset||optimizedAsset);
  let result;
  try{result=await captureMeshImpostorAtlas(renderer,captureRoot,{resolution:256,views:8,columns:4,backgroundAlpha:0});}
  finally{disposeObject(captureRoot);}
  const url=URL.createObjectURL(result.blob),anchor=document.createElement("a");anchor.href=url;anchor.download="mesh-impostor-atlas.png";anchor.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  const loaded=await createImpostorTexture(result.blob);runtimeImpostor?.texture?.dispose?.();runtimeImpostor?.bitmap?.close?.();
  loaded.texture.repeat.set((result.frameWidth-2)/result.width,(result.frameHeight-2)/result.height);
  runtimeImpostor={...loaded,width:result.width,height:result.height,frameWidth:result.frameWidth,frameHeight:result.frameHeight,sprite:new THREE.Sprite(new THREE.SpriteMaterial({map:loaded.texture,transparent:true,alphaTest:.015,depthWrite:false})),directions:result.directions,columns:result.columns,rows:result.rows,pixelThreshold:24,activeFrame:-1};
  runtimeImpostor.sprite.name="optimizer-runtime-impostor";
  if(sourceAsset)renderRuntimeLods(sourceAsset,lodLevels,{fitCamera:false});updateRuntimeImpostorFrame();
  const report=document.createElement("pre");report.className="optimizer-report";report.textContent=JSON.stringify({...result.report,runtimeBillboard:!!runtimeLod,selection:"nearest captured view by camera direction"},null,2);$("optimizerReport").append(report);
  setStatus("Impostor atlas elkészült és runtime billboard bekapcsolva: "+result.views+" nézet, "+result.width+"×"+result.height+" PNG. A kamera irányához legközelebbi nézet automatikusan vált.");
 }catch(error){setStatus("Impostor atlas hiba: "+(error.message||String(error)),true);}
 finally{button.disabled=!sourceAsset;}
});

$("deviceBenchmarkButton").addEventListener("click",async()=>{
 if(!sourceAsset||busy||deviceBenchmarkController)return;
 const button=$("deviceBenchmarkButton");button.disabled=true;$("cancelDeviceBenchmarkButton").disabled=false;busy=true;
 for(const id of ["optimizeButton","decimateButton","lodButton","impostorButton","openExportManagerBtn"])$(id).disabled=true;
 deviceBenchmarkController=new AbortController();$("optimizerProgressWrap").hidden=false;$("optimizerProgress").value=0;$("optimizerProgressLabel").textContent="Eszközteszt előkészítése";setStatus("Valós eszközteszt: CPU mesh-pufferek mérése, megszakítható részletekben…");
 try{
  const result=await benchmarkMeshAsset(sourceAsset,{iterations:2,signal:deviceBenchmarkController.signal,rendererRef:renderer,onProgress:item=>{$("optimizerProgress").value=Math.round(item.progress*100);$("optimizerProgressLabel").textContent="Eszközteszt "+Math.round(item.progress*100)+"% · "+item.scannedVertices.toLocaleString("hu-HU")+" csúcs";}});
  const host=$("optimizerReport"),panel=document.createElement("section");panel.className="optimizer-report";
  const values=[["Mérési idő",result.elapsedMs.toFixed(1)+" ms"],["Csúcsfeldolgozás",result.verticesPerSecond.toLocaleString("hu-HU")+"/s"],["Háromszögindex",result.trianglesPerSecond.toLocaleString("hu-HU")+"/s"],["Logikai szálak",result.device.hardwareConcurrency??"n/a"],["Eszközmemória-jelzés",result.device.deviceMemoryGiB==null?"n/a":result.device.deviceMemoryGiB+" GiB"],["JS heap használat",result.device.jsHeapUsedBytes==null?"n/a":formatWorkingSetBytes(result.device.jsHeapUsedBytes)],["GPU max. textúra",result.gpu.maxTextureSize??"n/a"],["GPU max. renderbuffer",result.gpu.maxRenderbufferSize??"n/a"],["Renderer geometriák",result.gpu.allocatedGeometryCount??"n/a"],["Renderer textúrák",result.gpu.allocatedTextureCount??"n/a"],["Becsült GPU mesh puffer",formatWorkingSetBytes(result.estimatedWorkingSet.gpuUploadBytes)]];
  for(const [label,value] of values){const item=document.createElement("div"),small=document.createElement("small"),strong=document.createElement("strong");small.textContent=label;strong.textContent=value;item.append(small,strong);panel.append(item);}
  const note=document.createElement("p");note.textContent="A WebGL-képességek és renderer-allokációs számlálók valós böngészős mérések. A GPU pufferméret becslés; a VRAM bájtszintű használata böngészőből nem olvasható.";panel.append(note);
  host.append(panel);setStatus("Eszközteszt kész. "+result.scannedVertices.toLocaleString("hu-HU")+" csúcs és "+result.scannedTriangles.toLocaleString("hu-HU")+" háromszögindex feldolgozva. CPU-terhelési mérés + WebGL-képesség és renderer-allokációs számlálók. A VRAM bájtszintű használata böngészőből nem olvasható.");
 }catch(error){setStatus(error.name==="AbortError"?"Az eszközteszt megszakítva.":"Eszközteszt hiba: "+(error.message||String(error)),error.name!=="AbortError");}
 finally{deviceBenchmarkController=null;busy=false;button.disabled=!sourceAsset;$("cancelDeviceBenchmarkButton").disabled=true;$("optimizerProgressWrap").hidden=true;
  $("optimizeButton").disabled=!sourceAsset;$("decimateButton").disabled=!sourceAsset;$("lodButton").disabled=!sourceAsset;$("impostorButton").disabled=!sourceAsset;$("openExportManagerBtn").disabled=!optimizedAsset;
 }
});
$("cancelDeviceBenchmarkButton").addEventListener("click",()=>deviceBenchmarkController?.abort());
