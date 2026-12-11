# Phase 0 – Existing repair/import pipeline audit

**Audit date:** 2026-12-11  
**Branch:** `feature/multicolor-3mf`  
**Audited branch head:** `18dabf3945c0663000257e273ee61fe29e58f75c`  
**Status:** code-path audit completed; browser/manual acceptance tests remain open.

## 1. Scope inspected

The audit reviewed the current implementations and their direct contracts:

- `js/meshRepair.js`
- `js/meshImport.js`
- `js/meshImportAdapters.js`
- `js/importWorkspace.js`
- `js/exportDiagnostics.js`
- `js/threeViewport.js`
- `js/threeMFValidator.js`
- `js/stlExporter.js`, `js/threeMFExporter.js` and generic export integration points
- `tests/mesh-import-adapters.test.js`
- `package.json`
- `import.html`

The audit is intentionally limited to the current branch snapshot. It does not claim that a physical browser, mobile device, Bambu Studio or another slicer was exercised.

## 2. Existing capabilities

### 2.1 Import and shared mesh contract

- `meshImport.js` provides STL and 3MF import into a shared indexed triangle-mesh structure.
- The importer has file-size, expanded-size, vertex and triangle limits.
- It validates finite coordinates and triangle indices and performs ZIP/3MF structural checks.
- STL tolerant import can recover complete readable triangles from certain truncated inputs and marks the result as partial.
- `meshImportAdapters.js` adds OBJ, PLY, glTF and GLB routes. STEP, IGES and AMF are declared planned, not active.
- The shared mesh object currently carries positions, indices, counts, bounds, format/unit metadata, warnings, materials, per-triangle material IDs and, depending on adapter, vertex colors, UVs and normals.

### 2.2 Existing repair behavior

`repairMeshConservatively(mesh)` currently:
- rejects missing position/index arrays, invalid indices and non-finite referenced coordinates;
- removes degenerate triangles and duplicate triangles (duplicate detection ignores winding);
- detects simple directed boundary loops;
- caps only small, near-planar loops within fixed limits;
- compacts unused vertices;
- attempts to preserve vertex colors, UVs, normals and per-triangle material IDs;
- returns a repaired mesh, change counters and a `changed` flag.

This is a conservative legacy operation, not a general missing-surface reconstruction system. It does not provide repair alternatives, user-guided geometry, candidate isolation, a colored patch preview or a reusable repair recipe store.

### 2.3 Existing diagnostics and export verification

- `inspectStudioMesh(mesh)` checks basic counts, indices, finite coordinates, degenerates, duplicate triangles, unused vertices, open edges, non-manifold edges, winding consistency and bounds.
- For meshes above 250,000 triangles, it currently skips detailed topology and returns early with a warning.
- The import workspace runs diagnostics before and after the legacy repair.
- STL export has a binary read-back check. 3MF uses the current package/model validator.
- Generic export is connected to the import workspace only after the existing repair path has passed its current checks.

### 2.4 Existing viewer and UI

- `importWorkspace.js` owns its own Three.js scene, camera, renderer, OrbitControls and fallback canvas.
- The app's general `threeViewport.js` is a separate viewport used by the Studio generator flow; it is not yet a reusable imported-mesh repair viewport API.
- The import UI currently renders one active mesh at a time and has no candidate carousel/list or repair overlay.
- The import workspace directly imports and calls `repairMeshConservatively`; repair orchestration and UI state are currently coupled in this page module.

## 3. Confirmed architectural gaps

1. No independent Repair Session abstraction exists.
2. No immutable source snapshot contract is enforced by a dedicated subsystem.
3. No candidate identity, provenance, lifecycle or candidate comparison model exists.
4. No pattern descriptor or normalized defect signature exists.
5. No multiple-candidate generation/ranking pipeline exists.
6. No user guidance annotation model exists for points, paths or closed contours.
7. No isolated preview geometry/overlay layer exists.
8. No dedicated independent verifier gate controls knowledge-base eligibility.
9. No approved repair recipe schema or knowledge base exists.
10. No AI adapter exists; this is intentional for the current stage.
11. The import page currently owns repair UI and rendering details, so the new subsystem must not be built by adding more business logic to that file.

## 4. Risks and issues to account for before migration

### 4.1 Legacy repair limitations

