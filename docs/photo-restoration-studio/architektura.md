# Photo Restoration Studio – moduláris architektúra

## Csomópontok

```text
photo-restoration-studio/
  core/
    restorationJob.js
    restorationPipeline.js
    sourceImage.js
    restorationManifest.js
  analysis/
    photoDiagnostics.js
    damageDetection.js
    compositionFingerprint.js
  processing/
    repair/
    denoise/
    deblur/
    illumination/
    colorization/
    detailEnhancement/
  variants/
    variantPlanner.js
    variantStrategies.js
  preservation/
    geometryLock.js
    identityGuard.js
    confidenceMap.js
  quality/
    qualityGate.js
    fidelityMetrics.js
  workers/
    restorationWorker.js
    restorationWorkerClient.js
  ui/
    restorationController.js
    previewRenderer.js
    operationProgressAdapter.js
  tests/
    fixtures/
    regression/
```

A PHR-00 csak a belépési pontot és a modulhatárokat hozza létre. A fenti mappák és algoritmusok a későbbi szakaszokban, tényleges implementációval jönnek létre.

## Adatfolyam

1. SourceImage: immutable original, dimensions, orientation, color profile and checksum.
2. Diagnostics: read-only analysis and damage candidates.
3. ProcessingPlan: selected operations, dependency resolution, resource budget.
4. Restoration pipeline: deterministic classical operations first; optional AI adapter only behind explicit permission and isolated capability.
5. Variant planner: A/B/C from the same diagnostic snapshot.
6. Preservation verifier: geometry, composition, object/face layout and crop checks.
7. Confidence map: mark reconstructed or uncertain areas.
8. Quality Gate: reject harmful or composition-changing results.
9. Result manifest: source link, parameters, operation log, quality report and output checksums.

## Shared contracts

- ImageBuffer: width, height, typed RGBA data, color space and source coordinate mapping.
- RestorationJob: jobId, sourceId, schemaVersion, options, permission capabilities, cancellation token.
- ProgressEvent: jobId, stageId, stageLabel, status, progress|null, timestamp, severity, messageKey, metrics.
- RestorationResult: variantId, imageBuffer, confidenceMap, preservationReport, qualityReport, manifest.
- Cancellation is cooperative and must not mutate the source.
- All worker messages carry a requestId/jobId; stale responses are ignored.
- No output may silently change width, height, crop, perspective or subject layout.

## Operation Progress System integration

Use `js/operationFeedback.js` for current shared status state as a baseline. PHR needs an adapter that emits typed stage events and a future generic host capable of:
- progress and indeterminate progress;
- structured console rows;
- warning/error events;
- cancellation where safe;
- screen-reader announcements;
- reduced-motion support;
- reusable compact and expanded display modes.

Do not fake progress. Report percentages only when the stage can measure completed work.

## Commercial boundaries

- `photo.auto`: automatic mode, three output candidates.
- `photo.detail`: detailed repair controls.
- `photo.expert`: expert editor and masks.
- `photo.ai-assist`: explicit AI permission, separately accounted.

Enforce entitlements at service/API entry points, not only by hiding UI elements.

## Preservation rules

No implicit crop, zoom, perspective transform, content-aware repositioning or generative scene replacement. Keep original pixel coordinates and register all intermediate operations. Any resampling must preserve the canvas and be documented. Face enhancement must not beautify, de-age, reshape or invent identity-defining features.
