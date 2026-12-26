/**
 * Conservative, attribute-preserving mesh cleanup for Generic Assets.
 *
 * This is a topology cleanup pass, not a polygon decimator: it never changes
 * the shape by collapsing edges and never merges vertices with different
 * normals, UVs, colors, or material semantics.
 */
import { createGenericAsset, validateGenericAsset } from "./genericAssetCore.js";

const asArray = value => value == null ? null : Array.from(value);
const point = (positions, index) => [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]];
const crossLength = (a, b, c) => {
  const ab = [b[0]-a[0], b[1]-a[1], b[2]-a[2]];
  const ac = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
  return Math.hypot(ab[1]*ac[2]-ab[2]*ac[1], ab[2]*ac[0]-ab[0]*ac[2], ab[0]*ac[1]-ab[1]*ac[0]);
};
const quantize = (value, tolerance) => tolerance > 0 ? Math.round(value / tolerance) : value;
function attributeKey(mesh, vertex, tolerance) {
  const p = point(mesh.positions, vertex).map(v => quantize(v, tolerance));
  const parts = [p.join(",")];
  for (const [field, width] of [["normals",3],["uvs",2],["vertexColors",mesh.vertexColors?.length/(mesh.positions.length/3) || 0]]) {
    if (!mesh[field]) { parts.push("-"); continue; }
    const values = mesh[field].slice(vertex * width, vertex * width + width);
    parts.push(values.join(","));
  }
  return parts.join("|");
}
function faceKey(a,b,c,material) {
  const rotations = [[a,b,c],[b,c,a],[c,a,b]].map(face=>face.join(","));
  rotations.sort();
  return rotations[0]+"|"+(material == null ? "" : material);
}

/**
 * Remove exact/near duplicate vertices (only when all retained attributes match),
 * degenerate triangles, duplicate faces with identical material, and unused vertices.
 * Returns a new Generic Asset and a deterministic count report; input is never mutated.
 */
