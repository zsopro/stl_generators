/**
 * Internal lifecycle capabilities shared only by the subsystem's orchestration
 * modules. Do not re-export these symbols from a public subsystem entry point.
 */
export const SESSION_AUTHORITY = Symbol("intelligent-mesh-repair-session");
export const VERIFIER_AUTHORITY = Symbol("intelligent-mesh-repair-verifier");
export const APPLY_AUTHORITY = Symbol("intelligent-mesh-repair-apply");
export const HISTORY_AUTHORITY = Symbol("intelligent-mesh-repair-history");
