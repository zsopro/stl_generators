/**
 * Shared initial state for the 3D Studio.
 * Kept independent from UI rendering so future tools can reuse the same shell.
 */
export function createInitialStudioState() {
  return {
      mode: "emboss", // "emboss" | "lithophane"
      shapeId: "circle",
      widthMm: 80,
      heightMm: 80,
      maintainAspectRatio: false,
      aspectRatio: 1,
      innerMarginPx: 14,
      zoomPct: 100,
      offsetXPct: 0,
      offsetYPct: 0,
      flipHorizontal: false,
      flipVertical: false,
      rotationDeg: 0,
      brightness: 0,
      contrast: 1.05,
      gamma: 1.0,
      denoiseStrength: 0,
      blurStrength: 0,
      sharpenStrength: 0,
      contrast: 1.05,
      gamma: 1.0,
      edgeSmoothStrength: 0.45,
      resolution: 320,
      // 3D keret paraméterek (külső és belső átmérő mm-ben)
      frameEnabled: false,
      frameOuterDiameterMm: 86,
      frameInnerDiameterMm: 76,
      frameInnerZOffsetMm: 0,
      frameOuterZOffsetMm: 0,
      frameInnerCornerRadiusPct: 0,
      frameEdgeBowPct: 0,
      // Dombor paraméterek: alapértelmezetten SÖTÉT kiemelkedő + KÉTOLDALAS tükrözve
      baseThicknessMm: 1.8,
      reliefDepthMm: 2.2,
      twoSided: true,
      mirrorBack: true,
      invertRelief: false,
      materialPreset: "pla_white",
      printColorMode: "color",
      paletteCount: 4,
      paletteColors: [],
      paletteDither: true,
      // Litofán paraméterek
      minThicknessMm: 0.8,
      maxThicknessMm: 3.2,
      backlit: true
    };
}
