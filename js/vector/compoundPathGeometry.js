/**
 * M07.3.6 – Geometry Core adapter for the established M06 compound-path validator.
 * The validator remains authoritative; this module adds normalized geometry
 * metrics without duplicating topology rules or mutating source documents.
 */
import { DEFAULT_GEOMETRY_TOLERANCE, normalizePath, signedArea, boundsOfPoints, polylineLength } from "./geometry.js";
import { validateCompoundPath } from "./compoundPathValidator.js";

export function normalizeCompoundPath(compound,{tolerance=DEFAULT_GEOMETRY_TOLERANCE.linear}={}) {
  if(!compound||compound.type!=="compoundPath") throw new TypeError("CompoundPath objektum szükséges.");
  return {
    ...compound,
    rings:(Array.isArray(compound.rings)?compound.rings:[]).map(ring=>({
      ...ring,
      points:normalizePath(ring?.points||[],{closed:true,tolerance})
    }))
  };
}

export function inspectCompoundPath(compound) {
  const normalized=normalizeCompoundPath(compound);
  const validation=validateCompoundPath(normalized);
  const rings=normalized.rings.map(ring=>{
    const area=signedArea(ring.points),bounds=boundsOfPoints(ring.points);
    return {
      id:ring.id,
      role:ring.role,
      parentRingId:ring.parentRingId??null,
      pointCount:ring.points.length,
      area,
      perimeter:polylineLength(ring.points,{closed:true}),
      bounds,
      orientation:area>0?"counterclockwise":area<0?"clockwise":"degenerate"
    };
  });
  return {valid:validation.valid,errors:validation.errors,warnings:validation.warnings,bounds:boundsOfPoints(rings.flatMap(ring=>ring.bounds?[{x:ring.bounds.minX,y:ring.bounds.minY},{x:ring.bounds.maxX,y:ring.bounds.maxY}]:[])),rings,validation};
}

export const compoundPathGeometryAdapter=Object.freeze({
  normalize:normalizeCompoundPath,
  inspect:inspectCompoundPath,
  validate:validateCompoundPath,
  tolerance:DEFAULT_GEOMETRY_TOLERANCE.linear
});
