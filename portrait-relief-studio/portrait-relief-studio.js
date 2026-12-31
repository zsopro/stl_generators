import {
  createDefaultEditState, transformRgba, cropRgba,
  paintDepth, paintMask, calculateHistogram
} from "./core/portraitImageEngine.js";
import { runPortraitImagePipeline, cancelPortraitProcessing } from "./core/portraitImageWorkerClient.js";
import { buildPortraitFeatureProtectionMap, recommendPortraitReferenceSettings } from "./core/portraitReferenceOptimizer.js";
import { detectPortraitFacialLandmarks } from "./core/portraitFaceLandmarkDetector.js";
import { paintPortraitProtectionStroke } from "./core/portraitManualProtection.js";
import { comparePortraitProcessing } from "./core/portraitDetailMetrics.js";
import { createPortraitCalibrationCorpus, addPortraitGoldenCase, recordPortraitCalibrationAttempt, findBestPortraitCalibration, exportPortraitCalibrationCorpus, importPortraitCalibrationCorpus, fingerprintPortraitImage } from "./core/portraitCalibrationCorpus.js";
import { savePortraitProject, loadPortraitProject } from "./core/portraitProjectStore.js";
import { measurePortraitCustomization } from "./core/portraitCustomizationMetrics.js";
import { createPortraitLayer, createPortraitLayerStack, composePortraitLayers, paintPortraitLayerMask, featherPortraitLayerMask } from "./core/portraitLayerComposer.js";
import { buildPortraitReliefMesh } from "./core/portraitReliefMeshBuilder.js";
import {buildColorImageReliefAsset} from "../js/imageReliefAssetBuilder.js";
import { buildPortraitFrameMeshes, assessPortraitFrameFit } from "./core/portraitFrameGeometry.js";
import { PortraitViewportAdapter, createPortraitViewportAsset } from "./adapters/portraitViewportAdapter.js";
import { assessPortraitRelief } from "./adapters/portraitQualityAssessmentAdapter.js";
import { PORTRAIT_SCORE_PROFILE } from "./core/portraitQualityScoringProfile.js";
import { interpolateStrokePoints, brushSpacing } from "../js/brushStroke.js";
import { exportVerifiedAsset } from "../js/exportReadback.js";
import { validateThreeMFBlob } from "../js/threeMFValidator.js";
import { validateClosedTriangleMesh } from "../js/parametric3d/geometryValidation.js";

const $ = id => document.getElementById(id);
const fileInput = $("portraitFile");
const sourceCanvas = $("sourceCanvas"), depthCanvas = $("depthCanvas");
const sourceCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });
const depthCtx = depthCanvas.getContext("2d", { willReadFrequently: true });
const histogramCanvas = $("histogramCanvas"), histogramCtx = histogramCanvas.getContext("2d");
const MAX_FILE_BYTES = 30 * 1024 * 1024, MAX_SIDE = 2048, HISTORY_LIMIT = 20;
let sourceBlob = null, rawImage = null, preparedImage = null, depthMap = null, portraitViewport = null, lastGeneratedMesh = null, lastDetailMetrics = null;
let state = createDefaultEditState(), history = [], redo = [], pendingSnapshot = null;
let maskToolValue = 255, maskPointerActive = false, layerMaskPointerActive = false, manualProtectionPointerActive = false, manualLandmarkPointerActive = false, depthPointerActive = false, roiPointerActive = false, roiStart = null, renderToken = 0, previewGenerationToken = 0, maskGeometryKey = "", selectedLayerId = "portrait", renderTimer = 0, previewTimer = 0;

