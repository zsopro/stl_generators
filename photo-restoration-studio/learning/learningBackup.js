/** Portable, integrity-checked backup codec for the local PHR Learning Engine.
 * Image bytes are base64-encoded only in the downloaded backup artifact, never in IndexedDB records.
 */
import { LEARNING_SCHEMA_VERSION } from "./learningContracts.js";

const BACKUP_FORMAT = "phr-learning-backup";
const FORMAT_VERSION = 1;
const SHA256 = /^[a-f0-9]{64}$/i;

function toBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function fromBase64(value) {
  if (typeof value !== "string" || value.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new TypeError("A biztonsági mentés sérült Base64 adatot tartalmaz.");
  }
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function sha256(bytes, cryptoImpl = globalThis.crypto) {
  if (!cryptoImpl?.subtle) throw new Error("A SHA-256 ellenőrzéshez Web Crypto szükséges.");
  const digest = await cryptoImpl.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function createLearningBackup(snapshot, { cryptoImpl = globalThis.crypto } = {}) {
  if (!snapshot || !Array.isArray(snapshot.cases) || !Array.isArray(snapshot.candidates) ||
      !Array.isArray(snapshot.events) || !Array.isArray(snapshot.sources)) {
    throw new TypeError("Hiányos tanulási adatbázis-pillanatkép.");
  }
  const sources = [];
  for (const item of snapshot.sources) {
    if (!item?.id || !(item.blob instanceof Blob)) throw new TypeError("Érvénytelen képforrás a mentésben.");
    const bytes = new Uint8Array(await item.blob.arrayBuffer());
    sources.push({ id: item.id, mimeType: item.mimeType || item.blob.type || "application/octet-stream",
      sha256: await sha256(bytes, cryptoImpl), data: toBase64(bytes) });
  }
  return {
    format: BACKUP_FORMAT,
    formatVersion: FORMAT_VERSION,
    learningSchemaVersion: LEARNING_SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    counts: { cases: snapshot.cases.length, candidates: snapshot.candidates.length,
      events: snapshot.events.length, sources: sources.length },
    cases: snapshot.cases,
    candidates: snapshot.candidates,
    events: snapshot.events,
    sources
  };
}

export async function validateLearningBackup(input, { cryptoImpl = globalThis.crypto } = {}) {
  const backup = typeof input === "string" ? JSON.parse(input) : input;
  if (!backup || backup.format !== BACKUP_FORMAT || backup.formatVersion !== FORMAT_VERSION) {
    throw new TypeError("Nem támogatott vagy érvénytelen PHR biztonsági mentés.");
  }
  if (backup.learningSchemaVersion !== LEARNING_SCHEMA_VERSION) {
    throw new TypeError("A tanulási adatbázis sémaverziója nem kompatibilis.");
  }
  for (const key of ["cases", "candidates", "events", "sources"]) {
    if (!Array.isArray(backup[key])) throw new TypeError(`Hiányzó vagy hibás ${key} lista.`);
    if (backup.counts?.[key] !== backup[key].length) throw new TypeError(`A ${key} elemszáma nem egyezik a manifesttel.`);
  }
  const caseIds = new Set(backup.cases.map(item => item?.caseId));
  if (caseIds.has(undefined) || caseIds.size !== backup.cases.length) throw new TypeError("Duplikált vagy hiányzó esetazonosító.");
  const candidateIds = new Set(backup.candidates.map(item => item?.candidateId));
  if (candidateIds.has(undefined) || candidateIds.size !== backup.candidates.length) throw new TypeError("Duplikált vagy hiányzó jelöltazonosító.");
  for (const candidate of backup.candidates) {
    if (!caseIds.has(candidate.caseId)) throw new TypeError("A mentés árva restaurálási jelöltet tartalmaz.");
  }
  for (const event of backup.events) {
    if (!caseIds.has(event.caseId)) throw new TypeError("A mentés árva eseményt tartalmaz.");
  }
  const sourceIds = new Set();
  const sources = [];
  for (const source of backup.sources) {
    if (!source?.id || sourceIds.has(source.id) || !SHA256.test(source.sha256 || "")) {
      throw new TypeError("Érvénytelen vagy duplikált képforrás-metaadat.");
    }
    sourceIds.add(source.id);
    const bytes = fromBase64(source.data);
    if (await sha256(bytes, cryptoImpl) !== source.sha256.toLowerCase()) {
      throw new Error(`A képforrás integritásellenőrzése sikertelen: ${source.id}`);
    }
    sources.push({ id: source.id, blob: new Blob([bytes], { type: source.mimeType || "application/octet-stream" }),
      mimeType: source.mimeType || "application/octet-stream", sha256: source.sha256.toLowerCase() });
  }
  const requiredSources = [...caseIds, ...candidateIds];
  for (const id of requiredSources) if (!sourceIds.has(id)) throw new TypeError(`Hiányzó képforrás: ${id}`);
  return { cases: backup.cases, candidates: backup.candidates, events: backup.events, sources,
    manifest: { format: backup.format, formatVersion: backup.formatVersion, learningSchemaVersion: backup.learningSchemaVersion,
      createdAt: backup.createdAt, counts: { ...backup.counts } } };
}

export function downloadLearningBackup(backup, { documentImpl = globalThis.document, urlImpl = globalThis.URL } = {}) {
  if (!documentImpl?.createElement || !urlImpl?.createObjectURL) throw new Error("A letöltés csak böngészőben érhető el.");
  const blob = new Blob([JSON.stringify(backup)], { type: "application/json" });
  const url = urlImpl.createObjectURL(blob);
  const anchor = documentImpl.createElement("a");
  anchor.href = url;
  anchor.download = `phr-learning-backup-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  urlImpl.revokeObjectURL(url);
}
