const DB_NAME = "portrait-relief-studio";
const STORE = "projects";
const VERSION = 1;

const TYPED_ARRAYS = new Map([
  ["Uint8Array", Uint8Array],
  ["Uint8ClampedArray", Uint8ClampedArray],
  ["Uint16Array", Uint16Array],
  ["Float32Array", Float32Array]
]);

export function serializeProjectState(state) {
  if (!state || typeof state !== "object") throw new TypeError("Érvényes projektállapot szükséges.");
  return JSON.parse(JSON.stringify(state, (_key, value) => {
    if (ArrayBuffer.isView(value)) {
      return { __typedArray: value.constructor.name, values: Array.from(value) };
    }
    return value;
  }));
}

export function deserializeProjectState(serialized) {
  if (!serialized || typeof serialized !== "object") throw new TypeError("A mentett projektállapot sérült.");
  return JSON.parse(JSON.stringify(serialized), (_key, value) => {
    if (value && typeof value === "object" && value.__typedArray) {
      const Constructor = TYPED_ARRAYS.get(value.__typedArray);
      if (!Constructor || !Array.isArray(value.values)) throw new TypeError("Ismeretlen vagy sérült tömbadat a projektben.");
      return new Constructor(value.values);
    }
    return value;
  });
}

function openDb() {
  if (!globalThis.indexedDB) return Promise.reject(new Error("Az IndexedDB nem érhető el ebben a böngészőben."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("A portréprojekt-adatbázis nem nyitható meg."));
  });
}

export async function savePortraitProject({ id = "last-session", name = "Portré projekt", state, sourceBlob }) {
  if (!state || typeof state !== "object") throw new TypeError("Érvényes projektállapot szükséges.");
  if (!(sourceBlob instanceof Blob)) throw new TypeError("A mentéshez szükséges forráskép hiányzik.");
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put({
        id, name: String(name).slice(0, 100), schemaVersion: 2,
        state: serializeProjectState(state), sourceBlob,
        updatedAt: new Date().toISOString()
      });
      tx.oncomplete = () => resolve({ id, savedAt: new Date().toISOString() });
      tx.onerror = () => reject(tx.error || new Error("A projekt mentése nem sikerült."));
      tx.onabort = () => reject(tx.error || new Error("A projektmentés megszakadt."));
    });
  } finally { db.close(); }
}

export async function loadPortraitProject(id = "last-session") {
  const db = await openDb();
  try {
    const record = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error("A projekt betöltése nem sikerült."));
    });
    if (!record) return null;
    if (!(record.sourceBlob instanceof Blob)) throw new Error("A mentett projekt forrásképe hiányzik vagy sérült.");
    return { ...record, state: deserializeProjectState(record.state) };
  } finally { db.close(); }
}
