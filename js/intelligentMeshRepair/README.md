# Intelligent Mesh Repair – subsystem boundary

**Status:** Phase 1 core implemented; 3D regression workflow passed on 2026-12-11.  
**Repository:** `zsopro/stl_generators`  
**Branch:** `feature/multicolor-3mf`  
**Specification:** `intelligens mesh repair.md`  
**Roadmap:** `jövő cél.md`

## Purpose

This directory is the dedicated home of the Intelligent Mesh Repair subsystem. New repair-session state, candidate management, pattern analysis, guided repair, preview, verification, learning and optional AI integration belong here as they are implemented.

The subsystem is independent at the architectural level, but it must reuse the existing import, mesh and export infrastructure through explicit adapters. It must not fork or duplicate the current mesh algorithms.

## Boundary rules

1. The current `meshImport.js`, `meshImportAdapters.js`, `meshRepair.js`, `exportDiagnostics.js` and export adapters remain the legacy/shared infrastructure during migration.
2. The new subsystem calls legacy capabilities through a narrow adapter layer; it must not make the legacy modules depend on this directory.
3. Original imported mesh data is immutable from the subsystem's point of view. Every proposed repair operates on a separate candidate copy.
4. Candidate generation, preview, selection, application and verification are separate lifecycle steps.
5. The subsystem may not write to a repair knowledge base until an independent verifier has marked the result successful.
6. No AI runtime dependency is allowed in the initial deterministic core.
7. UI integration is performed by the existing import workspace only after the subsystem APIs and tests are stable.

## Internal modules

Implemented in the Phase 1 core:
- `meshClone.js` – defensive cloning for typed arrays, ArrayBuffers, DataViews, arrays and plain metadata objects.
- `repairLifecycleAuthority.js` – internal capabilities that prevent ordinary callers from bypassing session selection, verification and application transitions.
- `repairSession.js` – isolated session, private source snapshot, defensive getters and exclusive candidate selection.
- `repairCandidate.js` – independent candidate mesh, metadata/diagnostics snapshots and guarded lifecycle.\n- `repairReport.js` – immutable-style before/after repair-run report, issue deltas and explicit skipped-check coverage; report status is not verifier authority.

Planned for later phases:
- `legacyRepairAdapter.js` – controlled access to existing repair functions; not implemented in Phase 1.
- Later phases: pattern analyzer, candidate generator, guided repair, preview, verifier, knowledge base and optional AI adapter.

Exact module boundaries may be adjusted after Phase 1 tests, but the immutable-source and verification gates are fixed.

## Phase 0 audit

See [phase-0-audit.md](./phase-0-audit.md) for the inspected files, current capabilities, known limitations, CI baseline and recommended Phase 1 entry point.