export function optimizeGenericAsset(asset, {
  weldVertices = true,
  weldToleranceMm = 1e-5,
  removeDegenerateFaces = true,
  removeDuplicateFaces = true,
  minimumDoubleAreaMm2 = 0,
  assetId = null
} = {}) {
  validateGenericAsset(asset);
  if (!Number.isFinite(weldToleranceMm) || weldToleranceMm < 0) throw new RangeError("A csúcsösszevonási tűrés nemnegatív, véges érték legyen.");
  if (!Number.isFinite(minimumDoubleAreaMm2) || minimumDoubleAreaMm2 < 0) throw new RangeError("A minimális kétszeres háromszögterület nemnegatív, véges érték legyen.");

  const report = { meshCount: asset.meshes.length, beforeVertices: 0, afterVertices: 0, beforeTriangles: 0, afterTriangles: 0, weldedVertices: 0, removedDegenerateFaces: 0, removedDuplicateFaces: 0, removedUnusedVertices: 0 };
  const meshes = asset.meshes.map((mesh, meshIndex) => {
    const sourcePositions = asArray(mesh.positions), sourceIndices = asArray(mesh.indices);
    const vertexCount = sourcePositions.length / 3, triangleCount = sourceIndices.length / 3;
    report.beforeVertices += vertexCount; report.beforeTriangles += triangleCount;
    const remap = new Uint32Array(vertexCount), keptPositions = [], keptNormals = mesh.normals ? [] : null, keptUvs = mesh.uvs ? [] : null, keptColors = mesh.vertexColors ? [] : null;
    const vertexMap = new Map();
    for (let vertex = 0; vertex < vertexCount; vertex++) {
      const key = weldVertices ? attributeKey(mesh, vertex, weldToleranceMm) : String(vertex);
      let target = vertexMap.get(key);
      if (target == null) {
        target = keptPositions.length / 3; vertexMap.set(key, target);
        keptPositions.push(...sourcePositions.slice(vertex*3,vertex*3+3));
        if (keptNormals) keptNormals.push(...mesh.normals.slice(vertex*3,vertex*3+3));
        if (keptUvs) keptUvs.push(...mesh.uvs.slice(vertex*2,vertex*2+2));
        if (keptColors) { const width = mesh.vertexColors.length / vertexCount; keptColors.push(...mesh.vertexColors.slice(vertex*width,vertex*width+width)); }
      } else report.weldedVertices++;
      remap[vertex] = target;
    }

    const outIndices = [], outTriangleMaterials = mesh.triangleMaterials ? [] : null, seenFaces = new Set();
    for (let face = 0; face < triangleCount; face++) {
      const old = [sourceIndices[face*3],sourceIndices[face*3+1],sourceIndices[face*3+2]];
      const tri = old.map(index => remap[index]);
      const material = mesh.triangleMaterials?.[face] ?? null;
      const repeated = new Set(tri).size !== 3;
      const area2 = repeated ? 0 : crossLength(point(keptPositions,tri[0]),point(keptPositions,tri[1]),point(keptPositions,tri[2]));
      if (removeDegenerateFaces && (repeated || !Number.isFinite(area2) || area2 <= minimumDoubleAreaMm2)) { report.removedDegenerateFaces++; continue; }
      const key = faceKey(...tri,material);
      if (removeDuplicateFaces && seenFaces.has(key)) { report.removedDuplicateFaces++; continue; }
      seenFaces.add(key); outIndices.push(...tri);
      if (outTriangleMaterials) outTriangleMaterials.push(material);
    }

    // Drop vertices no longer referenced by any retained face.
    const used = new Set(outIndices), compactMap = new Map(), compactPositions = [], compactNormals = keptNormals ? [] : null, compactUvs = keptUvs ? [] : null, compactColors = keptColors ? [] : null;
    const colorWidth = keptColors ? keptColors.length / (keptPositions.length / 3) : 0;
    for (const oldIndex of used) {
      const next = compactPositions.length / 3; compactMap.set(oldIndex,next);
      compactPositions.push(...keptPositions.slice(oldIndex*3,oldIndex*3+3));
      if (compactNormals) compactNormals.push(...keptNormals.slice(oldIndex*3,oldIndex*3+3));
      if (compactUvs) compactUvs.push(...keptUvs.slice(oldIndex*2,oldIndex*2+2));
      if (compactColors) compactColors.push(...keptColors.slice(oldIndex*colorWidth,oldIndex*colorWidth+colorWidth));
    }
    const compactIndices = outIndices.map(index=>compactMap.get(index));
    report.removedUnusedVertices += keptPositions.length/3 - compactPositions.length/3;
    report.afterVertices += compactPositions.length/3; report.afterTriangles += compactIndices.length/3;
    return {
      id: mesh.id, name: mesh.name, positions: compactPositions, indices: compactIndices,
      normals: compactNormals, uvs: compactUvs, vertexColors: compactColors,
      materials: mesh.materials, triangleMaterials: outTriangleMaterials,
      transform: mesh.transform, metadata: { ...(mesh.metadata||{}), optimizedBy: "conservative-mesh-cleanup-v1", sourceMeshIndex: meshIndex }
    };
  });

  const nonEmptyMeshes = meshes.filter(mesh => mesh.indices.length >= 3);
  if (!nonEmptyMeshes.length) throw new Error("Az optimalizálás minden háromszöget eltávolítana; az eredeti modell változatlan maradt.");
  const result = createGenericAsset({
    id: assetId || `${asset.id}-optimized`,
    name: `${asset.name || "3D modell"} – optimalizált`,
    source: { ...(asset.source||{}), type: "optimized", sourceAssetId: asset.id },
    unit: asset.unit,
    meshes: nonEmptyMeshes,
    metadata: { ...(asset.metadata||{}), optimizationReport: report }
  });
  return Object.freeze({ asset: result, report: Object.freeze({ ...report }), changed: report.weldedVertices + report.removedDegenerateFaces + report.removedDuplicateFaces + report.removedUnusedVertices > 0 });
}
