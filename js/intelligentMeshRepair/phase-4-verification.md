# Phase 4 – Independent candidate verification

**Status:** Implemented. New candidate/verifier tests: 7/7 passed; export suite: 67/67 passed; Image Analysis: 19/19 passed. Full 3D workflow still reports the pre-existing Parametric Studio controller regression (expected 24 transformed vertices, received undefined).  
**Branch:** `feature/multicolor-3mf`

## Purpose

Independently establish whether a selected repair candidate is structurally and topologically suitable for downstream use. The verifier is separate from the generator and does not apply the candidate to the source mesh.

## Verification gates

1. The candidate belongs to the active, open repair session and is the currently selected candidate.
2. The source fingerprint still matches the session's original fingerprint.
3. The candidate fingerprint matches the value recorded during generation when such a record exists.
4. Vertex/index arrays, counts, coordinates and indices are structurally valid.
5. Present vertex attributes have valid lengths and finite values; material references are checked when a material table is available.
6. Independent deterministic geometry/topology diagnostics are generated from the candidate itself; no viewer or Studio runtime is required.
7. A fresh deterministic topology analysis is run independently of candidate-generation diagnostics.
8. The candidate must have no boundary edges, non-manifold edges, winding conflicts, degenerate faces, duplicate faces or unused vertices.
9. The candidate fingerprint must remain stable throughout verification.

A skipped, failed or unknown required check cannot produce a passing result. If the analysis exceeds configured limits, verification fails closed.

## Lifecycle

- Only a currently selected candidate can be verified.
- A complete passing result, with verifier ID `imr.independent-mesh-verifier.v1`, moves the candidate to `verified`.
- A failed result moves it to the terminal `failed` state and records the reason.
- Verification does not apply the candidate to the original mesh. The separate guarded application step is implemented in Phase 5 through `RepairSession.applyCandidate()` and returns an independent working copy.
- The verifier returns its full check list, counts, analysis statistics and fingerprints for audit.

## API

```js
session.selectCandidate(candidate.id);
const result = await verifyRepairCandidate({ session, candidateId: candidate.id });
if (result.status === "pass") {
  // Candidate is verified, but is not yet applied.
}
```

## Current limits

- The verifier enforces watertight topology for printable solid meshes. Open surface models are therefore rejected by this initial policy.
- Global outward/inward orientation and self-intersection detection are not yet implemented.
- Material sentinel `0xffffffff` is permitted for generated faces; richer material/texture fidelity checks remain future work.
- There is no user-facing candidate viewer, application UI, persistent knowledge base or AI adapter in this phase.

See `tests/intelligent-mesh-repair-candidates-verifier.test.js`.
