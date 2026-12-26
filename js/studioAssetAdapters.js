/**
 * Adapters from existing 3D sources to the generic asset contract.
 * These adapters keep legacy generator and import formats independent.
 */
import { buildStudioMesh } from "./studioCore.js";
import { createGenericAsset, createGenericAssetFromMesh } from "./genericAssetCore.js";

export function createAssetFromStudioModel(modelData, options = {}) {
  const mesh = buildStudioMesh(modelData);
  return createGenericAsset({
    id: options.id,
    name: options.name || (modelData.mode === "lithophane" ? "Lithophane" : "Emboss"),
    source: { type: "generator", generatorId: modelData.mode },
    unit: "mm",
    meshes: [{
      id: "generated-mesh",
      name: options.name || "Generated mesh",
      positions: mesh.positions,
      indices: mesh.indices,
      metadata: { legacyMode: modelData.mode }
    }],
    metadata: {
      adapter: "studio-model-v1",
      generatorMode: modelData.mode,
      widthMm: modelData.widthMm,
      heightMm: modelData.heightMm
    }
  });
}

function normalizeVertexColors(colors) {
  if (colors == null) return null;
  const values = Array.from(colors, Number);
  const max = values.reduce((current, value) => Math.max(current, value), 0);
  // Import adapters commonly expose normalized float colors (0..1), while
  // Generic Asset v1 stores byte channels (0..255).
  return max <= 1 ? values.map(value => value * 255) : values;
}

function copyOptionalMeshAttributes(mesh) {
  return {
    normals: mesh.normals || null,
    uvs: mesh.uvs || null,
    vertexColors: normalizeVertexColors(mesh.vertexColors)
  };
}

export function createAssetFromImportedMesh(mesh, options = {}) {
  if (!mesh || !mesh.positions || !mesh.indices) {
    throw new TypeError("Import adapter: a positions/indices mesh is required.");
  }
  return createGenericAssetFromMesh({
    id: options.meshId || "imported-mesh",
    name: options.meshName || mesh.sourceName || "Imported mesh",
    positions: mesh.positions,
    indices: mesh.indices,
    ...copyOptionalMeshAttributes(mesh),
    materials: mesh.materials || [],
    triangleMaterials: mesh.triangleMaterials || null,
    metadata: {
      format: mesh.format || "unknown",
      sourceName: mesh.sourceName || "",
      partial: mesh.partial === true,
      importWarnings: Array.isArray(mesh.importWarnings) ? [...mesh.importWarnings] : [],
      textures: Array.isArray(mesh.textures) ? mesh.textures.map(texture => ({ ...texture })) : []
    }
  }, {
    id: options.id,
    name: options.name || mesh.sourceName || "Imported 3D asset",
    source: { type: "import", format: mesh.format || "unknown", sourceName: mesh.sourceName || "" },
    unit: "mm",
    metadata: { adapter: "imported-mesh-v1", originalUnit: mesh.unit || "unknown", partial: mesh.partial === true }
  });
}

/**
 * Adapter for standalone Three.js generators (for example the keychain studio).
 * World-space coordinates are baked into the resulting asset so no Three.js
 * runtime objects leak into the generic contract.
 */
export function createAssetFromThreeObject(root, options = {}) {
  if (!root || typeof root.traverse !== "function") {
    throw new TypeError("Three.js adapter: an Object3D root is required.");
  }
  root.updateMatrixWorld?.(true);
  const meshes = [];
  root.traverse(object => {
    if (!object?.isMesh || !object.geometry?.getAttribute) return;
    const geometry = object.geometry;
    const position = geometry.getAttribute("position");
    if (!position || position.count < 3) return;
    const matrix = object.matrixWorld?.elements;
    const positions = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      if (matrix?.length === 16) {
        positions[i * 3] = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
        positions[i * 3 + 1] = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
        positions[i * 3 + 2] = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14];
      } else {
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
      }
    }
    const sourceIndex = geometry.getIndex?.();
    const indices = sourceIndex
      ? Uint32Array.from(sourceIndex.array)
      : Uint32Array.from({ length: position.count }, (_, index) => index);
    if (!indices.length || indices.length % 3 !== 0) {
      throw new Error("Three.js adapter: mesh index count must contain complete triangles.");
    }
    const material = Array.isArray(object.material) ? object.material[0] : object.material;
    const color = material?.color?.getHexString?.();
    const materials = color ? [{ name: material.name || "Material", color: "#" + color }] : [];
    meshes.push({
      id: object.name || `three-mesh-${meshes.length + 1}`,
      name: object.name || `Three.js mesh ${meshes.length + 1}`,
      positions,
      indices,
      materials,
      triangleMaterials: materials.length ? new Uint32Array(indices.length / 3) : null,
      metadata: { source: "three-object3d" }
    });
  });
  if (!meshes.length) throw new Error("Three.js adapter: the object contains no exportable mesh.");
  return createGenericAsset({
    id: options.id,
    name: options.name || root.name || "Three.js generated asset",
    source: { type: "generator", generatorId: options.generatorId || "threejs" },
    unit: "mm",
    meshes,
    metadata: { adapter: "three-object3d-v1" }
  });
}