const controls = ["brightness","contrast","gamma","localContrast","noiseReduction","toneShadows","toneMidtones","toneHighlights","depth","depthMapping","depthGamma","edgePreserve","detailEnhance","spikeSuppression","detailProtection","skinSmoothing","invert","cropLeft","cropTop","cropRight","cropBottom"];
function clone(value) {
  if (typeof structuredClone === "function") return structuredClone(value);
  if (ArrayBuffer.isView(value)) return new value.constructor(value);
  if (Array.isArray(value)) return value.map(clone);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,clone(item)]));
  return value;
}
function snapshot() {
  return { state: clone(state), depth: depthMap ? new Uint8ClampedArray(depthMap.depth) : null,
    touched: state.depthTouched ? new Uint8Array(state.depthTouched) : null };
}
function restoreSnapshot(item) {
  state = clone(item.state);
  if (depthMap && item.depth) {
    depthMap.depth = new Uint8ClampedArray(item.depth);
    for (let p = 0; p < depthMap.depth.length; p++) {
      const v = depthMap.depth[p], i = p * 4;
      depthMap.imageData.data[i] = depthMap.imageData.data[i+1] = depthMap.imageData.data[i+2] = v;
    }
  }
  if (item.touched) state.depthTouched = new Uint8Array(item.touched);
  applyGeometrySettings(); syncControls(); primeMaskGeometryKey(); render();
}
function beginEdit() { if (!pendingSnapshot) pendingSnapshot = snapshot(); }
function commitEdit(label = "Módosítás") {
  if (!pendingSnapshot) return;
  history.push(pendingSnapshot);
  if (history.length > HISTORY_LIMIT) history.shift();
  pendingSnapshot = null; redo = [];
  $("historyStatus").textContent = label + " · " + history.length + "/" + HISTORY_LIMIT;
  updateHistoryButtons();
}
function mutate(label, operation) { beginEdit(); operation(); commitEdit(label); render(); }
function updateHistoryButtons() { $("undoBtn").disabled = !history.length; $("redoBtn").disabled = !redo.length; }
function setStatus(message) { $("processingStatus").textContent = message; }
function fitSize(width, height) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
function currentCrop() {
  let left = Number($("cropLeft").value), right = Number($("cropRight").value);
  let top = Number($("cropTop").value), bottom = Number($("cropBottom").value);
  if (left + right > 90) right = 90 - left;
  if (top + bottom > 90) bottom = 90 - top;
  $("cropRight").value = String(Math.max(0,right)); $("cropBottom").value = String(Math.max(0,bottom));
  state.cropRight=right;state.cropBottom=bottom;
  return { x:left/100, y:top/100, width:(100-left-right)/100, height:(100-top-bottom)/100 };
}
function syncControls() {
  for (const id of controls) {
    const node = $(id);
    if (id === "invert") node.checked = Boolean(state.invertDepth);
    else if (id === "depth") node.value = String(state.depthMm);
    else if (id === "depthMapping") node.value = state.depthMapping || "linear";
    else if (["depthGamma","edgePreserve","detailEnhance","spikeSuppression","detailProtection","skinSmoothing"].includes(id)) node.value = String(state[id] ?? (id === "depthGamma" ? 1 : 0));
    else if (["brightness","contrast","gamma","localContrast","noiseReduction","toneShadows","toneMidtones","toneHighlights"].includes(id)) node.value = String(state[id] ?? 0);
  }
  $("cropLeft").value = String(state.cropLeft ?? 0); $("cropTop").value = String(state.cropTop ?? 0);
  $("cropRight").value = String(state.cropRight ?? 0); $("cropBottom").value = String(state.cropBottom ?? 0);
  $("cropAspect").value = state.cropAspect || "free";
  updateLabels();
}
function updateLabels() {
  $("brightnessValue").textContent = String($("brightness").value);
  $("contrastValue").textContent = $("contrast").value + "%";
  $("gammaValue").textContent = Number($("gamma").value).toFixed(2);
  $("localContrastValue").textContent = $("localContrast").value + "%";
  $("noiseReductionValue").textContent = $("noiseReduction").value + "%";
  $("toneShadowsValue").textContent = $("toneShadows").value;
  $("toneMidtonesValue").textContent = $("toneMidtones").value;
  $("toneHighlightsValue").textContent = $("toneHighlights").value;
  $("depthValue").textContent = $("depth").value + " mm";
  $("depthGammaValue").textContent = Number($("depthGamma").value).toFixed(2);
  $("edgePreserveValue").textContent = $("edgePreserve").value + "%";
  $("detailEnhanceValue").textContent = $("detailEnhance").value + "%";
  $("spikeSuppressionValue").textContent = $("spikeSuppression").value + "%";
  $("detailProtectionValue").textContent = $("detailProtection").value + "%";
  $("skinSmoothingValue").textContent = $("skinSmoothing").value + "%";
  for (const id of ["cropLeft","cropTop","cropRight","cropBottom"]) $(id+"Value").textContent = $(id).value + "%";
  $("maskBrushValue").textContent = $("maskBrush").value + " px";
  $("depthBrushValue").textContent = $("depthBrush").value + " px";
  $("depthPaintValue").textContent = $("depthBrushValueInput").value + " / 255";
}
function getCroppedImage() {
  if (!rawImage) return null;
  const transformed = transformRgba(rawImage, { rotation: state.rotation, flipX: state.flipX, flipY: state.flipY });
  return cropRgba(transformed, currentCrop());
}
function makeMaskGeometryKey(width,height) {
  const crop=currentCrop();
  return [width,height,state.rotation,state.flipX,state.flipY,crop.x,crop.y,crop.width,crop.height].join(":");
}
function primeMaskGeometryKey() {
  if(!rawImage)return;
  const transformed=transformRgba(rawImage,{rotation:state.rotation,flipX:state.flipX,flipY:state.flipY});
  const cropped=cropRgba(transformed,currentCrop());
  maskGeometryKey=makeMaskGeometryKey(cropped.width,cropped.height);
}
function applyAspectRatio(value) {
  const ratio=Number(value);
  if(!rawImage || !Number.isFinite(ratio) || ratio<=0){state.cropAspect="free";return;}
  const transformed=transformRgba(rawImage,{rotation:state.rotation,flipX:state.flipX,flipY:state.flipY});
  const crop=currentCrop();
  const currentRatio=(transformed.width*crop.width)/(transformed.height*crop.height);
  if(currentRatio>ratio) {
    const nextWidth=ratio*transformed.height*crop.height/transformed.width;
    crop.x+=(crop.width-nextWidth)/2;crop.width=nextWidth;
  } else {
    const nextHeight=transformed.width*crop.width/(ratio*transformed.height);
    crop.y+=(crop.height-nextHeight)/2;crop.height=nextHeight;
  }
  state.cropLeft=Math.max(0,Math.round(crop.x*100));
  state.cropRight=Math.max(0,Math.round((1-crop.x-crop.width)*100));
  state.cropTop=Math.max(0,Math.round(crop.y*100));
  state.cropBottom=Math.max(0,Math.round((1-crop.y-crop.height)*100));
  state.cropAspect=String(value);
  syncControls();
}
function ensureMasks(width, height) {
  const length = width * height;
  const geometryKey = makeMaskGeometryKey(width,height);
  const geometryChanged = geometryKey !== maskGeometryKey;
  if (geometryChanged || !(state.backgroundMask instanceof Uint8Array) || state.backgroundMask.length !== length) state.backgroundMask = new Uint8Array(length);
  if (geometryChanged || !(state.depthCorrections instanceof Uint8Array) || state.depthCorrections.length !== length) state.depthCorrections = new Uint8Array(length);
  if (geometryChanged || !(state.depthTouched instanceof Uint8Array) || state.depthTouched.length !== length) state.depthTouched = new Uint8Array(length);
  if (geometryChanged || !(state.manualProtectionMask instanceof Uint8Array) || state.manualProtectionMask.length !== length) state.manualProtectionMask = new Uint8Array(length);
  maskGeometryKey = geometryKey;
}
function renderHistogram(image) {
  const { bins, analyzed } = calculateHistogram(image);
  histogramCtx.clearRect(0,0,histogramCanvas.width,histogramCanvas.height);
  histogramCtx.fillStyle = "#080e18"; histogramCtx.fillRect(0,0,histogramCanvas.width,histogramCanvas.height);
  const max = Math.max(1, ...bins), width = histogramCanvas.width / bins;
  histogramCtx.fillStyle = "#46b9e8";
  bins.forEach((n,i) => { const h = n / max * (histogramCanvas.height - 8); histogramCtx.fillRect(i*width,histogramCanvas.height-h,width+0.5,h); });
  $("analysisSummary").textContent = analyzed.toLocaleString("hu-HU") + " nem átlátszó képpont · " + bins.filter(Boolean).length + " használt tónusbin.";
}
function renderCustomizationMetrics(image, map) {
  const metrics = measurePortraitCustomization({ editState: state, image, depthMap: map });
  $("customizationSummary").textContent =
    metrics.changedSettings.length + " módosított beállítás · " +
    Math.round(metrics.customizationBreadth * 100) + "% testreszabási kategória-lefedettség";
  $("customizationDetails").textContent =
    "Háttérmaszk: " + (metrics.coverage.backgroundMaskRatio * 100).toFixed(1) + "% · " +
    "kézi mélységkorrekció: " + (metrics.coverage.manualDepthRatio * 100).toFixed(1) + "% · " +
    "mélységtartomány: " + metrics.depthMetrics.range + "/255 · " +
    "szórás: " + metrics.depthMetrics.standardDeviation.toFixed(1) + " · " +
    "hisztogram-lefedettség: " + (metrics.depthMetrics.histogramCoverage * 100).toFixed(1) + "%";
}
function readGeometrySettings(){
 return {
  reliefWidthMm:Number($("reliefWidthMm").value),reliefHeightMm:Number($("reliefHeightMm").value),baseThicknessMm:Number($("baseThicknessMm").value),
  frameShape:$("frameShape").value,frameWidthMm:Number($("frameWidthMm").value),frameHeightMm:Number($("frameHeightMm").value),
  frameBorderMm:Number($("frameBorderMm").value),frameThicknessMm:Number($("frameThicknessMm").value),frameCornerMm:Number($("frameCornerMm").value),
  frameClearanceMm:Number($("frameClearanceMm").value),frameOverlapMm:Number($("frameOverlapMm").value),
  frameCustomContour:$("frameCustomContour").value,frameProfileStyle:$("frameProfileStyle").value,
  frameProfileWidthMm:Number($("frameProfileWidthMm").value),frameProfileHeightMm:Number($("frameProfileHeightMm").value)
 };
}
function applyGeometrySettings(){
 const values=state.geometrySettings;if(!values)return;
 for(const [key,value] of Object.entries(values)){
  const node=$(key);if(node&&value!==undefined)node.value=String(value);
 }
}
function getSelectedLayer() {
  return state.layerStack?.layers?.find(layer=>layer.id===selectedLayerId) || null;
}
function syncLayerControls() {
  const stack=state.layerStack;
  const select=$("layerSelect");
  if(!stack||!select)return;
  select.replaceChildren();
  for(const layer of stack.layers) {
    const option=document.createElement("option");
    option.value=layer.id;option.textContent=layer.name+(layer.visible?"":" · rejtett");
    select.append(option);
  }
  if(!stack.layers.some(layer=>layer.id===selectedLayerId))selectedLayerId=stack.layers.at(-1)?.id||"";
  select.value=selectedLayerId;
  const layer=getSelectedLayer(),disabled=!layer;
  for(const id of ["layerVisible","layerOpacity","layerZOffset","layerRelief","deleteLayer","moveLayerUp","moveLayerDown","layerMaskEnabled","featherLayerMask"])$(id).disabled=disabled;
  if(!layer)return;
  $("layerVisible").checked=layer.visible;
  $("layerOpacity").value=String(layer.opacity);
  $("layerZOffset").value=String(layer.zOffsetMm);
  $("layerRelief").value=String(layer.reliefMm);
  $("layerOpacityValue").textContent=Math.round(layer.opacity*100)+"%";
  $("layerZOffsetValue").textContent=layer.zOffsetMm.toFixed(2)+" mm";
  $("layerReliefValue").textContent=layer.reliefMm.toFixed(2)+" mm";
}
function renderLayerPreview() {
  if(!depthMap||!preparedImage)return;
  if(!state.layerStack||state.layerStack.width!==depthMap.width||state.layerStack.height!==depthMap.height) {
    state.layerStack=createPortraitLayerStack(depthMap.width,depthMap.height);
    selectedLayerId="portrait";
  }
  const composed=composePortraitLayers(state.layerStack,{baseDepthMap:depthMap,baseDepthRangeMm:state.depthMm,compact:true});
  const maxMm=Math.max(0.001,state.depthMm+100);
  const pixels=new Uint8ClampedArray(composed.depthMm.length*4);
  for(let p=0;p<composed.depthMm.length;p++) {
    const value=Math.max(0,Math.min(255,Math.round(composed.depthMm[p]/maxMm*255)));
    const i=p*4;pixels[i]=pixels[i+1]=pixels[i+2]=value;pixels[i+3]=255;
  }
  const canvas=$("layerCanvas");
  canvas.width=depthMap.width;canvas.height=depthMap.height;
  canvas.getContext("2d").putImageData(new ImageData(pixels,canvas.width,canvas.height),0,0);
  $("layerCanvas").style.display="block";$("layerPlaceholder").hidden=true;
  $("layerSummary").textContent=state.layerStack.layers.length+" réteg · "+composed.diagnostics.coveredPixels.toLocaleString("hu-HU")+" lefedett pixel · alapmélység megőrizve";
  syncLayerControls();
}

