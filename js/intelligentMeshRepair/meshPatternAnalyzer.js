const ANALYSIS_SCHEMA = "imr-mesh-pattern-analysis-v1";
const DEFAULT_LIMITS = Object.freeze({ maxVertices: 3_000_000, maxTriangles: 1_000_000 });

function assertMesh(mesh, limits) {
  if (!mesh || !mesh.positions || !mesh.indices ||
      (!ArrayBuffer.isView(mesh.positions) && !Array.isArray(mesh.positions)) ||
      (!ArrayBuffer.isView(mesh.indices) && !Array.isArray(mesh.indices))) {
    throw new TypeError("Pattern analysis requires mesh positions and triangle indices.");
  }
  if (mesh.positions.length === 0 || mesh.positions.length % 3 !== 0 ||
      mesh.indices.length === 0 || mesh.indices.length % 3 !== 0) {
    throw new Error("Pattern analysis received empty or malformed mesh arrays.");
  }
  const vertexCount = mesh.positions.length / 3;
  const triangleCount = mesh.indices.length / 3;
  if (vertexCount > limits.maxVertices || triangleCount > limits.maxTriangles) {
    throw new RangeError("Mesh exceeds the configured pattern-analysis size limit.");
  }
  if (mesh.vertexCount !== vertexCount || mesh.triangleCount !== triangleCount) {
    throw new Error("Mesh counts do not match the pattern-analysis arrays.");
  }
  for (let i = 0; i < mesh.positions.length; i++) {
    if (!Number.isFinite(mesh.positions[i])) throw new Error("Pattern analysis cannot process non-finite coordinates.");
  }
  for (let i = 0; i < mesh.indices.length; i++) {
    const index = mesh.indices[i];
    if (!Number.isInteger(index) || index < 0 || index >= vertexCount) {
      throw new Error("Pattern analysis cannot process an invalid vertex index.");
    }
  }
  return { vertexCount, triangleCount };
}

function pointAt(positions, index) {
  const offset = index * 3;
  return [positions[offset], positions[offset + 1], positions[offset + 2]];
}
function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function normalize(vector) {
  const length = Math.hypot(...vector);
  return length > 0 ? vector.map(value => value / length) : [0, 0, 0];
}
function edgeKey(a, b) { return a < b ? a + ":" + b : b + ":" + a; }

function meshBounds(positions) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], positions[i + axis]);
      max[axis] = Math.max(max[axis], positions[i + axis]);
    }
  }
  const size = min.map((value, axis) => max[axis] - value);
  return { min, max, size, diagonal: Math.hypot(...size) };
}

function jacobiEigenvalues(matrix) {
  const a = matrix.map(row => row.slice());
  for (let iteration = 0; iteration < 18; iteration++) {
    let p = 0, q = 1;
    if (Math.abs(a[0][2]) > Math.abs(a[p][q])) { p = 0; q = 2; }
    if (Math.abs(a[1][2]) > Math.abs(a[p][q])) { p = 1; q = 2; }
    if (Math.abs(a[p][q]) < 1e-15) break;
    const angle = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]);
    const cosine = Math.cos(angle), sine = Math.sin(angle);
    const app = cosine * cosine * a[p][p] - 2 * sine * cosine * a[p][q] + sine * sine * a[q][q];
    const aqq = sine * sine * a[p][p] + 2 * sine * cosine * a[p][q] + cosine * cosine * a[q][q];
    for (let k = 0; k < 3; k++) {
      if (k === p || k === q) continue;
      const akp = cosine * a[k][p] - sine * a[k][q];
      const akq = sine * a[k][p] + cosine * a[k][q];
      a[k][p] = a[p][k] = akp;
      a[k][q] = a[q][k] = akq;
    }
    a[p][p] = app; a[q][q] = aqq; a[p][q] = a[q][p] = 0;
  }
  return [a[0][0], a[1][1], a[2][2]].sort((a, b) => a - b);
}

