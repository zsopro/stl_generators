import { cloneMeshData } from "./meshClone.js";
import { sha256Hex, stableSerialize } from "./meshFingerprint.js";

const SCHEMA_VERSION = "imr-operation-journal-v1";
const GENESIS = "IMR-JOURNAL-GENESIS-v1";

function requiredEventType(value) {
  const type = String(value ?? "").trim();
  if (!/^[a-z][a-z0-9_.-]{1,95}$/.test(type)) {
    throw new TypeError("Journal event type must be a lowercase namespaced identifier.");
  }
  return type;
}

function freezePlain(value) {
  if (!value || typeof value !== "object" || ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) freezePlain(child);
  return value;
}

/**
 * Append-only in-memory operation history. Sealing creates a SHA-256 hash chain
 * over a stable snapshot; later appends do not invalidate an earlier seal.
 */
export class OperationJournal {
  #entries = [];
  #sequence = 0;

  append(type, payload = {}) {
    const eventType = requiredEventType(type);
    const safePayload = cloneMeshData(payload);
    stableSerialize(safePayload, { maxLength: 16 * 1024 * 1024 });
    const entry = freezePlain({
      sequence: ++this.#sequence,
      type: eventType,
      timestamp: new Date().toISOString(),
      payload: safePayload
    });
    this.#entries.push(entry);
    return cloneMeshData(entry);
  }

  getEntries() {
    return this.#entries.map(entry => cloneMeshData(entry));
  }

  get length() {
    return this.#entries.length;
  }

  static fromSeal(seal) {
    if (!seal || seal.schemaVersion !== SCHEMA_VERSION || seal.algorithm !== "SHA-256" ||
        !Array.isArray(seal.entries) || seal.entryCount !== seal.entries.length) {
      throw new TypeError("Cannot restore an invalid operation journal seal.");
    }
    const journal = new OperationJournal();
    journal.#entries = seal.entries.map(entry => {
      const { previousHash, hash, ...body } = entry;
      return freezePlain(cloneMeshData(body));
    });
    journal.#sequence = journal.#entries.length;
    return journal;
  }

  async seal() {
    const snapshot = this.getEntries();
    let previousHash = GENESIS;
    const entries = [];
    for (const entry of snapshot) {
      const hash = await sha256Hex(previousHash + "\n" + stableSerialize(entry));
      entries.push({ ...entry, previousHash, hash });
      previousHash = hash;
    }
    return freezePlain({
      schemaVersion: SCHEMA_VERSION,
      algorithm: "SHA-256",
      entryCount: entries.length,
      headHash: previousHash,
      entries
    });
  }
}

export async function verifyJournalSeal(seal) {
  if (!seal || seal.schemaVersion !== SCHEMA_VERSION || seal.algorithm !== "SHA-256" ||
      !Array.isArray(seal.entries) || seal.entryCount !== seal.entries.length) return false;
  let previousHash = GENESIS;
  for (let index = 0; index < seal.entries.length; index++) {
    const entry = seal.entries[index];
    if (!entry || entry.sequence !== index + 1 || entry.previousHash !== previousHash ||
        !/^[a-f0-9]{64}$/.test(entry.hash ?? "")) return false;
    const { previousHash: ignoredPreviousHash, hash: ignoredHash, ...body } = entry;
    const expectedHash = await sha256Hex(previousHash + "\n" + stableSerialize(body));
    if (entry.hash !== expectedHash) return false;
    previousHash = expectedHash;
  }
  return seal.headHash === previousHash;
}
