import { importAny3DModel } from "./meshImportAdapters.js";
import { createAssetFromImportedMesh } from "./genericAssetAdapters.js";
import { analyzeUvLayout } from "./texture/uvToolkit.js";
import { packUvIslands } from "./texture/uvIslandPacker.js";
import { unwrapPlanarFaces } from "./texture/planarUvUnwrap.js";
import { unwrapUvLscmCharts } from "./texture/lscmChartUnwrap.js";
import { auditUvDistortion } from "./texture/chartUvUnwrap.js";
import { generateUv2Atlas } from "./texture/uv2Atlas.js";
import { bakeDirectionalLightmap } from "./texture/lightmapBaker.js";
import { bakeAmbientOcclusionLightmap } from "./texture/ambientOcclusionBaker.js";
import { createGenericAsset } from "./genericAssetCore.js";
import { exportGenericAssetToOBJ } from "./objExporter.js";
import { packageFilesAsZip } from "./zipPackager.js";
import { auditMipBleed, createCpuMipSampler } from "./texture/mipBleedAudit.js";
import { createGpuMipSampler } from "./texture/gpuMipSampler.js";
import { applyBaseColorTexture, createBaseColorTexture } from "./texture/materialTexture.js";
import { ACCEPTANCE_COLOR_COUNT, ACCEPTANCE_FACES, createTextureAcceptanceAsset } from "./texture/textureAcceptanceModel.js";
const $=id=>document.getElementById(id);
let asset=null,busy=false,bakedLightmap=null,baseTexture=null,bakeSets=[];
function status(message,error=false){$("uvStatus").textContent=message;$("uvStatus").classList.toggle("error",error);}
function downloadArchive(archive){
 const url=URL.createObjectURL(archive.blob),anchor=document.createElement("a");
 anchor.href=url;anchor.download=archive.filename;document.body.append(anchor);anchor.click();anchor.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function setBakes(results){bakeSets=results;$("uvGpuAudit").disabled=!results.length;$("uvGpuResult").hidden=true;}
function clearTexture(){baseTexture=null;$("uvTexture").value="";$("uvTextureStatus").textContent="Nincs textúrakép kiválasztva.";}
function renderResult(results){
 const host=$("uvMetrics"),findings=$("uvFindings"),limitations=$("uvLimitations");
 host.replaceChildren();findings.replaceChildren();limitations.replaceChildren();
 const summary=results.map(({mesh,result})=>({name:mesh.name,result}));
 const total={meshes:summary.length,vertices:0,triangles:0,missing:0,outOfRange:0,nonFinite:0,degenerate:0,overlapPairs:0,overlapTriangles:0,overlapAnalysisLimited:false};
 for(const item of summary){const m=item.result.metrics;total.vertices+=m.vertexCount;total.triangles+=m.triangleCount;total.missing+=m.missingUv?1:0;total.outOfRange+=m.outOfRangeVertexCount||0;total.nonFinite+=m.nonFiniteVertexCount||0;total.degenerate+=m.degenerateUvTriangleCount||0;total.overlapPairs+=m.overlapPairCount||0;total.overlapTriangles+=m.overlapTriangleCount||0;total.overlapAnalysisLimited=total.overlapAnalysisLimited||Boolean(m.truncated);}
 const values=[["Mesh-ek",total.meshes],["Csúcsok",total.vertices],["Háromszögek",total.triangles],["UV nélküli mesh-ek",total.missing],["Tartományon kívüli csúcsok",total.outOfRange],["Degenerált UV-lapok",total.degenerate],["UV-átfedő háromszögpárok",total.overlapPairs],["Érintett háromszögek",total.overlapTriangles]];
 for(const [label,value] of values){const card=document.createElement("div"),small=document.createElement("small"),strong=document.createElement("strong");card.className="uv-metric";small.textContent=label;strong.textContent=Number(value).toLocaleString("hu-HU");card.append(small,strong);host.append(card);}
 const blocked=summary.some(x=>x.result.status==="blocked"),incomplete=summary.some(x=>x.result.status==="incomplete"),warning=summary.some(x=>x.result.status==="warning");
 $("uvResultStatus").textContent=blocked?"Blokkoló UV hiba":incomplete?"Nem teljes UV értékelés":warning?"UV figyelmeztetés":"UV0 alapellenőrzés rendben";
 $("uvResultStatus").style.color=blocked?"#ff9292":warning||incomplete?"#f5c46b":"#78d8aa";
 for(const item of summary){for(const finding of item.result.findings){const li=document.createElement("li"),strong=document.createElement("strong"),p=document.createElement("p");strong.textContent=item.name+" · "+finding.severity;p.textContent=finding.message+" Érintett elemek: "+finding.count;li.append(strong,p);findings.append(li);}}
 if(!findings.children.length){const li=document.createElement("li");li.textContent="A vizsgált UV0 adatok között a támogatott ellenőrzések nem találtak hibát.";findings.append(li);}
 const unsupported=[...new Set(summary.flatMap(x=>x.result.coverage.unsupported||[]))];
 for(const item of unsupported){const li=document.createElement("li");li.textContent=item;limitations.append(li);}
 $("uvResult").hidden=false;
}
$("uvFile").addEventListener("change",async event=>{
 const file=event.target.files?.[0];$("uvAnalyze").disabled=true;$("uvPack").disabled=true;$("uvUnwrap").disabled=true;$("uvLscm").disabled=true;$("uv2Generate").disabled=true;$("uvBake").disabled=true;$("uvAoBake").disabled=true;$("uvExport").disabled=true;asset=null;bakedLightmap=null;setBakes([]);clearTexture();$("uvTexture").disabled=true;$("uvResult").hidden=true;
 if(!file){status("Válassz egy 3D modellt.");return;}
 if(busy)return;busy=true;status("Modell importálása…");
 try{const imported=await importAny3DModel(file);asset=createAssetFromImportedMesh(imported.mesh,{id:"uv-audit",name:file.name});status("Import kész: "+file.name+". Indítsd el az UV vizsgálatot.");$("uvTexture").disabled=false;$("uvAnalyze").disabled=false;$("uvPack").disabled=false;$("uvUnwrap").disabled=false;$("uvLscm").disabled=false;$("uv2Generate").disabled=false;$("uvBake").disabled=false;$("uvAoBake").disabled=false;$("uvExport").disabled=true;}
 catch(error){status("Import hiba: "+(error.message||String(error)),true);}
 finally{busy=false;}
});
$("uvAnalyze").addEventListener("click",()=>{
 if(!asset||busy)return;busy=true;$("uvAnalyze").disabled=true;status("UV0 adatok vizsgálata…");
 try{const results=asset.meshes.map(mesh=>({mesh,result:analyzeUvLayout(mesh)}));renderResult(results);status("UV vizsgálat befejeződött. A modell nem módosult.");}
 catch(error){status("UV vizsgálati hiba: "+(error.message||String(error)),true);}
 finally{busy=false;$("uvAnalyze").disabled=!asset;$("uvPack").disabled=!asset;$("uvUnwrap").disabled=!asset;$("uvLscm").disabled=!asset;$("uv2Generate").disabled=!asset;$("uvBake").disabled=!asset;$("uvAoBake").disabled=!asset;}
});

$("uvPack").addEventListener("click",()=>{
 if(!asset||busy)return;
 busy=true;$("uvAnalyze").disabled=true;$("uvPack").disabled=true;$("uvUnwrap").disabled=true;$("uv2Generate").disabled=true;$("uvBake").disabled=true;$("uvAoBake").disabled=true;status("UV szigetek felismerése és csomagolása…");
 try{
  const packed=asset.meshes.map(mesh=>packUvIslands(mesh,{padding:.01}));
  const meshes=packed.map(item=>item.mesh);
  asset=createGenericAsset({id:asset.id+"-uv-packed",name:asset.name+" – UV packed",source:{...asset.source,type:"uv-packed",sourceAssetId:asset.id},unit:asset.unit,meshes,metadata:{...asset.metadata,uvPacking:packed.map(item=>item.report)}});
  const islands=packed.reduce((sum,item)=>sum+item.report.islandCount,0);
  const duplicated=packed.reduce((sum,item)=>sum+item.report.outputVertexCount-item.report.sourceVertexCount,0);
  const host=$("uvMetrics"),card=document.createElement("div"),small=document.createElement("small"),strong=document.createElement("strong");
  card.className="uv-metric";small.textContent="Csomagolt UV-szigetek";strong.textContent=islands.toLocaleString("hu-HU");card.append(small,strong);host.prepend(card);
  status("UV csomagolás elkészült: "+islands+" sziget, "+duplicated+" határvertex-duplikáció. A módosított mesh az aktuális munkamenetben van; az UV packing nem unwrap és nem textúra export.");
  $("uvResultStatus").textContent="UV szigetek csomagolva";
  $("uvExport").disabled=false;
 }catch(error){status("UV csomagolási hiba: "+(error.message||String(error)),true);}
 finally{busy=false;$("uvAnalyze").disabled=!asset;$("uvPack").disabled=!asset;$("uvUnwrap").disabled=!asset;}
});

$("uvExport").addEventListener("click",async()=>{
 if(!asset||busy)return;
 busy=true;$("uvAnalyze").disabled=true;$("uvPack").disabled=true;$("uvUnwrap").disabled=true;$("uv2Generate").disabled=true;$("uvBake").disabled=true;$("uvAoBake").disabled=true;$("uvExport").disabled=true;status("OBJ és MTL exportcsomag készítése…");
 try{
  const result=exportGenericAssetToOBJ(baseTexture?applyBaseColorTexture(asset,baseTexture):asset,{filename:"uv-packed-model.obj",weldPositions:Boolean(baseTexture)});
  const files=[{filename:result.filename,blob:result.blob},...(result.companionFiles||[])];
  if(bakedLightmap){
   const png=await new Promise((resolve,reject)=>$("uvLightmap").toBlob(blob=>blob?resolve(blob):reject(new Error("Lightmap PNG export failed.")),"image/png"));
   files.push({filename:"lightmap.png",blob:png});
   files.push({filename:"lightmap-report.json",content:JSON.stringify({report:bakedLightmap.report,note:"The OBJ file does not encode UV2/TEXCOORD_1; use the Generic Asset glTF/GLB export path to retain the UV2 channel."},null,2)});
  }
  const archive=await packageFilesAsZip(files,{filename:"uv-packed-model.zip"});
  downloadArchive(archive);
  status(bakedLightmap?"UV-eredmény exportálva OBJ + MTL + lightmap PNG + JSON ZIP-csomagként. Az OBJ nem tárolja az UV2 csatornát.":"UV-eredmény exportálva OBJ + MTL ZIP-csomagként.");
 }catch(error){status("Export hiba: "+(error.message||String(error)),true);}
 finally{busy=false;$("uvAnalyze").disabled=!asset;$("uvPack").disabled=!asset;$("uvUnwrap").disabled=!asset;$("uv2Generate").disabled=!asset;$("uvBake").disabled=!asset;$("uvAoBake").disabled=!asset;$("uvExport").disabled=!asset;}
});

$("uvUnwrap").addEventListener("click",()=>{
 if(!asset||busy)return;
 busy=true;$("uvAnalyze").disabled=true;$("uvPack").disabled=true;$("uvUnwrap").disabled=true;status("Háromszög-alapú UV unwrap és atlaszcsomagolás…");
 try{
  const results=asset.meshes.map(mesh=>unwrapPlanarFaces(mesh,{padding:.01}));
  const meshes=results.map(result=>result.mesh);
  asset=createGenericAsset({id:asset.id+"-uv-unwrapped",name:asset.name+" – UV unwrapped",source:{...asset.source,type:"uv-unwrapped",sourceAssetId:asset.id},unit:asset.unit,meshes,metadata:{...asset.metadata,uvUnwrap:results.map(result=>result.report)}});
  const faces=results.reduce((sum,result)=>sum+result.report.sourceTriangleCount,0);
  status("UV unwrap és csomagolás kész: "+faces+" háromszög külön UV-szigetként. Ez konzervatív per-face unwrap; a háromszögek közötti textúra-folytonosságot nem őrzi meg.");
  $("uvResultStatus").textContent="UV unwrap elkészült – per-face";
  $("uvExport").disabled=false;
 }catch(error){status("UV unwrap hiba: "+(error.message||String(error)),true);}
 finally{busy=false;$("uvAnalyze").disabled=!asset;$("uvPack").disabled=!asset;$("uvUnwrap").disabled=!asset;}
});

$("uvLscm").addEventListener("click",()=>{
 if(!asset||busy)return;
 busy=true;for(const id of ["uvAnalyze","uvPack","uvUnwrap","uvLscm","uv2Generate","uvBake","uvAoBake","uvExport"])$(id).disabled=true;
 status("LSCM konformális UV paraméterezés – egyetlen összefüggő, nyitott disk chart…");
 try{
  const results=asset.meshes.map(mesh=>unwrapUvLscmCharts(mesh,{padding:.02}));
  const meshes=results.map((result,index)=>({...asset.meshes[index],uvs:result.mesh.uvs}));
  asset=createGenericAsset({id:asset.id+"-lscm",name:asset.name+" – LSCM UV",source:{...asset.source,type:"uv-lscm",sourceAssetId:asset.id},unit:asset.unit,meshes,metadata:{...asset.metadata,uvLscmCharts:results.map(result=>result.report)}});
  renderResult(asset.meshes.map(mesh=>({mesh,result:analyzeUvLayout(mesh)})));
  const charts=results.flatMap(result=>result.report.charts),iterations=charts.reduce((sum,chart)=>sum+(chart.solver?.iterations||0),0),distortion=asset.meshes.map(mesh=>auditUvDistortion(mesh));
  const maxAngle=Math.max(0,...distortion.map(item=>item.maxAngleErrorDegrees)),fallback=charts.filter(chart=>chart.method!=="lscm").length;
  const incomplete=fallback>0||charts.some(chart=>chart.solver&&chart.solver.status!=="pass");
  status((incomplete?"LSCM részleges":"LSCM kész")+": "+charts.length+" chart, "+charts.filter(chart=>chart.method==="lscm").length+" konformális, "+fallback+" planar fallback, "+iterations+" solver iteráció, legnagyobb UV szöghiba "+maxAngle.toFixed(2)+"°. "+(fallback?"A többperemű vagy nem disk chartok planar fallbackot kaptak; ellenőrizd a riportot.":"Minden chart konformális megoldást kapott."));
  $("uvResultStatus").textContent="LSCM konformális unwrap";
  $("uvExport").disabled=false;
 }catch(error){status("LSCM unwrap nem alkalmazható erre a mesh-re: "+(error.message||String(error))+". Használd a chart/per-face unwrap módot, vagy bontsd a modellt külön disk chartokra.",true);}
 finally{busy=false;for(const id of ["uvAnalyze","uvPack","uvUnwrap","uvLscm","uv2Generate","uvBake","uvAoBake"])$(id).disabled=!asset;$("uvExport").disabled=!asset;}
});
$("uv2Generate").addEventListener("click",()=>{
 if(!asset||busy)return;
 busy=true;$("uvAnalyze").disabled=true;$("uvPack").disabled=true;$("uvUnwrap").disabled=true;$("uv2Generate").disabled=true;status("UV2 lightmap atlasz generálása…");
 try{
  const results=asset.meshes.map(mesh=>generateUv2Atlas(mesh,{resolution:256,paddingPixels:4,mipLevels:4}));
  const meshes=results.map(result=>result.mesh);
  asset=createGenericAsset({id:asset.id+"-uv2",name:asset.name+" – UV2 atlas",source:{...asset.source,type:"uv2-atlas",sourceAssetId:asset.id},unit:asset.unit,meshes,metadata:{...asset.metadata,uv2Atlas:results.map(result=>result.report)}});
  const charts=results.reduce((sum,result)=>sum+result.report.uvIslandCount,0);
  status("UV2 lightmap atlasz elkészült: "+charts+" külön chart. A TEXCOORD_1 csatorna exportálható glTF/GLB formátumba. Ez koordinátagenerálás, nem fény- vagy AO-bake.");
  $("uvResultStatus").textContent="UV2 atlasz elkészült";
  $("uvExport").disabled=false;
 }catch(error){status("UV2 generálási hiba: "+(error.message||String(error)),true);}
 finally{busy=false;$("uvAnalyze").disabled=!asset;$("uvPack").disabled=!asset;$("uvUnwrap").disabled=!asset;$("uv2Generate").disabled=!asset;}
});

$("uvBake").addEventListener("click",()=>{
 if(!asset||busy)return;
 busy=true;$("uvAnalyze").disabled=true;$("uvPack").disabled=true;$("uvUnwrap").disabled=true;$("uv2Generate").disabled=true;$("uvBake").disabled=true;status("UV2 atlasz és irányított fény bake készítése…");
 try{
  const results=asset.meshes.map(mesh=>{const atlas=generateUv2Atlas(mesh,{resolution:256,paddingPixels:4,mipLevels:4});return{atlas,bake:bakeDirectionalLightmap(atlas.mesh,{resolution:256,ambient:.25,directional:.75,lightDirection:[-1,-1,-2],paddingPixels:4,mipLevels:atlas.report.mipLevels})};});
  const meshes=results.map(result=>result.atlas.mesh);
  asset=createGenericAsset({id:asset.id+"-lightmap",name:asset.name+" – lightmap",source:{...asset.source,type:"lightmap-bake",sourceAssetId:asset.id},unit:asset.unit,meshes,metadata:{...asset.metadata,uv2Atlas:results.map(result=>result.atlas.report),lightmapBake:results.map(result=>result.bake.report)}});
  bakedLightmap=results[0]?.bake||null;setBakes(results);
  if(bakedLightmap){
   const canvas=$("uvLightmap"),context=canvas.getContext("2d"),image=context.createImageData(bakedLightmap.width,bakedLightmap.height);
   image.data.set(bakedLightmap.data);canvas.width=bakedLightmap.width;canvas.height=bakedLightmap.height;context.putImageData(image,0,0);
  }
  const coverage=results.reduce((sum,result)=>sum+result.bake.report.coverageRatio,0)/Math.max(1,results.length);
  status("Lightmap bake elkészült: "+results.length+" mesh, átlagos UV2 texel-lefedettség "+(coverage*100).toFixed(1)+"%. Ambient + egy irányított fény; AO és árnyék nincs.");
  $("uvResultStatus").textContent="Lightmap bake elkészült (AO nélkül)";
  $("uvExport").disabled=false;
 }catch(error){status("Lightmap bake hiba: "+(error.message||String(error)),true);}
 finally{busy=false;$("uvAnalyze").disabled=!asset;$("uvPack").disabled=!asset;$("uvUnwrap").disabled=!asset;$("uv2Generate").disabled=!asset;$("uvBake").disabled=!asset;}
});

$("uvAoBake").addEventListener("click",()=>{
 if(!asset||busy)return;
 busy=true;$("uvAnalyze").disabled=true;$("uvPack").disabled=true;$("uvUnwrap").disabled=true;$("uv2Generate").disabled=true;$("uvBake").disabled=true;$("uvAoBake").disabled=true;status("Ambient occlusion számítása bounded hemisphere-ray mintavételezéssel…");
 try{
  const results=asset.meshes.map(mesh=>{const atlas=generateUv2Atlas(mesh,{resolution:256,paddingPixels:4,mipLevels:4});return{atlas,bake:bakeAmbientOcclusionLightmap(atlas.mesh,{resolution:256,samples:16,maxRayTriangleTests:2000000,paddingPixels:4,mipLevels:atlas.report.mipLevels})};});
  const meshes=results.map(result=>result.atlas.mesh);
  asset=createGenericAsset({id:asset.id+"-ao",name:asset.name+" – AO lightmap",source:{...asset.source,type:"ao-lightmap",sourceAssetId:asset.id},unit:asset.unit,meshes,metadata:{...asset.metadata,uv2Atlas:results.map(result=>result.atlas.report),ambientOcclusionBake:results.map(result=>result.bake.report)}});
  bakedLightmap=results[0]?.bake||null;setBakes(results);
  if(bakedLightmap){const canvas=$("uvLightmap"),context=canvas.getContext("2d"),image=context.createImageData(bakedLightmap.width,bakedLightmap.height);image.data.set(bakedLightmap.data);canvas.width=bakedLightmap.width;canvas.height=bakedLightmap.height;context.putImageData(image,0,0);}
  const complete=results.every(result=>result.bake.report.complete),tests=results.reduce((sum,result)=>sum+result.bake.report.rayTriangleTests,0);
  status("AO bake "+(complete?"elkészült":"részleges, erőforráskorlát miatt")+". Ray/triangle tesztek: "+tests.toLocaleString("hu-HU")+". "+(complete?"":"A részleges eredményt gyártási célra ne tekintsd teljesnek."));
  $("uvResultStatus").textContent=complete?"Ambient occlusion bake elkészült":"Ambient occlusion bake részleges";
  $("uvExport").disabled=false;
 }catch(error){status("AO bake hiba: "+(error.message||String(error)),true);}
 finally{busy=false;$("uvAnalyze").disabled=!asset;$("uvPack").disabled=!asset;$("uvUnwrap").disabled=!asset;$("uv2Generate").disabled=!asset;$("uvBake").disabled=!asset;$("uvAoBake").disabled=!asset;}
});

// A textúrakép az aktuális UV0 kiosztáshoz tartozik: új unwrap vagy csomagolás után érvénytelen.
for(const id of ["uvPack","uvUnwrap","uvLscm"])$(id).addEventListener("click",()=>{if(baseTexture){clearTexture();$("uvTextureStatus").textContent="Az UV0 változott, ezért a korábbi textúraképet eltávolítottuk. Válassz az új kiosztáshoz illő képet.";}});
$("uvTexture").addEventListener("change",async event=>{
 const file=event.target.files?.[0];if(!file){clearTexture();return;}
 try{
  if(!asset)throw new Error("Előbb válassz modellt.");
  const texture=createBaseColorTexture(await file.arrayBuffer(),file.name);applyBaseColorTexture(asset,texture);
  baseTexture=texture;$("uvTextureStatus").textContent="Textúra: "+texture.filename+". Az OBJ-export map_Kd hivatkozással csomagolja.";$("uvExport").disabled=false;
 }catch(error){clearTexture();$("uvTextureStatus").textContent="Textúrahiba: "+(error.message||String(error));}
});
$("uvGpuAudit").addEventListener("click",()=>{
 if(busy||!bakeSets.length)return;
 const host=$("uvGpuResult"),line=text=>{const p=document.createElement("p");p.textContent=text;host.append(p);};
 host.replaceChildren();host.hidden=false;
 try{
  const reports=bakeSets.map(({atlas,bake})=>({gpu:auditMipBleed(atlas.mesh,bake,{createSampler:createGpuMipSampler}),cpu:auditMipBleed(atlas.mesh,bake,{createSampler:createCpuMipSampler})}));
  const device=reports[0].gpu.device,failed=reports.some(item=>item.gpu.status==="fail"),incomplete=reports.some(item=>item.gpu.status==="incomplete");
  line((failed?"Bleeding található":incomplete?"Nem teljes ellenőrzés":"Nincs mérhető bleeding")+" – "+(device.hardwareVerified?"valós GPU":device.software?"szoftveres renderer, nem valós GPU-s eredmény":"a GPU nem azonosítható")+".");
  line("Renderer: "+(device.renderer||"ismeretlen"));
  reports.forEach((item,index)=>item.gpu.levels.forEach((level,k)=>line("Mesh "+(index+1)+" · mip "+level.level+": "+level.contaminatedSamples.toLocaleString("hu-HU")+" / "+level.sampleCount.toLocaleString("hu-HU")+" szennyezett minta, legnagyobb idegen súly "+(level.maxForeignWeight*100).toFixed(1)+"% (CPU-referencia: "+(item.cpu.levels[k].maxForeignWeight*100).toFixed(1)+"%)")));
  host.dataset.status=failed?"fail":incomplete?"incomplete":"pass";host.dataset.hardware=String(device.hardwareVerified);
 }catch(error){host.dataset.status="error";line("GPU-ellenőrzési hiba: "+(error.message||String(error)));}
});
$("uvAcceptance").addEventListener("click",async()=>{
 try{
  const result=exportGenericAssetToOBJ(createTextureAcceptanceAsset(),{filename:"textura_teszt.obj",weldPositions:true});
  downloadArchive(await packageFilesAsZip([{filename:result.filename,blob:result.blob},...result.companionFiles],{filename:"bambu-textura-teszt.zip"}));
  status("Bambu tesztcsomag letöltve. Csomagold ki, majd az OBJ-t importáld a Bambu Studio 2.7.1 vagy újabb verziójába, és a színszámot állítsd legalább "+ACCEPTANCE_COLOR_COUNT+"-re.");
 }catch(error){status("Tesztcsomag hiba: "+(error.message||String(error)),true);}
});
for(const face of ACCEPTANCE_FACES){const li=document.createElement("li");li.textContent=face.side+": "+face.colorName;$("uvAcceptanceFaces").append(li);}
