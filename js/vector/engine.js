/**
 * Public, DOM-independent façade over the existing vector document services.
 * This module intentionally delegates geometry and document algorithms to the
 * established modules; it does not introduce a parallel data model.
 */
import {createDocument,normalizeDocument,VERSION} from "./document.js";
import {addObject,clone,bounds} from "./objectModel.js";
import {translateObject,resizeObjectToBounds,cloneOffsetObject} from "./transforms.js";
import {addLayer,updateLayer,removeLayer,reorderLayer,moveObjectsToLayer,getLayer,canEditObject,visibleObjects} from "./layerManager.js";
import {resolveSelection,selectedObjects} from "./selection.js";
import {SnapshotHistory} from "./history.js";
import {validateCompoundPath} from "./compoundPathValidator.js";
import {convertVectorObjectsToCompoundProfiles} from "./vectorToCompoundProfile.js";
import {serializeProject,parseProject} from "./projectIO.js";
import {normalizeOperation,validateOperation,buildOperationPlan} from "./operationModel.js";
import {optimizeToolpaths} from "./routeOptimizer.js";
import {validateToolpathResult,measureToolpathResult} from "./toolpathMetrics.js";

export const ENGINE_API_VERSION = 1;
export const ENGINE_CONTRACT = Object.freeze({
  apiVersion: ENGINE_API_VERSION,
  documentVersion: VERSION,
  units: "mm",
  mutation: "transactional",
  rendering: "adapter-owned",
  interaction: "adapter-owned",
  hardwareCommunication: "out-of-scope"
});

export class VectorEngine {
  constructor({document = null, historyLimit = 80} = {}) {
    this.document = document ? normalizeDocument(document) : createDocument();
    this.history = new SnapshotHistory(historyLimit);
    this.selectedIds = [];
    this.listeners = new Set();
    this.listenerErrors = [];
    this.revision = 0;
  }

  subscribe(listener) {
    if (typeof listener !== "function") throw new TypeError("A Vector Engine listener must be a function.");
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  #notify(reason) {
    this.revision += 1;
    const event = { reason, revision: this.revision, document: this.snapshot() };
    for (const listener of this.listeners) {
      try { listener(event); } catch (error) { this.listenerErrors.push(error); }
    }
  }

  getDocument() { return this.document; }
  snapshot() { return clone(this.document); }
  getSelection() { return this.selectedIds.slice(); }
  getSelectedObjects() { return selectedObjects(this.document, this.selectedIds); }
  get canUndo() { return this.history.canUndo; }
  get canRedo() { return this.history.canRedo; }
  canUndoObject(objectId) {
    if(!this.history.canUndo)return false;
    const previous=JSON.parse(this.history.past.at(-1));
    const before=previous.objects.find(item=>item.id===objectId);
    const current=this.document.objects.find(item=>item.id===objectId);
    return JSON.stringify(before)!==JSON.stringify(current);
  }
  canRedoObject(objectId) {
    if(!this.history.canRedo)return false;
    const next=JSON.parse(this.history.future.at(-1));
    const after=next.objects.find(item=>item.id===objectId);
    const current=this.document.objects.find(item=>item.id===objectId);
    return JSON.stringify(after)!==JSON.stringify(current);
  }

