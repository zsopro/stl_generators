/** QAE browser persistence: IndexedDB-backed feedback and monitoring events. */
import { createAssessmentMonitor } from "./assessmentMonitor.js";

const STORE_EVENTS = "assessment-events";
const STORE_FEEDBACK = "assessment-feedback";

/** Delete oldest auto-increment keys when a persisted store exceeds its retention cap. */
export function pruneOldestAssessmentRecords(store, keys, limit) {
  if (!store || typeof store.delete !== "function" || !Array.isArray(keys) ||
      !Number.isSafeInteger(limit) || limit < 1) {
    throw new TypeError("Valid store, key list and positive retention limit are required.");
  }
  const excess = Math.max(0, keys.length - limit);
  for (let index = 0; index < excess; index++) store.delete(keys[index]);
  return excess;
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed."));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed."));
    transaction.onabort = () => reject(transaction.error || new Error("IndexedDB transaction aborted."));
  });
}

export function createIndexedDbAssessmentPersistence({
  indexedDB = globalThis.indexedDB,
  databaseName = "stl-generators-qae",
  version = 1,
  maxEventRecords = 5000,
  maxFeedbackRecords = 5000
} = {}) {
  if (!indexedDB || typeof indexedDB.open !== "function") {
    throw new Error("IndexedDB is unavailable; QAE persistence cannot be initialized.");
  }
  if (typeof databaseName !== "string" || !databaseName.trim()) {
    throw new TypeError("A QAE database name is required.");
  }
  if (!Number.isSafeInteger(version) || version < 1) {
    throw new RangeError("The QAE database version must be a positive integer.");
  }
  for (const [name, value] of [["maxEventRecords", maxEventRecords], ["maxFeedbackRecords", maxFeedbackRecords]]) {
    if (!Number.isSafeInteger(value) || value < 1 || value > 100000) {
      throw new RangeError(`${name} must be an integer between 1 and 100000.`);
    }
  }

  let databasePromise;
  function database() {
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(databaseName, version);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_EVENTS)) {
            db.createObjectStore(STORE_EVENTS, { keyPath: "id", autoIncrement: true });
          }
          if (!db.objectStoreNames.contains(STORE_FEEDBACK)) {
            db.createObjectStore(STORE_FEEDBACK, { keyPath: "id", autoIncrement: true });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error("QAE database could not be opened."));
        request.onblocked = () => reject(new Error("QAE database upgrade is blocked by another open tab."));
      }).catch(error => {
        databasePromise = null;
        throw error;
      });
    }
    return databasePromise;
  }

  async function append(storeName, record) {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new TypeError("A QAE persistence record must be an object.");
    }
    const db = await database();
    const transaction = db.transaction(storeName, "readwrite");
    const completion = transactionDone(transaction);
    try {
      const store = transaction.objectStore(storeName);
      const id = await requestResult(store.add({ ...record }));
      const limit = storeName === STORE_EVENTS ? maxEventRecords : maxFeedbackRecords;
      const keys = await requestResult(store.getAllKeys());
      pruneOldestAssessmentRecords(store, keys, limit);
      await completion;
      return id;
    } catch (error) {
      await completion.catch(() => {});
      throw error;
    }
  }

  async function list(storeName, { limit = 500 } = {}) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 10000) {
      throw new RangeError("QAE persistence list limit must be between 1 and 10000.");
    }
    const db = await database();
    const transaction = db.transaction(storeName, "readonly");
    const completion = transactionDone(transaction);
    const records = await requestResult(transaction.objectStore(storeName).getAll());
    await completion;
    return records.slice(-limit);
  }

  return Object.freeze({
    appendEvent: record => append(STORE_EVENTS, record),
    appendFeedback: record => append(STORE_FEEDBACK, record),
    listEvents: options => list(STORE_EVENTS, options),
    listFeedback: options => list(STORE_FEEDBACK, options),
    async close() {
      if (!databasePromise) return;
      const db = await databasePromise;
      db.close();
      databasePromise = null;
    }
  });
}

/** Persists only the monitor's minimized event record, never the source geometry or image. */
export function createPersistentAssessmentMonitor({
  persistence,
  maxEvents = 500,
  alertStatuses = ["blocked", "incomplete"],
  onAlert = null
} = {}) {
  if (!persistence || typeof persistence.appendEvent !== "function") {
    throw new TypeError("An IndexedDB-compatible QAE event persistence adapter is required.");
  }
  if (!Array.isArray(alertStatuses) || alertStatuses.some(status => !["pass", "warning", "blocked", "incomplete"].includes(status))) {
    throw new TypeError("QAE alert statuses are invalid.");
  }
  if (onAlert !== null && typeof onAlert !== "function") {
    throw new TypeError("QAE onAlert must be a function.");
  }
  const memory = createAssessmentMonitor({ maxEvents });
  return Object.freeze({
    async record(assessment) {
      const event = memory.record(assessment);
      await persistence.appendEvent(event);
      if (onAlert && alertStatuses.includes(event.status)) {
        try { await onAlert(event); } catch { /* Alerts must not alter assessment outcomes. */ }
      }
      return event;
    },
    snapshot: () => memory.snapshot(),
    listPersisted: options => persistence.listEvents(options),
    clear: () => memory.clear()
  });
}
