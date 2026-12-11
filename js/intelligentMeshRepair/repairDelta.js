/**
 * Coordinate-based, order-independent triangle delta for repair previews.
 * The result contains flat XYZ arrays for source-only and candidate-only faces.
 */
function validateMesh(mesh, name) {
  if (!mesh || !mesh.positions || !mesh.indices ||
      mesh.positions.length % 3 !== 0 || mesh.indices.length % 3 !== 0) {
    throw new TypeError(name + " must contain positions and triangle indices.");
  }
  const vertexCount = mesh.positions.length / 3;
  for (const value of mesh.positions) if (!Number.isFinite(value)) {
    throw new TypeError(name + " contains a non-finite coordinate.");
  }
  for (const index of mesh.indices) if (!Number.isInteger(index) || index < 0 || index >= vertexCount) {
    throw new RangeError(name + " contains an invalid vertex index.");
  }
}

function triangleRecords(mesh, precision) {
  const records = new Map();
  const p = mesh.positions, indices = mesh.indices;
  const quantize = value => {
    const rounded = Math.round(value / precision) * precision;
    return Object.is(rounded, -0) ? 0 : Number(rounded.toPrecision(12));
  };
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = [];
    for (let j = 0; j < 3; j++) {
      const offset = indices[i + j] * 3;
      triangle.push([p[offset], p[offset + 1], p[offset + 2]]);
    }
    const key = triangle.map(vertex => vertex.map(quantize).join(",")).sort().join("|");
    const record = records.get(key);
    if (record) record.count++;
    else records.set(key, { count: 1, triangle: triangle.flat() });
  }
  return records;
}

export function computeTriangleDelta(sourceMesh, candidateMesh, { precision = 1e-6 } = {}) {
  validateMesh(sourceMesh, "Source mesh");
  validateMesh(candidateMesh, "Candidate mesh");
  if (!Number.isFinite(precision) || precision <= 0) {
    throw new RangeError("precision must be a positive finite number.");
  }
  const source = triangleRecords(sourceMesh, precision);
  const candidate = triangleRecords(candidateMesh, precision);
  const removedPositions = [], addedPositions = [];
  const keys = new Set([...source.keys(), ...candidate.keys()]);
  for (const key of keys) {
    const before = source.get(key) ?? { count: 0, triangle: null };
    const after = candidate.get(key) ?? { count: 0, triangle: null };
    if (before.count > after.count) {
      for (let i = after.count; i < before.count; i++) removedPositions.push(...before.triangle);
    } else if (after.count > before.count) {
      for (let i = before.count; i < after.count; i++) addedPositions.push(...after.triangle);
    }
  }
  return Object.freeze({
    removedPositions,
    addedPositions,
    removedTriangleCount: removedPositions.length / 9,
    addedTriangleCount: addedPositions.length / 9,
    precision
  });
}
