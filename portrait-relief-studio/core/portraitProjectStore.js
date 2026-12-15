const DB_NAME = "portrait-relief-studio";
const STORE = "projects";
const VERSION = 1;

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
  if (sourceBlob != null && !(sourceBlob instanceof Blob)) throw new TypeError("A forrásképnek Blob típusúnak kell lennie.");
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      const get = store.get(id);
      get.onsuccess = () => {
        const old = get.result;
        store.put({
          id, name: String(name).slice(0, 100), schemaVersion: 1,
          state: JSON.parse(JSON.stringify(state)),
          sourceBlob: sourceBlob ?? old?.sourceBlob ?? null,
          updatedAt: new Date().toISOString()
        });
      };
      tx.oncomplete = () => resolve({ id, savedAt: new Date().toISOString() });
      tx.onerror = () => reject(tx.error || new Error("A projekt mentése nem sikerült."));
      tx.onabort = () => reject(tx.error || new Error("A projektmentés megszakadt."));
    });
  } finally { db.close(); }
}

export async function loadPortraitProject(id = "last-session") {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error("A projekt betöltése nem sikerült."));
    });
  } finally { db.close(); }
}
