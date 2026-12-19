/**
 * Portrait Relief Studio – előkészített 1–10 minőségi pontozási profil.
 *
 * A profil és a súlyok előkészítik a későbbi pontszámítást, de az aktiválás
 * szándékosan tiltott, amíg nincs kalibrált QAE-motor és validációs mintakészlet.
 * Ez a modul nem számít pontszámot, nem módosít QAE eredményt.
 */
export const PORTRAIT_SCORE_PROFILE = Object.freeze({
  id: "portrait-relief.quality-score.v1",
  version: 1,
  scale: Object.freeze({ min: 1, max: 10, step: 1 }),
  activation: Object.freeze({
    enabled: false,
    requiredEngineCapability: "calibrated-scoring",
    requiredCalibration: [
      "versioned-reference-dataset",
      "expert-rated-portrait-samples",
      "repeatability-report",
      "inter-rater-agreement-report",
      "threshold-validation-report"
    ]
  }),
  dimensions: Object.freeze([
    Object.freeze({ id: "geometry-integrity", weight: 0.25, metricFamily: "topology", description: "Zárt, érvényes és konzisztens geometria." }),
    Object.freeze({ id: "portrait-detail", weight: 0.20, metricFamily: "visual-detail", description: "A portré felismerhető részleteinek és tónusainak megőrzése." }),
    Object.freeze({ id: "depth-quality", weight: 0.15, metricFamily: "depth-map", description: "Mélységtérkép tartománya, folytonossága és részletkezelése." }),
    Object.freeze({ id: "layer-composition", weight: 0.10, metricFamily: "layer-composition", description: "Rétegek illeszkedése, átfedése és kompozíciója." }),
    Object.freeze({ id: "frame-fit", weight: 0.10, metricFamily: "frame-fit", description: "Keret és relief méret-, hézag- és átfedésviszonyai." }),
    Object.freeze({ id: "printability", weight: 0.20, metricFamily: "manufacturing", description: "Falvastagság, önmetszés, túlnyúlás és nyomtatóprofil szerinti alkalmasság." })
  ]),
  scoreBands: Object.freeze([
    Object.freeze({ min: 1, max: 2, label: "Nem megfelelő" }),
    Object.freeze({ min: 3, max: 4, label: "Gyenge" }),
    Object.freeze({ min: 5, max: 6, label: "Elfogadható" }),
    Object.freeze({ min: 7, max: 8, label: "Jó" }),
    Object.freeze({ min: 9, max: 10, label: "Kiváló" })
  ])
});

export function validatePortraitScoreProfile(profile = PORTRAIT_SCORE_PROFILE) {
  const dimensions = profile?.dimensions;
  if (!Array.isArray(dimensions) || !dimensions.length) throw new TypeError("A pontozási profil dimenziói hiányoznak.");
  const ids = new Set();
  let total = 0;
  for (const dimension of dimensions) {
    if (!dimension.id || ids.has(dimension.id)) throw new TypeError("A pontozási dimenzióazonosítók hiányoznak vagy ismétlődnek.");
    ids.add(dimension.id);
    if (!Number.isFinite(dimension.weight) || dimension.weight <= 0) throw new RangeError("A pontozási súly csak pozitív, véges szám lehet.");
    total += dimension.weight;
  }
  if (Math.abs(total - 1) > 1e-9) throw new RangeError("A pontozási súlyok összegének 1-nek kell lennie.");
  if (profile.scale?.min !== 1 || profile.scale?.max !== 10) throw new RangeError("A portré pontozási skálának 1–10-ig kell terjednie.");
  return Object.freeze({ valid: true, dimensionCount: dimensions.length, weightTotal: total, enabled: profile.activation?.enabled === true });
}
