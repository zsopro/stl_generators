/** S2 – M06 Image Analysis eredményekből épülő, pontszám nélküli Image QA adapter.
 * A képelemző algoritmusait újrahasználja; nem duplikál szegmentációt vagy tónuselemzést.
 * Csak a ténylegesen mért adatokat közli, a nem támogatott vizsgálatokat külön jelzi.
 */
import { analyzeImage } from "../../js/imageAnalysis.js";
import { createAssessmentResult } from "../core/assessmentResult.js";

const finiteThresholds = (thresholds) => {
  if (!thresholds || typeof thresholds !== "object" || Array.isArray(thresholds)) throw new TypeError("Az Image QA küszöbprofil objektum legyen.");
  const allowed = ["minWidthPx", "minHeightPx", "minContrastStdDev", "maxTransparentRatio"];
  const normalized = {};
  for (const key of allowed) {
    if (thresholds[key] === undefined) continue;
    if (!Number.isFinite(thresholds[key]) || thresholds[key] < 0) {
      throw new RangeError(`Az ${key} küszöb nemnegatív, véges szám legyen.`);
    }
    normalized[key] = thresholds[key];
  }
  if (normalized.maxTransparentRatio !== undefined && normalized.maxTransparentRatio > 1) {
    throw new RangeError("A maxTransparentRatio értéke 0 és 1 közé essen.");
  }
  return normalized;
};

export const IMAGE_QUALITY_PROFILE_ID = "image.raster.measurement.v1";

/** M06 tónus-, alfa-, felbontás- és szegmentációs metrikák összefoglalása. */
export function assessImageQuality(image, {
  assessmentId, generatedAt, thresholds = {}, analysisOptions = {}, source = {}
} = {}) {
  const limits = finiteThresholds(thresholds);
  let analysis;
  try {
    analysis = analyzeImage(image, analysisOptions);
  } catch (error) {
    return createAssessmentResult({
      assessmentId, generatedAt, domain: "image.raster", profileId: IMAGE_QUALITY_PROFILE_ID,
      status: "incomplete", source,
      findings: [{
        id: "image.analysis.incomplete", category: "coverage", severity: "unknown", count: null,
        message: "Az M06 képelemzés nem fejeződött be.",
        evidence: { reason: error instanceof Error ? error.message : String(error) }
      }],
      coverage: { complete: false, skipped: ["image.raster.analysis"], unsupported: ["image.blur", "image.noise", "image.color-fidelity"] },
      limitations: ["Hibás vagy hiányos bemenetből nem adható pozitív képminősítés."]
    });
  }

  const tone = analysis.tone;
  const total = tone.totalPixels;
  const analyzed = tone.analyzedPixels;
  const transparentRatio = total ? tone.transparentPixels / total : 0;
  const luminance = tone.luminance;
  const findings = [];
  const profileConfigured = Object.keys(limits).length > 0;
  if (!profileConfigured) findings.push({
    id: "image.profile-thresholds-missing", category: "coverage", severity: "unknown", count: null,
    message: "A mérési metrikák elkészültek, de profilküszöb nélkül nem adható képminőségi megfelelőségi státusz."
  });
  if (!analyzed) findings.push({
    id: "image.no-visible-pixels", category: "coverage", severity: "high", count: null,
    message: "A képen nincs elemezhető, nem teljesen átlátszó pixel."
  });
  if (limits.minWidthPx !== undefined && image.width < limits.minWidthPx) findings.push({
    id: "image.width-below-profile", category: "image-resolution", severity: "medium", count: 1,
    message: "A kép szélessége nem éri el a megadott profilküszöböt.",
    evidence: { actual: image.width, required: limits.minWidthPx }
  });
  if (limits.minHeightPx !== undefined && image.height < limits.minHeightPx) findings.push({
    id: "image.height-below-profile", category: "image-resolution", severity: "medium", count: 1,
    message: "A kép magassága nem éri el a megadott profilküszöböt.",
    evidence: { actual: image.height, required: limits.minHeightPx }
  });
  if (limits.minContrastStdDev !== undefined && luminance.standardDeviation < limits.minContrastStdDev) findings.push({
    id: "image.contrast-below-profile", category: "image-tone", severity: "medium", count: 1,
    message: "A luminancia szórása a megadott profilküszöb alatt van.",
    evidence: { actual: luminance.standardDeviation, required: limits.minContrastStdDev }
  });
  if (limits.maxTransparentRatio !== undefined && transparentRatio > limits.maxTransparentRatio) findings.push({
    id: "image.transparency-above-profile", category: "image-alpha", severity: "medium", count: tone.transparentPixels,
    message: "Az átlátszó pixelek aránya meghaladja a profilküszöböt.",
    evidence: { actual: transparentRatio, maximum: limits.maxTransparentRatio }
  });

  const metrics = {
    widthPx: image.width, heightPx: image.height, totalPixels: total, analyzedPixels: analyzed,
    transparentPixels: tone.transparentPixels, transparentRatio,
    luminanceMin: luminance.min, luminanceMax: luminance.max,
    luminanceMean: luminance.mean, luminanceStandardDeviation: luminance.standardDeviation,
    luminanceDynamicRange: luminance.max - luminance.min,
    histogramBinCount: luminance.histogram.length,
    detectedRegions: analysis.statistics.detectedRegions,
    discardedRegions: analysis.statistics.discardedRegions,
    foregroundPixels: analysis.segmentation.foregroundPixels,
    foregroundRatio: analysis.statistics.foregroundRatio
  };
  return createAssessmentResult({
    assessmentId, generatedAt, domain: "image.raster", profileId: IMAGE_QUALITY_PROFILE_ID,
    source: { ...source, analyzer: "m06.image-analysis", analyzerVersion: analysis.version },
    status: !analyzed || !profileConfigured ? "incomplete" : findings.some(item => item.severity !== "unknown") ? "warning" : "pass",
    metrics, findings,
    coverage: {
      complete: analyzed > 0 && profileConfigured,
      performed: ["image.dimensions", "image.alpha-coverage", "image.luminance-distribution", "image.segmentation-statistics"],
      skipped: [...(analyzed ? [] : ["image.visible-pixel-analysis"]), ...(profileConfigured ? [] : ["image.profile-threshold-evaluation"])],
      unsupported: ["image.sharpness", "image.blur", "image.noise", "image.local-contrast-map", "image.color-fidelity", "image.semantic-content"]
    },
    limitations: [
      "A luminancia szórása és dinamikatartománya nem azonos az élességgel vagy a részletgazdagsággal.",
      "A szegmentációs régiószám az M06 beállításaitól függ; önmagában nem minőségi pontszám.",
      "Küszöbértékelés csak a hívó által átadott profilküszöbök mellett történik.",
      "Kalibrált profil hiányában pontszám nem készül."
    ]
  });
}
