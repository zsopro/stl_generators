export const M06_VECTOR_HANDOFF_KEY = "stl-generators:m06-vector-handoff:v1";

export function storeM06VectorHandoff(storage, document, now = Date.now()) {
  if (!storage || typeof storage.setItem !== "function" || !document || !Array.isArray(document.objects)) {
    throw new TypeError("Érvénytelen M06 Vector Document átadás.");
  }
  const payload = {
    schemaVersion: 1,
    createdAt: now,
    expiresAt: now + 5 * 60 * 1000,
    document
  };
  storage.setItem(M06_VECTOR_HANDOFF_KEY, JSON.stringify(payload));
  return payload;
}

export function consumeM06VectorHandoff(storage, now = Date.now()) {
  if (!storage || typeof storage.getItem !== "function") return null;
  let raw;
  try {
    raw = storage.getItem(M06_VECTOR_HANDOFF_KEY);
    if (!raw) return null;
    storage.removeItem(M06_VECTOR_HANDOFF_KEY);
  } catch {
    return null;
  }
  let payload;
  try { payload = JSON.parse(raw); } catch { throw new Error("Az M06 átadási adat sérült JSON."); }
  if (payload?.schemaVersion !== 1 || !Number.isFinite(payload.expiresAt) || payload.expiresAt < now ||
      !payload.document || !Array.isArray(payload.document.objects) ||
      !Number.isFinite(payload.document.width) || !Number.isFinite(payload.document.height)) {
    throw new Error("Az M06 átadási adat hiányos vagy lejárt. Indítsd újra az átadást a képelemzőből.");
  }
  return payload.document;
}
