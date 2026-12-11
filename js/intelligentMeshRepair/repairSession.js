import { SESSION_AUTHORITY } from "./repairLifecycleAuthority.js";
import { cloneMeshData } from "./meshClone.js";
import { RepairCandidate } from "./repairCandidate.js";
import { OperationJournal } from "./operationJournal.js";
import { fingerprintMesh } from "./meshFingerprint.js";

let sessionSequence = 0;

function validateSessionMesh(mesh) {
  if (!mesh || typeof mesh !== "object" || !mesh.positions || !mesh.indices) {
    throw new TypeError("A javítási munkamenethez positions és indices mezővel rendelkező mesh szükséges.");
  }
  const { positions, indices, vertexCount, triangleCount } = mesh;
  if ((!ArrayBuffer.isView(positions) && !Array.isArray(positions)) ||
      (!ArrayBuffer.isView(indices) && !Array.isArray(indices))) {
    throw new TypeError("A positions és indices csak tömb vagy typed array lehet.");
  }
  if (positions.length === 0 || positions.length % 3 !== 0 ||
      indices.length === 0 || indices.length % 3 !== 0) {
    throw new Error("A háló csúcs- vagy háromszögadatai üresek vagy hibás hosszúságúak.");
  }
  const expectedVertices = positions.length / 3;
  const expectedTriangles = indices.length / 3;
  if (vertexCount !== expectedVertices || triangleCount !== expectedTriangles) {
    throw new Error("A háló csúcs-/háromszögszámlálói nem egyeznek az adattömbök hosszával.");
  }
  for (let i = 0; i < positions.length; i++) {
    if (!Number.isFinite(positions[i])) throw new Error("Nem véges koordináta található a forrásmeshben.");
  }
  for (let i = 0; i < indices.length; i++) {
    const index = indices[i];
    if (!Number.isInteger(index) || index < 0 || index >= expectedVertices) {
      throw new Error("Érvénytelen csúcsindex található a forrásmeshben.");
    }
  }
  const attributes = [
    ["vertexColors", [expectedVertices * 3, expectedVertices * 4]],
    ["uvs", [expectedVertices * 2]],
    ["normals", [expectedVertices * 3]],
    ["triangleMaterials", [expectedTriangles]]
  ];
  for (const [key, validLengths] of attributes) {
    if (mesh[key] != null && !validLengths.includes(mesh[key].length)) {
      throw new Error("A(z) " + key + " attribútum hossza nem illeszkedik a hálóhoz.");
    }
  }
}

/**
 * Owns an immutable source snapshot and independent repair candidates.
 * Source and candidate mesh access always returns defensive copies.
 */
export class RepairSession {
  #sourceMesh;
  #sourceMetadata;
  #baselineDiagnostics;
  #candidates = new Map();
  #candidateSequence = 0;
  #selectedCandidateId = null;
  #status = "open";
  #sourceFingerprint = null;
  #journal = new OperationJournal();

  constructor({ sourceMesh, sourceMetadata = {}, diagnostics = null, id = null } = {}) {
    validateSessionMesh(sourceMesh);
    const sessionId = id == null ? "repair-session-" + (++sessionSequence) : String(id);
    if (!sessionId.trim()) throw new TypeError("Session id is required.");
    Object.defineProperties(this, {
      id: { value: sessionId, enumerable: true },
      createdAt: { value: new Date().toISOString(), enumerable: true }
    });
    this.#sourceMesh = cloneMeshData(sourceMesh);
    this.#sourceMetadata = cloneMeshData(sourceMetadata);
    this.#baselineDiagnostics = diagnostics === null ? null : cloneMeshData(diagnostics);
    this.#journal.append("session.created", {
      sessionId: this.id,
      vertexCount: this.#sourceMesh.vertexCount,
      triangleCount: this.#sourceMesh.triangleCount
    });
  }

  static async create(options = {}) {
    const session = new RepairSession(options);
    session.#sourceFingerprint = await fingerprintMesh(session.#sourceMesh);
    session.#journal.append("session.source.fingerprinted", {
      fingerprint: session.#sourceFingerprint
    });
    return session;
  }

  get sourceFingerprint() {
    return this.#sourceFingerprint === null ? null : cloneMeshData(this.#sourceFingerprint);
  }

  get status() {
    return this.#status;
  }

  getSourceMesh() {
    return cloneMeshData(this.#sourceMesh);
  }

  getSourceMetadata() {
    return cloneMeshData(this.#sourceMetadata);
  }

  getBaselineDiagnostics() {
    return this.#baselineDiagnostics === null ? null : cloneMeshData(this.#baselineDiagnostics);
  }

  getJournalEntries() {
    return this.#journal.getEntries();
  }

  sealJournal() {
    return this.#journal.seal();
  }

  get selectedCandidateId() {
    return this.#selectedCandidateId;
  }

  getCandidates() {
    return [...this.#candidates.values()];
  }

  getCandidate(candidateId) {
    return this.#candidates.get(String(candidateId)) ?? null;
  }

  createCandidate({ strategyId, mesh = null, metadata = {}, diagnostics = null } = {}) {
    this.#assertOpen();
    const id = this.id + "-candidate-" + (++this.#candidateSequence);
    const candidate = new RepairCandidate({
      id,
      sourceId: this.id,
      strategyId,
      mesh: mesh ?? this.#sourceMesh,
      metadata,
      diagnostics,
      onEvent: (type, payload) => this.#journal.append(type, { candidateId: id, ...payload })
    });
    this.#candidates.set(id, candidate);
    this.#journal.append("candidate.created", {
      candidateId: id,
      strategyId: candidate.strategyId,
      sourceFingerprint: this.#sourceFingerprint
    });
    return candidate;
  }

  previewCandidate(candidateId) {
    this.#assertOpen();
    const candidate = this.getCandidate(candidateId);
    if (!candidate) throw new Error("Az előnézeti javítási jelölt nem található ebben a munkamenetben.");
    if (candidate.status !== "proposed" && candidate.status !== "selected") {
      throw new Error("Ez a javítási jelölt nem tehető előnézeti állapotba.");
    }
    candidate.markPreviewed(SESSION_AUTHORITY);
    if (this.#selectedCandidateId === candidate.id) this.#selectedCandidateId = null;
    this.#journal.append("candidate.previewed", { candidateId: candidate.id });
    return candidate;
  }

  selectCandidate(candidateId) {
    this.#assertOpen();
    const candidate = this.getCandidate(candidateId);
    if (!candidate) throw new Error("A kiválasztott javítási jelölt nem található ebben a munkamenetben.");
    if (candidate.status !== "proposed" && candidate.status !== "previewed" && candidate.status !== "selected") {
      throw new Error("Ez a javítási jelölt már nem választható ki.");
    }
    if (this.#selectedCandidateId && this.#selectedCandidateId !== candidate.id) {
      const previous = this.getCandidate(this.#selectedCandidateId);
      if (previous?.status === "selected") previous.markDeselected(SESSION_AUTHORITY);
    }
    if (candidate.status !== "selected") candidate.markSelected(SESSION_AUTHORITY);
    this.#selectedCandidateId = candidate.id;
    this.#journal.append("candidate.selected", { candidateId: candidate.id });
    return candidate;
  }

  close() {
    this.#assertOpen();
    this.#status = "closed";
    this.#journal.append("session.closed", { sessionId: this.id });
    return this;
  }

  #assertOpen() {
    if (this.status !== "open") throw new Error("A lezárt javítási munkamenet már nem módosítható.");
  }
}
