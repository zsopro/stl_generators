import { createParametricScene, addParametricObject, updateParametricObject, removeParametricObject, cloneParametricScene } from "./sceneDocument.js";

const clone = value => JSON.parse(JSON.stringify(value));
const DEFAULTS = {
  box: { widthMm: 20, depthMm: 20, heightMm: 20 },
  cylinder: { radiusTopMm: 10, radiusBottomMm: 10, heightMm: 20, radialSegments: 48 },
  sphere: { radiusMm: 10, widthSegments: 32, heightSegments: 20 },
  cone: { radiusMm: 10, heightMm: 20, radialSegments: 48 }
};
const LABELS = { box: "Téglatest", cylinder: "Henger", sphere: "Gömb", cone: "Kúp" };

export class ParametricSceneController {
  constructor({ scene, onChange = () => {}, historyLimit = 20 } = {}) {
    this.scene = scene ? cloneParametricScene(scene) : createParametricScene({ name: "Új parametrikus terv" });
    this.selectedId = null;
    this.onChange = onChange;
    this.historyLimit = Math.max(1, Number(historyLimit) || 20);
    this.undoStack = [];
    this.redoStack = [];
    this.onChange(this.getState(), "init");
  }
  getState() { return { scene: clone(this.scene), selectedId: this.selectedId, canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0 }; }
  replaceScene(scene) {
    const next = cloneParametricScene(scene);
    this.scene = next;
    this.selectedId = null;
    this.undoStack = [];
    this.redoStack = [];
    this.emit("load");
    return this.getState();
  }
  emit(reason) { this.onChange(this.getState(), reason); }
  snapshot() { return clone(this.scene); }
  checkpoint() {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > this.historyLimit) this.undoStack.shift();
    this.redoStack = [];
  }
  add(type) {
    if (!DEFAULTS[type]) throw new TypeError(`Unsupported primitive: ${type}`);
    const id = `obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
    const object = { id, name: `${LABELS[type]} ${this.scene.objects.length + 1}`, type, parameters: { ...DEFAULTS[type] },
      transform: { position: [0,0,0], rotationDeg: [0,0,0], scale: [1,1,1] }, visible: true, locked: false };
    this.checkpoint();
    this.scene = addParametricObject(this.scene, object);
    this.selectedId = id;
    this.emit("add");
    return id;
  }
  select(id) {
    if (id !== null && !this.scene.objects.some(object => object.id === id)) return false;
    this.selectedId = id;
    this.emit("select");
    return true;
  }
  update(id, patch, { history = true, reason = "update" } = {}) {
    if (history) this.checkpoint();
    this.scene = updateParametricObject(this.scene, id, patch);
    this.emit(reason);
  }
  updateSelected(patch, options) {
    if (!this.selectedId) return;
    this.update(this.selectedId, patch, options);
  }
  previewTransform(id, transform) {
    this.scene = updateParametricObject(this.scene, id, { transform });
    this.emit("transform-preview");
  }
  commitPreview(beforeScene) {
    if (JSON.stringify(beforeScene) === JSON.stringify(this.scene)) return;
    this.undoStack.push(clone(beforeScene));
    if (this.undoStack.length > this.historyLimit) this.undoStack.shift();
    this.redoStack = [];
    this.emit("transform-commit");
  }
  removeSelected() {
    if (!this.selectedId) return;
    const id = this.selectedId;
    this.checkpoint();
    this.scene = removeParametricObject(this.scene, id);
    this.selectedId = this.scene.objects.at(-1)?.id || null;
    this.emit("delete");
  }
  duplicateSelected() {
    const source = this.scene.objects.find(object => object.id === this.selectedId);
    if (!source) return null;
    const id = `obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;
    const copy = { ...clone(source), id, name: `${source.name} másolat`,
      transform: { ...source.transform, position: [source.transform.position[0] + 10, source.transform.position[1] + 10, source.transform.position[2]] } };
    this.checkpoint();
    this.scene = addParametricObject(this.scene, copy);
    this.selectedId = id;
    this.emit("duplicate");
    return id;
  }
  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this.snapshot());
    this.scene = this.undoStack.pop();
    if (!this.scene.objects.some(object => object.id === this.selectedId)) this.selectedId = this.scene.objects.at(-1)?.id || null;
    this.emit("undo");
    return true;
  }
  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this.snapshot());
    this.scene = this.redoStack.pop();
    if (!this.scene.objects.some(object => object.id === this.selectedId)) this.selectedId = this.scene.objects.at(-1)?.id || null;
    this.emit("redo");
    return true;
  }
}
