# Intelligent Mesh Repair – Phase 1 provenance layer

**Date:** 2026-12-11  
**Branch:** `feature/multicolor-3mf`  
**Status:** implementation committed; focused provenance tests pass. Full regression currently has an unrelated M06 expected-version mismatch.

## Source mesh fingerprint

Module: `meshFingerprint.js`

- Uses Web Crypto SHA-256; no Node-only crypto import or third-party dependency.
- Fingerprint schema: `mesh-canonical-v1`.
- Canonical serialization sorts plain-object keys and retains typed-array constructor/type and values.
- Includes positions, indices, vertex attributes, material assignments and plain mesh metadata present in the mesh object.
- Object property insertion order does not change the digest.
- Changes to geometry, topology, colors, UVs, normals, materials or metadata change the digest.
- Default canonical-input limit is 256 MiB; callers may supply a lower/higher explicit `maxBytes`. A character-budget guard runs during canonical traversal, followed by an exact UTF-8 byte-length check.
- Cyclic values, host objects, class instances and accessor properties are rejected.
- The fingerprint is calculated from the session's protected source snapshot, not from caller-owned input after session creation.

API:

```js
import { RepairSession } from "./repairSession.js";
import { verifyMeshFingerprint } from "./meshFingerprint.js";

const session = await RepairSession.create({ sourceMesh });
const fingerprint = session.sourceFingerprint;
const unchanged = await verifyMeshFingerprint(session.getSourceMesh(), fingerprint);
```

The existing synchronous constructor remains for compatibility and has no fingerprint until callers use the asynchronous `RepairSession.create()` factory. New provenance-aware workflows should use the factory.

## Operation journal

Module: `operationJournal.js`

- Append-only in-memory event sequence with monotonically increasing sequence numbers and UTC timestamps.
- Payloads are defensive copies; returned entries cannot mutate stored history.
- Cyclic/unsupported payloads are rejected at append time; each event payload has a 16 MiB canonical-character limit.
- `seal()` creates a stable snapshot and sequential SHA-256 hash chain with a genesis value.
- `verifyJournalSeal()` validates sequence, previous-hash links, event contents and final head hash.
- A later append does not invalidate an earlier sealed snapshot.
- The journal is an audit/tamper-evidence mechanism, not a digital signature. To establish trust across sessions or devices, persist the seal's head hash in a separately trusted store.

Session integration records:
- session creation and source fingerprint;
- candidate creation and strategy;
- candidate mesh replacement (array lengths/counts, not a duplicate copy of the full mesh);
- candidate lifecycle changes;
- preview and selection;
- accepted verifier identity and result summary;
- candidate rejection/failure reason;
- session closure.

API:

```js
const entries = session.getJournalEntries();
const seal = await session.sealJournal();
const valid = await verifyJournalSeal(seal);
```

## Important lifecycle constraint

Once a candidate is verified, its mesh cannot be replaced. This prevents a caller from changing geometry after the verifier has approved it and then applying an unverified mesh.

Preview/selection transitions are controlled by the session, keeping the session's selected-candidate pointer consistent with candidate state.

## Test coverage

File: `tests/intelligent-mesh-repair-provenance.test.js`

- Stable fingerprint across object-key order.
- Fingerprint sensitivity to geometry, topology, attributes, material assignment and metadata.
- Unsupported and oversized fingerprint input rejection.
- Fingerprint bound to the protected session snapshot.
- Append-only journal, defensive payloads and verifiable hash chain.
- Tampering/order/link corruption detection.
- Session event coverage for creation, fingerprinting, candidate creation/edit, preview, selection, rejection and closure.
- Verified candidate immutability.

The tests are included in `npm run test:export`.

## Current limits / follow-up

- The synchronous `new RepairSession()` path remains backward compatible but does not calculate a fingerprint; migrate new call sites to `await RepairSession.create()`.
- The journal is in-memory only. Persistent save/restore and external anchoring of the seal are future work.
- SHA-256 requires Web Crypto support.
- Canonicalization builds a bounded canonical representation in memory and checks the final UTF-8 byte count; it is not a streaming hash implementation.
- No undo/redo replay engine is implemented yet. The journal records history; it does not yet reverse or replay mesh operations.
- No production verifier or legacy repair adapter is added in this step.


## CI confirmation

On 2026-12-11, GitHub Actions run [48704497062](https://github.com/zsopro/stl_generators/actions/runs/48704497062) executed the export regression group successfully: **47/47 tests passed**, including all **9/9 provenance tests**. The subsequent separate `test:image-analysis` step failed because the existing image-analysis test expects `m06.2` while the current implementation returns `m06.4`. The full `npm test` workflow therefore remains non-green for this unrelated M06 version assertion.
