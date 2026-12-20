/**
 * M11 – Keeps an editable Vector Document profile linked to its derived 3D mesh.
 * Geometry construction is injected so the same controller can use the
 * deterministic test builder now and the browser Manifold WASM adapter later.
 */
import { convertVectorObjectsToCompoundProfiles } from "../vector/vectorToCompoundProfile.js";
import { validateCompoundPath } from "../vector/compoundPathValidator.js";
import { validateClosedTriangleMesh } from "./geometryValidation.js";

const clone = value => JSON.parse(JSON.stringify(value));
const finitePositive = (value, label) => {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new RangeError(`M11: ${label} must be a positive finite number.`);
  return number;
};
function validateMesh(mesh) {
  if (!mesh || !Array.isArray(mesh.positions) || !Array.isArray(mesh.indices)) throw new TypeError("M11: mesh builder must return positions and indices arrays.");
  if (mesh.positions.length < 9 || mesh.positions.length % 3 || mesh.indices.length < 3 || mesh.indices.length % 3) throw new RangeError("M11: generated mesh must contain complete triangles.");
  if (!mesh.positions.every(Number.isFinite)) throw new TypeError("M11: generated mesh contains non-finite coordinates.");
  const count = mesh.positions.length / 3;
  if (!mesh.indices.every(index => Number.isInteger(index) && index >= 0 && index < count)) throw new RangeError("M11: generated mesh contains an invalid vertex index.");
  const geometry = { positions: [...mesh.positions], indices: [...mesh.indices] };
  validateClosedTriangleMesh(geometry);
  return { ...geometry, ...(mesh.normals ? { normals: [...mesh.normals] } : {}) };
}
function normalizeProfileDocument(document, objectId) {
  const converted = convertVectorObjectsToCompoundProfiles(document, { objectIds: [objectId] });
  const profile = converted.document.objects[0];
  const report = validateCompoundPath(profile);
  if (!report.valid) throw new Error(`M11: invalid source profile: ${report.errors.join(" ")}`);
  return { document: clone(document), profile: clone(profile), objectId };
}
function snapshot(state) { return clone(state); }

/**
 * State machine for editing/regenerating one 3D object from one 2D source profile.
 * buildMesh(profile, parameters, context) may be sync or async and must return
 * indexed triangle geometry in millimetres.
 */
export class ProfileMeshRegenerator {
  constructor({ document, objectId, parameters = {}, buildMesh, historyLimit = 40, onChange = () => {} } = {}) {
    if (typeof buildMesh !== "function") throw new TypeError("M11: buildMesh adapter is required.");
    const source = normalizeProfileDocument(document, objectId);
    this.buildMesh = buildMesh;
    this.onChange = onChange;
    this.historyLimit = Math.max(1, Number(historyLimit) || 40);
    this.undoStack = [];
    this.redoStack = [];
    this.requestId = 0;
    this.state = {
      schemaVersion: 1,
      sourceDocument: source.document,
      sourceObjectId: source.objectId,
      sourceProfile: source.profile,
      parameters: { heightMm: finitePositive(parameters.heightMm ?? 10, "heightMm"), ...(parameters.extrusion ? { extrusion: clone(parameters.extrusion) } : {}) },
      mesh: null,
      meshSourceRevision: null,
      sourceRevision: 0,
      status: "dirty",
      sourceValid: true,
      lastError: null
    };
  }
  getState() { return snapshot(this.state); }
  emit(reason) { this.onChange(this.getState(), reason); }
  checkpoint() {
    this.undoStack.push(snapshot(this.state));
    if (this.undoStack.length > this.historyLimit) this.undoStack.shift();
    this.redoStack = [];
  }
  updateSourceDocument(document) {
    this.checkpoint();
    const nextRevision=this.state.sourceRevision+1;
    try {
      const source=normalizeProfileDocument(document,this.state.sourceObjectId);
      this.state={...this.state,sourceDocument:source.document,sourceProfile:source.profile,
        sourceRevision:nextRevision,sourceValid:true,status:"dirty",lastError:null};
    } catch(error) {
      this.state={...this.state,sourceDocument:clone(document),sourceRevision:nextRevision,
        sourceValid:false,status:"error",lastError:String(error?.message||error)};
      this.requestId++;
      this.emit("source-invalid");
      throw error;
    }
    this.requestId++;
    this.emit("source-update");
    return this.getState();
  }
  markSourceMissing() {
    this.requestId++;
    this.state = { ...this.state, sourceRevision: this.state.sourceRevision + 1, sourceValid: false, status: "orphaned", lastError: "A forrásprofil törölve lett a Vector dokumentumból." };
    this.emit("source-missing");
    return this.getState();
  }
  updateParameters(patch) {
    const parameters = { ...this.state.parameters, ...clone(patch) };
    parameters.heightMm = finitePositive(parameters.heightMm, "heightMm");
    this.checkpoint();
    this.state = { ...this.state, parameters, sourceRevision: this.state.sourceRevision + 1, status: "dirty", lastError: null };
    this.requestId++;
    this.emit("parameter-update");
    return this.getState();
  }
  async regenerate() {
    if(!this.state.sourceValid)throw new Error("M11: the current 2D source profile is invalid; repair it before regeneration.");
    const requestId = ++this.requestId;
    const sourceRevision = this.state.sourceRevision;
    const profile = clone(this.state.sourceProfile);
    const parameters = clone(this.state.parameters);
    this.state = { ...this.state, status: "generating", lastError: null };
    this.emit("generation-start");
    try {
      const result = await this.buildMesh(profile, parameters, {
        sourceObjectId: this.state.sourceObjectId,
        sourceRevision
      });
      const mesh = validateMesh(result);
      if (requestId !== this.requestId || sourceRevision !== this.state.sourceRevision) {
        return { applied: false, stale: true, state: this.getState() };
      }
      // Regeneration materializes the already-checkpointed edit; it is not a second user edit.
      this.state = { ...this.state, mesh, meshSourceRevision: sourceRevision, status: "clean", lastError: null };
      this.emit("regenerated");
      return { applied: true, stale: false, state: this.getState() };
    } catch (error) {
      if (requestId === this.requestId) {
        this.state = { ...this.state, status: "error", lastError: String(error?.message || error) };
        this.emit("generation-error");
      }
      throw error;
    }
  }
  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(snapshot(this.state));
    this.state = this.undoStack.pop();
    this.requestId++;
    this.emit("undo");
    return true;
  }
  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(snapshot(this.state));
    this.state = this.redoStack.pop();
    this.requestId++;
    this.emit("redo");
    return true;
  }
  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  get isOutOfDate() { return !this.state.mesh || this.state.meshSourceRevision !== this.state.sourceRevision; }
  toParametricMeshObject({ id = "profile-derived-mesh", name = "Profilból generált mesh", color = "#B7C94A" } = {}) {
    if (!this.state.mesh || this.isOutOfDate) throw new Error("M11: regenerate the profile before exporting its mesh.");
    return {
      id, name, type: "mesh", parameters: {}, meshData: clone(this.state.mesh),
      transform: { position: [0, 0, 0], rotationDeg: [0, 0, 0], scale: [1, 1, 1] },
      visible: true, locked: false, color,
      metadata: {
        derivation: "vector-profile",
        sourceDocumentVersion: this.state.sourceDocument.version,
        sourceObjectId: this.state.sourceObjectId,
        sourceRevision: this.state.sourceRevision,
        meshSourceRevision: this.state.meshSourceRevision,
        parameters: clone(this.state.parameters)
      }
    };
  }
}
