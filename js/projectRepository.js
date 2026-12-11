/**
 * Local project persistence for the browser-based Studio.
 * IndexedDB stores project metadata, generator settings and the optional source image Blob.
 * Generated meshes are intentionally not persisted; they are rebuilt from the source image + settings.
 */
export const PROJECT_SCHEMA_VERSION = 2;
export const PROJECT_DATABASE_NAME = "stl-studio-projects";
export const PROJECT_STORE_NAME = "projects";
export const STUDIO_RECOVERY_ID = "__studio_recovery__";

const DATABASE_VERSION = 1;
const MAX_PROJECT_NAME_LENGTH = 100;

function createProjectId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `project-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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
    transaction.onabort = () => reject(transaction.error || new Error("Project transaction aborted."));
    transaction.onerror = () => reject(transaction.error || new Error("Project transaction failed."));
  });
}

function openDatabase() {
  if (!globalThis.indexedDB) {
    return Promise.reject(new Error("A böngésző nem támogatja az IndexedDB-alapú projektmentést."));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PROJECT_DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PROJECT_STORE_NAME)) {
        const store = database.createObjectStore(PROJECT_STORE_NAME, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error || new Error("A projekt-adatbázis nem nyitható meg."));
    request.onblocked = () => reject(new Error("A projekt-adatbázis frissítése blokkolva van egy másik megnyitott lapon."));
  });
}

function normalizeProjectName(name) {
  const normalized = String(name ?? "").trim();
  if (!normalized) throw new TypeError("A projekt neve nem lehet üres.");
  if (normalized.length > MAX_PROJECT_NAME_LENGTH) {
    throw new RangeError(`A projekt neve legfeljebb ${MAX_PROJECT_NAME_LENGTH} karakter lehet.`);
  }
  return normalized;
}

function cloneSerializableState(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new TypeError("A projekt mentéséhez érvényes Studio-állapot szükséges.");
  }
  try {
    const serialized = JSON.stringify(state);
    if (serialized === undefined) throw new TypeError("A Studio-állapot nem szerializálható.");
    return JSON.parse(serialized);
  } catch (error) {
    throw new TypeError(`A Studio-állapot nem menthető: ${error.message}`);
  }
}

function validateSourceImage(sourceImage) {
  if (sourceImage == null) return null;
  if (typeof Blob === "undefined" || !(sourceImage instanceof Blob)) {
    throw new TypeError("A projekt forrásképe csak Blob vagy File lehet.");
  }
  if (!sourceImage.type.startsWith("image/")) {
    throw new TypeError("A projekt forrásfájlja nem támogatott képtípus.");
  }
  return sourceImage;
}

/** Save a new project or update an existing project. Returns the persisted record. */
export async function saveProject({ id, name, state, sourceImage = null, analysis = undefined, recordType = "project" }) {
  const database = await openDatabase();
  const now = new Date().toISOString();
  const normalizedState = cloneSerializableState(state);
  const normalizedImage = validateSourceImage(sourceImage);
  const normalizedName = normalizeProjectName(name);

  try {
    const transaction = database.transaction(PROJECT_STORE_NAME, "readwrite");
    const done = transactionDone(transaction);
    const store = transaction.objectStore(PROJECT_STORE_NAME);
    const existing = id ? await requestResult(store.get(id)) : null;
    const record = {
      id: existing?.id || id || createProjectId(),
      schemaVersion: PROJECT_SCHEMA_VERSION,
      recordType: existing?.recordType || recordType,
      name: normalizedName,
      mode: typeof normalizedState.mode === "string" ? normalizedState.mode : "unknown",
      state: normalizedState,
      sourceImage: normalizedImage ?? existing?.sourceImage ?? null,
      analysis: analysis === undefined ? (existing?.analysis ?? null) : analysis,
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
    store.put(record);
    await done;
    return { ...record };
  } finally {
    database.close();
  }
}

/** List lightweight project summaries, newest modification first. */
export async function listProjects() {
  const database = await openDatabase();
  try {
    const transaction = database.transaction(PROJECT_STORE_NAME, "readonly");
    const done = transactionDone(transaction);
    const records = await requestResult(transaction.objectStore(PROJECT_STORE_NAME).getAll());
    await done;
    return records
      .filter(record => record.recordType !== "recovery" && record.id !== STUDIO_RECOVERY_ID)
      .map(({ id, schemaVersion, name, mode, createdAt, updatedAt, sourceImage }) => ({
        id, schemaVersion, name, mode, createdAt, updatedAt,
        hasSourceImage: Boolean(sourceImage),
        sourceImageType: sourceImage?.type || null
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } finally {
    database.close();
  }
}

/** Load a complete project record, including its source image Blob. */
export async function loadProject(id) {
  if (!id) throw new TypeError("Projektazonosító szükséges a betöltéshez.");
  const database = await openDatabase();
  try {
    const transaction = database.transaction(PROJECT_STORE_NAME, "readonly");
    const done = transactionDone(transaction);
    const record = await requestResult(transaction.objectStore(PROJECT_STORE_NAME).get(id));
    await done;
    if (!record) return null;
    if (![1, PROJECT_SCHEMA_VERSION].includes(record.schemaVersion)) {
      throw new Error(`Nem támogatott projektverzió: ${record.schemaVersion}.`);
    }
    if (record.schemaVersion === 1) return { ...record, analysis: null, legacySchemaVersion: 1 };
    return record;
  } finally {
    database.close();
  }
}

/** Permanently delete one locally stored project. */
export async function deleteProject(id) {
  if (!id) throw new TypeError("Projektazonosító szükséges a törléshez.");
  const database = await openDatabase();
  try {
    const transaction = database.transaction(PROJECT_STORE_NAME, "readwrite");
    const done = transactionDone(transaction);
    transaction.objectStore(PROJECT_STORE_NAME).delete(id);
    await done;
    return true;
  } finally {
    database.close();
  }
}

export const PROJECT_NAME_LIMIT = MAX_PROJECT_NAME_LENGTH;
/** Persist a private local recovery snapshot, excluded from the visible project list. */
export async function saveRecovery({ state, sourceImage, analysis = null }) {
  return saveProject({
    id: STUDIO_RECOVERY_ID,
    name: "Automatikus helyreállítás",
    state,
    sourceImage,
    analysis,
    recordType: "recovery"
  });
}

/** Read the last local recovery snapshot without exposing it as a user project. */
export async function loadRecovery() {
  const record = await loadProject(STUDIO_RECOVERY_ID);
  return record?.recordType === "recovery" ? record : null;
}

/** Clear only the private recovery snapshot; named user projects are never affected. */
export async function clearRecovery() {
  return deleteProject(STUDIO_RECOVERY_ID);
}
