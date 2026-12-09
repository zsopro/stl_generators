import { t } from "./i18n.js";

/**
 * Shared 20-step undo/redo history for every editor hosted by StudioAppShell.
 * Editors can call record(label) after an atomic operation or use run(label, fn).
 * Snapshots retain the source image reference and deep-copy serializable model state.
 */
function cloneState(value) {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

const imageIds = new WeakMap();
let nextImageId = 1;
function getImageId(image) {
  if (!image || (typeof image !== "object" && typeof image !== "function")) return "none";
  if (!imageIds.has(image)) imageIds.set(image, nextImageId++);
  return imageIds.get(image);
}

export class UndoManager {
  constructor(app, limit = 20) {
    this.app = app;
    this.limit = Math.max(1, Number(limit) || 20);
    this.undoStack = [];
    this.redoStack = [];
    this.current = null;
    this.lastLabel = "";
    this.undoButton = null;
    this.redoButton = null;
    this.counter = null;
    this.bound = false;
  }

  createSnapshot() {
    return {
      state: cloneState(this.app.state),
      sourceImg: this.app.sourceImg || null,
      isUserImage: Boolean(this.app.isUserImage),
      currentProjectId: this.app.currentProjectId || null,
      currentProjectName: this.app.currentProjectName || "",
      imageStatus: document.getElementById("imageStatusText")?.textContent || "",
      additionalState: this.app.getAdditionalHistoryState?.() || null
    };
  }

  signature(snapshot) {
    return JSON.stringify({
      state: snapshot.state,
      imageId: getImageId(snapshot.sourceImg),
      isUserImage: snapshot.isUserImage,
      currentProjectId: snapshot.currentProjectId,
      currentProjectName: snapshot.currentProjectName,
      additionalState: snapshot.additionalState ? {
        ...snapshot.additionalState,
        imageFileId: getImageId(snapshot.additionalState.imageFile)
      } : null
    });
  }

  reset() {
    this.undoStack = [];
    this.redoStack = [];
    this.current = this.createSnapshot();
    this.lastLabel = "";
    this.updateControls();
  }

  record(label = "Szerkesztési művelet") {
    const next = this.createSnapshot();
    if (!this.current) {
      this.current = next;
      this.updateControls();
      return false;
    }
    if (this.signature(next) === this.signature(this.current)) return false;

    this.undoStack.push(this.current);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.current = next;
    this.redoStack = [];
    this.lastLabel = String(label || "Szerkesztési művelet");
    this.updateControls();
    return true;
  }

  async run(label, operation) {
    const before = this.createSnapshot();
    const result = await operation();
    this.current = before;
    this.record(label);
    return result;
  }

  undo() {
    if (!this.undoStack.length) return false;
    const target = this.undoStack.pop();
    this.redoStack.push(this.current || this.createSnapshot());
    this.restore(target);
    this.current = target;
    this.lastLabel = "Visszavonás";
    this.updateControls();
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    const target = this.redoStack.pop();
    this.undoStack.push(this.current || this.createSnapshot());
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.restore(target);
    this.current = target;
    this.lastLabel = "Újra";
    this.updateControls();
    return true;
  }

  restore(snapshot) {
    const app = this.app;
    app.state = cloneState(snapshot.state);
    app.sourceImg = snapshot.sourceImg;
    app.isUserImage = snapshot.isUserImage;
    app.currentProjectId = snapshot.currentProjectId;
    app.currentProjectName = snapshot.currentProjectName;
    app.restoreAdditionalHistoryState?.(snapshot.additionalState);

    app.preview2D?.setSourceImage(app.sourceImg, app.isUserImage);
    const status = document.getElementById("imageStatusText");
    if (status) status.textContent = snapshot.imageStatus;
    app.renderCatalog?.(document.getElementById("catalogSearchInput")?.value || "");
    app.renderInspector?.();
    app.updateHeaderBadges?.();
    app.rebuildAndRender?.();
  }

  bindControls() {
    if (this.bound) return;
    this.bound = true;
    this.undoButton = document.getElementById("undoBtn");
    this.redoButton = document.getElementById("redoBtn");
    this.counter = document.getElementById("historyCount");

    this.undoButton?.addEventListener("click", () => this.undo());
    this.redoButton?.addEventListener("click", () => this.redo());

    // Delegation keeps history active when the inspector is re-rendered.
    const inspector = document.getElementById("modePanelContainer");
    inspector?.addEventListener("change", (event) => {
      if (event.target?.matches?.("input, select, textarea")) {
        this.record("Beállítás módosítása");
      }
    });
    inspector?.addEventListener("click", (event) => {
      if (event.target?.closest?.("button")) this.record("Szerkesztési művelet");
    });

    // Catalog selections and navigation actions are handled before this bubble listener.
    document.addEventListener("click", (event) => {
      if (event.target?.closest?.("#undoBtn, #redoBtn")) return;
      if (event.target?.closest?.("#catalogListContainer, #navLithophaneBtn, #navEmbossBtn, #navLithophaneBtnGenerator, #navEmbossBtnPrint")) {
        this.record("Eszköz vagy alakzat módosítása");
      }
    });

    document.addEventListener("keydown", (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const target = event.target;
      const editingText = target?.matches?.("input:not([type=range]):not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable=true]");
      if (editingText) return;

      const key = event.key.toLowerCase();
      if (key === "z" && event.shiftKey) {
        event.preventDefault();
        this.redo();
      } else if (key === "y") {
        event.preventDefault();
        this.redo();
      } else if (key === "z") {
        event.preventDefault();
        this.undo();
      }
    });

    this.updateControls();
  }

  updateControls() {
    if (!this.undoButton) this.undoButton = document.getElementById("undoBtn");
    if (!this.redoButton) this.redoButton = document.getElementById("redoBtn");
    if (!this.counter) this.counter = document.getElementById("historyCount");
    const canUndo = this.undoStack.length > 0;
    const canRedo = this.redoStack.length > 0;
    if (this.undoButton) {
      this.undoButton.disabled = !canUndo;
      this.undoButton.title = canUndo ? `${t("history.undo")} (Ctrl+Z)` : t("history.noUndo");
      this.undoButton.setAttribute("aria-label", t("history.undo"));
    }
    if (this.redoButton) {
      this.redoButton.disabled = !canRedo;
      this.redoButton.title = canRedo ? `${t("history.redo")} (Ctrl+Y)` : t("history.noRedo");
      this.redoButton.setAttribute("aria-label", t("history.redo"));
    }
    if (this.counter) this.counter.textContent = `${this.undoStack.length}/${this.limit}`;
  }
}
