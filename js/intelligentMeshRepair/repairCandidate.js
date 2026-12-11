import { APPLY_AUTHORITY, SESSION_AUTHORITY, VERIFIER_AUTHORITY, HISTORY_AUTHORITY } from "./repairLifecycleAuthority.js";
import { cloneMeshData } from "./meshClone.js";

export const REPAIR_CANDIDATE_STATUS = Object.freeze({
  PROPOSED: "proposed", PREVIEWED: "previewed", SELECTED: "selected",
  VERIFIED: "verified", APPLIED: "applied", REJECTED: "rejected", FAILED: "failed"
});

const TRANSITIONS = Object.freeze({
  proposed: new Set(["previewed", "selected", "rejected", "failed"]),
  previewed: new Set(["selected", "rejected", "failed"]),
  selected: new Set(["previewed", "verified", "rejected", "failed"]),
  verified: new Set(["applied", "rejected", "failed"]),
  applied: new Set(), rejected: new Set(), failed: new Set()
});

function requiredText(value, label) {
  const text = String(value ?? "").trim();
  if (!text) throw new TypeError(label + " is required.");
  return text;
}

export class RepairCandidate {
  #mesh;
  #metadata;
  #diagnostics;
  #verification = null;
  #status = REPAIR_CANDIDATE_STATUS.PROPOSED;
  #onEvent;
  #rejectionReason = null;
  #failureReason = null;

  constructor({ id, sourceId, strategyId, mesh, metadata = {}, diagnostics = null, onEvent = null }) {
    Object.defineProperties(this, {
      id: { value: requiredText(id, "Candidate id"), enumerable: true },
      sourceId: { value: requiredText(sourceId, "Source id"), enumerable: true },
      strategyId: { value: requiredText(strategyId, "Strategy id"), enumerable: true },
      createdAt: { value: new Date().toISOString(), enumerable: true }
    });
    this.updatedAt = this.createdAt;
    this.#mesh = cloneMeshData(mesh);
    this.#metadata = cloneMeshData(metadata);
    this.#diagnostics = diagnostics === null ? null : cloneMeshData(diagnostics);
    this.#onEvent = typeof onEvent === "function" ? onEvent : null;
  }

  #record(type, payload = {}) {
    this.#onEvent?.(type, { strategyId: this.strategyId, ...payload });
  }

  get status() { return this.#status; }
  getMesh() { return cloneMeshData(this.#mesh); }

  replaceMesh(mesh) {
    if (["verified", "applied", "rejected", "failed"].includes(this.status)) {
      throw new Error("A lezárt javítási jelölt már nem módosítható.");
    }
    const beforeMesh = cloneMeshData(this.#mesh);
    const afterMesh = cloneMeshData(mesh);
    const previousMesh = this.#mesh;
    this.#mesh = afterMesh;
    this.updatedAt = new Date().toISOString();
    try {
      this.#record("candidate.mesh.replaced", {
        beforeMesh, afterMesh: cloneMeshData(this.#mesh),
        positionsLength: this.#mesh.positions?.length ?? null,
        indicesLength: this.#mesh.indices?.length ?? null,
        vertexCount: this.#mesh.vertexCount ?? null,
        triangleCount: this.#mesh.triangleCount ?? null
      });
    } catch (error) {
      this.#mesh = previousMesh;
      throw error;
    }
    return this;
  }

  restoreMeshFromHistory(mesh, authority) {
    if (authority !== HISTORY_AUTHORITY) throw new Error("History restoration is restricted to the owning repair session.");
    if (["verified", "applied", "rejected", "failed"].includes(this.status)) {
      throw new Error("A lezárt javítási jelölt hálója nem állítható vissza.");
    }
    this.#mesh = cloneMeshData(mesh);
    this.updatedAt = new Date().toISOString();
    this.#record("candidate.mesh.history_restored", {
      positionsLength: this.#mesh.positions?.length ?? null,
      indicesLength: this.#mesh.indices?.length ?? null
    });
    return this;
  }

  getMetadata() { return cloneMeshData(this.#metadata); }
  getDiagnostics() { return this.#diagnostics === null ? null : cloneMeshData(this.#diagnostics); }
  getVerification() { return this.#verification === null ? null : cloneMeshData(this.#verification); }
  get rejectionReason() { return this.#rejectionReason; }
  get failureReason() { return this.#failureReason; }

  markPreviewed(authority) {
    if (authority !== SESSION_AUTHORITY) throw new Error("Az előnézeti állapotot kizárólag a munkamenet vezérelheti.");
    return this.#transition("previewed");
  }
  markSelected(authority) {
    if (authority !== SESSION_AUTHORITY) throw new Error("A jelölt kiválasztását kizárólag a munkamenet vezérelheti.");
    return this.#transition("selected");
  }
  markDeselected(authority) {
    if (authority !== SESSION_AUTHORITY) throw new Error("A jelölt kiválasztását kizárólag a munkamenet vezérelheti.");
    return this.#transition("previewed");
  }
  markVerified(result, authority) {
    if (authority !== VERIFIER_AUTHORITY) throw new Error("Hitelesítési állapotot kizárólag a belső verifier állíthat be.");
    if (this.status !== "selected") throw new Error("Ellenőrzés csak kiválasztott javítási jelöltnél indítható.");
    if (!result || result.status !== "pass" || !String(result.verifierId ?? "").trim()) {
      this.#transition("failed");
      throw new Error("A jelölt csak azonosított, sikeres független ellenőrzéssel hitelesíthető.");
    }
    this.#verification = cloneMeshData(result);
    this.#record("candidate.verification.accepted", {
      verifierId: result.verifierId, status: result.status, checks: result.checks ?? null
    });
    return this.#transition("verified");
  }
  markApplied(authority) {
    if (authority !== APPLY_AUTHORITY) throw new Error("Alkalmazott állapotot kizárólag a javítási munkamenet véglegesítő rétege állíthat be.");
    if (this.status !== "verified" || !this.#verification) throw new Error("Javítás csak sikeresen visszaellenőrzött jelöltből véglegesíthető.");
    return this.#transition("applied");
  }
  reject(reason = "") {
    const detail = String(reason);
    this.#transition("rejected");
    this.#rejectionReason = detail;
    this.#record("candidate.rejected", { reason: detail });
    return this;
  }
  fail(reason = "") {
    const detail = String(reason);
    this.#transition("failed");
    this.#failureReason = detail;
    this.#record("candidate.failed", { reason: detail });
    return this;
  }

  toJSON() {
    return {
      id: this.id, sourceId: this.sourceId, strategyId: this.strategyId,
      status: this.status, createdAt: this.createdAt, updatedAt: this.updatedAt,
      metadata: this.getMetadata(), diagnostics: this.getDiagnostics(),
      verification: this.getVerification(), rejectionReason: this.#rejectionReason,
      failureReason: this.#failureReason
    };
  }

  #transition(nextStatus) {
    if (!TRANSITIONS[this.status]?.has(nextStatus)) {
      throw new Error("Érvénytelen javítási jelölt állapotváltás: " + this.status + " → " + nextStatus);
    }
    const previousStatus = this.#status;
    this.#status = nextStatus;
    this.updatedAt = new Date().toISOString();
    this.#record("candidate.status.changed", { from: previousStatus, to: nextStatus });
    return this;
  }
}