function loopGeometry(vertexIds, positions, diagonal, incidentNormals) {
  const points = vertexIds.map(id => pointAt(positions, id));
  const centroid = [0, 0, 0];
  for (const point of points) for (let axis = 0; axis < 3; axis++) centroid[axis] += point[axis] / points.length;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const covariance = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const point of points) {
    const delta = point.map((value, axis) => value - centroid[axis]);
    for (let row = 0; row < 3; row++) {
      min[row] = Math.min(min[row], point[row]);
      max[row] = Math.max(max[row], point[row]);
      for (let col = 0; col < 3; col++) covariance[row][col] += delta[row] * delta[col] / points.length;
    }
  }
  let perimeter = 0;
  for (let i = 0; i < points.length; i++) perimeter += distance(points[i], points[(i + 1) % points.length]);
  const newell = [0, 0, 0];
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    newell[0] += (a[1] - b[1]) * (a[2] + b[2]);
    newell[1] += (a[2] - b[2]) * (a[0] + b[0]);
    newell[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const area = Math.hypot(...newell) * 0.5;
  const normal = normalize(newell);
  const deviations = points.map(point => Math.abs(dot(point.map((value, axis) => value - centroid[axis]), normal)));
  const eigenvalues = jacobiEigenvalues(covariance).map(value => Math.max(0, value));
  const planarMinor = eigenvalues[1] || 0;
  const shapeRatio = planarMinor > 0 ? Math.sqrt((eigenvalues[2] || 0) / planarMinor) : 1;
  const meanNormal = normalize(incidentNormals.reduce((sum, normalValue) => sum.map((value, axis) => value + normalValue[axis]), [0, 0, 0]));
  const turningAngles = points.map((point, index) => {
    const previous = points[(index + points.length - 1) % points.length];
    const next = points[(index + 1) % points.length];
    const incoming = normalize(point.map((value, axis) => value - previous[axis]));
    const outgoing = normalize(next.map((value, axis) => value - point[axis]));
    return Math.acos(Math.max(-1, Math.min(1, dot(incoming, outgoing))));
  });
  const edgeLengths = points.map((point, index) => distance(point, points[(index + 1) % points.length]));
  const minEdgeLength = edgeLengths.reduce((minimum, value) => Math.min(minimum, value), Infinity);
  const maxEdgeLength = edgeLengths.reduce((maximum, value) => Math.max(maximum, value), 0);
  const maxDeviation = deviations.reduce((maximum, value) => Math.max(maximum, value), 0);
  const scale = diagonal > 0 ? diagonal : 1;
  const meanTurningAngle = turningAngles.reduce((sum, value) => sum + value, 0) / turningAngles.length;
  const meanEdgeLength = perimeter / edgeLengths.length;
  return {
    vertexCount: vertexIds.length,
    edgeCount: vertexIds.length,
    perimeter,
    normalizedPerimeter: perimeter / scale,
    area,
    normalizedArea: area / (scale * scale),
    centroid,
    bounds: { min, max, size: min.map((value, axis) => max[axis] - value) },
    normal,
    meanAdjacentNormal: meanNormal,
    planarityRms: Math.sqrt(deviations.reduce((sum, value) => sum + value * value, 0) / deviations.length),
    normalizedPlanarityRms: Math.sqrt(deviations.reduce((sum, value) => sum + value * value, 0) / deviations.length) / scale,
    maxPlanarityDeviation: maxDeviation,
    normalizedShapeRatio: shapeRatio,
    compactness: perimeter > 0 ? (4 * Math.PI * area) / (perimeter * perimeter) : 0,
    edgeLengthMin: minEdgeLength,
    edgeLengthMax: maxEdgeLength,
    meanTurningAngle,
    maxTurningAngle: turningAngles.reduce((maximum, value) => Math.max(maximum, value), 0),
    meanNormalizedCurvature: meanEdgeLength > 0 ? meanTurningAngle / meanEdgeLength * scale : 0
  };
}

