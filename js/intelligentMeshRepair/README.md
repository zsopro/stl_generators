# Intelligent Mesh Repair – subsystem boundary

**Status:** Phases 1–6 implemented at API/core level; phases 3–5 are integrated into the import workspace candidate flow. The latest full 3D workflow, independent export validation, JavaScript syntax checks and Laser workflow all pass.  
**Repository:** `zsopro/stl_generators`  
**Branch:** `feature/multicolor-3mf`  
**Specification:** `intelligens mesh repair.md`  
**Roadmap:** `jövő cél.md`

## Purpose and boundaries

This directory owns the Intelligent Mesh Repair subsystem: repair sessions, independent candidates, provenance, pattern analysis, guided repair, preview, verification, learning and optional AI integration.

The subsystem reuses shared import, mesh, diagnostics and export infrastructure through explicit adapters. It must not fork existing mesh algorithms or make legacy modules depend on this directory.

## Fixed rules

1. Original imported mesh data is immutable from the subsystem's point of view.
2. Every repair proposal operates on an independent candidate copy.
3. Candidate generation, preview, selection, application and verification are separate lifecycle steps.
4. A verified candidate's geometry cannot be changed after verification.
5. The operation journal records provenance but does not itself authorize verification or application.
6. Only independently verified successful repairs may later enter a knowledge base.
7. No AI runtime dependency is allowed in the deterministic core.
8. UI integration happens after the subsystem APIs and tests are stable.

## Implemented modules

- `meshClone.js` – defensive mesh/metadata cloning.
- `repairLifecycleAuthority.js` – internal capabilities for guarded lifecycle transitions.
- `repairSession.js` – protected source snapshot, candidate registry, exclusive selection, source fingerprint and operation journal integration.
- `repairCandidate.js` – independent candidate mesh, diagnostics/metadata, lifecycle and journal events.
- `meshFingerprint.js` – canonical SHA-256 fingerprint for mesh geometry, topology, attributes and plain metadata.
- `textEncoding.js` – browser/Node UTF-8 encoder access without Node-only imports.
- `operationJournal.js` – append-only event log, sealed SHA-256 chain, chain verification and verified-seal restoration.
- `undoRedoHistory.js` – bounded, candidate-local before/after snapshots with branching redo semantics.
- `sessionSerialization.js` – versioned, typed-array-aware session bundle serialization with a shared decoded-byte budget.
- `meshPatternAnalyzer.js` – deterministic topology/geometry defect regions and normalized loop descriptors.
- `meshPatternMatcher.js` – versioned deterministic pattern rules and repair-strategy suggestions (not a repair engine).
- `repairReport.js` – before/after repair-run report and skipped-check coverage.\n- `repairCandidateGenerator.js` – deterministic candidate generation through explicit legacy repair adapter; duplicate proposals are collapsed.\n- `repairVerifier.js` – independent geometry, topology, attribute and provenance checks; only a passing result can move a selected candidate to `verified`.

## Planned modules

- `legacyRepairAdapter.js` – controlled access to existing repair functions.
- Viewer raycast drawing tools, visual geometry-delta overlays, guided candidate strategies, advanced surface reconstruction and optional AI adapter.

## Provenance usage

New workflows should create sessions through the asynchronous factory:

```js
const session = await RepairSession.create({ sourceMesh });
const fingerprint = session.sourceFingerprint;
const journalSeal = await session.sealJournal();
```

The legacy synchronous constructor remains for compatibility but does not calculate a source fingerprint. See [phase-1-provenance.md](./phase-1-provenance.md) for the canonicalization contract, journal event model, integrity checks and known limits. See [phase-1-undo-redo-restore.md](./phase-1-undo-redo-restore.md) and [phase-2-pattern-recognition.md](./phase-2-pattern-recognition.md) for the API contracts and limitations.

## Validation

- Core lifecycle tests: `tests/intelligent-mesh-repair-core.test.js`.
- Fingerprint/journal tests: `tests/intelligent-mesh-repair-provenance.test.js`.
- Undo/Redo and restore tests: `tests/intelligent-mesh-repair-undo-restore.test.js`.
- Pattern analysis/matching tests: `tests/intelligent-mesh-repair-patterns.test.js`.
- Candidate generation and independent verification: `tests/intelligent-mesh-repair-candidates-verifier.test.js`.\n- All are included in `npm run test:export`.


## Phase 5 – Viewer guidance and non-destructive preview

See [phase-5-viewer-guidance.md](./phase-5-viewer-guidance.md). The import workspace now supports raycast-anchored point/path/closed-contour guidance and red/green triangle-delta preview. Guided closing of simple, near-planar boundary loops works from points, paths and contours; clicks snap to the nearest visible open edge (`js/meshBoundary.js`). Guidance is not silently applied.

## Phase 6 – Verified repair knowledge base

See [phase-6-knowledge-base.md](./phase-6-knowledge-base.md). The import workspace searches locally stored verified recipes and allows explicit saving after independent verification. Similarity is advisory only and never auto-applies a repair.
