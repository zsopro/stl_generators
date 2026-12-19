/**
 * M07.3.7 – 2D Boolean adapter.
 * Vector Document compoundPath <-> GeoJSON MultiPolygon bridge.
 * The clipping engine is loaded lazily; tests can inject a deterministic backend.
 */
import { normalizePath } from "./geometry.js";
import { validateCompoundPath } from "./compoundPathValidator.js";

const DEFAULT_BACKEND_URL = "https://cdn.jsdelivr.net/npm/polygon-clipping@0.15.7/+esm";
let defaultBackendPromise;
let resultSequence = 0;

function createResultPrefix() {
  resultSequence += 1;
  return "boolean-" + Date.now().toString(36) + "-" + resultSequence.toString(36);
}

async function loadDefaultBackend() {
  if (!defaultBackendPromise) {
    defaultBackendPromise = import(DEFAULT_BACKEND_URL).then(module => {
      const backend = module.default && typeof module.default.union === "function" ? module.default : module;
      for (const operation of ["union", "difference", "intersection"]) {
        if (typeof backend[operation] !== "function") {
          throw new Error("A 2D Boolean könyvtár hiányos API-t adott: " + operation + ".");
        }
      }
      return backend;
    }).catch(error => {
      defaultBackendPromise = null;
      throw new Error("A 2D Boolean geometriai motor nem tölthető be. Ellenőrizd a hálózati kapcsolatot és a CDN elérhetőségét. " + error.message);
    });
  }
  return defaultBackendPromise;
}

function closeRing(points) {
  const normalized = normalizePath(points, { closed: true });
  if (normalized.length < 3) throw new TypeError("A Boolean bemeneti gyűrű legalább három pontot igényel.");
  const first = normalized[0], last = normalized[normalized.length - 1];
  return [...normalized.map(point => [point.x, point.y]), [first.x, first.y]];
}

function compoundToMultiPolygon(compound) {
  if (!compound || compound.type !== "compoundPath") throw new TypeError("Boolean bemenetként compoundPath objektum szükséges.");
  const report = validateCompoundPath(compound);
  if (!report.valid) throw new Error("Érvénytelen Boolean bemenet (" + (compound.id || "ismeretlen") + "): " + report.errors.join(" "));
  const polygons = [];
  for (const outer of compound.rings.filter(ring => ring.role === "outer")) {
    const holes = compound.rings.filter(ring => ring.role === "hole" && ring.parentRingId === outer.id);
    polygons.push([closeRing(outer.points), ...holes.map(hole => closeRing(hole.points))]);
  }
  if (!polygons.length) throw new Error("A Boolean bemenet nem tartalmaz külső kontúrt.");
  return polygons;
}

function multiPolygonToCompoundPaths(multiPolygon, operation, idPrefix) {
  if (!Array.isArray(multiPolygon)) throw new TypeError("A Boolean motor eredménye nem MultiPolygon tömb.");
  const output = [];
  for (let polygonIndex = 0; polygonIndex < multiPolygon.length; polygonIndex++) {
    const polygon = multiPolygon[polygonIndex];
    if (!Array.isArray(polygon) || !polygon.length) throw new TypeError("A Boolean motor üres vagy hibás poligont adott vissza.");
    const rings = [];
    for (let ringIndex = 0; ringIndex < polygon.length; ringIndex++) {
      const coordinates = polygon[ringIndex];
      if (!Array.isArray(coordinates)) throw new TypeError("A Boolean motor hibás gyűrűkoordinátát adott vissza.");
      const points = normalizePath(coordinates.map(pair => {
        if (!Array.isArray(pair) || !Number.isFinite(pair[0]) || !Number.isFinite(pair[1])) {
          throw new TypeError("A Boolean motor nem véges koordinátát adott vissza.");
        }
        return { x: pair[0], y: pair[1] };
      }), { closed: true });
      if (points.length < 3) throw new TypeError("A Boolean motor degenerált gyűrűt adott vissza.");
      const objectId = idPrefix + "-" + polygonIndex;
      const id = objectId + "-ring-" + ringIndex;
      rings.push({
        id,
        role: ringIndex === 0 ? "outer" : "hole",
        parentRingId: ringIndex === 0 ? null : objectId + "-ring-0",
        points
      });
    }
    const compound = { id: idPrefix + "-" + polygonIndex, type: "compoundPath", rings, operation };
    const validation = validateCompoundPath(compound);
    if (!validation.valid) throw new Error("A Boolean eredmény topológiailag érvénytelen: " + validation.errors.join(" "));
    output.push(compound);
  }
  return output;
}

/**
 * Apply union, subtract or intersect to one or more valid compoundPath operands.
 * union: two or more operands; subtract: subject followed by one or more cutters;
 * intersect: two or more operands. Empty geometry is a valid mathematical result.
 */
export async function booleanCompoundPaths(operands, operation, { backend, idPrefix } = {}) {
  if (!Array.isArray(operands) || operands.length < 2) throw new TypeError("A 2D Boolean művelethez legalább két compoundPath operandus szükséges.");
  if (!["union", "subtract", "intersect"].includes(operation)) throw new TypeError("Ismeretlen 2D Boolean művelet: " + operation + ".");
  const geometries = operands.map(compoundToMultiPolygon);
  const engine = backend || await loadDefaultBackend();
  const method = operation === "intersect" ? "intersection" : operation === "subtract" ? "difference" : "union";
  if (typeof engine?.[method] !== "function") throw new TypeError("A Boolean backend nem támogatja a(z) " + method + " műveletet.");
  const result = engine[method](...geometries);
  const prefix = idPrefix === undefined ? createResultPrefix() : String(idPrefix).trim();
  if (!prefix) throw new TypeError("A Boolean eredmény azonosító-előtagja nem lehet üres.");
  const compoundPaths = multiPolygonToCompoundPaths(result, operation, prefix);
  return { valid: true, operation, empty: compoundPaths.length === 0, compoundPaths, warnings: [] };
}

export const polygonBooleanAdapter = Object.freeze({
  run: booleanCompoundPaths,
  inputType: "compoundPath",
  outputType: "compoundPath[]",
  operations: ["union", "subtract", "intersect"]
});
