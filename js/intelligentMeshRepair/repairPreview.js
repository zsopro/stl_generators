/**
 * Non-destructive candidate preview orchestration.
 * Rendering is deliberately delegated to the host viewer; this module owns
 * candidate navigation and lifecycle transitions only.
 */
export class RepairPreviewController {
  constructor(session, candidates = []) {
    if (!session || typeof session.getCandidate !== "function") {
      throw new TypeError("A RepairSession is required for candidate preview.");
    }
    this.session = session;
    this.candidateIds = [];
    this.activeIndex = -1;
    this.setCandidates(candidates);
  }

  setCandidates(candidates = []) {
    if (!Array.isArray(candidates)) throw new TypeError("Candidates must be an array.");
    const ids = candidates.map(candidate => typeof candidate === "string" ? candidate : candidate?.id);
    if (ids.some(id => !id || !this.session.getCandidate(id))) {
      throw new Error("Every preview candidate must belong to the active repair session.");
    }
    this.candidateIds = [...new Set(ids)];
    this.activeIndex = this.candidateIds.length ? 0 : -1;
    return this.getState();
  }

  get count() { return this.candidateIds.length; }
  get index() { return this.activeIndex; }

  show(index = this.activeIndex) {
    if (!Number.isInteger(index) || index < 0 || index >= this.candidateIds.length) {
      throw new RangeError("Preview index is outside the candidate list.");
    }
    const candidate = this.session.getCandidate(this.candidateIds[index]);
    if (candidate.status === "proposed" || candidate.status === "selected") {
      this.session.previewCandidate(candidate.id);
    } else if (candidate.status !== "previewed") {
      throw new Error("This candidate is no longer available for preview.");
    }
    this.activeIndex = index;
    return this.getState();
  }

  next() {
    if (!this.count) return this.getState();
    return this.show((this.activeIndex + 1) % this.count);
  }

  previous() {
    if (!this.count) return this.getState();
    return this.show((this.activeIndex - 1 + this.count) % this.count);
  }

  select() {
    const candidate = this.getActiveCandidate();
    if (!candidate) throw new Error("There is no active repair candidate.");
    this.session.selectCandidate(candidate.id);
    return this.getState();
  }

  reject(reason = "A felhasználó elutasította az előnézetet.") {
    const candidate = this.getActiveCandidate();
    if (!candidate) throw new Error("There is no active repair candidate.");
    candidate.reject(reason);
    const remaining = this.candidateIds.filter(id => id !== candidate.id &&
      !["rejected", "failed", "applied"].includes(this.session.getCandidate(id).status));
    this.candidateIds = remaining;
    this.activeIndex = remaining.length ? Math.min(this.activeIndex, remaining.length - 1) : -1;
    return this.getState();
  }

  getActiveCandidate() {
    if (this.activeIndex < 0) return null;
    return this.session.getCandidate(this.candidateIds[this.activeIndex]) ?? null;
  }

  getState() {
    const candidate = this.getActiveCandidate();
    if (!candidate) return { index: -1, count: this.count, candidate: null, sourceMesh: this.session.getSourceMesh(), candidateMesh: null };
    return {
      index: this.activeIndex,
      count: this.count,
      candidate: candidate.toJSON(),
      sourceMesh: this.session.getSourceMesh(),
      candidateMesh: candidate.getMesh(),
      diagnostics: candidate.getDiagnostics(),
      verification: candidate.getVerification(),
      metadata: candidate.getMetadata()
    };
  }
}
