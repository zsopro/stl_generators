/**
 * Generic, format-independent 3D asset contract.
 *
 * Coordinates are expressed in millimeters. Generator-specific source data stays
 * outside this contract; adapters convert it into one or more indexed meshes.
 */

export const GENERIC_ASSET_SCHEMA_VERSION = 1;
export const GENERIC_ASSET_UNITS = Object.freeze(["mm"]);

function isArrayLike(value) {
  return Array.isArray(value) || ArrayBuffer.isView(value);
}

function finiteArray(value, label, expectedLength = null) {
  if (!isArrayLike(value) || (expectedLength !== null && value.length !== expectedLength)) {
    throw new TypeError(`Generic Asset: ${label} has an invalid buffer length.`);
  }
  for (let i = 0; i < value.length; i++) {
    if (!Number.isFinite(Number(value[i]))) {
      throw new TypeError(`Generic Asset: ${label} contains a non-finite value at ${i}.`);
    }
  }
}

export function calculateAssetBounds(positions) {
  finiteArray(positions, "positions");
  if (positions.length < 9 || positions.length % 3 !== 0) {
    throw new TypeError("Generic Asset: positions must contain at least three XYZ vertices.");
  }
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const value = Number(positions[i + axis]);
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
  }
  return { min, max, size: max.map((value, axis) => value - min[axis]) };
}

function normalizeMesh(mesh, meshIndex) {
  if (!mesh || typeof mesh !== "object") {
    throw new TypeError(`Generic Asset: mesh ${meshIndex} is required.`);
  }
  finiteArray(mesh.positions, `meshes[${meshIndex}].positions`);
  if (mesh.positions.length < 9 || mesh.positions.length % 3 !== 0) {
    throw new TypeError(`Generic Asset: mesh ${meshIndex} must contain at least three XYZ vertices.`);
  }
  if (!isArrayLike(mesh.indices) || mesh.indices.length < 3 || mesh.indices.length % 3 !== 0) {
    throw new TypeError(`Generic Asset: mesh ${meshIndex} indices must contain complete triangles.`);
  }

  const vertexCount = mesh.positions.length / 3;
  const triangleCount = mesh.indices.length / 3;
  for (let i = 0; i < mesh.indices.length; i++) {
    const index = Number(mesh.indices[i]);
    if (!Number.isInteger(index) || index < 0 || index >= vertexCount) {
      throw new RangeError(`Generic Asset: mesh ${meshIndex} has an invalid index at ${i}.`);
    }
  }

  if (mesh.normals != null) {
    finiteArray(mesh.normals, `meshes[${meshIndex}].normals`, vertexCount * 3);
  }
  if (mesh.uvs != null) {
    finiteArray(mesh.uvs, `meshes[${meshIndex}].uvs`, vertexCount * 2);
  }
  if (mesh.vertexColors != null) {
    if (!isArrayLike(mesh.vertexColors) || ![vertexCount * 3, vertexCount * 4].includes(mesh.vertexColors.length)) {
      throw new TypeError(`Generic Asset: meshes[${meshIndex}].vertexColors must contain RGB or RGBA values per vertex.`);
    }
    finiteArray(mesh.vertexColors, `meshes[${meshIndex}].vertexColors`);
    for (const value of mesh.vertexColors) {
      if (Number(value) < 0 || Number(value) > 255) throw new RangeError(`Generic Asset: meshes[${meshIndex}].vertexColors values must be between 0 and 255.`);
    }
  }

  const materials = Array.isArray(mesh.materials) ? mesh.materials.map((material, i) => {
    if (!material || typeof material !== "object") {
      throw new TypeError(`Generic Asset: mesh ${meshIndex} material ${i} is invalid.`);
    }
    return { ...material };
  }) : [];

  let triangleMaterials = null;
  if (mesh.triangleMaterials != null) {
    if (!isArrayLike(mesh.triangleMaterials) || mesh.triangleMaterials.length !== triangleCount) {
      throw new TypeError(`Generic Asset: mesh ${meshIndex} triangleMaterials must contain one entry per triangle.`);
    }
    triangleMaterials = Uint32Array.from(mesh.triangleMaterials, (value, i) => {
      const index = Number(value);
      if (!Number.isInteger(index) || index < 0 || index >= materials.length) {
        throw new RangeError(`Generic Asset: mesh ${meshIndex} has an invalid material reference at triangle ${i}.`);
      }
      return index;
    });
  }

  const transform = mesh.transform == null ? null : Array.from(mesh.transform, Number);
  if (transform && (transform.length !== 16 || !transform.every(Number.isFinite))) {
    throw new TypeError(`Generic Asset: mesh ${meshIndex} transform must be a finite 4x4 matrix.`);
  }

  const positions = Float32Array.from(mesh.positions);
  const indices = Uint32Array.from(mesh.indices);
  const normals = mesh.normals == null ? null : Float32Array.from(mesh.normals);
  const uvs = mesh.uvs == null ? null : Float32Array.from(mesh.uvs);
  const uv2 = mesh.uv2 == null ? null : Float32Array.from(mesh.uv2);
  const vertexColors = mesh.vertexColors == null ? null : Uint8Array.from(mesh.vertexColors, value => Math.round(Number(value)));

  return {
    id: String(mesh.id || `mesh-${meshIndex + 1}`),
    name: String(mesh.name || `Mesh ${meshIndex + 1}`),
    positions,
    indices,
    normals,
    uvs,
    uv2,
    vertexColors,
    materials,
    triangleMaterials,
    transform,
    vertexCount,
    triangleCount,
    bounds: calculateAssetBounds(positions),
    metadata: mesh.metadata && typeof mesh.metadata === "object" ? { ...mesh.metadata } : {}
  };
}

