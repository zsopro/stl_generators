# Phase 3 – Repair candidate generation and ranking

**Status:** Implemented. New candidate/verifier tests: 7/7 passed; export suite: 67/67 passed; Image Analysis: 19/19 passed. Full 3D workflow still reports the pre-existing Parametric Studio controller regression (expected 24 transformed vertices, received undefined).  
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
- The adapter can produce a cleanup-only candidate and a bounded planar-cap candidate. They are retained only when their fingerprints prove that their geometry differs; duplicate/no-op variants are omitted.
- Unsupported strategies remain visible in `unsupportedStrategyIds`; the generator does not fabricate candidates for manual or unimplemented operations.
- Each generated candidate is created through `RepairSession.createCandidate`, receives an independent mesh copy, source/candidate fingerprints, matched pattern/region IDs, change summary, attribute checks and preliminary diagnostics.
- Preliminary diagnostics are explicitly marked non-authoritative.
- `rankRepairCandidates` uses stable, deterministic ordering based on remaining issue severity, attribute preservation, risk and score. The score is a triage metric, not a probability or success guarantee.

## Deliberate limits

- There is currently one executable algorithm adapter with two meaningful policy variants. It can produce one or two candidates depending on the input; identical outputs are deduplicated.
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
