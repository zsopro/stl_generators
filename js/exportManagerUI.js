/** Shared Export Manager UI. Legacy manufacturing exporters remain available on the classic studio. */
import { listExportFormats, planExport, exportGenericAsset } from "./exportManager.js";
import { startOperation } from "./operationFeedback.js";
import { packageFilesAsZip } from "./zipPackager.js";

const LEGACY_FORMATS = [
  { id: "stl", label: "STL", description: "Bináris háromszögháló – színadatok nélkül." },
  { id: "3mf", label: "3MF", description: "Nyomtatásra kész, színes 3MF a meglévő gyártási exporttal." }
];
const GENERIC_FORMATS = ["obj", "ply", "gltf", "glb"];
const DESCRIPTIONS = {
  stl: "Bináris STL háromszögháló, milliméteres koordinátákkal.",
  obj: "OBJ geometria, normálok és MTL anyagleíró fájl; ZIP-be csomagolva.",
  ply: "PLY geometria; ASCII vagy bináris little-endian kimenet.",
  gltf: "glTF jelenet, külön fájlokkal.",
  glb: "Önálló, bináris glTF csomag."
};

export function getExportUiFormats({ genericOnly = false } = {}) {
  const available = listExportFormats({ availableOnly: true })
    .filter(format => (genericOnly ? ["stl", ...GENERIC_FORMATS] : GENERIC_FORMATS).includes(format.id))
    .map(format => ({ ...format, description: DESCRIPTIONS[format.id] || "" }));
  return genericOnly ? available : [...LEGACY_FORMATS.map(item => ({ ...item, status: "available", legacy: true })), ...available];
}

function triggerDownload(blob, filename) {
  if (!(blob instanceof Blob)) throw new TypeError("Az exportáló nem adott vissza letölthető Blob objektumot.");
  const url = URL.createObjectURL(blob), anchor = document.createElement("a");
  anchor.href = url; anchor.download = filename || "modell"; anchor.hidden = true;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function safeBaseName(value) {
  return String(value || "modell").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "modell";
}

export class ExportManagerUI {
  constructor(app, options = {}) {
    this.app = app;
    this.getAsset = options.getAsset || null;
    this.genericOnly = options.genericOnly === true;
    this.dialog = null; this.formatSelect = null; this.warningHost = null;
    this.exportButton = null; this.encodingRow = null;
  }
  bind() {
    this.dialog = document.getElementById("exportManagerDialog");
    this.formatSelect = document.getElementById("exportFormatSelect");
    this.warningHost = document.getElementById("exportManagerWarnings");
    this.exportButton = document.getElementById("runExportButton");
    this.encodingRow = document.getElementById("plyEncodingRow");
    document.getElementById("openExportManagerBtn")?.addEventListener("click", () => this.open());
    document.getElementById("closeExportManagerBtn")?.addEventListener("click", () => this.dialog?.close());
    this.formatSelect?.addEventListener("change", () => this.renderFormatDetails());
    this.exportButton?.addEventListener("click", () => this.runExport());
    this.dialog?.addEventListener("click", event => { if (event.target === this.dialog) this.dialog.close(); });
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
        result=await exportSolidModelTo3MF(model,`${base}.3mf`,"bambu","color",{download:false});
      } else {
        const asset=await this.resolveAsset();
        operation.update({detail:`${id.toUpperCase()} exportáló futtatása és az eredmény ellenőrzése.`});
        result=await exportGenericAsset(asset,id,{filename:`${base}.${id}`,encoding:document.getElementById("plyEncodingSelect")?.value||"binary",binary:true});
      }
      operation.update({title:"Export elkészült",detail:"A letöltési csomag előkészítése."});
      const companions=result.companionFiles||[];
      if(companions.length){
        const packaged=await packageFilesAsZip([{filename:result.filename||`${base}.${id}`,blob:result.blob},...companions],{filename:`${base}_export.zip`});
        triggerDownload(packaged.blob,packaged.filename);
      } else triggerDownload(result.blob,result.filename||`${base}.${id}`);
      operation.complete({title:"Export elkészült",detail:companions.length?"A ZIP-csomag letöltése elindult.":"A böngésző letöltése elindult."});
      this.showInlineMessage(`Sikeres export: ${companions.length?`${base}_export.zip`:result.filename||id.toUpperCase()}.`);
    } catch(error) {
      console.error("Export Manager error:",error);operation.fail(error,{title:"Az exportálás nem sikerült"});
      this.showInlineMessage(error?.message||"Ismeretlen exporthiba.",true);
    } finally { this.exportButton.disabled=false; }
  }
}
