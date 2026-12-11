# Intelligent Mesh Repair – Phase 1 core

**Date:** 2026-12-11  
**Branch:** `feature/multicolor-3mf`  
**Status:** initial core implementation committed; 3D regression workflow passed on 2026-12-11.

## Implemented modules

### `meshClone.js`
- Deep-copies typed arrays, ArrayBuffers, DataViews, arrays and plain objects.
- Preserves shared ArrayBuffer relationships between views in the copied object graph.
- Supports cyclic references in plain data.
- Rejects class instances, host objects, accessors and functions instead of retaining unsafe references.
- Does not accept Three.js objects, DOM nodes, File/Blob references or arbitrary application objects as mesh metadata.

### `repairSession.js`
- Owns a private source mesh snapshot and private source metadata/diagnostics snapshots.
- Validates mesh array shape, counts, finite positions, index range and supported attribute cardinality at session creation.
- Returns defensive copies from source getters.
- Creates independent candidates with monotonically assigned session-local IDs.
- Allows one selected candidate at a time; selecting another returns the previous selected candidate to previewed state.
- A closed session cannot create or select candidates.

### `repairCandidate.js`
- Owns its own mesh copy; `getMesh()` returns a defensive copy and `replaceMesh()` stores another defensive copy.
- Retains strategy ID, source/session ID, metadata and diagnostics.
- Lifecycle:
  - `proposed → previewed → selected → verified → applied`
  - `proposed/previewed/selected/verified → rejected|failed`
  - a selected candidate may return to `previewed` when another candidate is selected.
- Verification requires `{ status: "pass", verifierId: "<non-empty id>" }`.
- Candidate identity and lifecycle status are read-only to consumers.
- Session selection, verifier acceptance and final application require internal capability tokens that are not exported through a public entry point.
- Application is blocked unless verification passed.
- Applied, rejected and failed candidates cannot be edited.

## Public API sketch

```js
import { RepairSession } from "./repairSession.js";

const session = new RepairSession({
  sourceMesh,
  sourceMetadata: { sourceName: "part.stl" },
  diagnostics: baselineDiagnostics
});

const candidate = session.createCandidate({
  strategyId: "legacy-conservative",
  mesh: proposedMesh,
  diagnostics: candidateDiagnostics
});

session.selectCandidate(candidate.id);
// The real verifier and apply orchestrator will use internal capabilities.
// They are intentionally omitted from this public API sketch.
```

This example documents the intended core contract. It does not imply that a production verifier or legacy repair adapter has already been implemented. The internal lifecycle capability symbols are deliberately not part of the public API; the future verifier/apply orchestrator will be the only production caller allowed to complete those transitions.

## Test coverage added

- Typed-array and nested metadata isolation.
- Shared ArrayBuffer view relationship preservation.
- Rejection of unsupported class/host objects.
- Source isolation from both constructor input mutation and getter mutation.
- Candidate A/B/source independence.
- Exact preservation of positions, indices, vertex colors, UVs, normals, triangle materials, bounds and material metadata.
- Invalid source mesh rejection.
- Exclusive candidate selection and closed-session guard.
- Verification and application lifecycle guard.

The test file is `tests/intelligent-mesh-repair-core.test.js` and is included in `npm run test:export`.

## Explicitly not implemented yet

- Persistent fingerprint migration for all legacy session-construction call sites (the async factory is now available).
- Undo/redo replay engine and persistent session restore (the append-only operation journal is now implemented in memory).
- Legacy repair adapter and candidate generation.
- Pattern analysis, ranking, preview rendering and manual geometry guidance.
- Independent production verifier and knowledge-base integration.
- UI/import workspace integration, worker processing and AI adapter.

The source snapshot contract and candidate isolation are in place first; later phases can build on these without modifying the existing legacy repair path.

## CI result

The GitHub Actions **3D generator regression tests** workflow passed on commit `e8deebee24d853a166e2fda86e40120d72f142d3`:
- `npm test` — success.
- Independent export artifact validation — success.
- Changed JavaScript syntax checks — success.

This confirms the automated branch regression suite only. It is not browser/mobile or slicer acceptance testing, and it does not mean the remaining Phase 1 items are complete.


## Provenance follow-up

See [phase-1-provenance.md](./phase-1-provenance.md) for the complete fingerprint and journal contract. The source fingerprint and append-only journal are implemented; persistent storage, external seal anchoring, and undo/redo replay remain future work.