async function generatePortrait3DPreview(){
 const generationToken=++previewGenerationToken;
 if(!depthMap||!preparedImage){$("geometryStatus").textContent="Előbb tölts be egy portréfotót.";return;}
 try{
  if(!state.layerStack||state.layerStack.width!==depthMap.width||state.layerStack.height!==depthMap.height)state.layerStack=createPortraitLayerStack(depthMap.width,depthMap.height);
  const composed=composePortraitLayers(state.layerStack,{baseDepthMap:depthMap,baseDepthRangeMm:state.depthMm});
  const widthMm=Number($("reliefWidthMm").value),heightMm=Number($("reliefHeightMm").value);
  const baseThicknessMm=Number($("baseThicknessMm").value);
  const reliefMesh=buildPortraitReliefMesh({width:composed.width,height:composed.height,depthMm:composed.depthMm},{widthMm,heightMm,baseThicknessMm,cutoutMask:createEffectiveMask(depthMap.width,depthMap.height)});
  let colorReliefAsset=null,colorReliefReport=null;
  if($("colorReliefEnabled")?.checked){
   if(preparedImage.width!==depthMap.width||preparedImage.height!==depthMap.height)throw new Error("A színes relief és a mélységtérkép képmérete eltér.");
   const rgba=new Uint8ClampedArray(preparedImage.data),effectiveMask=createEffectiveMask(depthMap.width,depthMap.height);
   if(effectiveMask)for(let p=0;p<effectiveMask.length;p++)if(effectiveMask[p]>=128)rgba[p*4+3]=0;
   const colorResult=buildColorImageReliefAsset({width:preparedImage.width,height:preparedImage.height,rgba},{
    name:"Színes portré dombormű",widthMm,heightMm,baseThicknessMm,layerThicknessMm:.25,joinOverlapMm:.03,
    reliefDepthMm:state.depthMm,invertRelief:$("invert").checked,backgroundMode:"transparent",
    maxColors:Number($("colorReliefMaxColors").value),maxGridSize:384
   });
   colorReliefAsset=colorResult.asset;colorReliefReport=colorResult.report;
  }
  const frameOptions={shape:$("frameShape").value,widthMm:Number($("frameWidthMm").value),heightMm:Number($("frameHeightMm").value),
   borderMm:Number($("frameBorderMm").value),thicknessMm:Number($("frameThicknessMm").value),cornerRadiusMm:Number($("frameCornerMm").value)};
  const fit=assessPortraitFrameFit({artWidthMm:widthMm,artHeightMm:heightMm,frameWidthMm:frameOptions.widthMm,frameHeightMm:frameOptions.heightMm,
   borderMm:frameOptions.borderMm,clearanceMm:Number($("frameClearanceMm").value),overlapMm:Number($("frameOverlapMm").value)});
  state.geometrySettings=readGeometrySettings();
  const customContour=$("frameCustomContour").value.trim()?JSON.parse($("frameCustomContour").value):null;
  const frameMeshes=buildPortraitFrameMeshes({...frameOptions,customContour,profileStyle:$("frameProfileStyle").value,
   profileWidthMm:Number($("frameProfileWidthMm").value),profileHeightMm:Number($("frameProfileHeightMm").value)});
  const assessment=assessPortraitRelief({reliefMesh,frameMesh:frameMeshes.frameMesh,frameProfileMesh:frameMeshes.profileMesh,
   source:{generator:"portrait-relief-studio",meshResolution:{width:composed.width,height:composed.height}}});
  $("qualityStatus").textContent="Geometriai értékelés: "+assessment.status.toUpperCase()+" · "+assessment.findings.length+" megállapítás";
  $("qualityStatus").dataset.state=assessment.status==="blocked"?"error":assessment.status==="warning"?"warning":"success";
  $("qualityScore").textContent="1–10 pontozás: "+(PORTRAIT_SCORE_PROFILE.activation.enabled?"aktiválva":"előkészítve, kikapcsolva")+
   " · jelenlegi eredmény: nincs kalibrált pontszám.";
  const findingList=$("qualityFindings");findingList.replaceChildren();
  for(const item of assessment.findings){const li=document.createElement("li");li.textContent="["+item.severity+"] "+item.message;findingList.append(li);}
  $("qualityCoverage").textContent="Elvégzett: "+assessment.coverage.performed.join(", ")+". Nem támogatott: "+assessment.coverage.unsupported.join(", ")+".";
  const asset=createPortraitViewportAsset({reliefMesh,colorReliefAsset,frameMesh:frameMeshes.frameMesh,frameProfileMesh:frameMeshes.profileMesh});
  for(const [index,mesh] of asset.meshes.entries())validateClosedTriangleMesh(mesh);
  if(!portraitViewport)portraitViewport=new PortraitViewportAdapter($("portrait3DViewport"));
  await portraitViewport.update(asset);
  if(generationToken!==previewGenerationToken)return;
  lastGeneratedMesh={reliefMesh,colorReliefAsset,colorReliefReport,...frameMeshes,asset,fit,assessment};
  const exportBlocked=assessment.status==="blocked"||["invalid","interference"].includes(fit.status);
  $("exportSTL").disabled=exportBlocked;$("export3MF").disabled=exportBlocked;
  $("geometryStatus").textContent="M5 háló: "+reliefMesh.validation.vertexCount.toLocaleString("hu-HU")+" csúcs, "+
   reliefMesh.validation.triangleCount.toLocaleString("hu-HU")+" háromszög, zárt topológia."+(colorReliefReport?" Színes anyagok: "+colorReliefReport.colorCount+" · különálló mesh-ek: "+colorReliefReport.meshCount+".":"")+" M6 keretillesztés: "+fit.status+
   " (belső nyílás "+fit.innerWidthMm.toFixed(1)+" × "+fit.innerHeightMm.toFixed(1)+" mm).";
  $("geometryStatus").dataset.state=fit.status==="fit"?"success":"warning";
 }catch(error){lastGeneratedMesh=null;$("geometryStatus").textContent="3D előállítási hiba: "+error.message;$("geometryStatus").dataset.state="error";}
}