- Boundary-loop detection is deliberately narrow: simple directed loops only, with a maximum of 64 vertices.
- Capping uses a center-point fan. This is not a general polygon triangulator and must not be treated as safe for arbitrary concave loops.
- The current near-planar and size thresholds are heuristic limits, not a universal geometric guarantee.
- Newly introduced cap-center vertices receive default zero values in preserved vertex-attribute arrays. That can produce incorrect interpolated normals, UVs or vertex colors unless the future candidate pipeline defines an explicit attribute policy.
- New cap faces use the `0xffffffff` material sentinel when per-face materials exist. Its downstream handling must be verified before relying on material fidelity.
- Duplicate-face removal uses a sorted vertex triple, so opposite-winding duplicates are also collapsed. This behavior should be covered by explicit tests and reviewed against intended repair policy.
- The existing `changed` and change-count reporting should be treated as operational metadata, not proof of a valid repair.

### 4.2 Diagnostic limitations

- The detailed topology check skips meshes above 250,000 triangles; this is a known verification blind spot, not a successful topology result.
- Current diagnostics do not implement general self-intersection detection or surface-deviation scoring.
- Some conditions are warnings rather than blockers in the legacy flow. The new verifier must define its own explicit pass/fail/unknown semantics.
- A skipped test must never be represented as a successful verification result.

### 4.3 Import fidelity limitations

- OBJ material-group names are retained, but external MTL and texture files are not loaded.
- glTF/GLB import flattens transformed mesh geometry into one mesh data structure. Textures, skeletal animation and scene-level behavior are not retained by the current repair mesh contract.
- PLY support is focused on triangle geometry and vertex RGB; other PLY properties/elements may not survive.
- The 3MF parser is strict about package structure. Partial geometry recovery must be distinguished from an unreadable/corrupt ZIP or model XML. A file with no recoverable geometry cannot be repaired by mesh operations.
- Import success is not equivalent to lossless source-file recovery.

### 4.4 UI integration risks

- `importWorkspace.js` combines import, rendering, diagnostics, repair, export and event binding. Adding all new behavior directly there would increase coupling.
- The import page viewer and Studio viewer are separate implementations. Reuse should be based on a deliberate viewport contract, not an early attempt to merge both renderers.
- Source mesh typed arrays are currently passed directly into Three.js BufferAttributes in the import view. Future preview/candidate code must avoid accidental mutation or shared-buffer disposal.

## 5. CI baseline

At the audited branch head `18dabf3945c0663000257e273ee61fe29e58f75c`, GitHub Actions reported:

- **3D generator regression tests:** completed successfully.
  - generator-regression job: success.
  - steps included generator regression tests, independent export-artifact validation and changed-JavaScript syntax checks; all succeeded.
- **Laser vector editor checks:** completed successfully.
  - laser-vector job: success.
  - syntax checks, laser vector model tests and generator tests all succeeded.

This is a repository CI baseline. It is not evidence of manual browser, mobile, Bambu Studio or slicer acceptance testing.

## 6. Recommended subsystem boundary

Create and grow the dedicated subsystem under `js/intelligentMeshRepair/`.

- New repair-session and candidate logic belongs inside this directory.
- Existing import/export/mesh modules remain shared infrastructure.
- The new subsystem may call legacy repair through a narrow adapter, but legacy modules must not import the new subsystem.
- `importWorkspace.js` should eventually become an integration shell: it supplies the source mesh, displays candidate states and invokes subsystem commands; it should not own the repair algorithms or knowledge-base rules.

No production JavaScript was changed during this audit. This is deliberate: Phase 0 establishes the baseline and identifies safe boundaries before Phase 1 introduces new stateful behavior.

## 7. Phase 1 entry point

The next implementation step should create only the minimal core contracts:

1. `RepairSession`: source mesh snapshot, source metadata, immutable source identity and session status.
2. `RepairCandidate`: independent mesh copy, strategy identifier, parent/source identity, candidate status and diagnostics metadata.
3. A defensive clone function for typed arrays and nested metadata that are part of the mesh contract.
4. Tests proving that mutating or discarding a candidate cannot mutate the source mesh or another candidate.
5. Tests proving attribute arrays and material assignments are cloned and remain aligned with vertex/triangle counts.

Do not yet add candidate ranking, UI, manual drawing, pattern learning or AI. Those depend on the contracts above.

## 8. Phase 0 exit criteria

- [x] Current repair/import/diagnostic/export paths inspected.
- [x] Existing limitations and integration risks documented.
- [x] Dedicated subsystem directory and boundary created.
- [x] Current branch CI baseline confirmed successful.
- [ ] Browser/mobile and slicer acceptance baseline — deferred; not required to start isolated Phase 1 core, but required before replacing or expanding the current user workflow.
