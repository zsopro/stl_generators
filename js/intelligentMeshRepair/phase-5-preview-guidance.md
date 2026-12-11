# Phase 5 – Non-destructive preview, manual guidance and guarded application

**Status:** Core API and import-workspace candidate controls implemented; manual picking tools are API-ready, direct viewer drawing interaction remains pending.  
**Branch:** `feature/multicolor-3mf`

## Implemented

- `repairPreview.js` provides candidate navigation, preview lifecycle transitions, explicit selection and rejection.
- The active preview returns separate source and candidate mesh snapshots. The renderer never receives a mutable reference to the session source.
- The import workspace now generates candidate variants, lets the user browse them, select one, run independent verification and apply only a verified candidate to a separate working mesh.
- Export is enabled only after the selected candidate has passed verification and the session has applied it to an independent working copy.
- `RepairSession.applyCandidate()` requires the currently selected candidate, a passing verifier record, unchanged source fingerprint and unchanged candidate fingerprint. It returns a defensive mesh copy and records an application event.
- `repairGuidance.js` stores source-bound manual point, path and closed-contour anchors. Anchors reference source vertices or triangle faces with barycentric coordinates; raw screen pixels are not accepted as geometry.
- Guidance data is non-destructive, removable and exportable with its source fingerprint.

## UI flow

1. Import a model and run diagnostics.
2. Generate repair suggestions.
3. Browse candidates in the existing 3D viewer.
4. Select one candidate.
5. Run independent verification.
6. Apply only if verification passes.
7. Export the resulting independent working mesh.

## Deliberate limits

- The current preview panel shows candidate geometry and diagnostics; it does not yet draw per-face red/cyan/purple overlays or a side-by-side geometric delta.
- The manual guidance data model is implemented, but raycast-based click/drag drawing tools, visible markers and undoable guide editing are not yet wired into the viewer.
- A guided candidate-generation strategy that consumes the stored anchors is not implemented yet.
- The existing conservative repair algorithm remains limited to safe cleanup and small, near-planar boundary loops.

## API

```js
const preview = new RepairPreviewController(session, candidates);
preview.show(0);
preview.select();

const guidance = await RepairGuidance.create(session.getSourceMesh());
guidance.addPoint({ vertexIndex: 12 }, "Reference point");
guidance.addPath([
  { faceIndex: 3, barycentric: [1, 0, 0] },
  { faceIndex: 4, barycentric: [0, 1, 0] }
]);
guidance.addClosedContour([
  { vertexIndex: 12 }, { vertexIndex: 13 }, { vertexIndex: 14 }
]);

const verification = await verifyRepairCandidate({ session, candidateId });
if (verification.status === "pass") {
  const workingMesh = await session.applyCandidate(candidateId);
}
```

See `tests/intelligent-mesh-repair-preview-guidance.test.js` and the candidate/verifier tests.