  transact(mutator) {
    if (typeof mutator !== "function") throw new TypeError("A tranzakcióhoz függvény szükséges.");
    const before = clone(this.document);
    try {
      const result = mutator(this.document);
      if (JSON.stringify(before) !== JSON.stringify(this.document)) { this.history.record(before); this.#notify("transaction"); }
      this.#pruneSelection();
      return result;
    } catch (error) {
      this.document = before;
      this.#pruneSelection();
      throw error;
    }
  }

  replaceDocument(source, {clearHistory = true} = {}) {
    const next = normalizeDocument(source);
    this.document = next;
    this.selectedIds = [];
    if (clearHistory) this.history.clear();
    this.#notify("replace-document");
    return this.document;
  }

  createObject(data) {
    let created;
    this.transact(doc => { created = addObject(doc, data); });
    return created;
  }

  updateObject(id, patch) {
    return this.transact(doc => {
      const object = doc.objects.find(item => item.id === id);
      if (!object) return false;
      const changes = typeof patch === "function" ? patch(object) : patch;
      if (changes && changes !== object && typeof changes === "object") Object.assign(object, changes);
      return object;
    });
  }

  removeObject(id) {
    return this.transact(doc => {
      const index = doc.objects.findIndex(item => item.id === id);
      if (index < 0) return false;
      doc.objects.splice(index, 1);
      return true;
    });
  }

  duplicateObject(id, {dx = 5, dy = 5} = {}) {
    const source = this.document.objects.find(item => item.id === id);
    if (!source) return null;
    const duplicate = cloneOffsetObject(source, dx, dy);
    return this.createObject(duplicate);
  }

  translateObject(id, dx, dy) {
    return this.transact(doc => {
      const object = doc.objects.find(item => item.id === id);
      return object ? translateObject(object, dx, dy) : false;
    });
  }

  resizeObject(id, targetBounds) {
    return this.transact(doc => {
      const object = doc.objects.find(item => item.id === id);
      return object ? resizeObjectToBounds(object, targetBounds) : false;
    });
  }

  getObjectBounds(id) {
    const object = this.document.objects.find(item => item.id === id);
    return object ? bounds(object) : null;
  }

  addLayer(options) { return this.transact(doc => addLayer(doc, options)); }
  updateLayer(id, patch) { return this.transact(doc => updateLayer(doc, id, patch)); }
  removeLayer(id) { return this.transact(doc => removeLayer(doc, id)); }
  reorderLayer(id, direction) { return this.transact(doc => reorderLayer(doc, id, direction)); }
  moveObjectsToLayer(ids, layerId) { return this.transact(doc => moveObjectsToLayer(doc, ids, layerId)); }
  getLayer(id) { return getLayer(this.document, id); }
  canEditObject(id) {
    const object = this.document.objects.find(item => item.id === id);
    return !!object && canEditObject(this.document, object);
  }
  getVisibleObjects() { return visibleObjects(this.document); }

  setSelection(ids = []) {
    const requested = new Set(Array.isArray(ids) ? ids : [ids]);
    this.selectedIds = this.document.objects
      .filter(object => requested.has(object.id) && canEditObject(this.document, object))
      .map(object => object.id);
    return this.getSelection();
  }

  selectAt(id, {shiftKey = false} = {}) {
    const result = resolveSelection(this.document, id, this.selectedIds, shiftKey);
    this.selectedIds = result.ids;
    return result;
  }

  clearSelection() { this.selectedIds = []; }
  #pruneSelection() {
    const valid = new Set(this.document.objects.filter(object => canEditObject(this.document, object)).map(object => object.id));
    this.selectedIds = this.selectedIds.filter(id => valid.has(id));
  }

  undo() {
    const previous = this.history.undo(this.document);
    if (!previous) return false;
    this.document = normalizeDocument(previous);
    this.#pruneSelection();
    this.#notify("undo");
    return true;
  }

  redo() {
    const next = this.history.redo(this.document);
    if (!next) return false;
    this.document = normalizeDocument(next);
    this.#pruneSelection();
    this.#notify("redo");
    return true;
  }

  clearHistory() { this.history.clear(); }

  /** Record one undo step for an adapter-managed preview mutation. */
  recordExternalMutation(beforeDocument) {
    if(!beforeDocument||!Array.isArray(beforeDocument.objects)||!Array.isArray(beforeDocument.layers))
      throw new TypeError("Érvényes Engine snapshot szükséges.");
    const before=clone(beforeDocument);
    if(JSON.stringify(before)===JSON.stringify(this.document))return false;
    const report=this.validate();
    if(!report.valid)throw new Error("A módosítás nem rögzíthető, mert a dokumentum érvénytelen: "+report.errors.join(" "));
    this.history.record(before);
    this.#pruneSelection();
    this.#notify("external-mutation");
    return true;
  }

  /** Restore an adapter preview snapshot without clearing the existing history. */
  restoreSnapshot(source) {
    const selection=this.selectedIds.slice();
    if(!source||!Array.isArray(source.objects)||!Array.isArray(source.layers))
      throw new TypeError("Érvényes Engine snapshot szükséges.");
    this.document=clone(source);
    this.selectedIds=selection;
    this.#pruneSelection();
    this.#notify("restore-snapshot");
    return this.document;
  }

