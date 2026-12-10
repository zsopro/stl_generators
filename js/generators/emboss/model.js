/** Generator-specific one-/two-sided emboss height-field construction. */
export function buildEmbossHeightData({
  lumGrid, cols, rows, baseThicknessMm, reliefDepthMm,
  twoSided = true, mirrorBack = true, invertRelief = false
}) {
  if (!lumGrid || typeof lumGrid.length !== "number" || lumGrid.length !== cols * rows) {
    throw new TypeError("Dombormű: a fényességrács mérete hibás.");
  }
  const base = Number(baseThicknessMm), depth = Number(reliefDepthMm);
  if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(depth) || depth < 0) {
    throw new RangeError("Dombormű: érvénytelen alapvastagság vagy domborítási mélység.");
  }
  const frontZ = new Float32Array(lumGrid.length);
  const backZ = new Float32Array(lumGrid.length);
  const thicknessGrid = new Float32Array(lumGrid.length);
  const halfCore = base / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const lumFront = Number(lumGrid[idx]);
      if (!Number.isFinite(lumFront)) throw new TypeError("Dombormű: nem véges fényességérték.");
      const factorFront = invertRelief ? lumFront : 1 - lumFront;
      const embossFront = factorFront * depth;
      frontZ[idx] = halfCore + embossFront;
      if (twoSided) {
        const backC = mirrorBack ? cols - 1 - c : c;
        const lumBack = Number(lumGrid[r * cols + backC]);
        const factorBack = invertRelief ? lumBack : 1 - lumBack;
        const embossBack = factorBack * depth;
        backZ[idx] = -(halfCore + embossBack);
        thicknessGrid[idx] = base + embossFront + embossBack;
      } else {
        backZ[idx] = 0;
        thicknessGrid[idx] = halfCore + embossFront;
      }
    }
  }
  return { frontZ, backZ, thicknessGrid, twoSided: Boolean(twoSided), mirrorBack: Boolean(mirrorBack) };
}
