# Phase 3 – Repair candidate generation and ranking

**Status:** Implemented. New candidate/verifier tests: 6/6 passed; export suite: 66/66 passed. Full 3D workflow still reports the pre-existing Parametric Studio controller regression (expected 24 transformed vertices, received undefined).  
**Branch:** `feature/multicolor-3mf`

## Purpose

Turn deterministic pattern matches into a small set of real, independent repair candidates. Candidate generation is not selection, verification or application.

## Implemented

- `repairCandidateGenerator.js` consumes a `RepairSession`, analyzer output and deterministic matcher output.
- Only strategy identifiers backed by a real adapter are executed:
  - `boundary.planar_cap`
  - `geometry.remove_degenerate_face`
  - `topology.remove_duplicate_face`
- These currently route through one explicit adapter to `repairMeshConservatively`.
- Multiple pattern matches that describe the same legacy operation are consolidated into one candidate. A no-op result is not presented as a repair option.
- Unsupported strategies remain visible in `unsupportedStrategyIds`; the generator does not fabricate candidates for manual or unimplemented operations.
- Each generated candidate is created through `RepairSession.createCandidate`, receives an independent mesh copy, source/candidate fingerprints, matched pattern/region IDs, change summary, attribute checks and preliminary diagnostics.
- Preliminary diagnostics are explicitly marked non-authoritative.
- `rankRepairCandidates` uses stable, deterministic ordering based on remaining issue severity, attribute preservation, risk and score. The score is a triage metric, not a probability or success guarantee.

## Deliberate limits

- There is currently one executable adapter, so one candidate is expected even if several supported patterns match.
- Non-planar reconstruction, non-manifold repair, winding correction and disconnected-component decisions are not implemented by this phase.
- The legacy cap operation retains its known geometric limits; it is not a general concave polygon triangulator.
- Candidate generation never changes the session source mesh and never selects, verifies or applies a candidate.
- No viewer UI, pagination controls or manual guidance editor is included yet.

## API

```js
const session = await RepairSession.create({ sourceMesh });
const analysis = analyzeMeshPatterns(session.getSourceMesh());
const matches = matchMeshPatterns(analysis);
const result = await generateRepairCandidates({ session, analysis, matches });
const ranked = rankRepairCandidates(result.candidates);
```

See `tests/intelligent-mesh-repair-candidates-verifier.test.js`.