async function exportPortrait(format){
 if(!lastGeneratedMesh?.asset){setStatus("Előbb készítsd el a 3D domborművet.");return;}
 if(lastGeneratedMesh.assessment?.status==="blocked"||["invalid","interference"].includes(lastGeneratedMesh.fit?.status)){setStatus("Az export blokkolva: geometriai hiba vagy keretütközés található.");return;}
 const buttons=[$("exportSTL"),$("export3MF")];buttons.forEach(button=>button.disabled=true);
 try{
  const result=await exportVerifiedAsset(lastGeneratedMesh.asset,format,{filename:"portre-dombormu."+format});
  if(format==="3mf"){
   const validation=await validateThreeMFBlob(result.blob);
   if(!validation.valid)throw new Error("A 3MF csomag ellenőrzése nem sikerült.");
   if(validation.triangleCount!==result.metadata.triangleCount)throw new Error("A 3MF ellenőrzött háromszögszáma eltér az export eredményétől.");
   if(lastGeneratedMesh.colorReliefReport&&validation.materialCount<lastGeneratedMesh.colorReliefReport.colorCount+1)throw new Error("A 3MF fájlból hiányzik egy vagy több színanyag-hozzárendelés.");
  }
  const url=URL.createObjectURL(result.blob),anchor=document.createElement("a");
  anchor.href=url;anchor.download=result.filename||("portre-dombormu."+format);anchor.hidden=true;
  document.body.append(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  setStatus(format.toUpperCase()+" export elkészült · "+result.metadata.triangleCount+" háromszög.");
 }catch(error){setStatus(format.toUpperCase()+" export hiba: "+error.message);}
 finally{buttons.forEach(button=>button.disabled=!lastGeneratedMesh||lastGeneratedMesh.assessment?.status==="blocked"||["invalid","interference"].includes(lastGeneratedMesh.fit?.status));}
}

function renderMaskOverlay(image) {
  const overlay = new Uint8ClampedArray(image.data);
  for(let p=0;p<state.backgroundMask.length;p++) if(state.backgroundMask[p]>=128) {
    const i=p*4, alpha=.42;
    overlay[i]=Math.round(overlay[i]*(1-alpha)+255*alpha);
    overlay[i+1]=Math.round(overlay[i+1]*(1-alpha)+65*alpha);
    overlay[i+2]=Math.round(overlay[i+2]*(1-alpha)+85*alpha);
  }
  sourceCtx.putImageData(new ImageData(overlay,image.width,image.height),0,0);
}
function drawRoiOverlay() {
  if(!state.roi || state.roi.width<=0 || state.roi.height<=0)return;
  sourceCtx.save();sourceCtx.strokeStyle="#fbbf24";sourceCtx.lineWidth=Math.max(1,preparedImage.width/500);
  sourceCtx.setLineDash([8,5]);
  sourceCtx.strokeRect(state.roi.x*preparedImage.width,state.roi.y*preparedImage.height,state.roi.width*preparedImage.width,state.roi.height*preparedImage.height);
  sourceCtx.restore();
}
function createEffectiveMask(width,height) {
  if(!$("roiLimitDepth").checked || !state.roi)return state.backgroundMask;
  const mask=new Uint8Array(state.backgroundMask);
  const x0=Math.max(0,Math.floor(state.roi.x*width)),y0=Math.max(0,Math.floor(state.roi.y*height));
  const x1=Math.min(width,Math.ceil((state.roi.x+state.roi.width)*width));
  const y1=Math.min(height,Math.ceil((state.roi.y+state.roi.height)*height));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(x<x0||x>=x1||y<y0||y>=y1)mask[y*width+x]=255;
  return mask;
}
function schedulePortrait3DPreview(delay = 220) {
  if (previewTimer) clearTimeout(previewTimer);
  previewTimer = setTimeout(() => {
    previewTimer = 0;
    generatePortrait3DPreview();
  }, delay);
}
function schedulePortraitRender(delay = 70) {
  renderToken++;
  cancelPortraitProcessing();
  if (previewTimer) { clearTimeout(previewTimer); previewTimer = 0; }
  previewGenerationToken++;
  lastGeneratedMesh = null;
  $("exportSTL").disabled = true;
  $("export3MF").disabled = true;
  if (renderTimer) clearTimeout(renderTimer);
  setStatus("Kép feldolgozása…");
  renderTimer = setTimeout(() => {
    renderTimer = 0;
    render();
  }, delay);
}
async function render({ useWorker = true } = {}) {
  if (!rawImage) return;
  if (renderTimer) { clearTimeout(renderTimer); renderTimer = 0; }
  if (previewTimer) { clearTimeout(previewTimer); previewTimer = 0; }
  previewGenerationToken++;
  lastGeneratedMesh = null;
  $("exportSTL").disabled = true;
  $("export3MF").disabled = true;
  const token = ++renderToken;
  try {
    const cropped = getCroppedImage();
    ensureMasks(cropped.width,cropped.height);
    const effectiveMask=createEffectiveMask(cropped.width,cropped.height);
    const featureGeometryKey=makeMaskGeometryKey(cropped.width,cropped.height);
    if(state.featureProtectionMap && state.featureProtectionGeometryKey!==featureGeometryKey){
      state.featureProtectionMap=buildPortraitFeatureProtectionMap(cropped);
      state.featureProtectionGeometryKey=featureGeometryKey;
    }
    const depthSettings = {
      depthMm:state.depthMm,
      invertDepth:state.invertDepth,
      depthMapping:state.depthMapping,
      depthGamma:state.depthGamma,
      edgePreserve:state.edgePreserve,
      detailEnhance:state.detailEnhance,
      spikeSuppression:state.spikeSuppression ?? 0,
      detailProtection:state.detailProtection ?? 0,
      featureProtectionMap:state.featureProtectionMap,
      backgroundMask:effectiveMask,
      manualProtectionMask:state.manualProtectionMask
    };
    const pipeline = await runPortraitImagePipeline(cropped,{...state,skinSmoothing:Number(state.skinSmoothing??0)},depthSettings,{useWorker});
    if (token !== renderToken) return;
    preparedImage = pipeline.result.prepared;
    depthMap = pipeline.result.depthMap;
    const detailMetrics=comparePortraitProcessing(cropped,preparedImage);
    lastDetailMetrics=detailMetrics;
    $("detailMetricsSummary").textContent="Kontrasztmegőrzés: "+(detailMetrics.retention.contrast===null?"n/a":(detailMetrics.retention.contrast*100).toFixed(1)+"%")+" · élmegőrzés: "+(detailMetrics.retention.edgeStrength===null?"n/a":(detailMetrics.retention.edgeStrength*100).toFixed(1)+"%")+" · finomrészlet-megőrzés: "+(detailMetrics.retention.highFrequencyDetail===null?"n/a":(detailMetrics.retention.highFrequencyDetail*100).toFixed(1)+"%")+" · RMSE: "+detailMetrics.rootMeanSquareError.toFixed(2);
    for(let p=0;p<depthMap.depth.length;p++) {
      if(effectiveMask?.[p]>=128) {
        depthMap.depth[p]=0;state.depthTouched[p]=0;state.depthCorrections[p]=0;
      } else if(state.depthTouched[p]) depthMap.depth[p]=state.depthCorrections[p];
      const i=p*4,v=depthMap.depth[p];
      depthMap.imageData.data[i]=depthMap.imageData.data[i+1]=depthMap.imageData.data[i+2]=v;
    }
    sourceCanvas.width=preparedImage.width; sourceCanvas.height=preparedImage.height;
    sourceCtx.putImageData(new ImageData(new Uint8ClampedArray(preparedImage.data),preparedImage.width,preparedImage.height),0,0);
    if ($("maskEnabled").checked) renderMaskOverlay(preparedImage);
    renderManualProtectionOverlay({reset:false});
    renderFaceLandmarkOverlay();
    drawRoiOverlay();
    depthCanvas.width=depthMap.width; depthCanvas.height=depthMap.height;
    depthCtx.putImageData(new ImageData(new Uint8ClampedArray(depthMap.imageData.data),depthMap.width,depthMap.height),0,0);
    $("sourceCanvas").style.display=$("depthCanvas").style.display="block";
    $("sourcePlaceholder").hidden=$("depthPlaceholder").hidden=true;
    $("imageDimensions").textContent=preparedImage.width+" × "+preparedImage.height+" px";
    $("downloadDepth").disabled=false;
    renderHistogram(preparedImage); renderCustomizationMetrics(preparedImage, depthMap); renderLayerPreview(); updateLabels(); schedulePortrait3DPreview();
    const mode=pipeline.workerUsed?"háttérszál":"főszál";
    setStatus("Kész · "+preparedImage.width+" × "+preparedImage.height+" px · "+state.depthMm+" mm · "+mode+" · "+Math.round(pipeline.durationMs)+" ms.");
  } catch(error) {
    if(error.name==="AbortError" || token!==renderToken)return;
    setStatus("Feldolgozási hiba: "+error.message); console.error(error);
  }
}
async function decodeBlob(blob) {
  let bitmap;
  try { bitmap = await createImageBitmap(blob,{imageOrientation:"from-image"}); }
  catch { bitmap = await createImageBitmap(blob); }
  const size=fitSize(bitmap.width,bitmap.height), canvas=document.createElement("canvas");
  canvas.width=size.width; canvas.height=size.height;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(bitmap,0,0,size.width,size.height);
  const image=ctx.getImageData(0,0,size.width,size.height);
  bitmap.close?.();
  return image;
}
async function loadSource(blob,name) {
  if (!blob || !/^image\/(png|jpeg|webp)$/.test(blob.type)) throw new TypeError("Csak PNG, JPG vagy WebP kép tölthető be.");
  if (blob.size>MAX_FILE_BYTES) throw new RangeError("A kép legfeljebb 30 MB lehet.");
  const image=await decodeBlob(blob);
  sourceBlob=blob; rawImage=image; state=createDefaultEditState(); state.layerStack=null; selectedLayerId="portrait";
  state.depthMm=Number($("depth").value)||8;
  state.cropLeft=state.cropTop=state.cropRight=state.cropBottom=0;
  state.backgroundMask=new Uint8Array(image.width*image.height);
  state.depthCorrections=new Uint8Array(image.width*image.height);
  state.depthTouched=new Uint8Array(image.width*image.height);
  history=[];redo=[];pendingSnapshot=null;
  $("portraitFileName").textContent=name||"Betöltött kép";
  $("autoReferenceQuality").disabled=false;
  $("detectPortraitFeatures").disabled=false;
  syncControls(); updateHistoryButtons(); await render();
}
$("manualProtectionStrength").addEventListener("input",()=>{$("manualProtectionStrengthValue").textContent=$("manualProtectionStrength").value+"%";});
$("detectPortraitFeatures").addEventListener("click",()=>{
  if(!rawImage)return;
  try {
    const result=detectPortraitFacialLandmarks(getCroppedImage());
    const summary=result.candidates.length
      ? result.candidates.map((item,index)=>"Jelölt "+(index+1)+" · "+Math.round(item.confidence*100)+"% · szemek: "+Math.round(item.landmarks.leftEye.confidence*100)+"% · orr: "+Math.round(item.landmarks.nose.confidence*100)+"% · száj: "+Math.round(item.landmarks.mouth.confidence*100)+"%").join(" | ")
      : "Nem talált megbízható arcjelöltet. Próbálj meg jobb megvilágítású, szemből készült képet.";
    $("faceDetectionSummary").textContent=summary+" · "+result.diagnostics.method+" (becslés, nem biometrikus azonosítás).";
    state.faceLandmarkAnalysis={candidates:result.candidates,method:result.diagnostics.method};
    state.faceLandmarkOverrides={};
    state.faceLandmarkGeometryKey=makeMaskGeometryKey(result.width,result.height);
    renderFaceLandmarkOverlay();
  } catch(error){$("faceDetectionSummary").textContent="Elemzési hiba: "+error.message;}
});
$("recordCalibrationAttempt").addEventListener("click",async()=>{
  if(!rawImage||!preparedImage||!lastDetailMetrics)return;
  try{
    const fingerprint=await fingerprintPortraitImage(getCroppedImage());
    if(!state.calibrationCorpus)state.calibrationCorpus=createPortraitCalibrationCorpus();
    let item=state.calibrationCorpus.cases.find(entry=>entry.sourceFingerprint===fingerprint);
    if(!item)item=addPortraitGoldenCase(state.calibrationCorpus,{caseId:"source-"+fingerprint.replace(/[^a-z0-9]/gi,"").slice(-24),sourceFingerprint:fingerprint,tags:["portrait-relief-studio"]});
    const attemptId="attempt-"+Date.now()+"-"+item.attempts.length;
    const settings=Object.fromEntries(["brightness","contrast","gamma","localContrast","noiseReduction","skinSmoothing","depthMapping","depthGamma","edgePreserve","detailEnhance","spikeSuppression","detailProtection","depthMm","invertDepth"].map(key=>[key,state[key]??0]));
    recordPortraitCalibrationAttempt(state.calibrationCorpus,{caseId:item.caseId,attemptId,settings,
      metrics:{edgeRetention:lastDetailMetrics.retention.edgeStrength??1,detailRetention:lastDetailMetrics.retention.highFrequencyDetail??1,
        contrastRetention:lastDetailMetrics.retention.contrast??1,rmse:lastDetailMetrics.rootMeanSquareError},
      outcome:$("calibrationOutcome").value,note:$("calibrationNote").value});
    const best=findBestPortraitCalibration(state.calibrationCorpus,fingerprint);
    $("calibrationSummary").textContent="Kalibrációs próbálkozás mentve · "+item.attempts.length+" próbálkozás · "+(best?"sikeres beállítás visszakereshető":"még nincs igazolt sikeres beállítás");
    $("applyBestCalibration").disabled=!best;
  }catch(error){$("calibrationSummary").textContent="Kalibrációs mentési hiba: "+error.message;}
});
$("applyBestCalibration").addEventListener("click",async()=>{
  if(!rawImage)return;
  try{
    const fingerprint=await fingerprintPortraitImage(getCroppedImage());
    const best=findBestPortraitCalibration(state.calibrationCorpus,fingerprint);
    if(!best){$("calibrationSummary").textContent="Ehhez a forrásképhez nincs igazolt sikeres beállítás.";return;}
    mutate("Sikeres kalibráció alkalmazása",()=>{Object.assign(state,best.settings);syncControls();});
    $("calibrationSummary").textContent="Sikeres beállítás alkalmazva · pontszám "+best.score.toFixed(3)+" · "+best.attemptId;
  }catch(error){$("calibrationSummary").textContent="Kalibrációs visszakeresési hiba: "+error.message;}
});
$("exportCalibrationCorpus").addEventListener("click",()=>{
  try{
    const corpus=state.calibrationCorpus||createPortraitCalibrationCorpus();
    const blob=new Blob([exportPortraitCalibrationCorpus(corpus)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="portrait-calibration-corpus.json";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    $("calibrationSummary").textContent="A helyi kalibrációs korpusz JSON-exportja elkészült.";
  }catch(error){$("calibrationSummary").textContent="Korpuszexport-hiba: "+error.message;}
});
$("importCalibrationCorpus").addEventListener("change",async()=>{
  const file=$("importCalibrationCorpus").files?.[0];if(!file)return;
  try{
    const corpus=importPortraitCalibrationCorpus(await file.text());
    state.calibrationCorpus=corpus;
    $("calibrationSummary").textContent="Korpusz betöltve · "+corpus.cases.length+" referenciaeset.";
    $("applyBestCalibration").disabled=true;
  }catch(error){$("calibrationSummary").textContent="Korpuszimport-hiba: "+error.message;}
});
$("autoReferenceQuality").addEventListener("click",()=>{
  if(!rawImage){setStatus("Az automatikus referencia-beállításhoz előbb tölts be egy portrét.");return;}
  try {
    const source=getCroppedImage();
    const recommendation=recommendPortraitReferenceSettings(source);
    const featureProtectionMap=buildPortraitFeatureProtectionMap(source);
    mutate("Referencia-minőségű automatikus beállítás",()=>{
      Object.assign(state,recommendation.settings);
      state.featureProtectionMap=featureProtectionMap;
      state.featureProtectionGeometryKey=makeMaskGeometryKey(source.width,source.height);
      state.detailProtection=82;
      syncControls();
    });
    const warningText=recommendation.warnings.length?" Figyelem: "+recommendation.warnings.join(" "):"";
    $("autoReferenceSummary").textContent=
      "Alkalmazva: "+recommendation.profileName+" · "+recommendation.analysis.inputKind+
      " · tónustartomány "+recommendation.analysis.dynamicRange+"/255 · zajbecslés "+
      recommendation.analysis.highFrequencyResidual.toFixed(1)+"."+warningText;
    $("autoReferenceSummary").dataset.state=recommendation.warnings.length?"warning":"success";
    setStatus("Referencia-minőségű beállítások alkalmazva. Ellenőrizd az arcot és a szemeket az élő előnézeten.");
  } catch(error){const message="Automatikus minőségbeállítási hiba: "+(error?.message||String(error));$("autoReferenceSummary").textContent=message;$("autoReferenceSummary").dataset.state="error";setStatus(message);}
});

fileInput.addEventListener("change",async()=>{
  const file=fileInput.files?.[0]; if(!file)return;
  setStatus("Kép dekódolása…");
  try { await loadSource(file,file.name); }
  catch(error){setStatus(error.message);$("downloadDepth").disabled=true;}
});
for(const id of ["brightness","contrast","gamma","localContrast","noiseReduction","toneShadows","toneMidtones","toneHighlights","depth","depthMapping","depthGamma","edgePreserve","detailEnhance","spikeSuppression","detailProtection","cropLeft","cropTop","cropRight","cropBottom","invert"]) {
  const node=$(id);
  node.addEventListener("pointerdown",beginEdit); node.addEventListener("keydown",beginEdit);
  node.addEventListener("input",()=>{
    if(id==="invert") state.invertDepth=node.checked;
    else if(id==="depth") state.depthMm=Number(node.value);
    else if(id==="depthMapping") state.depthMapping=node.value;
    else if(["depthGamma","edgePreserve","detailEnhance","spikeSuppression","detailProtection"].includes(id)) state[id]=Number(node.value);
    else if(id.startsWith("crop")) {state[id]=Number(node.value);state.cropAspect="free";$("cropAspect").value="free";}
    else state[id]=Number(node.value);
    updateLabels(); schedulePortraitRender();
  });
  node.addEventListener("change",()=>commitEdit("Beállítás módosítása"));
}
for(const id of ["rotateLeft","rotateRight","flipX","flipY","resetCrop"]) $(id).addEventListener("click",()=>mutate("Kép transzformáció",()=>{
  if(id==="rotateLeft"){state.rotation=(state.rotation+270)%360;state.cropAspect="free";syncControls();}
  if(id==="rotateRight"){state.rotation=(state.rotation+90)%360;state.cropAspect="free";syncControls();}
  if(id==="flipX")state.flipX=!state.flipX;
  if(id==="flipY")state.flipY=!state.flipY;
  if(id==="resetCrop"){state.cropLeft=state.cropTop=state.cropRight=state.cropBottom=0;state.cropAspect="free";syncControls();}
}));
$("cropAspect").addEventListener("change",()=>mutate("Képarány beállítása",()=>applyAspectRatio($("cropAspect").value)));
$("maskPaint").addEventListener("click",()=>{maskToolValue=255;$("maskPaint").classList.add("tool-active");$("maskErase").classList.remove("tool-active");});
$("maskErase").addEventListener("click",()=>{maskToolValue=0;$("maskErase").classList.add("tool-active");$("maskPaint").classList.remove("tool-active");});
function canvasPoint(event,canvas) {
  const rect=canvas.getBoundingClientRect();
  return {x:(event.clientX-rect.left)/rect.width*canvas.width,y:(event.clientY-rect.top)/rect.height*canvas.height};
}
let lastStrokePoint=null;
function beginStroke(point){lastStrokePoint=point;return [point];}
function continueStroke(point,radius){
  const points=interpolateStrokePoints(lastStrokePoint||point,point,brushSpacing(radius));
  lastStrokePoint=point;return points;
}
function paintManualProtection(points) {
  const mode=$("manualProtectionMode").value;
  for(const point of points)paintPortraitProtectionStroke(state.manualProtectionMask,preparedImage.width,preparedImage.height,[point],{radius:Number($("maskBrush").value),strength:Number($("manualProtectionStrength").value)/100,hardness:.72,mode});
  if($("maskEnabled").checked)renderMaskOverlay(preparedImage);
  renderManualProtectionOverlay({reset:false});
  renderFaceLandmarkOverlay();
  drawRoiOverlay();
}
function renderManualProtectionOverlay({reset=true}={}) {
  if(!preparedImage||!state.manualProtectionMask)return;
  if(reset)sourceCtx.putImageData(new ImageData(new Uint8ClampedArray(preparedImage.data),preparedImage.width,preparedImage.height),0,0);
  const image=sourceCtx.getImageData(0,0,preparedImage.width,preparedImage.height);
  for(let p=0;p<state.manualProtectionMask.length;p++)if(state.manualProtectionMask[p]>0){const i=p*4;image.data[i]=Math.round(image.data[i]*.55+60*.45);image.data[i+1]=Math.round(image.data[i+1]*.55+190*.45);image.data[i+2]=Math.round(image.data[i+2]*.55+255*.45);}
  sourceCtx.putImageData(image,0,0);
}
function renderFaceLandmarkOverlay() {
  if(!preparedImage||state.faceLandmarkGeometryKey!==makeMaskGeometryKey(preparedImage.width,preparedImage.height))return;
  const candidate=state.faceLandmarkAnalysis?.candidates?.[0],landmarks={...(candidate?.landmarks||{}),...(state.faceLandmarkOverrides||{})};
  const labels={leftEye:"Bal szem",rightEye:"Jobb szem",nose:"Orr",mouth:"Száj"};
  sourceCtx.save();sourceCtx.lineWidth=Math.max(1,preparedImage.width/500);sourceCtx.font=Math.max(10,preparedImage.width/90)+"px sans-serif";
  for(const [key,point] of Object.entries(landmarks)){
    if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y))continue;
    sourceCtx.strokeStyle=point.source==="manual"?"#f59e0b":"#22c1a6";sourceCtx.fillStyle=sourceCtx.strokeStyle;
    sourceCtx.beginPath();sourceCtx.arc(point.x,point.y,Math.max(3,preparedImage.width/140),0,Math.PI*2);sourceCtx.stroke();
    sourceCtx.fillText(labels[key]||key,point.x+5,point.y-5);
  }
  sourceCtx.restore();
}
function updateRoi(point) {
  const x=Math.max(0,Math.min(preparedImage.width,point.x)),y=Math.max(0,Math.min(preparedImage.height,point.y));
  const x0=Math.min(roiStart.x,x),y0=Math.min(roiStart.y,y);
  state.roi={x:x0/preparedImage.width,y:y0/preparedImage.height,width:Math.abs(x-roiStart.x)/preparedImage.width,height:Math.abs(y-roiStart.y)/preparedImage.height};
}
sourceCanvas.addEventListener("pointerdown",event=>{
  if(!preparedImage||!event.isPrimary)return;
  if($("faceCorrectionEnabled").checked) {
    const target=$("faceLandmarkTarget").value,point=canvasPoint(event,sourceCanvas),geometryKey=makeMaskGeometryKey(preparedImage.width,preparedImage.height);
    beginEdit();
    if(state.faceLandmarkGeometryKey!==geometryKey){state.faceLandmarkAnalysis={candidates:[],method:"manual-correction"};state.faceLandmarkOverrides={};}
    state.faceLandmarkOverrides={...(state.faceLandmarkOverrides||{}),[target]:{...point,confidence:1,source:"manual"}};
    state.faceLandmarkGeometryKey=geometryKey;
    manualLandmarkPointerActive=true;sourceCanvas.setPointerCapture(event.pointerId);renderFaceLandmarkOverlay();return;
  }
  if($("manualProtectionEnabled").checked) {
    manualProtectionPointerActive=true;sourceCanvas.setPointerCapture(event.pointerId);beginEdit();
    paintManualProtection(beginStroke(canvasPoint(event,sourceCanvas)));return;
  }
  if($("layerMaskEnabled").checked) {
    const layer=getSelectedLayer();if(!layer)return;
    layerMaskPointerActive=true;sourceCanvas.setPointerCapture(event.pointerId);beginEdit();
    const [p]=beginStroke(canvasPoint(event,sourceCanvas));
    paintPortraitLayerMask(layer,{...p,radius:Number($("maskBrush").value),value:maskToolValue});renderLayerPreview();return;
  }
  if($("roiEnabled").checked) {
    roiPointerActive=true;sourceCanvas.setPointerCapture(event.pointerId);beginEdit();
    roiStart=canvasPoint(event,sourceCanvas);updateRoi(roiStart);render({useWorker:false});return;
  }
  if(!$("maskEnabled").checked)return;
  maskPointerActive=true;sourceCanvas.setPointerCapture(event.pointerId);beginEdit();
  const [p]=beginStroke(canvasPoint(event,sourceCanvas));
  paintMask(state.backgroundMask,preparedImage.width,preparedImage.height,{...p,radius:Number($("maskBrush").value),value:maskToolValue});render({useWorker:false});
});
sourceCanvas.addEventListener("pointermove",event=>{
  if(!event.isPrimary)return;
  if(manualProtectionPointerActive){paintManualProtection(continueStroke(canvasPoint(event,sourceCanvas),Number($("maskBrush").value)));return;}
  if(layerMaskPointerActive){const layer=getSelectedLayer();if(layer){for(const p of continueStroke(canvasPoint(event,sourceCanvas),Number($("maskBrush").value)))paintPortraitLayerMask(layer,{...p,radius:Number($("maskBrush").value),value:maskToolValue});renderLayerPreview();}return;}
  if(roiPointerActive){updateRoi(canvasPoint(event,sourceCanvas));render({useWorker:false});return;}
  if(!maskPointerActive)return;
  for(const p of continueStroke(canvasPoint(event,sourceCanvas),Number($("maskBrush").value)))paintMask(state.backgroundMask,preparedImage.width,preparedImage.height,{...p,radius:Number($("maskBrush").value),value:maskToolValue});render({useWorker:false});
});
sourceCanvas.addEventListener("pointerup",event=>{if(!event.isPrimary)return;
  if(manualLandmarkPointerActive){manualLandmarkPointerActive=false;commitEdit("Kézi arcpont-korrekció");return;}
  if(manualProtectionPointerActive){manualProtectionPointerActive=false;commitEdit("Kézi részletvédelem festése");return;}
  if(layerMaskPointerActive){layerMaskPointerActive=false;commitEdit("Rétegmaszk festése");return;}
  if(roiPointerActive){roiPointerActive=false;roiStart=null;commitEdit("ROI kijelölése");return;}
  if(maskPointerActive){maskPointerActive=false;commitEdit("Háttérmaszk festése");}
});
sourceCanvas.addEventListener("pointercancel",event=>{if(!event.isPrimary)return;
  if(manualLandmarkPointerActive){manualLandmarkPointerActive=false;commitEdit("Kézi arcpont-korrekció");return;}
  if(manualProtectionPointerActive){manualProtectionPointerActive=false;commitEdit("Kézi részletvédelem festése");return;}
  if(layerMaskPointerActive){layerMaskPointerActive=false;commitEdit("Rétegmaszk festése");return;}
  if(roiPointerActive){roiPointerActive=false;roiStart=null;commitEdit("ROI kijelölése");}
  if(maskPointerActive){maskPointerActive=false;commitEdit("Háttérmaszk festése");}
});
function applyDepthBrush(points) {
  const radius=Number($("depthBrush").value), value=Number($("depthBrushValueInput").value);
  const effectiveMask=createEffectiveMask(depthMap.width,depthMap.height);
  for(const point of points) {
  paintDepth(depthMap,{...point,radius,value,strength:.9});
  const cx=Math.round(point.x),cy=Math.round(point.y),r=Math.max(1,Math.round(radius));
  for(let y=Math.max(0,cy-r);y<=Math.min(depthMap.height-1,cy+r);y++)
    for(let x=Math.max(0,cx-r);x<=Math.min(depthMap.width-1,cx+r);x++) {
      if(Math.hypot(x-cx,y-cy)>r)continue;
      const index=y*depthMap.width+x;
      if(effectiveMask?.[index]>=128) {
        depthMap.depth[index]=0;state.depthTouched[index]=0;
      } else state.depthTouched[index]=1;
      const i=index*4,v=depthMap.depth[index];
      depthMap.imageData.data[i]=depthMap.imageData.data[i+1]=depthMap.imageData.data[i+2]=v;
    }
  }
  state.depthCorrections.set(depthMap.depth);
}
depthCanvas.addEventListener("pointerdown",event=>{
  if(!event.isPrimary||!$("depthBrushEnabled").checked||!depthMap)return;
  depthPointerActive=true;depthCanvas.setPointerCapture(event.pointerId);beginEdit();
  applyDepthBrush(beginStroke(canvasPoint(event,depthCanvas)));renderDepthOnly();
});
depthCanvas.addEventListener("pointermove",event=>{
  if(!event.isPrimary||!depthPointerActive||!$("depthBrushEnabled").checked||!depthMap)return;
  applyDepthBrush(continueStroke(canvasPoint(event,depthCanvas),Number($("depthBrush").value)));renderDepthOnly();
});
function renderDepthOnly(){
  if(!depthMap)return;
  depthCtx.putImageData(new ImageData(new Uint8ClampedArray(depthMap.imageData.data),depthMap.width,depthMap.height),0,0);
}
depthCanvas.addEventListener("pointerup",event=>{if(!event.isPrimary)return;if(depthPointerActive){depthPointerActive=false;commitEdit("Mélységfestés");}});
depthCanvas.addEventListener("pointercancel",event=>{if(!event.isPrimary)return;if(depthPointerActive){depthPointerActive=false;commitEdit("Mélységfestés");}});
$("undoBtn").addEventListener("click",()=>{
  if(!history.length)return;redo.push(snapshot());restoreSnapshot(history.pop());
  $("historyStatus").textContent="Visszavonva";updateHistoryButtons();
});
$("redoBtn").addEventListener("click",()=>{
  if(!redo.length)return;history.push(snapshot());restoreSnapshot(redo.pop());
  $("historyStatus").textContent="Újra végrehajtva";updateHistoryButtons();
});
$("resetAll").addEventListener("click",()=>{if(!rawImage)return;mutate("Minden beállítás visszaállítása",()=>{
  state=createDefaultEditState();state.cropLeft=state.cropTop=state.cropRight=state.cropBottom=0;
  state.backgroundMask=new Uint8Array(preparedImage.width*preparedImage.height);
  state.depthCorrections=new Uint8Array(preparedImage.width*preparedImage.height);state.depthTouched=new Uint8Array(preparedImage.width*preparedImage.height);
  maskGeometryKey="";syncControls();
});});
$("downloadDepth").addEventListener("click",()=>{
  if(!depthMap)return;
  const canvas=document.createElement("canvas");canvas.width=depthMap.width;canvas.height=depthMap.height;
  canvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(depthMap.imageData.data),depthMap.width,depthMap.height),0,0);
  canvas.toBlob(blob=>{
    if(!blob){setStatus("A PNG export nem sikerült.");return;}
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="portrait-depth-map.png";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);setStatus("A mélységtérkép PNG exportja elkészült.");
  },"image/png");
});
$("saveProject").addEventListener("click",async()=>{
  if(!sourceBlob){setStatus("Mentéshez előbb tölts be egy portrét.");return;}
  try {
    await savePortraitProject({name:$("portraitFileName").textContent||"Portré projekt",sourceBlob,state});
    setStatus("A projekt helyben, az IndexedDB tárban elmentve.");
  } catch(error){setStatus("Projektmentési hiba: "+error.message);}
});
$("loadProject").addEventListener("click",async()=>{
  try {
    const project=await loadPortraitProject();
    if(!project){setStatus("Nem található korábban mentett portréprojekt.");return;}
    if(!project.sourceBlob)throw new Error("A mentett projektből hiányzik a forráskép.");
    await loadSource(project.sourceBlob,project.name);
    state={...createDefaultEditState(),...project.state};
    selectedLayerId=state.layerStack?.layers?.at(-1)?.id||"portrait";
    applyGeometrySettings();syncControls();primeMaskGeometryKey();render();setStatus("A mentett portréprojekt betöltve.");
  } catch(error){setStatus("Projektbetöltési hiba: "+error.message);}
});

