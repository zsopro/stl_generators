import {
  createDefaultEditState, transformRgba, cropRgba, prepareImage,
  buildDepthMap, paintDepth, paintMask, calculateHistogram
} from "./core/portraitImageEngine.js";
import { savePortraitProject, loadPortraitProject } from "./core/portraitProjectStore.js";

const $ = id => document.getElementById(id);
const fileInput = $("portraitFile");
const sourceCanvas = $("sourceCanvas"), depthCanvas = $("depthCanvas");
const sourceCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });
const depthCtx = depthCanvas.getContext("2d", { willReadFrequently: true });
const histogramCanvas = $("histogramCanvas"), histogramCtx = histogramCanvas.getContext("2d");
const MAX_FILE_BYTES = 30 * 1024 * 1024, MAX_SIDE = 2048, HISTORY_LIMIT = 20;
let sourceBlob = null, sourceBitmap = null, rawImage = null, preparedImage = null, depthMap = null;
let state = createDefaultEditState(), history = [], redo = [], pendingSnapshot = null;
let maskToolValue = 255, pointerActive = false, renderToken = 0;

const controls = ["brightness","contrast","gamma","localContrast","depth","invert","cropLeft","cropTop","cropRight","cropBottom"];
const clone = value => typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value));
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
  syncControls(); render();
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
  const left = Number($("cropLeft").value) / 100, top = Number($("cropTop").value) / 100;
  const right = Number($("cropRight").value) / 100, bottom = Number($("cropBottom").value) / 100;
  return { x:left, y:top, width:Math.max(.05,1-left-right), height:Math.max(.05,1-top-bottom) };
}
function syncControls() {
  for (const id of controls) {
    const node = $(id);
    if (id === "invert") node.checked = Boolean(state.invertDepth);
    else if (id === "depth") node.value = String(state.depthMm);
    else if (id === "brightness" || id === "contrast" || id === "gamma" || id === "localContrast") node.value = String(state[id]);
  }
  $("cropLeft").value = String(state.cropLeft ?? 0); $("cropTop").value = String(state.cropTop ?? 0);
  $("cropRight").value = String(state.cropRight ?? 0); $("cropBottom").value = String(state.cropBottom ?? 0);
  updateLabels();
}
function updateLabels() {
  $("brightnessValue").textContent = String($("brightness").value);
  $("contrastValue").textContent = $("contrast").value + "%";
  $("gammaValue").textContent = Number($("gamma").value).toFixed(2);
  $("localContrastValue").textContent = $("localContrast").value + "%";
  $("depthValue").textContent = $("depth").value + " mm";
  for (const id of ["cropLeft","cropTop","cropRight","cropBottom"]) $(id+"Value").textContent = $(id).value + "%";
  $("maskBrushValue").textContent = $("maskBrush").value + " px";
  $("depthBrushValue").textContent = $("depthBrush").value + " px";
  $("depthPaintValue").textContent = $("depthBrushValueInput").value + " / 255";
}
function getProcessedImage() {
  if (!rawImage) return null;
  const transformed = transformRgba(rawImage, { rotation: state.rotation, flipX: state.flipX, flipY: state.flipY });
  const cropped = cropRgba(transformed, currentCrop());
  return prepareImage(cropped, state);
}
function ensureMasks(width, height) {
  const length = width * height;
  if (!(state.backgroundMask instanceof Uint8Array) || state.backgroundMask.length !== length) state.backgroundMask = new Uint8Array(length);
  if (!(state.depthCorrections instanceof Uint8Array) || state.depthCorrections.length !== length) state.depthCorrections = new Uint8Array(length);
  if (!(state.depthTouched instanceof Uint8Array) || state.depthTouched.length !== length) state.depthTouched = new Uint8Array(length);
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
function renderMaskOverlay(image) {
  const overlay = sourceCtx.createImageData(image.width,image.height);
  for(let p=0;p<state.backgroundMask.length;p++) if(state.backgroundMask[p]>=128) {
    const i=p*4; overlay.data[i]=255; overlay.data[i+1]=75; overlay.data[i+2]=90; overlay.data[i+3]=92;
  }
  sourceCtx.putImageData(overlay,0,0);
}
function render() {
  if (!rawImage) return;
  const token = ++renderToken;
  try {
    preparedImage = getProcessedImage();
    if (token !== renderToken) return;
    ensureMasks(preparedImage.width,preparedImage.height);
    sourceCanvas.width=preparedImage.width; sourceCanvas.height=preparedImage.height;
    sourceCtx.putImageData(new ImageData(new Uint8ClampedArray(preparedImage.data),preparedImage.width,preparedImage.height),0,0);
    if ($("maskEnabled").checked) renderMaskOverlay(preparedImage);
    depthMap = buildDepthMap(preparedImage,{depthMm:state.depthMm,invertDepth:state.invertDepth,backgroundMask:state.backgroundMask});
    for(let p=0;p<depthMap.depth.length;p++) if(state.depthTouched[p]) {
      depthMap.depth[p]=state.depthCorrections[p]; const i=p*4,v=depthMap.depth[p];
      depthMap.imageData.data[i]=depthMap.imageData.data[i+1]=depthMap.imageData.data[i+2]=v;
    }
    depthCanvas.width=depthMap.width; depthCanvas.height=depthMap.height;
    depthCtx.putImageData(new ImageData(new Uint8ClampedArray(depthMap.imageData.data),depthMap.width,depthMap.height),0,0);
    $("sourceCanvas").style.display=$("depthCanvas").style.display="block";
    $("sourcePlaceholder").hidden=$("depthPlaceholder").hidden=true;
    $("imageDimensions").textContent=preparedImage.width+" × "+preparedImage.height+" px";
    $("downloadDepth").disabled=false;
    renderHistogram(preparedImage); updateLabels();
    setStatus("Kész · "+preparedImage.width+" × "+preparedImage.height+" px · "+state.depthMm+" mm relief tartomány.");
  } catch(error) { setStatus("Feldolgozási hiba: "+error.message); console.error(error); }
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
  sourceBlob=blob; rawImage=image; state=createDefaultEditState();
  state.depthMm=Number($("depth").value)||8;
  state.cropLeft=state.cropTop=state.cropRight=state.cropBottom=0;
  state.backgroundMask=new Uint8Array(image.width*image.height);
  state.depthCorrections=new Uint8Array(image.width*image.height);
  state.depthTouched=new Uint8Array(image.width*image.height);
  history=[];redo=[];pendingSnapshot=null;
  $("portraitFileName").textContent=name||"Betöltött kép";
  syncControls(); updateHistoryButtons(); render();
}
fileInput.addEventListener("change",async()=>{
  const file=fileInput.files?.[0]; if(!file)return;
  setStatus("Kép dekódolása…");
  try { await loadSource(file,file.name); }
  catch(error){setStatus(error.message);$("downloadDepth").disabled=true;}
});
for(const id of ["brightness","contrast","gamma","localContrast","depth","cropLeft","cropTop","cropRight","cropBottom","invert"]) {
  const node=$(id);
  node.addEventListener("pointerdown",beginEdit); node.addEventListener("keydown",beginEdit);
  node.addEventListener("input",()=>{
    if(id==="invert") state.invertDepth=node.checked;
    else if(id==="depth") state.depthMm=Number(node.value);
    else if(id.startsWith("crop")) state[id]=Number(node.value);
    else state[id]=Number(node.value);
    updateLabels(); render();
  });
  node.addEventListener("change",()=>commitEdit("Beállítás módosítása"));
}
for(const id of ["rotateLeft","rotateRight","flipX","flipY","resetCrop"]) $(id).addEventListener("click",()=>mutate("Kép transzformáció",()=>{
  if(id==="rotateLeft")state.rotation=(state.rotation+270)%360;
  if(id==="rotateRight")state.rotation=(state.rotation+90)%360;
  if(id==="flipX")state.flipX=!state.flipX;
  if(id==="flipY")state.flipY=!state.flipY;
  if(id==="resetCrop"){state.cropLeft=state.cropTop=state.cropRight=state.cropBottom=0;syncControls();}
}));
$("maskPaint").addEventListener("click",()=>{maskToolValue=255;$("maskPaint").classList.add("tool-active");$("maskErase").classList.remove("tool-active");});
$("maskErase").addEventListener("click",()=>{maskToolValue=0;$("maskErase").classList.add("tool-active");$("maskPaint").classList.remove("tool-active");});
function canvasPoint(event,canvas) {
  const rect=canvas.getBoundingClientRect();
  return {x:(event.clientX-rect.left)/rect.width*canvas.width,y:(event.clientY-rect.top)/rect.height*canvas.height};
}
sourceCanvas.addEventListener("pointerdown",event=>{
  if(!$("maskEnabled").checked||!preparedImage)return;
  pointerActive=true;sourceCanvas.setPointerCapture(event.pointerId);beginEdit();
  const p=canvasPoint(event,sourceCanvas);
  paintMask(state.backgroundMask,preparedImage.width,preparedImage.height,{...p,radius:Number($("maskBrush").value),value:maskToolValue});render();
});
sourceCanvas.addEventListener("pointermove",event=>{
  if(!pointerActive)return;const p=canvasPoint(event,sourceCanvas);
  paintMask(state.backgroundMask,preparedImage.width,preparedImage.height,{...p,radius:Number($("maskBrush").value),value:maskToolValue});render();
});
sourceCanvas.addEventListener("pointerup",()=>{if(pointerActive){pointerActive=false;commitEdit("Háttérmaszk festése");}});
sourceCanvas.addEventListener("pointercancel",()=>{pointerActive=false;commitEdit("Háttérmaszk festése");});
depthCanvas.addEventListener("pointerdown",event=>{
  if(!$("depthBrushEnabled").checked||!depthMap)return;
  pointerActive=true;depthCanvas.setPointerCapture(event.pointerId);beginEdit();
  const p=canvasPoint(event,depthCanvas);
  paintDepth(depthMap,{...p,radius:Number($("depthBrush").value),value:Number($("depthBrushValueInput").value),strength:.9});
  state.depthCorrections.set(depthMap.depth);state.depthTouched.fill(1);renderDepthOnly();
});
depthCanvas.addEventListener("pointermove",event=>{
  if(!pointerActive||!$("depthBrushEnabled").checked||!depthMap)return;
  const p=canvasPoint(event,depthCanvas);
  paintDepth(depthMap,{...p,radius:Number($("depthBrush").value),value:Number($("depthBrushValueInput").value),strength:.9});
  state.depthCorrections.set(depthMap.depth);
  // Only pixels changed by the brush are marked; unchanged pixels remain generated from the image.
  for(let i=0;i<depthMap.depth.length;i++) if(depthMap.depth[i]!==state.depthCorrections[i]) state.depthTouched[i]=1;
  renderDepthOnly();
});
function renderDepthOnly(){
  if(!depthMap)return;
  depthCtx.putImageData(new ImageData(new Uint8ClampedArray(depthMap.imageData.data),depthMap.width,depthMap.height),0,0);
}
depthCanvas.addEventListener("pointerup",()=>{if(pointerActive){pointerActive=false;commitEdit("Mélységfestés");}});
depthCanvas.addEventListener("pointercancel",()=>{pointerActive=false;commitEdit("Mélységfestés");});
$("undoBtn").addEventListener("click",()=>{
  if(!history.length)return;redo.push(snapshot());restoreSnapshot(history.pop());
  $("historyStatus").textContent="Visszavonva";updateHistoryButtons();
});
$("redoBtn").addEventListener("click",()=>{
  if(!redo.length)return;history.push(snapshot());restoreSnapshot(redo.pop());
  $("historyStatus").textContent="Újra végrehajtva";updateHistoryButtons();
});
$("resetAll").addEventListener("click",()=>{if(!rawImage)return;mutate("Minden beállítás visszaállítása",()=>{
  state=createDefaultEditState();state.backgroundMask=new Uint8Array(rawImage.width*rawImage.height);
  state.depthCorrections=new Uint8Array(rawImage.width*rawImage.height);state.depthTouched=new Uint8Array(rawImage.width*rawImage.height);
  syncControls();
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
    await loadSource(project.sourceBlob,project.name);
    state={...createDefaultEditState(),...project.state};
    syncControls();render();setStatus("A mentett portréprojekt betöltve.");
  } catch(error){setStatus("Projektbetöltési hiba: "+error.message);}
});
$("maskBrush").addEventListener("input",updateLabels);
$("depthBrush").addEventListener("input",updateLabels);
$("depthBrushValueInput").addEventListener("input",updateLabels);
$("maskEnabled").addEventListener("change",render);
$("depthBrushEnabled").addEventListener("change",()=>setStatus($("depthBrushEnabled").checked?"Mélységfestő aktív: a mélységtérképen húzással korrigálhatsz.":"Mélységfestő kikapcsolva."));
updateLabels();updateHistoryButtons();
