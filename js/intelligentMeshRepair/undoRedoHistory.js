import { cloneMeshData } from "./meshClone.js";

const SCHEMA_VERSION = "imr-undo-redo-v1";
const DEFAULT_MAX_OPERATIONS = 50;
const DEFAULT_MAX_SNAPSHOT_BYTES = 128 * 1024 * 1024;

function estimateBytes(value, seen = new WeakSet()) {
  if (value == null || typeof value !== "object") return typeof value === "string" ? value.length * 2 : 8;
  if (seen.has(value)) throw new TypeError("Undo/redo snapshots cannot contain cyclic values.");
  seen.add(value);
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
    const bytes = value instanceof ArrayBuffer ? value.byteLength : value.byteLength;
    seen.delete(value);
    return bytes;
  }
  const bytes = Array.isArray(value)
    ? value.reduce((sum, item) => sum + estimateBytes(item, seen), 0)
    : Object.values(value).reduce((sum, item) => sum + estimateBytes(item, seen), 0);
  seen.delete(value);
  return bytes;
}

/**
 * Bounded snapshot-based history. The append-only operation journal remains
 * authoritative for provenance; this class only owns reversible candidate edits.
 */
export class UndoRedoHistory {
  #undo = [];
  #redo = [];
  #nextSequence = 0;
  #maxOperations;
  #maxSnapshotBytes;
  #snapshotBytes = 0;

  constructor({ maxOperations = DEFAULT_MAX_OPERATIONS, maxSnapshotBytes = DEFAULT_MAX_SNAPSHOT_BYTES } = {}) {
    if (!Number.isSafeInteger(maxOperations) || maxOperations < 1 || maxOperations > 500) {
      throw new RangeError("maxOperations must be an integer between 1 and 500.");
    }
    if (!Number.isSafeInteger(maxSnapshotBytes) || maxSnapshotBytes < 1024) {
      throw new RangeError("maxSnapshotBytes must be a positive safe integer of at least 1024.");
    }
    this.#maxOperations = maxOperations;
    this.#maxSnapshotBytes = maxSnapshotBytes;
  }

  record({ candidateId, beforeMesh, afterMesh, operationType = "mesh.replace" } = {}) {
    const id = String(candidateId ?? "").trim();
    if (!id) throw new TypeError("Undo/redo operation requires a candidate id.");
    const before = cloneMeshData(beforeMesh);
    const after = cloneMeshData(afterMesh);
    const bytes = estimateBytes(before) + estimateBytes(after);
    if (bytes > this.#maxSnapshotBytes) {
      throw new RangeError("The undo/redo snapshot exceeds the configured memory limit.");
    }
    this.#clearRedo();
    const operation = Object.freeze({
      sequence: ++this.#nextSequence,
      operationId: "repair-op-" + this.#nextSequence,
      candidateId: id,
      operationType: String(operationType),
      beforeMesh: before,
      afterMesh: after,
      snapshotBytes: bytes
    });
    this.#undo.push(operation);
    this.#snapshotBytes += bytes;
    while (this.#undo.length > this.#maxOperations || this.#snapshotBytes > this.#maxSnapshotBytes) {
      const removed = this.#undo.shift();
      this.#snapshotBytes -= removed.snapshotBytes;
    }
    return this.#describe(operation);
  }

  async undo(apply) {
    if (typeof apply !== "function") throw new TypeError("Undo requires an apply callback.");
    const operation = this.#undo[this.#undo.length - 1];
    if (!operation) return null;
    await apply(cloneMeshData(operation.beforeMesh), this.#describe(operation));
    this.#undo.pop();
    this.#redo.push(operation);
    return this.#describe(operation);
  }

  async redo(apply) {
    if (typeof apply !== "function") throw new TypeError("Redo requires an apply callback.");
    const operation = this.#redo[this.#redo.length - 1];
    if (!operation) return null;
    await apply(cloneMeshData(operation.afterMesh), this.#describe(operation));
    this.#redo.pop();
    this.#undo.push(operation);
    return this.#describe(operation);
  }

  get canUndo() { return this.#undo.length > 0; }
  get canRedo() { return this.#redo.length > 0; }
  get undoCount() { return this.#undo.length; }
  get redoCount() { return this.#redo.length; }

  exportSnapshot() {
    return {
      schemaVersion: SCHEMA_VERSION,
      nextSequence: this.#nextSequence,
      maxOperations: this.#maxOperations,
      maxSnapshotBytes: this.#maxSnapshotBytes,
      undo: this.#undo.map(operation => cloneMeshData(operation)),
      redo: this.#redo.map(operation => cloneMeshData(operation))
    };
  }

  static restore(snapshot, options = {}) {
    if (!snapshot || snapshot.schemaVersion !== SCHEMA_VERSION ||
        !Array.isArray(snapshot.undo) || !Array.isArray(snapshot.redo) ||
        !Number.isSafeInteger(snapshot.nextSequence) || snapshot.nextSequence < 0) {
      throw new TypeError("Unsupported or malformed undo/redo snapshot.");
    }
    const history = new UndoRedoHistory({
      maxOperations: options.maxOperations ?? snapshot.maxOperations,
      maxSnapshotBytes: options.maxSnapshotBytes ?? snapshot.maxSnapshotBytes
    });
    const all = [...snapshot.undo, ...snapshot.redo];
    if (all.length > history.#maxOperations) throw new RangeError("Restored undo/redo history exceeds its operation limit.");
    let maxSequence = 0;
    const restoreStack = (items, target, label, descending = false) => {
      let previous = descending ? Number.POSITIVE_INFINITY : 0;
      for (const raw of items) {
        if (!raw || !Number.isSafeInteger(raw.sequence) ||
            (descending ? raw.sequence >= previous : raw.sequence <= previous) ||
            typeof raw.operationId !== "string" || typeof raw.candidateId !== "string" ||
            typeof raw.operationType !== "string" || !raw.beforeMesh || !raw.afterMesh) {
          throw new TypeError("Malformed undo/redo operation in " + label + ".");
        }
        const operation = Object.freeze({
          sequence: raw.sequence, operationId: raw.operationId,
          candidateId: raw.candidateId, operationType: raw.operationType,
          beforeMesh: cloneMeshData(raw.beforeMesh),
          afterMesh: cloneMeshData(raw.afterMesh),
          snapshotBytes: estimateBytes(raw.beforeMesh) + estimateBytes(raw.afterMesh)
        });
        if (operation.snapshotBytes > history.#maxSnapshotBytes) {
          throw new RangeError("Restored snapshot exceeds the memory limit.");
        }
        history.#snapshotBytes += operation.snapshotBytes;
        maxSequence = Math.max(maxSequence, operation.sequence);
        previous = operation.sequence;
        target.push(operation);
      }
    };
    restoreStack(snapshot.undo, history.#undo, "undo");
    restoreStack(snapshot.redo, history.#redo, "redo", true);
    if (history.#snapshotBytes > history.#maxSnapshotBytes || maxSequence > snapshot.nextSequence) {
      throw new RangeError("Restored undo/redo history exceeds its declared limits.");
    }
    history.#nextSequence = snapshot.nextSequence;
    return history;
  }

  #clearRedo() {
    for (const operation of this.#redo) this.#snapshotBytes -= operation.snapshotBytes;
    this.#redo = [];
  }

  #describe(operation) {
    return {
      sequence: operation.sequence,
      operationId: operation.operationId,
      candidateId: operation.candidateId,
      operationType: operation.operationType,
      snapshotBytes: operation.snapshotBytes
    };
  }
}
