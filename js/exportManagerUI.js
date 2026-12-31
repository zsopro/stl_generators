/** Shared Export Manager UI. Legacy manufacturing exporters remain available on the classic studio. */
import { downloadBlob } from "./core/downloadBlob.js";
import { listExportFormats, planExport, registerThreeGltfExporters } from "./exportManager.js";
import { exportVerifiedAsset, verifyExportReadback } from "./exportReadback.js";
import { startOperation } from "./operationFeedback.js";
import { packageFilesAsZip } from "./zipPackager.js";

const LEGACY_FORMATS = [
  { id: "stl", label: "STL", description: "Bináris háromszögháló – színadatok nélkül." },
  { id: "3mf", label: "3MF", description: "Nyomtatásra kész, színes 3MF a meglévő gyártási exporttal." }
];
const GENERIC_FORMATS = ["obj", "ply", "gltf", "glb"];
const DESCRIPTIONS = {
  stl: "Bináris STL háromszögháló, milliméteres koordinátákkal.",
  "3mf": "3MF gyártási csomag; több mesh és anyagszín támogatásával.",
  obj: "OBJ geometria, normálok és MTL anyagleíró fájl; ZIP-be csomagolva.",
  ply: "PLY geometria; ASCII vagy bináris little-endian kimenet.",
  gltf: "glTF jelenet, külön fájlokkal.",
  glb: "Önálló, bináris glTF csomag."
};

export function getExportUiFormats({ genericOnly = false } = {}) {
  const order = genericOnly ? ["stl", "3mf", ...GENERIC_FORMATS] : GENERIC_FORMATS;
  const available = listExportFormats({ availableOnly: true })
    .filter(format => order.includes(format.id))
    .map(format => ({ ...format, description: DESCRIPTIONS[format.id] || "" }))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  return genericOnly ? available : [...LEGACY_FORMATS.map(item => ({ ...item, status: "available", legacy: true })), ...available];
}

function safeBaseName(value) {
  return String(value || "modell").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "modell";
}

export function mountExportManagerDialog() {
  if (document.getElementById("exportManagerDialog")) return;
  const style=document.createElement("style");
  style.textContent=`.export-manager-dialog{width:min(620px,calc(100vw - 20px));max-width:620px;max-height:calc(100dvh - 24px);overflow:auto;border:1px solid #40516a;border-radius:18px;padding:0;background:#172235;color:#eef3fb;box-shadow:0 24px 80px #0009}.export-manager-dialog::backdrop{background:#070b12b8;backdrop-filter:blur(4px)}.export-manager-dialog .modal-card{padding:20px}.export-manager-dialog .modal-header{display:flex;justify-content:space-between;gap:12px}.export-manager-dialog h3{margin:0 0 5px}.export-manager-dialog p{color:#aab8ca;font-size:.84rem}.export-manager-dialog .modal-body{display:grid;gap:12px}.export-manager-dialog label{font-size:.8rem;font-weight:700}.export-manager-dialog select{width:100%;padding:11px;border:1px solid #40516a;border-radius:9px;background:#101a2a;color:#eef3fb}.export-manager-dialog .export-manager-info{padding:12px;border:1px solid #40516a;border-radius:10px;font-size:.8rem}.export-manager-dialog .export-manager-footer{display:flex;justify-content:space-between;align-items:center;gap:12px}.export-manager-dialog button{padding:10px 14px;border:1px solid #536781;border-radius:9px;background:#263a54;color:#fff}.export-manager-dialog #runExportButton{background:#e78342;border-color:#e78342;font-weight:800}.export-manager-dialog .export-manager-warning-list{padding-left:20px}.export-manager-dialog .export-manager-ready{color:#78d8aa}.export-manager-dialog .export-manager-hint{margin:4px 0 0;font-size:.74rem}.export-manager-dialog .is-error{color:#ff8585}@media(max-width:600px){.export-manager-dialog .export-manager-footer{align-items:stretch;flex-direction:column}}`;
  document.head.append(style);
  const dialog=document.createElement("dialog");dialog.id="exportManagerDialog";dialog.className="export-manager-dialog";
  dialog.innerHTML=`<div class="modal-card"><div class="modal-header"><div><small>3D STUDIO / EXPORT</small><h3>Export Manager</h3><p>Válaszd ki a kimeneti fájlformátumot.</p></div><button type="button" id="closeExportManagerBtn" aria-label="Bezárás">✕</button></div><div class="modal-body"><label for="exportFormatSelect">Kimeneti formátum</label><select id="exportFormatSelect"></select><div id="exportManagerWarnings" class="export-manager-info" aria-live="polite"></div><div id="plyEncodingRow"><label for="plyEncodingSelect">PLY kódolás</label><select id="plyEncodingSelect"><option value="binary">Bináris little-endian</option><option value="ascii">ASCII</option></select></div><div id="slicerTargetRow"><label for="slicerTargetSelect">3MF szeletelő-festés</label><select id="slicerTargetSelect"><option value="bambu">Bambu Studio / OrcaSlicer (paint_color)</option><option value="prusa">PrusaSlicer (mmu_segmentation)</option><option value="generic">Általános 3MF (csak anyagszínek)</option></select><p class="export-manager-hint">A festés a filamenteket a modell színeihez rendeli; a tényleges hozzárendelést a szeletelőben ellenőrizd.</p></div><div class="export-manager-footer"><span>Az elérhető formátumok a modell adataihoz igazodnak.</span><button type="button" id="runExportButton">Exportálás indítása</button></div></div></div>`;
  document.body.append(dialog);
}

