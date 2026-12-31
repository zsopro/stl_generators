import { SESSION_AUTHORITY, HISTORY_AUTHORITY, APPLY_AUTHORITY } from "./repairLifecycleAuthority.js";
import { cloneMeshData, clonePlainData } from "./meshClone.js";
import { RepairCandidate } from "./repairCandidate.js";
import { OperationJournal, verifyJournalSeal } from "./operationJournal.js";
import { fingerprintMesh, verifyMeshFingerprint, sha256Hex, stableSerialize } from "./meshFingerprint.js";
import { UndoRedoHistory } from "./undoRedoHistory.js";
import { encodeSessionData, decodeSessionData, createDecodeBudget, createSessionBundle, assertSessionBundle } from "./sessionSerialization.js";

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
    ["uvs", [expectedVertices * 2]], ["normals", [expectedVertices * 3]],
    ["triangleMaterials", [expectedTriangles]]
  ];
  for (const [key, validLengths] of attributes) {
    if (mesh[key] != null && !validLengths.includes(mesh[key].length)) {
      throw new Error("A(z) " + key + " attribútum hossza nem illeszkedik a hálóhoz.");
    }
  }
}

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
  #history = new UndoRedoHistory();

  constructor({ sourceMesh, sourceMetadata = {}, diagnostics = null, id = null, historyOptions = {} } = {}) {
    validateSessionMesh(sourceMesh);
    const sessionId = id == null ? "repair-session-" + (++sessionSequence) : String(id);
    if (!sessionId.trim()) throw new TypeError("Session id is required.");
    Object.defineProperties(this, {
      id: { value: sessionId, enumerable: true },
      createdAt: { value: new Date().toISOString(), enumerable: true }
    });
    this.#sourceMesh = cloneMeshData(sourceMesh);
    this.#sourceMetadata = cloneMeshData(sourceMetadata);
    this.#baselineDiagnostics = diagnostics === null ? null : clonePlainData(diagnostics);
    this.#history = new UndoRedoHistory(historyOptions);
    this.#journal.append("session.created", {
      sessionId: this.id, vertexCount: this.#sourceMesh.vertexCount,
      triangleCount: this.#sourceMesh.triangleCount
    });
  }

  static async create(options = {}) {
    const session = new RepairSession(options);
    session.#sourceFingerprint = await fingerprintMesh(session.#sourceMesh);
    session.#journal.append("session.source.fingerprinted", { fingerprint: session.#sourceFingerprint });
    return session;
  }

  get sourceFingerprint() { return this.#sourceFingerprint === null ? null : cloneMeshData(this.#sourceFingerprint); }
  get status() { return this.#status; }
  get selectedCandidateId() { return this.#selectedCandidateId; }
  get canUndo() { return this.#history.canUndo; }
  get canRedo() { return this.#history.canRedo; }
  get undoCount() { return this.#history.undoCount; }
  get redoCount() { return this.#history.redoCount; }

  getSourceMesh() { return cloneMeshData(this.#sourceMesh); }
  getSourceMetadata() { return cloneMeshData(this.#sourceMetadata); }
  getBaselineDiagnostics() { return this.#baselineDiagnostics === null ? null : clonePlainData(this.#baselineDiagnostics); }
  getJournalEntries() { return this.#journal.getEntries(); }
  sealJournal() { return this.#journal.seal(); }
  getCandidates() { return [...this.#candidates.values()]; }
  getCandidate(candidateId) { return this.#candidates.get(String(candidateId)) ?? null; }

  #candidateEvent(id, type, payload) {
    if (type === "candidate.mesh.replaced" && payload.beforeMesh && payload.afterMesh) {
      const operation = this.#history.record({
        candidateId: id, beforeMesh: payload.beforeMesh, afterMesh: payload.afterMesh
      });
      const { beforeMesh, afterMesh, ...details } = payload;
      this.#journal.append(type, { candidateId: id, ...details });
      this.#journal.append("operation.recorded", operation);
      return;
    }
    this.#journal.append(type, { candidateId: id, ...payload });
  }

  createCandidate({ strategyId, mesh = null, metadata = {}, diagnostics = null } = {}) {
    this.#assertOpen();
    const id = this.id + "-candidate-" + (++this.#candidateSequence);
    const candidate = new RepairCandidate({
      id, sourceId: this.id, strategyId, mesh: mesh ?? this.#sourceMesh,
      metadata, diagnostics,
      onEvent: (type, payload) => this.#candidateEvent(id, type, payload)
    });
    this.#candidates.set(id, candidate);
    this.#journal.append("candidate.created", {
      candidateId: id, strategyId: candidate.strategyId,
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
    if (!["proposed", "previewed", "selected"].includes(candidate.status)) {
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

  async undo() {
    this.#assertOpen();
    const operation = await this.#history.undo(async (mesh, details) => {
      const candidate = this.getCandidate(details.candidateId);
      if (!candidate) throw new Error("Az undo művelethez tartozó javítási jelölt már nem található.");
      candidate.restoreMeshFromHistory(mesh, HISTORY_AUTHORITY);
    });
    if (operation) this.#journal.append("operation.undone", operation);
    return operation;
  }

  async redo() {
    this.#assertOpen();
    const operation = await this.#history.redo(async (mesh, details) => {
      const candidate = this.getCandidate(details.candidateId);
      if (!candidate) throw new Error("A redo művelethez tartozó javítási jelölt már nem található.");
      candidate.restoreMeshFromHistory(mesh, HISTORY_AUTHORITY);
    });
    if (operation) this.#journal.append("operation.redone", operation);
    return operation;
  }

  async applyCandidate(candidateId = this.#selectedCandidateId) {
    this.#assertOpen();
    if (!candidateId || candidateId !== this.#selectedCandidateId) {
      throw new Error("Csak az aktuálisan kiválasztott javítási jelölt alkalmazható.");
    }
    const candidate = this.getCandidate(candidateId);
    if (!candidate || candidate.status !== "verified" || candidate.getVerification()?.status !== "pass") {
      throw new Error("Csak sikeresen, függetlenül visszaellenőrzött jelölt alkalmazható.");
    }
    const sourceFingerprint = await fingerprintMesh(this.#sourceMesh);
    if (!this.#sourceFingerprint || sourceFingerprint.digest !== this.#sourceFingerprint.digest) {
      throw new Error("A forrásmodell fingerprintje megváltozott; az alkalmazás letiltva.");
    }
    const candidateMesh = candidate.getMesh();
    const candidateFingerprint = await fingerprintMesh(candidateMesh);
    const expected = candidate.getMetadata()?.candidateFingerprint;
    const verifiedFingerprint = candidate.getVerification()?.candidateFingerprint;
    if ((expected?.digest && candidateFingerprint.digest !== expected.digest) ||
        (verifiedFingerprint?.digest && candidateFingerprint.digest !== verifiedFingerprint.digest)) {
      throw new Error("A javítási jelölt fingerprintje megváltozott az ellenőrzés óta.");
    }
    const appliedMesh = cloneMeshData(candidateMesh);
    candidate.markApplied(APPLY_AUTHORITY);
    this.#journal.append("candidate.applied", {
      candidateId: candidate.id,
      sourceFingerprint: this.#sourceFingerprint,
      candidateFingerprint
    });
    return appliedMesh;
  }

  async exportBundle() {
    if (!this.#sourceFingerprint) throw new Error("A munkamenet visszaállítható exportjához fingerprint szükséges; használd a RepairSession.create() factoryt.");
    const history = this.#history.exportSnapshot();
    const historyDigest = await sha256Hex(stableSerialize(history, { maxLength: 256 * 1024 * 1024 }));
    const session = { id: this.id, createdAt: this.createdAt, status: this.#status };
    const sourceMesh = encodeSessionData(this.#sourceMesh);
    const sourceMetadata = encodeSessionData(this.#sourceMetadata);
    const baselineDiagnostics = encodeSessionData(this.#baselineDiagnostics);
    const sourceFingerprint = this.sourceFingerprint;
    const candidates = [...this.#candidates.values()].map(candidate => ({
      id: candidate.id, strategyId: candidate.strategyId,
      mesh: encodeSessionData(candidate.getMesh()),
      metadata: encodeSessionData(candidate.getMetadata()),
      diagnostics: encodeSessionData(candidate.getDiagnostics()),
      statusAtExport: candidate.status
    }));
    const selectedCandidateId = this.#selectedCandidateId;
    const sessionStateDigest = await sha256Hex(stableSerialize({
      session, sourceMesh, sourceMetadata, baselineDiagnostics, sourceFingerprint,
      candidates, selectedCandidateId
    }, { maxLength: 512 * 1024 * 1024 }));
    this.#journal.append("session.history.checkpoint", {
      historyDigest, sessionStateDigest,
      undoCount: history.undo.length, redoCount: history.redo.length
    });
    return createSessionBundle({
      session, sourceMesh, sourceMetadata, baselineDiagnostics, sourceFingerprint,
      candidates, selectedCandidateId,
      history: encodeSessionData(history),
      historyDigest, sessionStateDigest,
      journalSeal: await this.#journal.seal()
    });
  }

  static async restore(bundle, { maxBundleBytes = 512 * 1024 * 1024 } = {}) {
    assertSessionBundle(bundle);
    const decodeBudget = createDecodeBudget(maxBundleBytes);
    const sourceMesh = decodeSessionData(bundle.sourceMesh, decodeBudget);
    validateSessionMesh(sourceMesh);
    if (!(await verifyMeshFingerprint(sourceMesh, bundle.sourceFingerprint))) {
      throw new Error("A visszaállított forrásmodell fingerprintje nem egyezik az elmentett azonosítóval.");
    }
    if (!(await verifyJournalSeal(bundle.journalSeal))) {
      throw new Error("A javítási munkamenet műveleti naplójának integritásellenőrzése sikertelen.");
    }
    if (!bundle.session || typeof bundle.session.id !== "string" ||
        !["open", "closed"].includes(bundle.session.status)) {
      throw new TypeError("Malformed repair-session metadata.");
    }
    const decodedHistory = decodeSessionData(bundle.history, decodeBudget);
    const actualHistoryDigest = await sha256Hex(stableSerialize(decodedHistory, { maxLength: 256 * 1024 * 1024 }));
    const historyCheckpoint = [...bundle.journalSeal.entries].reverse()
      .find(entry => entry.type === "session.history.checkpoint");
    const actualSessionStateDigest = await sha256Hex(stableSerialize({
      session: bundle.session, sourceMesh: bundle.sourceMesh,
      sourceMetadata: bundle.sourceMetadata, baselineDiagnostics: bundle.baselineDiagnostics,
      sourceFingerprint: bundle.sourceFingerprint, candidates: bundle.candidates,
      selectedCandidateId: bundle.selectedCandidateId
    }, { maxLength: 512 * 1024 * 1024 }));
    if (actualHistoryDigest !== bundle.historyDigest ||
        actualSessionStateDigest !== bundle.sessionStateDigest ||
        historyCheckpoint?.payload?.historyDigest !== bundle.historyDigest ||
        historyCheckpoint?.payload?.sessionStateDigest !== bundle.sessionStateDigest) {
      throw new Error("A visszaállított session vagy Undo/Redo adatok integritásellenőrzése sikertelen.");
    }
    const session = new RepairSession({
      sourceMesh,
      sourceMetadata: decodeSessionData(bundle.sourceMetadata ?? {}, decodeBudget),
      diagnostics: bundle.baselineDiagnostics == null ? null : decodeSessionData(bundle.baselineDiagnostics, decodeBudget),
      id: bundle.session.id
    });
    session.#sourceFingerprint = cloneMeshData(bundle.sourceFingerprint);
    session.#journal = await OperationJournal.fromSeal(bundle.journalSeal);
    const seenIds = new Set();
    for (const item of bundle.candidates) {
      if (!item || typeof item.id !== "string" || seenIds.has(item.id) ||
          !item.id.startsWith(session.id + "-candidate-") || typeof item.strategyId !== "string") {
        throw new TypeError("Malformed or duplicate repair candidate in session bundle.");
      }
      const mesh = decodeSessionData(item.mesh, decodeBudget);
      validateSessionMesh(mesh);
      const candidate = new RepairCandidate({
        id: item.id, sourceId: session.id, strategyId: item.strategyId,
        mesh, metadata: decodeSessionData(item.metadata ?? {}, decodeBudget),
        diagnostics: item.diagnostics == null ? null : decodeSessionData(item.diagnostics, decodeBudget),
        onEvent: (type, payload) => session.#candidateEvent(item.id, type, payload)
      });
      session.#candidates.set(item.id, candidate);
      seenIds.add(item.id);
      const suffix = Number(item.id.slice((session.id + "-candidate-").length));
      if (Number.isSafeInteger(suffix)) session.#candidateSequence = Math.max(session.#candidateSequence, suffix);
    }
    session.#history = UndoRedoHistory.restore(decodedHistory);
    for (const operation of [...session.#history.exportSnapshot().undo, ...session.#history.exportSnapshot().redo]) {
      if (!seenIds.has(operation.candidateId)) throw new Error("Undo/redo history references an unknown candidate.");
      validateSessionMesh(operation.beforeMesh);
      validateSessionMesh(operation.afterMesh);
    }
    session.#selectedCandidateId = null;
    session.#status = bundle.session.status;
    session.#journal.append("session.restored", {
      sessionId: session.id, sourceFingerprint: session.#sourceFingerprint,
      candidateCount: session.#candidates.size,
      candidateStatesReset: true,
      previousSelectionDiscarded: bundle.selectedCandidateId ?? null
    });
    return session;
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