// M4 – rétegpanel
$("addLayer").addEventListener("click",()=>{
  if(!depthMap)return;
  beginEdit();
  if(!state.layerStack)state.layerStack=createPortraitLayerStack(depthMap.width,depthMap.height);
  const id="layer-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,6);
  if(state.layerStack.layers.length>=32){setStatus("Legfeljebb 32 réteg használható egy portréprojektben.");return;}
  const layer=createPortraitLayer({id,name:"Új réteg "+(state.layerStack.layers.length+1),width:depthMap.width,height:depthMap.height,reliefMm:1});
  state.layerStack.layers.push(layer);selectedLayerId=id;commitEdit("Réteg létrehozása");renderLayerPreview();setStatus("Új üres réteg létrehozva. A maszkfestéshez kapcsold be a rétegmaszk szerkesztését.");
});
$("featherLayerMask").addEventListener("click",()=>{const layer=getSelectedLayer();if(!layer)return;beginEdit();featherPortraitLayerMask(layer,{radius:Number($("layerFeatherRadius").value)});commitEdit("Rétegmaszk széleinek lágyítása");renderLayerPreview();});
$("deleteLayer").addEventListener("click",()=>{
  const stack=state.layerStack;if(!stack||stack.layers.length<=1)return;
  beginEdit();
  const index=stack.layers.findIndex(layer=>layer.id===selectedLayerId);if(index<0)return;
  stack.layers.splice(index,1);selectedLayerId=stack.layers[Math.max(0,index-1)].id;commitEdit("Réteg törlése");renderLayerPreview();
});
$("moveLayerUp").addEventListener("click",()=>{
  const layers=state.layerStack?.layers,index=layers?.findIndex(layer=>layer.id===selectedLayerId);
  if(!layers||index<0||index>=layers.length-1)return;
  beginEdit();[layers[index],layers[index+1]]=[layers[index+1],layers[index]];commitEdit("Réteg előrébb helyezése");renderLayerPreview();
});
$("moveLayerDown").addEventListener("click",()=>{
  const layers=state.layerStack?.layers,index=layers?.findIndex(layer=>layer.id===selectedLayerId);
  if(!layers||index<=0)return;
  beginEdit();[layers[index],layers[index-1]]=[layers[index-1],layers[index]];commitEdit("Réteg hátrébb helyezése");renderLayerPreview();
});
$("layerSelect").addEventListener("change",()=>{selectedLayerId=$("layerSelect").value;syncLayerControls();});
$("layerVisible").addEventListener("change",()=>{const layer=getSelectedLayer();if(layer){beginEdit();layer.visible=$("layerVisible").checked;commitEdit("Réteg láthatósága");renderLayerPreview();}});
for(const [id,key] of [["layerOpacity","opacity"],["layerZOffset","zOffsetMm"],["layerRelief","reliefMm"]]) {
  $(id).addEventListener("pointerdown",beginEdit);$(id).addEventListener("keydown",beginEdit);
  $(id).addEventListener("input",()=>{const layer=getSelectedLayer();if(!layer)return;layer[key]=Number($(id).value);syncLayerControls();renderLayerPreview();});
  $(id).addEventListener("change",()=>commitEdit("Rétegparaméter módosítása"));
}
$("clearRoi").addEventListener("click",()=>mutate("ROI törlése",()=>{state.roi=null;}));
$("roiLimitDepth").addEventListener("change",render);
$("maskBrush").addEventListener("input",updateLabels);
$("depthBrush").addEventListener("input",updateLabels);
$("depthBrushValueInput").addEventListener("input",updateLabels);
$("maskEnabled").addEventListener("change",render);
$("depthBrushEnabled").addEventListener("change",()=>setStatus($("depthBrushEnabled").checked?"Mélységfestő aktív: a mélységtérképen húzással korrigálhatsz.":"Mélységfestő kikapcsolva."));
updateLabels();updateHistoryButtons();

for(const id of ["reliefWidthMm","reliefHeightMm","baseThicknessMm","frameShape","frameWidthMm","frameHeightMm","frameBorderMm","frameThicknessMm","frameCornerMm","frameClearanceMm","frameOverlapMm","frameCustomContour","frameProfileStyle","frameProfileWidthMm","frameProfileHeightMm"]){
 $(id).addEventListener("pointerdown",beginEdit);$(id).addEventListener("keydown",beginEdit);
 $(id).addEventListener("change",()=>{state.geometrySettings=readGeometrySettings();commitEdit("Geometria és keret paraméterezése");if(depthMap)schedulePortrait3DPreview(80);});
}
$("generate3DPreview").addEventListener("click",()=>{if(previewTimer){clearTimeout(previewTimer);previewTimer=0;}generatePortrait3DPreview();});

$("exportSTL").addEventListener("click",()=>exportPortrait("stl"));
$("export3MF").addEventListener("click",()=>exportPortrait("3mf"));