function collectBoundaryLoops(boundaryEdges, positions, diagonal) {
  const adjacency = new Map();
  boundaryEdges.forEach((edge, index) => {
    for (const vertex of [edge.a, edge.b]) {
      if (!adjacency.has(vertex)) adjacency.set(vertex, []);
      adjacency.get(vertex).push(index);
    }
  });
  const visited = new Set(), regions = [];
  for (let edgeIndex = 0; edgeIndex < boundaryEdges.length; edgeIndex++) {
    if (visited.has(edgeIndex)) continue;
    const first = boundaryEdges[edgeIndex];
    const start = first.a;
    let current = start, previousEdge = -1;
    const vertices = [], incidentNormals = [];
    let closed = false, branched = false;
    for (let guard = 0; guard <= boundaryEdges.length + 1; guard++) {
      vertices.push(current);
      const options = (adjacency.get(current) ?? []).filter(index => index !== previousEdge && !visited.has(index));
      if ((adjacency.get(current) ?? []).length !== 2) branched = true;
      if (options.length === 0) break;
      const nextEdgeIndex = options[0];
      visited.add(nextEdgeIndex);
      const nextEdge = boundaryEdges[nextEdgeIndex];
      if (nextEdge.normal) incidentNormals.push(nextEdge.normal);
      const next = nextEdge.a === current ? nextEdge.b : nextEdge.a;
      previousEdge = nextEdgeIndex;
      current = next;
      if (current === start) { closed = true; break; }
    }
      const uniqueVertices = [...new Set(vertices)];
    const localEdgeCount = vertices.length > 0 ? vertices.length - (closed ? 0 : 1) : 0;
    const kind = closed && !branched ? "boundary_loop" : "boundary_open_or_branching";
    const geometry = closed && uniqueVertices.length >= 3
      ? loopGeometry(uniqueVertices, positions, diagonal, incidentNormals)
      : {
          vertexCount: uniqueVertices.length,
          edgeCount: localEdgeCount,
          centroid: uniqueVertices.length
            ? uniqueVertices.map(id => pointAt(positions, id)).reduce((sum, point) => sum.map((value, axis) => value + point[axis] / uniqueVertices.length), [0, 0, 0])
            : [0, 0, 0]
        };
    regions.push({
      id: kind + "-" + String(regions.length + 1).padStart(4, "0"),
      family: kind,
      closed,
      branching: branched,
      vertexIds: uniqueVertices,
      ...geometry,
      uncertainty: closed && !branched ? "low" : "high"
    });
  }
  return regions;
}

function unionFind(size) {
  const parent = new Int32Array(size);
  const rank = new Uint8Array(size);
  for (let i = 0; i < size; i++) parent[i] = i;
  const find = value => {
    let root = value;
    while (parent[root] !== root) root = parent[root];
    while (parent[value] !== value) { const next = parent[value]; parent[value] = root; value = next; }
    return root;
  };
  const join = (a, b) => {
    let ra = find(a), rb = find(b);
    if (ra === rb) return;
    if (rank[ra] < rank[rb]) [ra, rb] = [rb, ra];
    parent[rb] = ra;
    if (rank[ra] === rank[rb]) rank[ra]++;
  };
  return { find, join };
}

/**
 * Deterministic, non-mutating topology and geometry analysis. Descriptor values
 * use model-diagonal normalization where possible so scale changes do not
 * materially alter pattern matching.
 */
