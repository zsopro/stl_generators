/** Közös hossz-mértékegység tábla: az import- és exportadapterek ezt használják mm-re váltáshoz. */
export const MILLIMETERS_PER_UNIT = Object.freeze({
  micron: 0.001, microns: 0.001, micrometer: 0.001, um: 0.001,
  mm: 1, millimeter: 1, millimeters: 1,
  cm: 10, centimeter: 10, centimeters: 10,
  m: 1000, meter: 1000, meters: 1000,
  in: 25.4, inch: 25.4, inches: 25.4,
  ft: 304.8, foot: 304.8, feet: 304.8
});

/** Egy egység hossza milliméterben, vagy null, ha az egység ismeretlen. */
export function millimetersPerUnit(unit) {
  const key = String(unit ?? "").trim().toLowerCase();
  return Object.hasOwn(MILLIMETERS_PER_UNIT, key) ? MILLIMETERS_PER_UNIT[key] : null;
}
