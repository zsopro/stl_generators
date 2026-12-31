/**
 * Közös, DOM-független ecsetvonás-interpoláció kép- és maszkfestő eszközökhöz.
 * A gyors egér-/érintésmozgás ritka pointermove eseményei között is folytonos vonást ad.
 */

/** Az a→b szakasz lenyomatpontjai; a kezdőpontot nem, a végpontot mindig tartalmazza. */
export function interpolateStrokePoints(a, b, spacing = 1) {
  if (![a?.x, a?.y, b?.x, b?.y].every(Number.isFinite)) throw new TypeError("Érvénytelen ecsetvonás-koordináta.");
  if (!Number.isFinite(spacing) || spacing <= 0) throw new RangeError("Az ecsetlépés csak pozitív szám lehet.");
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / spacing));
  return Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
}

/** Az ecsetsugárhoz illő lenyomattávolság képpontban. */
export function brushSpacing(radius) {
  return Math.max(1, radius * .35);
}
