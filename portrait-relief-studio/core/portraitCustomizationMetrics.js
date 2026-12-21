/**
 * Portré Relief Studio – testreszabási mérőadapter.
 * Kizárólag portré-specifikus használati és lefedettségi adatokat állít elő.
 * Az általános metrikák, profilpontozás és eredmény-összeállítás a közös QAE feladata.
 */
import { validateRgba } from "./portraitImageEngine.js";
import { analyzeDepthMapQuality } from "./portraitDepthEngine.js";

const clamp01 = value => Math.max(0, Math.min(1, Number.isFinite(Number(value)) ? Number(value) : 0));
const DEFAULTS = Object.freeze({
  brightness: 0, contrast: 100, gamma: 1, localContrast: 0, noiseReduction: 0,
  toneShadows: 0, toneMidtones: 0, toneHighlights: 0,
  depthMm: 8, depthMapping: "linear", depthGamma: 1,
  edgePreserve: 0, detailEnhance: 0, spikeSuppression: 0, invertDepth: false
});

/**
 * Mérési adatokat készít egy portré testreszabási állapotáról.
 * Nem ad minőségi pontszámot, nem módosítja a bemeneteket.
 */
export function measurePortraitCustomization({ editState = {}, image, depthMap } = {}) {
  validateRgba(image);
  if (!depthMap || depthMap.width !== image.width || depthMap.height !== image.height) {
    throw new TypeError("A mélységtérkép és a portrékép mérete nem egyezik.");
  }
  const pixels = image.width * image.height;
  const backgroundMask = editState.backgroundMask;
  const depthTouched = editState.depthTouched;
  if (backgroundMask && backgroundMask.length !== pixels) throw new TypeError("A háttérmaszk mérete hibás.");
  if (depthTouched && depthTouched.length !== pixels) throw new TypeError("A mélységkorrekciós maszk mérete hibás.");

  const depthMetrics = analyzeDepthMapQuality(depthMap, { backgroundMask });
  let manuallyEditedPixels = 0, maskedPixels = 0;
  for (let i = 0; i < pixels; i++) {
    if (backgroundMask?.[i] >= 128) maskedPixels++;
    if (depthTouched?.[i]) manuallyEditedPixels++;
  }

  const changedSettings = [];
  for (const [key, defaultValue] of Object.entries(DEFAULTS)) {
    const currentValue = editState[key] ?? defaultValue;
    if (currentValue !== defaultValue) changedSettings.push({
      key, defaultValue, value: currentValue,
      kind: typeof defaultValue === "boolean" ? "toggle" : typeof defaultValue === "string" ? "mode" : "numeric"
    });
  }

  const cropLeft = Number(editState.cropLeft || 0), cropRight = Number(editState.cropRight || 0);
  const cropTop = Number(editState.cropTop || 0), cropBottom = Number(editState.cropBottom || 0);
  const cropActive = cropLeft + cropRight + cropTop + cropBottom > 0;
  const transformActive = Boolean(editState.rotation || editState.flipX || editState.flipY);
  const roi = editState.roi;
  const roiCoverage = roi ? clamp01(roi.width) * clamp01(roi.height) : null;
  const categories = {
    tonalAdjustment: changedSettings.some(item => ["brightness","contrast","gamma","localContrast","noiseReduction","toneShadows","toneMidtones","toneHighlights"].includes(item.key)),
    depthMapping: changedSettings.some(item => ["depthMapping","depthGamma","edgePreserve","detailEnhance","spikeSuppression","depthMm","invertDepth"].includes(item.key)),
    cropOrTransform: cropActive || transformActive,
    backgroundMask: maskedPixels > 0,
    roiSelection: Boolean(roi && roiCoverage > 0),
    manualDepth: manuallyEditedPixels > 0
  };
  const activeCategories = Object.values(categories).filter(Boolean).length;

  return {
    schemaVersion: 1,
    domain: "portrait-customization",
    status: depthMetrics.status,
    dimensions: { width: image.width, height: image.height, pixels },
    changedSettings,
    categories,
    customizationBreadth: activeCategories / Object.keys(categories).length,
    coverage: {
      backgroundMaskPixels: maskedPixels,
      backgroundMaskRatio: pixels ? maskedPixels / pixels : 0,
      manualDepthPixels: manuallyEditedPixels,
      manualDepthRatio: pixels ? manuallyEditedPixels / pixels : 0,
      roiCoverage,
      cropActive,
      transformActive
    },
    depthMetrics
  };
}
