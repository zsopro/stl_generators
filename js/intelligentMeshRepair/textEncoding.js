/**
 * Small indirection so the fingerprint module uses the standard UTF-8 encoder
 * supplied by browsers and supported Node.js runtimes without Node-only imports.
 */
export const TextEncoder = globalThis.TextEncoder;
