/**
 * Shared boundary-edge lookup for indexed triangle meshes.
 * Each result keeps the direction used by its only owning face, together with
 * the face index and the corner (0–2) where the edge starts.
 */
export function collectBoundaryEdges(indices) {
  let maxIndex = 0;
  for (let i = 0; i < indices.length; i++) if (indices[i] > maxIndex) maxIndex = indices[i];
  const stride = maxIndex + 1, edges = new Map();
  for (let i = 0; i + 2 < indices.length; i += 3) for (let corner = 0; corner < 3; corner++) {
    const a = indices[i + corner], b = indices[i + (corner + 1) % 3];
    const key = a < b ? a * stride + b : b * stride + a;
    const offset = i + corner, previous = edges.get(key);
    // -1 marks edges used more than once.
    edges.set(key, previous === undefined ? offset : -1);
  }
  const boundary = [];
  for (const offset of edges.values()) {
    if (offset < 0) continue;
    const corner = offset % 3, face = (offset - corner) / 3;
    boundary.push({ a: indices[offset], b: indices[face * 3 + (corner + 1) % 3], face, corner });
  }
  return boundary;
}
