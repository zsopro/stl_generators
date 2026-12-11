import { fingerprintMesh } from "./meshFingerprint.js";
import { cloneMeshData } from "./meshClone.js";

const clone = value => {
  if (Array.isArray(value)) return value.map(clone);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, clone(item)]));
  return value;
};

function resolveAnchor(mesh, anchor) {
  if (!anchor || typeof anchor !== "object") throw new TypeError("A surface anchor is required.");
  if (Number.isInteger(anchor.vertexIndex)) {
    const id = anchor.vertexIndex;
    if (id < 0 || id >= mesh.vertexCount) throw new RangeError("Vertex anchor is outside the source mesh.");
    return { vertexIndex: id, position: Array.from(mesh.positions.slice(id * 3, id * 3 + 3)) };
  }
  if (Number.isInteger(anchor.faceIndex)) {
    const face = anchor.faceIndex;
    if (face < 0 || face >= mesh.triangleCount) throw new RangeError("Face anchor is outside the source mesh.");
    const bary = anchor.barycentric;
    if (!Array.isArray(bary) || bary.length !== 3 || bary.some(value => !Number.isFinite(value) || value < 0) ||
        Math.abs(bary.reduce((sum, value) => sum + value, 0) - 1) > 1e-5) {
      throw new TypeError("Face anchors require three non-negative barycentric weights summing to one.");
    }
    const ids = Array.from(mesh.indices.slice(face * 3, face * 3 + 3));
    const position = [0, 0, 0];
    ids.forEach((id, i) => {
      for (let axis = 0; axis < 3; axis++) position[axis] += mesh.positions[id * 3 + axis] * bary[i];
    });
    return { faceIndex: face, barycentric: bary.slice(), position };
  }
  throw new TypeError("An anchor must reference a source vertex or triangle face.");
}

/**
 * Stores user guidance in source-mesh coordinates. It never mutates geometry
 * and binds all anchors to the source fingerprint to prevent stale reuse.
 */
export class RepairGuidance {
  #mesh;
  #fingerprint;
  #items = [];
  #sequence = 0;

  static async create(sourceMesh) {
    const guidance = new RepairGuidance(sourceMesh);
    guidance.#fingerprint = await fingerprintMesh(guidance.#mesh);
    return guidance;
  }

  constructor(sourceMesh) {
    if (!sourceMesh || !sourceMesh.positions || !sourceMesh.indices ||
        (!ArrayBuffer.isView(sourceMesh.positions) && !Array.isArray(sourceMesh.positions)) ||
        (!ArrayBuffer.isView(sourceMesh.indices) && !Array.isArray(sourceMesh.indices)) ||
        sourceMesh.positions.length === 0 || sourceMesh.positions.length % 3 !== 0 ||
        sourceMesh.indices.length === 0 || sourceMesh.indices.length % 3 !== 0 ||
        sourceMesh.vertexCount !== sourceMesh.positions.length / 3 ||
        sourceMesh.triangleCount !== sourceMesh.indices.length / 3) {
      throw new TypeError("Valid source mesh arrays and counts are required.");
    }
    for (const value of sourceMesh.positions) {
      if (!Number.isFinite(value)) throw new TypeError("Guidance source mesh coordinates must be finite.");
    }
    for (const index of sourceMesh.indices) {
      if (!Number.isInteger(index) || index < 0 || index >= sourceMesh.vertexCount) {
        throw new RangeError("Guidance source mesh contains an invalid vertex index.");
      }
    }
    this.#mesh = cloneMeshData(sourceMesh);
  }

  addPoint(anchor, label = "") {
    return this.#add("point", [anchor], { label });
  }

  addPath(anchors, label = "") {
    if (!Array.isArray(anchors) || anchors.length < 2) throw new Error("A guide path needs at least two surface anchors.");
    return this.#add("path", anchors, { label });
  }

  addClosedContour(anchors, label = "") {
    if (!Array.isArray(anchors) || anchors.length < 3) throw new Error("A closed contour needs at least three surface anchors.");
    return this.#add("closed-contour", anchors, { label, closed: true });
  }

  #add(type, anchors, metadata) {
    const resolved = anchors.map(anchor => resolveAnchor(this.#mesh, anchor));
    const item = Object.freeze({
      id: "guidance-" + (++this.#sequence),
      type,
      anchors: resolved,
      label: String(metadata.label ?? "").slice(0, 120),
      closed: metadata.closed === true,
      coordinateSpace: "source-mesh-local",
      sourceFingerprint: clone(this.#fingerprint)
    });
    this.#items.push(item);
    return clone(item);
  }

  remove(id) {
    const index = this.#items.findIndex(item => item.id === id);
    if (index < 0) return false;
    this.#items.splice(index, 1);
    return true;
  }

  clear() { this.#items = []; }
  getItems() { return this.#items.map(clone); }
  get sourceFingerprint() { return clone(this.#fingerprint); }

  export() {
    if (!this.#fingerprint) throw new Error("Create guidance with RepairGuidance.create() before export.");
    return {
      schemaVersion: "imr-guidance-v1",
      sourceFingerprint: clone(this.#fingerprint),
      items: this.getItems()
    };
  }
}