  validate() {
    const errors = [], warnings = [], compoundPaths = [];
    const doc = this.document;
    if (doc.units !== "mm") errors.push("A Vector Document mértékegysége mm kell legyen.");
    if (!Number.isFinite(doc.width) || doc.width <= 0 || !Number.isFinite(doc.height) || doc.height <= 0) {
      errors.push("A dokumentum méreteinek pozitív, véges számoknak kell lenniük.");
    }
    const layerIds = new Set((doc.layers || []).map(layer => layer.id));
    if (layerIds.size !== (doc.layers || []).length) errors.push("A dokumentum duplikált rétegazonosítót tartalmaz.");
    if (!layerIds.has(doc.activeLayerId)) errors.push("Az aktív réteg nem található a dokumentumban.");
    const objectIds = new Set();
    for (const object of doc.objects || []) {
      if (!object.id || objectIds.has(object.id)) errors.push("Hiányzó vagy duplikált objektumazonosító: " + (object.id || "(üres)") + ".");
      objectIds.add(object.id);
      if (!layerIds.has(object.layerId)) errors.push("A(z) " + object.id + " objektum nem létező rétegre hivatkozik.");
      const coordinates = [object.x, object.y, object.w, object.h, object.rotation];
      if (!coordinates.every(Number.isFinite)) errors.push("A(z) " + object.id + " objektum nem véges geometriai értéket tartalmaz.");
      for (const point of [...(object.points || []), ...(object.rings || []).flatMap(ring => ring.points || [])]) {
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
          errors.push("A(z) " + object.id + " objektum érvénytelen pontkoordinátát tartalmaz.");
          break;
        }
      }
      if (object.type === "compoundPath") {
        const report = validateCompoundPath(object);
        compoundPaths.push({objectId: object.id, ...report});
        errors.push(...report.errors.map(message => object.id + ": " + message));
        warnings.push(...report.warnings.map(message => object.id + ": " + message));
      }
    }
    return {valid: errors.length === 0, errors, warnings, compoundPaths};
  }

  serialize() { return serializeProject(this.document); }
  loadProject(source, options) { return this.replaceDocument(parseProject(source), options); }
  normalizeOperation(value) { return normalizeOperation(value); }
  validateOperation(value) { return validateOperation(value); }
  buildOperationPlan(objects = this.document.objects) { return buildOperationPlan(objects); }
  optimizeToolpaths(generated, options = {}) { return optimizeToolpaths(this.document.objects, generated, options); }
  convertToCompoundProfiles(objectIds = this.selectedIds, options = {}) {
    const ids = [...new Set(Array.isArray(objectIds) ? objectIds : [objectIds])];
    if (!ids.length) throw new Error("M10: nincs kijelölt vektorobjektum.");
    for (const id of ids) {
      const object = this.document.objects.find(item => item.id === id);
      if (!object) throw new Error("M10: a kijelölt vektorobjektum nem található: " + id);
      if (!canEditObject(this.document, object)) throw new Error("M10: a kijelölt objektum vagy rétege zárolt/rejtett: " + id);
    }
    const converted = convertVectorObjectsToCompoundProfiles(this.document, { ...options, objectIds: ids });
    const replacements = new Map(converted.document.objects.map(object => [object.id, object]));
    return this.transact(doc => {
      doc.objects = doc.objects.map(object => replacements.get(object.id) || object);
      return { schemaVersion: converted.schemaVersion, sourceDocumentVersion: converted.sourceDocumentVersion,
        sourceObjectIds: converted.sourceObjectIds, convertedObjectIds: [...replacements.keys()] };
    });
  }

  validateToolpaths(result) { return validateToolpathResult(result,{objects:this.document.objects}); }
  measureToolpaths(result) { return measureToolpathResult(result); }
}

export function createVectorEngine(options) { return new VectorEngine(options); }

/**
 * Compatibility exports for existing editor modules. The editor can migrate
 * service imports through this public entry point incrementally without
 * changing its current document ownership or UI lifecycle.
 */
export {
  createDocument, normalizeDocument, addObject, clone, bounds,
  translateObject, resizeObjectToBounds, cloneOffsetObject,
  addLayer, updateLayer, removeLayer, reorderLayer, moveObjectsToLayer,
  getLayer, canEditObject, resolveSelection, selectedObjects as getSelectedObjects,
  SnapshotHistory, validateCompoundPath, serializeProject, parseProject,
  normalizeOperation, validateOperation, buildOperationPlan, optimizeToolpaths
};

// M07.3 pure geometry primitives; re-exported without coupling the engine to a renderer.
export * from "./geometry.js";

// M07.4 renderer-independent viewport coordinate transforms.
export * from "./viewport.js";

// M07.3 compound-path metrics and normalization adapter (M06 validator remains authoritative).
export * from "./compoundPathGeometry.js";

// M07.4 DOM-free SVG path serialization primitives.
export * from "./svgPath.js";

// M07.6 manufacturing-path validation and measurement.
export * from "./toolpathMetrics.js";

// M07.7 DOM-free Vector Document SVG export.
export * from "./svgDocument.js";

// M07.5 transactional command bus.
export * from "./commands.js";
