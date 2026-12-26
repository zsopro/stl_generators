/** Deterministic primitive mesh builders. Coordinates and dimensions are millimeters; Z is up. */
function mesh(positions, indices) {
  if (!positions.length || !indices.length || indices.length % 3) throw new Error("Primitive Geometry: empty or incomplete mesh.");
  if (positions.some(value => !Number.isFinite(value))) throw new Error("Primitive Geometry: non-finite coordinate.");
  const vertexCount = positions.length / 3;
  if (indices.some(index => !Number.isInteger(index) || index < 0 || index >= vertexCount)) throw new Error("Primitive Geometry: invalid vertex index.");
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices), vertexCount, triangleCount: indices.length / 3 };
}
function addQuad(indices, a, b, c, d) { indices.push(a, b, c, a, c, d); }

export function buildBoxGeometry({ widthMm = 20, depthMm = 20, heightMm = 20 } = {}) {
  for (const [key, value] of Object.entries({ widthMm, depthMm, heightMm })) {
    if (!Number.isFinite(value) || value <= 0) throw new RangeError(`Box ${key} must be positive.`);
  }
  const x = widthMm / 2, y = depthMm / 2, z = heightMm / 2;
  const faces = [
    [[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]],
    [[-x,y,-z],[x,y,-z],[x,-y,-z],[-x,-y,-z]],
    [[-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z]],
    [[x,y,-z],[-x,y,-z],[-x,y,z],[x,y,z]],
    [[-x,y,-z],[-x,-y,-z],[-x,-y,z],[-x,y,z]],
    [[x,-y,-z],[x,y,-z],[x,y,z],[x,-y,z]]
  ];
  const positions = [], indices = [];
  for (const face of faces) {
    const start = positions.length / 3;
    face.forEach(point => positions.push(...point));
    addQuad(indices, start, start + 1, start + 2, start + 3);
  }
  return mesh(positions, indices);
}

export function buildCylinderGeometry({ radiusTopMm = 10, radiusBottomMm = 10, heightMm = 20, radialSegments = 32 } = {}) {
  if (![radiusTopMm, radiusBottomMm, heightMm].every(Number.isFinite) || radiusTopMm < 0 || radiusBottomMm <= 0 || heightMm <= 0) {
    throw new RangeError("Cylinder radii and height are invalid.");
  }
  if (!Number.isInteger(radialSegments) || radialSegments < 3 || radialSegments > 256) throw new RangeError("Cylinder radialSegments must be 3..256.");
  const positions = [], indices = [], half = heightMm / 2;
  for (let i = 0; i < radialSegments; i++) {
    const angle = (i / radialSegments) * Math.PI * 2;
    const c = Math.cos(angle), s = Math.sin(angle);
    positions.push(radiusBottomMm * c, radiusBottomMm * s, -half, radiusTopMm * c, radiusTopMm * s, half);
  }
  for (let i = 0; i < radialSegments; i++) {
    const next = (i + 1) % radialSegments, b = i * 2, t = b + 1, nb = next * 2, nt = nb + 1;
    indices.push(b, nb, nt, b, nt, t);
  }
  const bottomCenter = positions.length / 3; positions.push(0, 0, -half);
  const topCenter = positions.length / 3; positions.push(0, 0, half);
  for (let i = 0; i < radialSegments; i++) {
    const next = (i + 1) % radialSegments;
    indices.push(bottomCenter, next * 2, i * 2);
    indices.push(topCenter, i * 2 + 1, next * 2 + 1);
  }
  return mesh(positions, indices);
}
export function buildSphereGeometry({ radiusMm = 10, widthSegments = 32, heightSegments = 16 } = {}) {
  if (!Number.isFinite(radiusMm) || radiusMm <= 0) throw new RangeError("Sphere radiusMm must be positive.");
  if (!Number.isInteger(widthSegments) || widthSegments < 3 || widthSegments > 256 ||
      !Number.isInteger(heightSegments) || heightSegments < 2 || heightSegments > 256) throw new RangeError("Sphere segment counts are invalid.");
  const positions = [], indices = [];
  for (let y = 0; y <= heightSegments; y++) {
    const v = y / heightSegments, phi = v * Math.PI;
    for (let x = 0; x <= widthSegments; x++) {
      const u = x / widthSegments, theta = u * Math.PI * 2;
      positions.push(-radiusMm * Math.cos(theta) * Math.sin(phi), radiusMm * Math.cos(phi), radiusMm * Math.sin(theta) * Math.sin(phi));
    }
  }
  for (let y = 0; y < heightSegments; y++) for (let x = 0; x < widthSegments; x++) {
    const a = y * (widthSegments + 1) + x, b = a + widthSegments + 1;
    if (y !== 0) indices.push(a, b, a + 1);
    if (y !== heightSegments - 1) indices.push(b, b + 1, a + 1);
  }
  return mesh(positions, indices);
}
export function buildConeGeometry({ radiusMm = 10, heightMm = 20, radialSegments = 32 } = {}) {
  if (!Number.isFinite(radiusMm) || radiusMm <= 0 || !Number.isFinite(heightMm) || heightMm <= 0) throw new RangeError("Cone radius and height must be positive.");
  if (!Number.isInteger(radialSegments) || radialSegments < 3 || radialSegments > 256) throw new RangeError("Cone radialSegments must be 3..256.");
  const positions=[],indices=[],half=heightMm/2;
  for(let i=0;i<radialSegments;i++){
    const angle=i/radialSegments*Math.PI*2;
    positions.push(radiusMm*Math.cos(angle),radiusMm*Math.sin(angle),-half);
  }
  const tip=positions.length/3;positions.push(0,0,half);
  const center=positions.length/3;positions.push(0,0,-half);
  for(let i=0;i<radialSegments;i++){
    const next=(i+1)%radialSegments;
    indices.push(i,next,tip);
    indices.push(center,next,i);
  }
  return mesh(positions,indices);
}
export function buildMeshGeometry({ positions = [], indices = [] } = {}) {
  if ((!Array.isArray(positions) && !ArrayBuffer.isView(positions)) || (!Array.isArray(indices) && !ArrayBuffer.isView(indices))) throw new TypeError("Mesh buffers must be arrays.");
  return mesh(Array.from(positions), Array.from(indices));
}
export function buildPrimitiveGeometry(type, parameters = {}) {
  if (type === "mesh") return buildMeshGeometry(parameters);
  if (type === "box") return buildBoxGeometry(parameters);
  if (type === "cylinder") return buildCylinderGeometry(parameters);
  if (type === "sphere") return buildSphereGeometry(parameters);
  if (type === "cone") return buildConeGeometry(parameters);
  throw new TypeError(`Primitive Geometry: unsupported primitive type ${type}.`);
}
