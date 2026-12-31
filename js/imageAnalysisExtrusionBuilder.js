/**
 * js/imageAnalysisExtrusionBuilder.js
 *
 * M06 képelemzés → 3D: a képelemző régióinak compound path geometriájából
 * közvetlenül, SVG-kerülőút nélkül készít zárt, színhelyes extrudált testeket.
 * A testek a közös `buildSvgContourExtrusionAsset()` útvonalon jönnek létre,
 * így a zártság-ellenőrzés és a többanyagú színkezelés azonos marad.
 *
 * A kép Y tengelye lefelé nő, a 3D jelenet Y tengelye felfelé, ezért a
 * pontsorok Y-ban tükröződnek; a körüljárás helyreállítása érdekében a
 * pontsorrendet is megfordítjuk, hogy a kapott testek kifelé néző
 * háromszögekkel és pozitív térfogattal záruljanak.
 */
import { buildSvgContourExtrusionAsset } from "./imageSvgExtrusionBuilder.js";

const finite = Number.isFinite;

function toHex(rgb) {
  if (!Array.isArray(rgb) || rgb.length < 3) return "#B8C0CC";
  const channels = rgb.slice(0, 3).map(value => Math.max(0, Math.min(255, Math.round(Number(value) || 0))));
  if (!channels.every(finite)) return "#B8C0CC";
  return "#" + channels.map(value => value.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function regionColorHex(region, colorMode) {
  if (colorMode === "uniform") return null;
  const rgb = region.color?.meanRgb || region.statistics?.meanRgb || region.meanRgb;
  if (colorMode === "grayscale") {
    const luminance = Number(region.statistics?.meanLuminance ?? region.meanLuminance);
    if (finite(luminance)) {
      const value = Math.max(0, Math.min(255, Math.round(luminance <= 1 ? luminance * 255 : luminance)));
      return toHex([value, value, value]);
    }
  }
  return toHex(rgb);
}

function ringPoints(ring, { useSimplified, scaleMmPerPixel, heightMm, originXmm, originYmm }) {
  const simplified = useSimplified && Array.isArray(ring.simplifiedPoints) && ring.simplifiedPoints.length >= 3;
  const source = simplified ? ring.simplifiedPoints : ring.points;
  if (!Array.isArray(source) || source.length < 3) throw new Error("A régió kontúrja kevesebb mint három pontot tartalmaz.");
  const points = [];
  for (const point of source) {
    const px = Number(Array.isArray(point) ? point[0] : point?.x);
    const py = Number(Array.isArray(point) ? point[1] : point?.y);
    if (!finite(px) || !finite(py)) throw new Error("A régió kontúrja érvénytelen pontot tartalmaz.");
    points.push({ x: originXmm + px * scaleMmPerPixel, y: originYmm + (heightMm - py * scaleMmPerPixel) });
  }
  // Az Y tükrözés megfordítja a körüljárást; a sorrend visszafordításával
  // az eredeti orientáció (és így a kifelé néző normálok) megmaradnak.
  points.reverse();
  return { points, simplified };
}

/**
 * @param {object} result Az M06 `analyzeImage()` eredménye.
 * @param {object} options
 *  - thicknessMm: extrudálási vastagság (0,100] mm
 *  - scaleMmPerPixel: képpont → mm méretarány
 *  - regionIds: csak ezek a régiók kerülnek be (alapértelmezés: mind)
 *  - useSimplified: az egyszerűsített kontúr használata (alapértelmezés: igen)
 *  - colorMode: "region" (átlagszín), "grayscale" (luminancia) vagy "uniform"
 *  - colorHex: egységes szín "uniform" módban
 *  - minRegionAreaPixels: ennél kisebb régiók kimaradnak
 * @returns {{asset:object,report:object,warnings:string[]}}
 */
export function buildAnalysisRegionExtrusionAsset(result, {
  thicknessMm = 2,
  scaleMmPerPixel = 0.2,
  regionIds = null,
  useSimplified = true,
  colorMode = "region",
  colorHex = "#B8C0CC",
  minRegionAreaPixels = 0,
  originXmm = 0,
  originYmm = 0,
  id = "m06-region-extrusion",
  name = "M06 régió extrudálás"
} = {}) {
  const regions = result?.segmentation?.regions;
  if (!Array.isArray(regions) || !regions.length) throw new TypeError("Az M06 elemzés nem tartalmaz régiókat az extrudáláshoz.");
  if (!finite(scaleMmPerPixel) || scaleMmPerPixel <= 0 || scaleMmPerPixel > 10) throw new RangeError("A méretarány 0 és 10 mm/képpont között lehet.");
  if (!finite(thicknessMm) || thicknessMm <= 0 || thicknessMm > 100) throw new RangeError("Az extrudálási vastagság (0,100] mm lehet.");
  if (!["region", "grayscale", "uniform"].includes(colorMode)) throw new RangeError("Ismeretlen színmód: " + colorMode);

  const selected = Array.isArray(regionIds) ? new Set(regionIds.map(Number)) : null;
  if (selected && !selected.size) throw new TypeError("A kiválasztott régiólista üres.");
  const heightMm = Number(result.source?.height || 0) * scaleMmPerPixel;
  if (!finite(heightMm) || heightMm <= 0) throw new RangeError("Az elemzett kép magassága érvénytelen.");

  const warnings = [], groups = [], usedRegions = [];
  let skippedSmall = 0, skippedInvalidTopology = 0, holeCount = 0, simplifiedRings = 0;

  for (const region of regions) {
    if (selected && !selected.has(Number(region.id))) continue;
    const areaPixels = Number(region.statistics?.areaPixels ?? region.area ?? 0);
    if (minRegionAreaPixels > 0 && areaPixels < minRegionAreaPixels) { skippedSmall++; continue; }
    const rings = region.geometry?.rings;
    if (!Array.isArray(rings) || !rings.length) { skippedInvalidTopology++; continue; }
    if (region.geometry?.topology && region.geometry.topology.isValid === false) { skippedInvalidTopology++; continue; }

    const outers = rings.filter(ring => ring.role === "outer");
    if (!outers.length) { skippedInvalidTopology++; continue; }
    const regionColor = regionColorHex(region, colorMode) || colorHex;

    for (const outer of outers) {
      const converted = [{ ...ringPoints(outer, { useSimplified, scaleMmPerPixel, heightMm, originXmm, originYmm }), role: "outer" }];
      for (const hole of rings.filter(ring => ring.role === "hole" && String(ring.parentRingId) === String(outer.id))) {
        converted.push({ ...ringPoints(hole, { useSimplified, scaleMmPerPixel, heightMm, originXmm, originYmm }), role: "hole" });
        holeCount++;
      }
      simplifiedRings += converted.filter(ring => ring.simplified).length;
      groups.push({
        name: "M06 régió " + region.id + (outers.length > 1 ? " / kontúr " + outer.id : ""),
        color: regionColor,
        rings: converted.map(ring => ({ role: ring.role, points: ring.points }))
      });
      usedRegions.push({ regionId: region.id, ringId: outer.id, color: regionColor, areaPixels });
    }
  }

  if (!groups.length) throw new Error("Az M06 elemzés nem tartalmaz extrudálható, érvényes topológiájú régiót.");
  if (skippedSmall) warnings.push(skippedSmall + " régió a megadott minimális terület alatt maradt, ezért kimaradt az extrudálásból.");
  if (skippedInvalidTopology) warnings.push(skippedInvalidTopology + " régió hiányos vagy érvénytelen kontúrtopológia miatt kimaradt; ezek nem kerültek hamis szilárdtestként az exportba.");
  if (!useSimplified) warnings.push("Az extrudálás a teljes felbontású kontúrpontokat használja; a háromszögszám jelentősen megnőhet.");

  const built = buildSvgContourExtrusionAsset(groups, { id, name, thicknessMm, colorHex });
  return {
    asset: built.asset,
    report: Object.freeze({
      ...built.report,
      source: "m06-image-analysis",
      engineVersion: result.version ?? null,
      sourceWidth: result.source?.width ?? null,
      sourceHeight: result.source?.height ?? null,
      scaleMmPerPixel,
      colorMode,
      regionCount: new Set(usedRegions.map(item => item.regionId)).size,
      solidCount: groups.length,
      holeCount,
      simplifiedRingCount: simplifiedRings,
      skippedRegionCount: skippedSmall + skippedInvalidTopology,
      regions: Object.freeze(usedRegions.map(item => Object.freeze({ ...item })))
    }),
    warnings
  };
}
