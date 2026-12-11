/**
 * Unified Export Manager dialog for the classic image-to-3D studio.
 * Legacy STL/3MF exporters remain the source of truth for those formats.
 */
import { listExportFormats, planExport, exportGenericAsset } from "./exportManager.js";
import { startOperation } from "./operationFeedback.js";

const LEGACY_FORMATS = [
  { id: "stl", label: "STL", description: "Bináris háromszögháló – színadatok nélkül." },
  { id: "3mf", label: "3MF", description: "Nyomtatásra kész, színes 3MF a meglévő gyártási exporttal." }
];

export function getExportUiFormats() {
  const available = listExportFormats({ availableOnly: true })
    .filter(format => ["obj", "ply", "gltf", "glb"].includes(format.id))
    .map(format => ({ ...format, description: {
      obj: "OBJ geometria, normálok és MTL anyagleíró fájl.",
      ply: "PLY geometria; ASCII vagy bináris little-endian kimenet.",
      gltf: "glTF jelenet, külön fájlokkal.",
      glb: "Önálló, bináris glTF csomag."
    }[format.id] || "" }));
  return [...LEGACY_FORMATS.map(item => ({ ...item, status: "available", legacy: true })), ...available];
}

function triggerDownload(blob, filename) {
  if (!(blob instanceof Blob)) throw new TypeError("Az exportáló nem adott vissza letölthető Blob objektumot.");
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename || "modell";
  anchor.hidden = true;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function safeBaseName(value) {
  return String(value || "modell").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "modell";
}

export class ExportManagerUI {
  constructor(app) {
    this.app = app;
    this.dialog = null;
    this.formatSelect = null;
    this.warningHost = null;
    this.exportButton = null;
    this.encodingRow = null;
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
    this.dialog?.addEventListener("click", event => {
      if (event.target === this.dialog) this.dialog.close();
    });
  }

  open() {
    if (!this.app.latestModelData) {
      this.showInlineMessage("Még nincs exportálható 3D modell. Először készítsd el vagy frissítsd a modellt.", true);
      return;
    }
    const formats = getExportUiFormats();
    this.formatSelect.innerHTML = formats.map(format =>
      `<option value="${format.id}">${format.label}</option>`
    ).join("");
    this.renderFormatDetails();
    if (!this.dialog?.open) this.dialog?.showModal();
  }

  showInlineMessage(message, isError = false) {
    const host = this.warningHost;
    if (!host) return;
    host.replaceChildren();
    const item = document.createElement("p");
    item.className = isError ? "export-manager-message is-error" : "export-manager-message";
    item.textContent = message;
    host.appendChild(item);
  }

  async renderFormatDetails() {
    const id = this.formatSelect?.value || "3mf";
    const format = getExportUiFormats().find(item => item.id === id);
    if (this.encodingRow) this.encodingRow.hidden = id !== "ply";
    if (!this.warningHost) return;
    this.warningHost.replaceChildren();
    if (format?.description) {
      const description = document.createElement("p");
      description.className = "export-manager-description";
      description.textContent = format.description;
      this.warningHost.appendChild(description);
    }
    if (!format?.legacy && this.app.latestModelData) {
      try {
        const { createAssetFromStudioModel } = await import("./studioAssetAdapters.js");
        const asset = createAssetFromStudioModel(this.app.latestModelData);
        const plan = planExport(asset, id);
        if (plan.warnings.length) {
          const heading = document.createElement("strong");
          heading.className = "export-manager-warning-title";
          heading.textContent = "Export előtti tudnivalók";
          this.warningHost.appendChild(heading);
          const list = document.createElement("ul");
          list.className = "export-manager-warning-list";
          plan.warnings.forEach(warning => {
            const li = document.createElement("li");
            li.textContent = warning;
            list.appendChild(li);
          });
          this.warningHost.appendChild(list);
        } else {
          const note = document.createElement("p");
          note.className = "export-manager-ready";
          note.textContent = "A jelenlegi modell megfelel az exportáló alapkövetelményeinek.";
          this.warningHost.appendChild(note);
        }
      } catch (error) {
        this.showInlineMessage(error.message || "A modell ellenőrzése nem sikerült.", true);
      }
    }
  }

  async runExport() {
    const model = this.app.latestModelData;
    const id = this.formatSelect?.value;
    if (!model || !id) return;
    this.exportButton.disabled = true;
    const operation = startOperation({
      title: "Exportálás elindult",
      detail: "A modell és a kiválasztott formátum előkészítése."
    });
    try {
      const base = safeBaseName(model.mode === "lithophane" ? "litofan" : "dombormu");
      let result;
      operation.update({ title: "Exportálás folyamatban", detail: "A geometria előkészítése és ellenőrzése." });
      if (id === "stl") {
        const { exportSolidModelToBinarySTL } = await import("./stlExporter.js");
        result = exportSolidModelToBinarySTL(model, `${base}.stl`, { download: false });
      } else if (id === "3mf") {
        const { exportSolidModelTo3MF } = await import("./threeMFExporter.js");
        result = await exportSolidModelTo3MF(model, `${base}.3mf`, "bambu", "color", { download: false });
      } else {
        const { createAssetFromStudioModel } = await import("./studioAssetAdapters.js");
        const asset = createAssetFromStudioModel(model);
        operation.update({ detail: `${id.toUpperCase()} exportáló futtatása és az eredmény ellenőrzése.` });
        result = await exportGenericAsset(asset, id, {
          encoding: document.getElementById("plyEncodingSelect")?.value || "binary",
          binary: true
        });
      }
      operation.update({ title: "Export elkészült", detail: "A letöltés indítása a böngészőben." });
      triggerDownload(result.blob, result.filename || `${base}.${id}`);
      for (const companion of result.companionFiles || []) {
        triggerDownload(companion.blob, companion.filename);
      }
      const companionNote = result.companionFiles?.length
        ? ` A kísérőfájlok száma: ${result.companionFiles.length}.`
        : "";
      operation.complete({
        title: "Export elkészült",
        detail: `A böngésző letöltése elindult.${companionNote}`
      });
      this.showInlineMessage(`Sikeres export: ${result.filename || id.toUpperCase()}.${companionNote}`);
    } catch (error) {
      console.error("Export Manager error:", error);
      operation.fail(error, { title: "Az exportálás nem sikerült" });
      this.showInlineMessage(error?.message || "Ismeretlen exporthiba.", true);
    } finally {
      this.exportButton.disabled = false;
    }
  }
}
