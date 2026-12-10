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

export function createAssetFromImportedMesh(mesh, options = {}) {
  if (!mesh || !mesh.positions || !mesh.indices) {
    throw new TypeError("Import adapter: a positions/indices mesh is required.");
  }
  return createGenericAssetFromMesh({
    id: options.meshId || "imported-mesh",
    name: options.meshName || mesh.sourceName || "Imported mesh",
    positions: mesh.positions,
    indices: mesh.indices,
    materials: mesh.materials || [],
    triangleMaterials: mesh.triangleMaterials || null,
    metadata: {
      format: mesh.format || "unknown",
      sourceName: mesh.sourceName || "",
      partial: mesh.partial === true
    }
  }, {
    id: options.id,
    name: options.name || mesh.sourceName || "Imported 3D asset",
    source: { type: "import", format: mesh.format || "unknown", sourceName: mesh.sourceName || "" },
    unit: "mm",
    metadata: { adapter: "imported-mesh-v1", originalUnit: mesh.unit || "unknown", partial: mesh.partial === true }
  });
}
