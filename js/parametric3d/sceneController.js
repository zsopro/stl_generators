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
    this.selectedIds = [];
    this.onChange = onChange;
    this.historyLimit = Math.max(1, Number(historyLimit) || 20);
    this.undoStack = [];
    this.redoStack = [];
    this.onChange(this.getState(), "init");
  }
  getState() { return { scene: clone(this.scene), selectedId: this.selectedId, selectedIds: [...this.selectedIds], canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0 }; }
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

  selectMany(ids) {
    const unique=[...new Set(ids)].filter(id=>this.scene.objects.some(object=>object.id===id));
    this.selectedIds=unique;this.selectedId=unique.length===1?unique[0]:null;this.emit("select-many");return [...this.selectedIds];
  }
  groupSelected(name="Új csoport") {
    const ids=this.selectedIds.length?this.selectedIds:(this.selectedId?[this.selectedId]:[]);
    if(ids.length<2)throw new Error("Csoportosításhoz legalább két objektumot jelölj ki.");
    const groupId=`group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,6)}`;
    this.checkpoint();
    this.scene={...this.scene,groups:[...(this.scene.groups||[]),{id:groupId,name}],objects:this.scene.objects.map(object=>ids.includes(object.id)?{...object,groupId}:object)};
    this.selectedIds=ids;this.selectedId=null;this.emit("group");return groupId;
  }
  ungroupSelected() {
    const ids=this.selectedIds.length?this.selectedIds:(this.selectedId?[this.selectedId]:[]);
    const groupIds=new Set(this.scene.objects.filter(object=>ids.includes(object.id)&&object.groupId).map(object=>object.groupId));
    if(!groupIds.size)return false;
    this.checkpoint();
    this.scene={...this.scene,groups:(this.scene.groups||[]).filter(group=>!groupIds.has(group.id)),objects:this.scene.objects.map(object=>groupIds.has(object.groupId)?{...object,groupId:null}:object)};
    this.emit("ungroup");return true;
  }
  alignSelected(axis, mode="center") {
    const ids=this.selectedIds.length?this.selectedIds:(this.selectedId?[this.selectedId]:[]);
    const objects=this.scene.objects.filter(object=>ids.includes(object.id));
    if(objects.length<2)throw new Error("Igazításhoz legalább két objektumot jelölj ki.");
    const index={x:0,y:1,z:2}[axis];if(index===undefined)throw new TypeError("Ismeretlen igazítási tengely.");
    const centers=objects.map(object=>object.transform.position[index]);
    const target=mode==="min"?Math.min(...centers):mode==="max"?Math.max(...centers):(Math.min(...centers)+Math.max(...centers))/2;
    this.checkpoint();
    const set=new Set(ids);this.scene={...this.scene,objects:this.scene.objects.map(object=>set.has(object.id)?{...object,transform:{...object.transform,position:object.transform.position.map((value,i)=>i===index?target:value)}}:object)};
    this.emit("align");return target;
  }
  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this.snapshot());
    this.scene = this.undoStack.pop();
    this.selectedIds=this.selectedIds.filter(id=>this.scene.objects.some(object=>object.id===id));\n    if (!this.scene.objects.some(object => object.id === this.selectedId)) this.selectedId = this.selectedIds.length===1?this.selectedIds[0]:(this.scene.objects.at(-1)?.id || null);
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
