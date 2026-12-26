/**
 * Adapters from generator Studio sources to the generic asset contract.
 * Import/Three.js mesh adapters live in genericAssetAdapters.js so import
 * workflows do not acquire an unnecessary generator dependency.
 */
import { buildStudioMesh } from "./studioCore.js";
import { createGenericAsset } from "./genericAssetCore.js";

export { createAssetFromImportedMesh, createAssetFromThreeObject } from "./genericAssetAdapters.js";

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
