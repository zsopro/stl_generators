/**
 * Shared lightweight editor history for standalone Studio tools.
 * Captures form controls and optional editor-specific serializable state.
 */
export class EditorHistory {
  constructor({ root = document, limit = 20, captureExtra = () => null, restoreExtra = () => {}, onRestore = () => {} } = {}) {
    this.root = root;
    this.limit = Math.max(1, Number(limit) || 20);
    this.captureExtra = captureExtra;
    this.restoreExtra = restoreExtra;
    this.onRestore = onRestore;
    this.undoStack = [];
    this.redoStack = [];
    this.pending = null;
    this.bound = false;
    this.controls = this.getControls();
    this.current = this.snapshot();
  }

  getControls() {
    return [...this.root.querySelectorAll("input,select,textarea")]
      .filter(el => el.type !== "file" && !el.dataset.historyIgnore);
  }

  snapshot() {
    const controls = this.getControls();
    return {
      values: controls.map((el, index) => ({
        key: el.id || el.name || el.dataset.historyKey || String(index),
        value: el.type === "checkbox" || el.type === "radio" ? el.checked : el.value
      })),
      extra: this.captureExtra()
    };
  }

  signature(snapshot) { return JSON.stringify(snapshot); }

  begin() { if (this.restoring || this.pending) return; this.pending = this.snapshot(); }

  commit(label = "Szerkesztési művelet") {
    if (this.restoring) return false;
    const next = this.snapshot();
    const before = this.pending || this.current;
    this.pending = null;
    if (!before || this.signature(before) === this.signature(next)) {
      this.current = next;
      return false;
    }
    this.undoStack.push({ snapshot: before, label });
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
    this.current = next;
    this.update();
    return true;
  }

  reset() { this.undoStack = []; this.redoStack = []; this.pending = null; this.current = this.snapshot(); this.update(); }

  bind() {
    if (this.bound) return;
    this.bound = true;
    document.getElementById("editorUndo")?.addEventListener("click", () => this.undo());
    document.getElementById("editorRedo")?.addEventListener("click", () => this.redo());
    this.root.addEventListener("pointerdown", e => {
      if (e.target.closest?.("[data-history-ignore],#editorUndo,#editorRedo")) return;
      this.begin();
    }, true);
    this.root.addEventListener("focusin", e => {
      if (e.target.matches?.("input,select,textarea")) this.begin();
    }, true);
    this.root.addEventListener("click", e => {
      if (e.target.closest?.("[data-history-ignore],#editorUndo,#editorRedo")) return;
      if (e.target.closest?.("button,[role=button]")) this.begin();
    }, true);
    this.root.addEventListener("click", e => {
      if (this.restoring) return;
      if (e.target.closest?.("button,[role=button]") && !e.target.closest?.("#editorUndo,#editorRedo,[data-history-ignore]")) {
        queueMicrotask(() => this.commit("Szerkesztési művelet"));
      }
    });
    this.root.addEventListener("change", e => {
      if (e.target.matches?.("input,select,textarea") && e.target.type !== "file") this.commit("Beállítás módosítása");
    }, true);
    this.root.addEventListener("focusout", e => {
      if (e.target.matches?.("input:not([type=range]),textarea")) this.commit("Szöveg módosítása");
    }, true);
    document.addEventListener("editor-history-reset", () => this.reset());
    document.addEventListener("keydown", e => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.target?.matches?.("input:not([type=range]):not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]")) return;
      const key = e.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      e.preventDefault();
      if (key === "y" || e.shiftKey) this.redo();
      else this.undo();
    });
    this.update();
  }

  restore(snapshot) {
    this.restoring = true;
    const controls = this.getControls();
    const byKey = new Map(controls.map((el, index) => [el.id || el.name || el.dataset.historyKey || String(index), el]));
    for (const item of snapshot.values) {
      const el = byKey.get(item.key);
      if (!el) continue;
      if (el.type === "checkbox" || el.type === "radio") el.checked = Boolean(item.value);
      else el.value = item.value;
    }
    this.restoreExtra(snapshot.extra);
    this.onRestore();
    this.restoring = false;
  }

  undo() {
    if (!this.undoStack.length) return;
    const entry = this.undoStack.pop();
    this.redoStack.push(this.current);
    this.current = entry.snapshot;
    this.pending = null;
    this.restore(entry.snapshot);
    this.update();
  }

  redo() {
    if (!this.redoStack.length) return;
    const snapshot = this.redoStack.pop();
    this.undoStack.push(this.current);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.current = snapshot;
    this.pending = null;
    this.restore(snapshot);
    this.update();
  }

  update() {
    const undo = document.getElementById("editorUndo");
    const redo = document.getElementById("editorRedo");
    const count = document.getElementById("editorHistoryCount");
    if (undo) undo.disabled = !this.undoStack.length;
    if (redo) redo.disabled = !this.redoStack.length;
    if (count) count.textContent = this.undoStack.length + "/" + this.limit;
  }
}
