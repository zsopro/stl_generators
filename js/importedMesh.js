/**
 * Az importadapterek közös kimeneti hálómodellje és biztonsági korlátai.
 * Minden formátum ezen keresztül ad vissza hálót, így az ellenőrzés egy helyen van.
 */
export const MESH_IMPORT_LIMITS = Object.freeze({
  maxFileBytes: 256 * 1024 * 1024,
  maxExpandedBytes: 512 * 1024 * 1024,
  maxVertices: 5_000_000,
  maxTriangles: 5_000_000
});

export function assertLimit(value, max, label) {
  if (!Number.isSafeInteger(value) || value < 0 || value > max) {
    throw new Error(`${label} túllépi a biztonsági korlátot (${max.toLocaleString("hu-HU")}).`);
  }
}

export function boundsOf(positions) {
  if (!positions.length) return { min: [0,0,0], max: [0,0,0], size: [0,0,0] };
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], positions[i + k]); max[k] = Math.max(max[k], positions[i + k]);
  }
  return { min, max, size: max.map((v, k) => v - min[k]) };
}

const floats = values => values ? Float32Array.from(values) : null;

export function makeMesh(positions, indices, metadata = {}, limits = MESH_IMPORT_LIMITS) {
  if (!positions.length || !indices.length || indices.length % 3) throw new Error("A fájl nem tartalmaz teljes, nem üres háromszöghálót.");
  const vertexCount = positions.length / 3, triangleCount = indices.length / 3;
  assertLimit(vertexCount, limits.maxVertices, "A modell csúcsszáma");
  assertLimit(triangleCount, limits.maxTriangles, "A modell háromszögszáma");
  for (let i = 0; i < positions.length; i++) {
    if (!Number.isFinite(positions[i])) throw new Error(`Nem véges koordináta található a(z) ${Math.floor(i / 3)}. csúcsnál.`);
  }
  for (let i = 0; i < indices.length; i++) {
    const index = indices[i];
    if (!Number.isInteger(index) || index < 0 || index >= vertexCount) throw new Error(`Érvénytelen hálóindex a(z) ${i}. pozíción.`);
  }
  return {
    positions: Float32Array.from(positions), indices: Uint32Array.from(indices),
    vertexCount, triangleCount, bounds: boundsOf(positions),
    format: metadata.format || "unknown", unit: metadata.unit || "unknown",
    coordinateSystem: metadata.coordinateSystem || "unknown",
    upAxis: metadata.upAxis || "unknown", handedness: metadata.handedness || "unknown",
    unitWarning: metadata.unitWarning || null, sourceName: metadata.sourceName || "",
    materials: metadata.materials || [], textures: metadata.textures || [],
    triangleMaterials: metadata.triangleMaterials ? Uint32Array.from(metadata.triangleMaterials) : null,
    vertexColors: floats(metadata.vertexColors), uvs: floats(metadata.uvs), normals: floats(metadata.normals),
    importWarnings: metadata.importWarnings || [], partial: metadata.partial === true,
    assemblyParts: metadata.assemblyParts || null,
    slicerPaint: metadata.slicerPaint || null,
    recovery: metadata.recovery || null
  };
}
