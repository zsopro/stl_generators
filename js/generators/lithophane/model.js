/** Generator-specific lithophane height-field construction. */
export function buildLithophaneHeightData({ lumGrid, minThicknessMm, maxThicknessMm, invertRelief = false }) {
  if (!lumGrid || typeof lumGrid.length !== "number") throw new TypeError("Litofán: hiányzik a fényességrács.");
  const min = Number(minThicknessMm), max = Number(maxThicknessMm);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || max <= min) {
    throw new RangeError("Litofán: érvénytelen vastagságtartomány.");
  }
  const frontZ = new Float32Array(lumGrid.length);
  const backZ = new Float32Array(lumGrid.length);
  const thicknessGrid = new Float32Array(lumGrid.length);
  for (let i = 0; i < lumGrid.length; i++) {
    const lum = Number(lumGrid[i]);
    if (!Number.isFinite(lum)) throw new TypeError("Litofán: nem véges fényességérték.");
    const factor = invertRelief ? lum : 1 - lum;
    const thickness = min + factor * (max - min);
    frontZ[i] = thickness;
    thicknessGrid[i] = thickness;
  }
  return { frontZ, backZ, thicknessGrid, twoSided: false, mirrorBack: false };
}
