import { runImageAnalysis, cancelImageAnalysis } from "./imageAnalysisWorkerClient.js?v=m06-15-worker-fallback-20261211-1";
import { createImageAnalysisInput } from "./imageAnalysisAdapter.js";
import { createVectorDocumentFromAnalysis } from "./imageAnalysisVectorAdapter.js?v=m06-vector-multiregion-20261211-1";
import { buildAnalysisRegionExtrusionAsset } from "./imageAnalysisExtrusionBuilder.js";
import { storeM06VectorHandoff } from "./vector/m06ImportBridge.js";

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export class ImageAnalysisUI {
  constructor(host,getPreparedImage) {
    this.host=host; this.getPreparedImage=getPreparedImage; this.source=null; this.result=null; this.selectedRegionId=null; this.selectedRegionIds=new Set(); this.analysisRequestId=0; this.busy=false;
    this.mount();
  }
  mount() {
    if(!this.host||this.host.querySelector("#m06AnalysisPanel")) return;
    const panel=document.createElement("section");
    panel.id="m06AnalysisPanel"; panel.className="control-group m06-analysis-panel";
    panel.innerHTML=`
      <div class="m06-heading"><div><h4>M06 · Képelemzés</h4><small>Az M05 előkészített képének elemzése</small></div><span class="m06-version">M06.14</span></div>
      <div class="m06-controls">
        <label>Küszöbölés<select data-m06="threshold"><option value="otsu">Automatikus (Otsu)</option><option value="manual">Kézi</option><option value="local">Adaptív / lokális</option></select></label>
        <label class="m06-manual-threshold" hidden>Küszöbérték<input data-m06="thresholdValue" type="range" min="0" max="255" value="127"><output data-m06="thresholdOutput">127</output></label>
        <label class="m06-local-setting" hidden>Lokális ablakméret<input data-m06="localWindow" type="number" min="3" max="501" step="2" value="31"></label>
        <label class="m06-local-setting" hidden>Lokális eltolás<input data-m06="localBias" type="number" min="-100" max="100" step="1" value="0"></label>
        <label class="m06-check"><input data-m06="invert" type="checkbox"> Sötét területek felismerése</label>
        <label>Minimális régióméret (pixel)<input data-m06="minArea" type="number" min="1" max="1000000" value="3"></label>
        <label>Elemzés módja<select data-m06="mode"><option value="luminance">Fényesség alapú</option><option value="color">Színalapú régiók</option></select></label>
        <label class="m06-color-setting" hidden>Színeltérés tűrése<input data-m06="colorDistance" type="range" min="0" max="442" value="36"><output data-m06="colorDistanceOutput">36</output></label>
        <label>Kapcsolódás<select data-m06="connectivity"><option value="4">4 szomszéd</option><option value="8">8 szomszéd</option></select></label>
        <label>Kontúregyszerűsítés<input data-m06="simplifyTolerance" type="range" min="0" max="4" step="0.25" value="0.75"><output data-m06="simplifyOutput">0.75 px</output></label>
        <div class="m06-actions"><button type="button" class="ghost-btn" data-m06="run">Elemzés újrafuttatása</button><button type="button" class="ghost-btn" data-m06="cancel" disabled>Megszakítás</button></div>
        <div class="m06-vector-actions"><button type="button" class="primary-btn" data-m06="vector-preview" disabled>Vektoros import előnézete</button><button type="button" class="ghost-btn" data-m06="extrude-3d" disabled>Régiók 3D exportja (3MF)</button></div>
        <label class="m06-extrusion-setting">3D vastagság (mm)<input data-m06="extrusionThickness" type="number" min="0.2" max="100" step="0.1" value="2"></label>
        <label class="m06-extrusion-setting">Méretarány (mm/képpont)<input data-m06="extrusionScale" type="number" min="0.01" max="10" step="0.01" value="0.2"></label>
        <label class="m06-extrusion-setting">3MF szeletelő-festés<select data-m06="extrusionSlicer"><option value="bambu">Bambu Studio / OrcaSlicer</option><option value="prusa">PrusaSlicer</option><option value="generic">Általános 3MF</option></select></label>
      </div>
      <div class="m06-previews">
        <div><strong>Előkészített kép (M05)</strong><canvas data-m06="source" width="240" height="240"></canvas></div>
        <div><strong>Szegmentálás és kontúrok</strong><canvas data-m06="result" width="240" height="240"></canvas></div>
      </div>
      <div class="m06-summary" data-m06="summary" aria-live="polite">Tölts be képet az elemzés indításához.</div>
      <div class="m06-histogram-wrap"><strong>Tónuselőfordulás</strong><canvas data-m06="histogram" width="480" height="88"></canvas></div>
      <div class="m06-region-layout">
        <div><strong>Felismerési régiók</strong><div class="m06-region-list" data-m06="regions"><p class="m06-empty">Még nincs elemzési eredmény.</p></div></div>
        <div class="m06-region-details" data-m06="details"><strong>Régió részletei</strong><p>Válassz ki egy régiót.</p></div>
      </div>
      <small class="m06-footnote">Az eredeti kép változatlan. A koordináták az M05 előkészített raszterének pixelkoordinátái.</small>`;
    this.host.append(panel); this.panel=panel;
    const vectorDialog=document.createElement("dialog");vectorDialog.id="m06VectorImportDialog";vectorDialog.className="m06-vector-dialog";
    vectorDialog.innerHTML=`<form method="dialog" class="m06-vector-dialog-card"><div class="m06-heading"><div><h3>Vektoros import előnézete</h3><small>M06 → Vector Editor</small></div><button type="button" data-m06-dialog-close aria-label="Bezárás">×</button></div><label class="m06-region-import-option"><input type="checkbox" data-m06-selected-only> Csak a kijelölt régiók importálása</label><div data-m06-vector-summary></div><div data-m06-vector-warnings></div><div class="m06-dialog-actions"><button type="button" class="ghost-btn" data-m06-dialog-close>Mégse</button><button type="button" class="primary-btn" data-m06-vector-import>Importálás a vektorszerkesztőbe</button></div></form>`;
    document.body.append(vectorDialog);this.vectorDialog=vectorDialog;
    vectorDialog.querySelectorAll("[data-m06-dialog-close]").forEach(button=>button.addEventListener("click",()=>vectorDialog.close()));
    vectorDialog.querySelector("[data-m06-selected-only]").addEventListener("change",()=>{if(vectorDialog.open)this.showVectorImportPreview();});
    vectorDialog.addEventListener("click",event=>{if(event.target===vectorDialog)vectorDialog.close();});
    panel.querySelector('[data-m06="vector-preview"]').addEventListener("click",()=>this.showVectorImportPreview());
    vectorDialog.querySelector('[data-m06-vector-import]').addEventListener("click",()=>this.openVectorEditorWithImport());
    this.sourceCanvas=panel.querySelector('[data-m06="source"]'); this.resultCanvas=panel.querySelector('[data-m06="result"]');
    this.histogramCanvas=panel.querySelector('[data-m06="histogram"]'); this.summary=panel.querySelector('[data-m06="summary"]');
    this.regionList=panel.querySelector('[data-m06="regions"]'); this.details=panel.querySelector('[data-m06="details"]');
    this.thresholdSelect=panel.querySelector('[data-m06="threshold"]'); this.thresholdValue=panel.querySelector('[data-m06="thresholdValue"]');
    this.thresholdOutput=panel.querySelector('[data-m06="thresholdOutput"]'); this.manualThreshold=panel.querySelector(".m06-manual-threshold"); this.localSettings=panel.querySelectorAll(".m06-local-setting"); this.colorSetting=panel.querySelector(".m06-color-setting"); this.modeSelect=panel.querySelector('[data-m06="mode"]'); this.localWindow=panel.querySelector('[data-m06="localWindow"]'); this.localBias=panel.querySelector('[data-m06="localBias"]'); this.colorDistance=panel.querySelector('[data-m06="colorDistance"]'); this.colorDistanceOutput=panel.querySelector('[data-m06="colorDistanceOutput"]'); this.simplifyTolerance=panel.querySelector('[data-m06="simplifyTolerance"]'); this.simplifyOutput=panel.querySelector('[data-m06="simplifyOutput"]');
    this.thresholdSelect.addEventListener("change",()=>{this.manualThreshold.hidden=this.thresholdSelect.value!=="manual";this.localSettings.forEach(el=>el.hidden=this.thresholdSelect.value!=="local");this.run();});
    this.thresholdValue.addEventListener("input",()=>{this.thresholdOutput.value=this.thresholdValue.value;if(this.thresholdSelect.value==="manual")this.run();});
    panel.querySelector('[data-m06="invert"]').addEventListener("change",()=>this.run());
    panel.querySelector('[data-m06="minArea"]').addEventListener("change",()=>this.run());
    panel.querySelector('[data-m06="connectivity"]').addEventListener("change",()=>this.run());
    this.modeSelect.addEventListener("change",()=>{this.colorSetting.hidden=this.modeSelect.value!=="color";this.run();});
    this.localWindow.addEventListener("change",()=>this.run());this.localBias.addEventListener("change",()=>this.run());
    this.colorDistance.addEventListener("input",()=>{this.colorDistanceOutput.value=this.colorDistance.value;if(this.modeSelect.value==="color")this.run();});
    this.simplifyTolerance.addEventListener("input",()=>{this.simplifyOutput.value=this.simplifyTolerance.value+" px";this.run();});
    panel.querySelector('[data-m06="run"]').addEventListener("click",()=>this.run());
    panel.querySelector('[data-m06="cancel"]').addEventListener("click",()=>this.cancel());
    this.extrusionThickness=panel.querySelector('[data-m06="extrusionThickness"]');
    this.extrusionScale=panel.querySelector('[data-m06="extrusionScale"]');
    this.extrusionSlicer=panel.querySelector('[data-m06="extrusionSlicer"]');
    panel.querySelector('[data-m06="extrude-3d"]').addEventListener("click",()=>this.exportRegions3MF());
    this.resultCanvas.addEventListener("click",e=>this.selectAtCanvasPoint(e));
  }
  showVectorImportPreview() {
    if(!this.result||this.busy)return;
    this.pendingVectorImport=null;
    try{
      const width=100,height=100,artWidth=80,artHeight=80;
      const selectedOnly=this.vectorDialog.querySelector("[data-m06-selected-only]").checked;
      if(selectedOnly&&!this.selectedRegionIds.size)throw new Error("Előbb jelölj ki legalább egy régiót az elemzési listában.");
      this.pendingVectorImport=this.getVectorDocument({pageWidthMm:width,pageHeightMm:height,artWidthMm:artWidth,artHeightMm:artHeight,...(selectedOnly?{regionIds:[...this.selectedRegionIds]}:{})});
      const {summary,warnings}=this.pendingVectorImport;
      this.vectorDialog.querySelector("[data-m06-vector-summary]").innerHTML=`<dl><dt>Forrásméret</dt><dd>${summary.sourceWidth} × ${summary.sourceHeight} px</dd><dt>Vektorlap</dt><dd>${summary.pageWidthMm} × ${summary.pageHeightMm} mm</dd><dt>Rajzterület</dt><dd>${summary.artWidthMm.toFixed(2)} × ${summary.artHeightMm.toFixed(2)} mm</dd><dt>Importált régiók</dt><dd>${summary.regionCount}</dd><dt>Kihagyott régiók</dt><dd>${summary.skippedRegionCount}</dd><dt>Kontúrok / objektumok</dt><dd>${summary.ringCount} / ${summary.objectCount}</dd><dt>Belső lyukak</dt><dd>${summary.holeCount}</dd><dt>Egyszerűsített kontúrok</dt><dd>${summary.useSimplified?"igen":"nem"}</dd></dl>`;
      this.vectorDialog.querySelector("[data-m06-vector-warnings]").innerHTML=warnings.map(w=>`<p class="m06-vector-warning">${w}</p>`).join("");
      if(!this.vectorDialog.open)this.vectorDialog.showModal();
    }catch(error){this.summary.textContent="Vektoros előkészítési hiba: "+error.message;}
  }
  openVectorEditorWithImport() {
    if(!this.pendingVectorImport?.document)return;
    try{
      storeM06VectorHandoff(window.sessionStorage,this.pendingVectorImport.document);
      this.vectorDialog.close();
      const opened=window.open("./laser-vector.html#m06-import","_blank");
      if(!opened)window.location.assign("./laser-vector.html#m06-import");
    }catch(error){this.summary.textContent="Az átadás nem indítható: "+error.message;}
  }
  /** A kijelölt (vagy összes) régió extrudált, színhelyes 3D assetje. */
  buildRegionExtrusion(options = {}) {
    if (!this.result) throw new Error("Nincs elérhető M06 elemzési eredmény a 3D extrudáláshoz.");
    const selectedOnly = this.selectedRegionIds.size > 0;
    return buildAnalysisRegionExtrusionAsset(this.result, {
      thicknessMm: Number(this.extrusionThickness?.value) || 2,
      scaleMmPerPixel: Number(this.extrusionScale?.value) || 0.2,
      colorMode: this.modeSelect?.value === "color" ? "region" : "grayscale",
      ...(selectedOnly ? { regionIds: [...this.selectedRegionIds] } : {}),
      ...options
    });
  }
  /** A régiókból közvetlenül letölthető, többanyagú 3MF csomag. */
  async exportRegions3MF() {
    if (!this.result || this.busy) return null;
    try {
      const built = this.buildRegionExtrusion();
      const { exportGenericAssetTo3MF } = await import("./threeMFGenericExporter.js");
      const exported = await exportGenericAssetTo3MF(built.asset, {
        filename: "m06-regiok.3mf",
        slicerTarget: this.extrusionSlicer?.value || "bambu"
      });
      if (typeof document !== "undefined" && typeof URL?.createObjectURL === "function") {
        const url = URL.createObjectURL(exported.blob), anchor = document.createElement("a");
        anchor.href = url; anchor.download = exported.filename; anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
      const warnings = [...built.warnings, ...(exported.warnings || [])];
      this.summary.textContent = `3D export kész: ${built.report.solidCount} test · ${built.report.regionCount} régió · `
        + `${built.report.triangleCount.toLocaleString("hu-HU")} háromszög · ${built.report.thicknessMm} mm.`
        + (warnings.length ? " " + warnings.join(" ") : "");
      return { built, exported, warnings };
    } catch (error) {
      this.summary.textContent = "3D export hiba: " + error.message;
      return null;
    }
  }
  getAnalysisResult() { return this.result; }
  getVectorDocument(options = {}) {
    if (!this.result) throw new Error("Nincs elérhető M06 elemzési eredmény a vektordokumentum létrehozásához.");
    return createVectorDocumentFromAnalysis(this.result, options);
  }
  restoreAnalysisResult(result) {
    this.analysisRequestId++;
    cancelImageAnalysis();
    this.busy=false;
    this.panel.querySelector('[data-m06="run"]').disabled=false;
    this.panel.querySelector('[data-m06="cancel"]').disabled=true;
    this.selectedRegionIds.clear();
    this.pendingVectorImport=null;
    if(!result||!result.segmentation?.regions||!result.segmentation?.mask||!result.segmentation?.labels||
      result.segmentation.mask.length!==result.source?.width*result.source?.height||
      result.segmentation.labels.length!==result.source?.width*result.source?.height) {
      this.setSourceImage();
      return false;
    }
    const prepared=this.getPreparedImage?.();
    if(!prepared||prepared.width!==result.source?.width||prepared.height!==result.source?.height) {
      this.setSourceImage();
      return false;
    }
    this.source=createImageAnalysisInput(prepared);
    this.result=result;
    const settings=result.settings||{};
    if(["manual","local","otsu"].includes(settings.thresholdMode))this.thresholdSelect.value=settings.thresholdMode;
    if(Number.isFinite(settings.threshold))this.thresholdValue.value=String(settings.threshold);
    this.panel.querySelector('[data-m06="invert"]').checked=Boolean(settings.invert);
    this.panel.querySelector('[data-m06="minArea"]').value=String(settings.minRegionArea??1);
    this.panel.querySelector('[data-m06="connectivity"]').value=String(settings.connectivity===8?8:4);
    this.modeSelect.value=settings.colorMode==="color"?"color":"luminance";
    this.colorDistance.value=String(settings.colorDistance??36);this.colorDistanceOutput.value=this.colorDistance.value;
    this.localWindow.value=String(settings.localWindowSize??31);this.localBias.value=String(settings.localBias??0);
    this.simplifyTolerance.value=String(settings.contourSimplifyTolerance??0.75);this.simplifyOutput.value=this.simplifyTolerance.value+" px";
    this.manualThreshold.hidden=this.thresholdSelect.value!=="manual";
    this.localSettings.forEach(el=>el.hidden=this.thresholdSelect.value!=="local");
    this.colorSetting.hidden=this.modeSelect.value!=="color";
    this.selectedRegionId=null;
    this.panel.querySelector('[data-m06="vector-preview"]').disabled=!result.segmentation.regions.length;
    this.panel.querySelector('[data-m06="extrude-3d"]').disabled=!result.segmentation.regions.length;
    this.drawSource();this.drawResult();this.drawHistogram();this.renderSummary();this.renderRegions();this.renderDetails();
    return true;
  }
  getSelectedRegion() { return this.result?.segmentation.regions.find(region => region.id === this.selectedRegionId) || null; }
  setSourceImage() {
    this.analysisRequestId++;
    cancelImageAnalysis();
    this.busy=false;
    this.result=null;
    this.selectedRegionId=null;
    this.selectedRegionIds.clear();
    this.pendingVectorImport=null;
    this.panel.querySelector('[data-m06="vector-preview"]').disabled=true;
    this.panel.querySelector('[data-m06="extrude-3d"]').disabled=true;
    this.panel.querySelector('[data-m06="run"]').disabled=false;
    this.panel.querySelector('[data-m06="cancel"]').disabled=true;
    try {const prepared=this.getPreparedImage?.();this.source=prepared?createImageAnalysisInput(prepared):null;this.run();}
    catch(error){this.source=null;this.result=null;this.summary.textContent=`Az M05 kép előkészítése nem sikerült: ${error.message}`;this.clearCanvases();}
  }
  clearCanvases() {
    for(const canvas of [this.sourceCanvas,this.resultCanvas,this.histogramCanvas])canvas?.getContext("2d")?.clearRect(0,0,canvas.width,canvas.height);
    this.regionList.innerHTML='<p class="m06-empty">Nincs megjeleníthető régió.</p>';
    this.details.innerHTML="<strong>Régió részletei</strong><p>Válassz ki egy régiót.</p>";
  }
  async run() {
    if(!this.source){
      this.result=null;this.pendingVectorImport=null;this.busy=false;
      this.panel.querySelector('[data-m06="vector-preview"]').disabled=true;
    this.panel.querySelector('[data-m06="extrude-3d"]').disabled=true;
      this.panel.querySelector('[data-m06="run"]').disabled=false;
      this.panel.querySelector('[data-m06="cancel"]').disabled=true;
      this.summary.textContent="Tölts be képet az elemzés indításához.";this.clearCanvases();return;
    }
    const requestId=++this.analysisRequestId;
    this.pendingVectorImport=null;
    if(this.vectorDialog?.open)this.vectorDialog.close();
    const runButton=this.panel.querySelector('[data-m06="run"]');
    const cancelButton=this.panel.querySelector('[data-m06="cancel"]');
    const thresholdMode=this.thresholdSelect.value;
    const threshold=thresholdMode==="manual"?Number(this.thresholdValue.value):"otsu";
    const minRegionArea=clamp(Number(this.panel.querySelector('[data-m06="minArea"]').value)||1,1,this.source.width*this.source.height);
    const invert=this.panel.querySelector('[data-m06="invert"]').checked;
    const connectivity=Number(this.panel.querySelector('[data-m06="connectivity"]').value)===8?8:4;
    const options={threshold,thresholdMode,minRegionArea,invert,connectivity,localWindowSize:Number(this.localWindow.value)||31,localBias:Number(this.localBias.value)||0,colorMode:this.modeSelect.value==="color"?"color":"luminance",colorDistance:Number(this.colorDistance.value),contourSimplifyTolerance:Number(this.simplifyTolerance.value)};
    this.result=null;
    this.selectedRegionId=null;this.selectedRegionIds.clear();
    this.panel.querySelector('[data-m06="vector-preview"]').disabled=true;
    this.panel.querySelector('[data-m06="extrude-3d"]').disabled=true;
    this.busy=true;runButton.disabled=true;cancelButton.disabled=false;this.summary.textContent="Elemzés folyamatban…";
    try {
      const result=await runImageAnalysis(this.source,options);
      if(requestId!==this.analysisRequestId)return;
      this.result=result.result;this.result.performance={durationMs:result.durationMs,workerUsed:result.workerUsed};
      this.panel.querySelector('[data-m06="vector-preview"]').disabled=!this.result.segmentation.regions.length;
      this.panel.querySelector('[data-m06="extrude-3d"]').disabled=!this.result.segmentation.regions.length;
      if(!this.result.segmentation.regions.some(r=>r.id===this.selectedRegionId))this.selectedRegionId=null;
      this.drawSource();this.drawResult();this.drawHistogram();this.renderSummary();this.renderRegions();this.renderDetails();
    } catch(error) {
      if(requestId===this.analysisRequestId){this.summary.textContent=error.name==="AbortError"?"Az elemzés megszakítva.":`Elemzési hiba: ${error.message}`;this.clearCanvases();}
    } finally {
      if(requestId===this.analysisRequestId){this.busy=false;runButton.disabled=false;cancelButton.disabled=true;}
    }
  }
  cancel() {
    if(!this.busy)return;
    this.analysisRequestId++;cancelImageAnalysis();this.busy=false;
    this.panel.querySelector('[data-m06="run"]').disabled=false;
    this.panel.querySelector('[data-m06="cancel"]').disabled=true;
    this.summary.textContent="Az elemzés megszakítva.";
  }
  drawSource() {
    const canvas=this.sourceCanvas,ctx=canvas.getContext("2d"),{width,height,data}=this.source;
    const scale=Math.min(canvas.width/width,canvas.height/height),w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
    const off=document.createElement("canvas");off.width=width;off.height=height;
    off.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data),width,height),0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#0c0f14";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingEnabled=true;ctx.drawImage(off,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
    this.previewTransform={scale,x:(canvas.width-w)/2,y:(canvas.height-h)/2,w,h};
  }
  drawResult() {
    const canvas=this.resultCanvas,ctx=canvas.getContext("2d"),{width,height}=this.source,t=this.previewTransform;
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#0c0f14";ctx.fillRect(0,0,canvas.width,canvas.height);
    const image=new ImageData(width,height);
    for(let p=0;p<this.result.segmentation.mask.length;p++){const q=p*4,on=this.result.segmentation.mask[p]===1,colorMode=this.result.settings.colorMode==="color";image.data[q]=on?(colorMode?this.source.data[q]:45):24;image.data[q+1]=on?(colorMode?this.source.data[q+1]:125):30;image.data[q+2]=on?(colorMode?this.source.data[q+2]:210):38;image.data[q+3]=on?190:255;}
    const off=document.createElement("canvas");off.width=width;off.height=height;off.getContext("2d").putImageData(image,0,0);
    ctx.imageSmoothingEnabled=false;ctx.drawImage(off,t.x,t.y,t.w,t.h);
    const sx=t.w/width,sy=t.h/height;
    for(const region of this.result.segmentation.regions){
      ctx.strokeStyle=region.id===this.selectedRegionId?"#fbbf24":"#7dd3fc";ctx.lineWidth=region.id===this.selectedRegionId?2.4:1.15;
      ctx.beginPath();for(const contour of region.contours){if(!contour.length)continue;ctx.moveTo(t.x+contour[0][0]*sx,t.y+contour[0][1]*sy);for(let i=1;i<contour.length;i++)ctx.lineTo(t.x+contour[i][0]*sx,t.y+contour[i][1]*sy);ctx.closePath();}ctx.stroke();
    }
  }
  drawHistogram() {
    const canvas=this.histogramCanvas,ctx=canvas.getContext("2d"),values=this.result.tone.luminance.histogram,max=Math.max(1,...values);
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle="#1c2331";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle="#60a5fa";const bw=canvas.width/values.length;values.forEach((v,i)=>{const h=v/max*(canvas.height-8);ctx.fillRect(i*bw,canvas.height-h,Math.max(1,bw),h);});
  }
  renderSummary() {
    const {tone,statistics,segmentation,settings}=this.result;
    this.summary.innerHTML=`<div><b>${statistics.detectedRegions}</b><span> régió</span></div><div><b>${settings.colorMode==="color"?"Szín":"Fényesség"}</b><span> mód</span></div><div><b>${segmentation.foregroundPixels.toLocaleString("hu-HU")}</b><span> előtérpixel</span></div><div><b>${settings.threshold}</b><span> küszöb</span></div><div><b>${tone.luminance.mean.toFixed(1)}</b><span> átlagos fényesség</span></div><div><b>${tone.luminance.standardDeviation.toFixed(1)}</b><span> tónusszórás</span></div><div><b>${this.result.performance?.durationMs?.toFixed(1)??"—"} ms</b><span> feldolgozás · ${this.result.performance?.workerUsed?"Worker":"főszál"}</span></div>`;
  }
  renderRegions() {
    const regions=this.result.segmentation.regions;
    if(!regions.length){this.regionList.innerHTML='<p class="m06-empty">A beállításokkal nem található régió.</p>';return;}
    this.regionList.innerHTML=regions.map(r=>`<div class="m06-region-row ${r.id===this.selectedRegionId?"is-selected":""}"><label><input type="checkbox" data-region-select="${r.id}" ${this.selectedRegionIds.has(r.id)?"checked":""} aria-label="Régió #${r.id} importálásra kijelölése"><span><b>Régió #${r.id}</b><small>${r.area.toLocaleString("hu-HU")} px · ${r.contours.length} kontúr</small></span></label><button type="button" data-region-details="${r.id}" aria-label="Régió #${r.id} részletei">${r.bounds.width}×${r.bounds.height} · Részletek</button></div>`).join("");
    this.regionList.querySelectorAll("[data-region-select]").forEach(input=>input.addEventListener("change",()=>{
      const id=Number(input.dataset.regionSelect);
      if(input.checked)this.selectedRegionIds.add(id);else this.selectedRegionIds.delete(id);
      this.selectedRegionId=id;this.drawResult();this.renderRegions();this.renderDetails();
    }));
    this.regionList.querySelectorAll("[data-region-details]").forEach(button=>button.addEventListener("click",()=>{
      this.selectedRegionId=Number(button.dataset.regionDetails);this.drawResult();this.renderRegions();this.renderDetails();
    }));
  }
  renderDetails() {
    const r=this.result?.segmentation.regions.find(item=>item.id===this.selectedRegionId);
    if(!r){this.details.innerHTML="<strong>Régió részletei</strong><p>Válassz ki egy régiót a listából vagy az előnézeten.</p>";return;}
    this.details.innerHTML=`<strong>Régió #${r.id}</strong><dl><dt>Terület</dt><dd>${r.area.toLocaleString("hu-HU")} px</dd><dt>Befoglaló méret</dt><dd>${r.bounds.width} × ${r.bounds.height} px</dd><dt>Bal felső pont</dt><dd>${r.bounds.x}, ${r.bounds.y}</dd><dt>Súlypont</dt><dd>${r.centroid.x.toFixed(2)}, ${r.centroid.y.toFixed(2)}</dd><dt>Kerület</dt><dd>${r.perimeter} px</dd><dt>Átlagos fényesség</dt><dd>${r.meanLuminance.toFixed(2)}</dd><dt>Átlagos RGB</dt><dd>${r.meanRgb.map(v=>Math.round(v)).join(", ")}</dd><dt>Külső kontúrok</dt><dd>${r.topology.outerContourCount}</dd><dt>Belső lyukak</dt><dd>${r.topology.holeCount}</dd><dt>Euler-karakterisztika</dt><dd>${r.topology.eulerCharacteristic}</dd><dt>Kontúrok zártak</dt><dd>${r.topology.allContoursClosed ? "igen" : "nem / korlátozott"}</dd><dt>Topológia ellenőrzése</dt><dd>${r.topology.isValid ? "érvényes" : "ellenőrzendő"}</dd><dt>Befoglaló nélküli lyukak</dt><dd>${r.topology.unparentedHoleCount}</dd><dt>Kontúrok száma</dt><dd>${r.contours.length}</dd><dt>Egyszerűsített pontok</dt><dd>${r.geometry.simplifiedContours.reduce((n,points)=>n+points.length,0)}</dd><dt>Kontúrkorlát elérve</dt><dd>${r.contoursTruncated ? "igen" : "nem"}</dd><dt>Kontúrpontok</dt><dd>${r.contours.reduce((n,c)=>n+c.length,0)}</dd></dl>`;
  }
  selectAtCanvasPoint(event) {
    if(!this.result||!this.previewTransform)return;
    const rect=this.resultCanvas.getBoundingClientRect(),x=(event.clientX-rect.left)*this.resultCanvas.width/rect.width,y=(event.clientY-rect.top)*this.resultCanvas.height/rect.height,t=this.previewTransform;
    if(x<t.x||y<t.y||x>t.x+t.w||y>t.y+t.h)return;
    const px=clamp(Math.floor((x-t.x)/t.w*this.source.width),0,this.source.width-1),py=clamp(Math.floor((y-t.y)/t.h*this.source.height),0,this.source.height-1);
    const id=this.result.segmentation.labels[py*this.source.width+px];
    if(id>0){this.selectedRegionId=id;this.selectedRegionIds=new Set([id]);this.drawResult();this.renderRegions();this.renderDetails();}
  }
}