export function validateGenericAsset(asset) {
  if (!asset || typeof asset !== "object") throw new TypeError("Generic Asset: asset is required.");
  if (asset.schemaVersion !== GENERIC_ASSET_SCHEMA_VERSION) {
    throw new Error(`Generic Asset: unsupported schema version ${asset.schemaVersion}.`);
  }
  if (!asset.id || typeof asset.id !== "string") throw new Error("Generic Asset: a stable asset id is required.");
  if (!GENERIC_ASSET_UNITS.includes(asset.unit)) throw new Error("Generic Asset: coordinates must use millimeters.");
  if (!Array.isArray(asset.meshes) || asset.meshes.length === 0) {
    throw new Error("Generic Asset: at least one mesh is required.");
  }
  asset.meshes.forEach((mesh, index) => {
    if (!mesh || !isArrayLike(mesh.positions) || !isArrayLike(mesh.indices)) {
      throw new TypeError(`Generic Asset: mesh ${index} is incomplete.`);
    }
    finiteArray(mesh.positions, `meshes[${index}].positions`);
    if (mesh.positions.length < 9 || mesh.positions.length % 3 !== 0) {
      throw new TypeError(`Generic Asset: mesh ${index} has an invalid position buffer.`);
    }
    const vertexCount = mesh.positions.length / 3;
    if (mesh.indices.length < 3 || mesh.indices.length % 3 !== 0) {
      throw new TypeError(`Generic Asset: mesh ${index} has an invalid triangle buffer.`);
    }
    for (let i = 0; i < mesh.indices.length; i++) {
      const value = Number(mesh.indices[i]);
      if (!Number.isInteger(value) || value < 0 || value >= vertexCount) {
        throw new RangeError(`Generic Asset: mesh ${index} has an invalid index at ${i}.`);
      }
    }
    if (mesh.normals != null) finiteArray(mesh.normals, `meshes[${index}].normals`, vertexCount * 3);
    if (mesh.uvs != null) finiteArray(mesh.uvs, `meshes[${index}].uvs`, vertexCount * 2);
    if (mesh.uv2 != null) finiteArray(mesh.uv2, `meshes[${index}].uv2`, vertexCount * 2);
    if (mesh.vertexColors != null) {
      if (!isArrayLike(mesh.vertexColors) || ![vertexCount * 3, vertexCount * 4].includes(mesh.vertexColors.length)) {
        throw new TypeError(`Generic Asset: mesh ${index} has an invalid vertex color buffer.`);
      }
      finiteArray(mesh.vertexColors, `meshes[${index}].vertexColors`);
      for (const value of mesh.vertexColors) {
        if (Number(value) < 0 || Number(value) > 255) throw new RangeError(`Generic Asset: mesh ${index} has a vertex color outside 0..255.`);
      }
    }
    if (mesh.triangleMaterials != null) {
      if (!isArrayLike(mesh.triangleMaterials) || mesh.triangleMaterials.length !== mesh.indices.length / 3) {
        throw new TypeError(`Generic Asset: mesh ${index} has an invalid triangle material buffer.`);
      }
      for (const materialIndex of mesh.triangleMaterials) {
        if (!Number.isInteger(Number(materialIndex)) || materialIndex < 0 || materialIndex >= (mesh.materials || []).length) {
          throw new RangeError(`Generic Asset: mesh ${index} references a missing material.`);
        }
      }
    }
    if (mesh.transform != null && (mesh.transform.length !== 16 || !Array.from(mesh.transform).every(Number.isFinite))) {
      throw new TypeError(`Generic Asset: mesh ${index} has an invalid transform.`);
    }
  });
  return {
    valid: true,
    schemaVersion: asset.schemaVersion,
    meshCount: asset.meshes.length,
    vertexCount: asset.meshes.reduce((sum, mesh) => sum + mesh.positions.length / 3, 0),
    triangleCount: asset.meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0)
  };
}

export function createGenericAsset({
  id,
  name = "Untitled 3D asset",
  source = { type: "generated" },
  unit = "mm",
  meshes,
  metadata = {}
} = {}) {
  if (!Array.isArray(meshes) || meshes.length === 0) {
    throw new Error("Generic Asset: at least one mesh is required.");
  }
  const asset = {
    schemaVersion: GENERIC_ASSET_SCHEMA_VERSION,
    id: String(id || `asset-${Date.now().toString(36)}`),
    name: String(name),
    source: source && typeof source === "object" ? { ...source } : { type: "unknown" },
    unit,
    meshes: meshes.map(normalizeMesh),
    metadata: metadata && typeof metadata === "object" ? { ...metadata } : {}
  };
  validateGenericAsset(asset);
  return asset;
}

export function createGenericAssetFromMesh(mesh, options = {}) {
  return createGenericAsset({ ...options, meshes: [mesh] });
}