export function analyzeMeshPatterns(mesh, options = {}) {
  const limits = { ...DEFAULT_LIMITS, ...(options.limits ?? {}) };
  const { vertexCount, triangleCount } = assertMesh(mesh, limits);
  const positions = mesh.positions, indices = mesh.indices;
  const bounds = meshBounds(positions);
  const diagonal = bounds.diagonal;
  const areaThreshold = Math.max(Number.MIN_VALUE, Math.pow(diagonal || 1, 4) * 1e-24);
  const edgeMap = new Map(), faceMap = new Map(), union = unionFind(vertexCount);
  const usedVertices = new Uint8Array(vertexCount);
  const degenerateFaces = [], duplicateGroups = [];
  let totalArea = 0;

  for (let face = 0; face < triangleCount; face++) {
    const offset = face * 3;
    const a = indices[offset], b = indices[offset + 1], c = indices[offset + 2];
    usedVertices[a] = usedVertices[b] = usedVertices[c] = 1;
    union.join(a, b); union.join(a, c);
    const pa = pointAt(positions, a), pb = pointAt(positions, b), pc = pointAt(positions, c);
    const normalRaw = cross(pb.map((v, i) => v - pa[i]), pc.map((v, i) => v - pa[i]));
    const doubleArea = Math.hypot(...normalRaw);
    const area = doubleArea * 0.5;
    totalArea += area;
    if (doubleArea * doubleArea <= areaThreshold) degenerateFaces.push({ faceIndex: face, vertexIds: [a, b, c], area });
    const faceKey = [a, b, c].sort((x, y) => x - y).join(":");
    if (!faceMap.has(faceKey)) faceMap.set(faceKey, []);
    faceMap.get(faceKey).push(face);
    const normal = normalize(normalRaw);
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      const key = edgeKey(from, to);
      if (!edgeMap.has(key)) edgeMap.set(key, { key, a: Math.min(from, to), b: Math.max(from, to), count: 0, direction: 0, faceIds: [], normals: [] });
      const edge = edgeMap.get(key);
      edge.count++;
      edge.direction += from < to ? 1 : -1;
      edge.faceIds.push(face);
      edge.normals.push(normal);
    }
  }

  for (const [key, faceIds] of faceMap) if (faceIds.length > 1) {
    duplicateGroups.push({ key, faceIds, multiplicity: faceIds.length });
  }

  const edges = [...edgeMap.values()];
  const boundaryEdges = edges.filter(edge => edge.count === 1).map(edge => ({
    ...edge, normal: edge.normals[0] ?? [0, 0, 0]
  }));
  const boundaryRegions = collectBoundaryLoops(boundaryEdges, positions, diagonal);
  const nonManifoldEdges = edges.filter(edge => edge.count > 2).map(edge => ({
    id: "non_manifold_edge-" + edge.key, vertexIds: [edge.a, edge.b],
    incidentFaceCount: edge.count, incidentFaceIds: edge.faceIds
  }));
  const windingConflicts = edges.filter(edge => edge.count === 2 && edge.direction !== 0).map(edge => ({
    id: "winding_conflict-" + edge.key, vertexIds: [edge.a, edge.b],
    incidentFaceIds: edge.faceIds, directionBalance: edge.direction
  }));
  const unusedVertices = [];
  for (let vertex = 0; vertex < vertexCount; vertex++) if (!usedVertices[vertex]) unusedVertices.push(vertex);

  const components = new Map();
  for (let face = 0; face < triangleCount; face++) {
    const root = union.find(indices[face * 3]);
    if (!components.has(root)) components.set(root, { rootVertex: root, faceCount: 0, vertexSet: new Set(), area: 0 });
    const component = components.get(root);
    component.faceCount++;
    for (let k = 0; k < 3; k++) component.vertexSet.add(indices[face * 3 + k]);
    const a = pointAt(positions, indices[face * 3]);
    const b = pointAt(positions, indices[face * 3 + 1]);
    const c = pointAt(positions, indices[face * 3 + 2]);
    component.area += Math.hypot(...cross(b.map((v, i) => v - a[i]), c.map((v, i) => v - a[i]))) * 0.5;
  }
  const componentList = [...components.values()].map((component, index) => ({
    id: "component-" + String(index + 1).padStart(4, "0"),
    vertexCount: component.vertexSet.size,
    triangleCount: component.faceCount,
    surfaceArea: component.area,
    normalizedSurfaceArea: diagonal > 0 ? component.area / (diagonal * diagonal) : 0
  })).sort((a, b) => b.triangleCount - a.triangleCount || a.id.localeCompare(b.id));

  const regions = [
    ...boundaryRegions,
    ...nonManifoldEdges.map(edge => ({ ...edge, family: "non_manifold_edge", uncertainty: "medium" })),
    ...windingConflicts.map(edge => ({ ...edge, family: "winding_conflict", uncertainty: "medium" })),
    ...degenerateFaces.map(face => ({ ...face, id: "degenerate_face-" + face.faceIndex, family: "degenerate_face", uncertainty: "low" })),
    ...duplicateGroups.map(group => ({ ...group, id: "duplicate_face_group-" + group.faceIds[0], family: "duplicate_face", uncertainty: "low" })),
    ...unusedVertices.map(vertexId => ({ id: "unused_vertex-" + vertexId, family: "unused_vertex", vertexIds: [vertexId], uncertainty: "low" })),
    ...(componentList.length > 1 ? [{
      id: "disconnected-components",
      family: "disconnected_components",
      componentCount: componentList.length,
      components: componentList.map(component => component.id),
      uncertainty: "low"
    }] : [])
  ];

  return {
    schemaVersion: ANALYSIS_SCHEMA,
    deterministic: true,
    source: {
      vertexCount, triangleCount,
      bounds,
      surfaceArea: totalArea,
      normalizedSurfaceArea: diagonal > 0 ? totalArea / (diagonal * diagonal) : 0
    },
    statistics: {
      edgeCount: edges.length,
      boundaryEdgeCount: boundaryEdges.length,
      boundaryLoopCount: boundaryRegions.filter(region => region.family === "boundary_loop").length,
      openOrBranchingBoundaryCount: boundaryRegions.filter(region => region.family !== "boundary_loop").length,
      nonManifoldEdgeCount: nonManifoldEdges.length,
      windingConflictCount: windingConflicts.length,
      degenerateFaceCount: degenerateFaces.length,
      duplicateFaceGroupCount: duplicateGroups.length,
      duplicateFaceCount: duplicateGroups.reduce((sum, group) => sum + group.multiplicity - 1, 0),
      unusedVertexCount: unusedVertices.length,
      connectedComponentCount: componentList.length
    },
    components: componentList,
    regions
  };
}

export const MESH_PATTERN_ANALYSIS_SCHEMA = ANALYSIS_SCHEMA;