export class ExportManagerUI {
  constructor(app, options = {}) {
    this.app = app;
    if (options.gltfDependencies) registerThreeGltfExporters(options.gltfDependencies, { replace: true });
    this.getAsset = options.getAsset || null;
    this.genericOnly = options.genericOnly === true;
    this.dialog = null; this.formatSelect = null; this.warningHost = null;
    this.exportButton = null; this.encodingRow = null;
    this.slicerTargetRow = null; this.slicerTargetSelect = null;
  }
  bind() {
    this.dialog = document.getElementById("exportManagerDialog");
    this.formatSelect = document.getElementById("exportFormatSelect");
    this.warningHost = document.getElementById("exportManagerWarnings");
    this.exportButton = document.getElementById("runExportButton");
    this.encodingRow = document.getElementById("plyEncodingRow");
    this.slicerTargetRow = document.getElementById("slicerTargetRow");
    this.slicerTargetSelect = document.getElementById("slicerTargetSelect");
    document.getElementById("openExportManagerBtn")?.addEventListener("click", () => this.open());
    document.getElementById("closeExportManagerBtn")?.addEventListener("click", () => this.dialog?.close());
    this.formatSelect?.addEventListener("change", () => this.renderFormatDetails());
    this.exportButton?.addEventListener("click", () => this.runExport());
    this.dialog?.addEventListener("click", event => { if (event.target === this.dialog) this.dialog.close(); });
  }
  /** A 3MF exporthoz választott szeletelő-festési cél. */
  selectedSlicerTarget() {
    const value = this.slicerTargetSelect?.value
      || (typeof document !== "undefined" ? document.getElementById("slicerTargetSelect")?.value : null);
    return value === "prusa" || value === "generic" ? value : "bambu";
  }
  async resolveAsset() {
    if (this.getAsset) return await this.getAsset();
    if (!this.app.latestModelData) return null;
    const { createAssetFromStudioModel } = await import("./studioAssetAdapters.js");
    return createAssetFromStudioModel(this.app.latestModelData);
  }
  async open() {
    try {
      const asset = await this.resolveAsset();
      if (!asset) { this.showInlineMessage("Még nincs exportálható 3D modell. Először készítsd el vagy töltsd be a modellt.", true); return; }
      const formats = getExportUiFormats({ genericOnly: this.genericOnly });
      this.formatSelect.innerHTML = formats.map(format => `<option value="${format.id}">${format.label}</option>`).join("");
      await this.renderFormatDetails();
      if (!this.dialog?.open) this.dialog?.showModal();
    } catch (error) { this.showInlineMessage(error.message || "A modell előkészítése nem sikerült.", true); }
  }
  showInlineMessage(message, isError = false) {
    const host = this.warningHost; if (!host) return;
    host.replaceChildren(); const item = document.createElement("p");
    item.className = isError ? "export-manager-message is-error" : "export-manager-message";
    item.textContent = message; host.appendChild(item);
  }
  async renderFormatDetails() {
    const id = this.formatSelect?.value || "3mf";
    const format = getExportUiFormats({ genericOnly: this.genericOnly }).find(item => item.id === id);
    if (this.encodingRow) this.encodingRow.hidden = id !== "ply";
    if (this.slicerTargetRow) this.slicerTargetRow.hidden = id !== "3mf";
    if (!this.warningHost) return;
    this.warningHost.replaceChildren();
    if (format?.description) { const p=document.createElement("p");p.className="export-manager-description";p.textContent=format.description;this.warningHost.appendChild(p); }
    if (!format?.legacy) {
      try {
        const asset = await this.resolveAsset();
        const plan = planExport(asset, id);
        if (plan.warnings.length) {
          const heading=document.createElement("strong");heading.className="export-manager-warning-title";heading.textContent="Export előtti tudnivalók";this.warningHost.appendChild(heading);
          const list=document.createElement("ul");list.className="export-manager-warning-list";
          plan.warnings.forEach(warning=>{const li=document.createElement("li");li.textContent=warning;list.appendChild(li);});
          this.warningHost.appendChild(list);
        } else { const note=document.createElement("p");note.className="export-manager-ready";note.textContent="A jelenlegi modell megfelel az exportáló alapkövetelményeinek.";this.warningHost.appendChild(note); }
      } catch(error) { this.showInlineMessage(error.message || "A modell ellenőrzése nem sikerült.",true); }
    }
  }
  async runExport() {
    const id=this.formatSelect?.value;
    if (!id) return;
    this.exportButton.disabled=true;
    const operation=startOperation({title:"Exportálás elindult",detail:"A modell és a kiválasztott formátum előkészítése."});
    try {
      const model=this.app.latestModelData;
      if (!this.getAsset && !model) throw new Error("Nincs exportálható modell.");
      const base=safeBaseName(this.getAsset ? "3d_modell" : (model.mode==="lithophane"?"litofan":"dombormu"));
      let result;
      operation.update({title:"Exportálás folyamatban",detail:"A geometria előkészítése és ellenőrzése."});
      if (!this.getAsset && id==="stl") {
        const {exportSolidModelToBinarySTL}=await import("./stlExporter.js");
        result=exportSolidModelToBinarySTL(model,`${base}.stl`,{download:false});
      } else if (!this.getAsset && id==="3mf") {
        const {exportSolidModelTo3MF}=await import("./threeMFExporter.js");
        result=await exportSolidModelTo3MF(model,`${base}.3mf`,this.selectedSlicerTarget(),"color",{download:false});
      } else {
        const asset=await this.resolveAsset();
        operation.update({detail:`${id.toUpperCase()} exportáló futtatása és az eredmény ellenőrzése.`});
        result=await exportVerifiedAsset(asset,id,{filename:`${base}.${id}`,encoding:document.getElementById("plyEncodingSelect")?.value||"binary",binary:true,slicerTarget:this.selectedSlicerTarget()});
      }
      if(!result.readback){
        const {buildStudioMesh}=await import("./studioCore.js");
        result.readback=await verifyExportReadback(result,id,[buildStudioMesh(model)],{compareColors:false});
      }
      operation.update({title:"Export elkészült",detail:"A letöltési csomag előkészítése."});
      const companions=result.companionFiles||[];
      if(companions.length){
        const packaged=await packageFilesAsZip([{filename:result.filename||`${base}.${id}`,blob:result.blob},...companions],{filename:`${base}_export.zip`});
        downloadBlob(packaged.blob,packaged.filename);
      } else downloadBlob(result.blob,result.filename||`${base}.${id}`);
      operation.complete({title:"Export elkészült",detail:companions.length?"A ZIP-csomag letöltése elindult.":"A böngésző letöltése elindult."});
      const paintNote=result.slicerPaint&&result.slicerPaint.target!=="generic"
        ? ` Szeletelő-festés: ${result.slicerPaint.target}, ${result.slicerPaint.paintedTriangles} festett háromszög.` : "";
      this.showInlineMessage(`Sikeres export: ${companions.length?`${base}_export.zip`:result.filename||id.toUpperCase()}. ${[result.readback.status==="skipped"?"":"A fájl visszaolvasva, a geometria egyezik.",...result.readback.warnings].filter(Boolean).join(" ")}${paintNote}`);
    } catch(error) {
      console.error("Export Manager error:",error);operation.fail(error,{title:"Az exportálás nem sikerült"});
      this.showInlineMessage(error?.message||"Ismeretlen exporthiba.",true);
    } finally { this.exportButton.disabled=false; }
  }
}
