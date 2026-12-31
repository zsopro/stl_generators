/** Batch 3D conversion orchestration. Imports through shared mesh adapters and exports through Export Manager. */
import { importAny3DModel } from "../meshImportAdapters.js";
import { createAssetFromImportedMesh } from "../genericAssetAdapters.js";
import { planExport, registerThreeGltfExporters } from "../exportManager.js";
import { exportVerifiedAsset } from "../exportReadback.js";
import { getMeshFormatInfo } from "./formatRegistry.js";

const TARGET_PRESERVATION = Object.freeze({
  stl: ["geometry"],
  "3mf": ["geometry", "materials", "colors", "assembly"],
  obj: ["geometry", "normals", "uv", "materials"],
  ply: ["geometry", "normals", "vertex-color"],
  gltf: ["geometry", "normals", "uv", "materials", "scene"],
  glb: ["geometry", "normals", "uv", "materials", "scene"]
});

function normalizeFormat(format) {
  return String(format || "").trim().toLowerCase().replace(/^\./, "");
}
function baseName(name) {
  const value = String(name || "model");
  const dot = value.lastIndexOf(".");
  return (dot > 0 ? value.slice(0, dot) : value).replace(/[^a-zA-Z0-9._-]+/g, "_") || "model";
}
function sourceFeatures(asset) {
  const meshes = asset.meshes || [];
  return {
    normals: meshes.some(mesh => !!mesh.normals),
    uv: meshes.some(mesh => !!mesh.uvs),
    materials: meshes.some(mesh => !!mesh.materials?.length),
    colors: meshes.some(mesh => !!(mesh.vertexColors || mesh.triangleMaterials)),
    assembly: meshes.some(mesh => (mesh.metadata?.assemblyParts?.length || 0) > 1) || meshes.length > 1,
    scene: meshes.some(mesh => (mesh.metadata?.assemblyParts?.length || 0) > 1) || meshes.length > 1,
    textures: meshes.some(mesh => !!mesh.metadata?.textures?.length)
  };
}
function lossReport(asset, target, exportPlan) {
  const features = sourceFeatures(asset);
  const capabilities = new Set(TARGET_PRESERVATION[target] || ["geometry"]);
  const losses = [];
  for (const [key, label] of [
    ["normals", "Normáladatok"], ["uv", "UV-koordináták"],
    ["materials", "Anyagdefiníciók"], ["colors", "Szín-hozzárendelések"],
    ["assembly", "Többalkatrészes szerkezet"], ["textures", "Textúraképek"],
    ["scene", "Jelenethierarchia"]
  ]) {
    if (features[key] && !capabilities.has(key)) {
      losses.push({ attribute: key, severity: "loss", message: label + " nem garantált a célformátumban." });
    }
  }
  for (const warning of exportPlan.warnings || []) {
    losses.push({ attribute: "capability", severity: "warning", message: warning });
  }
  return { complete: losses.length === 0, losses, sourceFeatures: features, targetCapabilities: [...capabilities] };
}

export function planBatchConversion(files, targetFormat) {
  if (!Array.isArray(files) || !files.length) throw new TypeError("Legalább egy forrásfájl szükséges.");
  const target = normalizeFormat(targetFormat);
  const info = getMeshFormatInfo(target);
  let available = !!info && !!info.writeAdapter && info.writeStatus !== "planned";
  let reason = null;
  if (!info) reason = "unknown-format";
  else if (info.family === "cad") reason = "native-cad-kernel-required";
  else if (!available) reason = "adapter-unavailable";
  return {
    available, reason, targetFormat: target,
    warnings: info?.limitations || [],
    items: files.map(file => ({ name: file?.name || "model", size: file?.size ?? null, targetFormat: target }))
  };
}

/** Each file is isolated: one failure never discards successful conversions. */
export async function convertFilesBatch(files, targetFormat, {
  signal, onProgress, onItem, exportOptions = {}, unitOverride = null, gltfDependencies = null
} = {}) {
  const plan = planBatchConversion(files, targetFormat);
  if (!plan.available) {
    const error = new Error(plan.reason === "native-cad-kernel-required"
      ? "Natív CAD exporthoz B-rep CAD kernel szükséges."
      : "A célformátumhoz nincs aktív exportadapter: " + plan.targetFormat);
    error.code = plan.reason;
    throw error;
  }
  const target = plan.targetFormat;
  const results = [];
  const total = files.length;
  if (gltfDependencies && (target === "gltf" || target === "glb")) {
    registerThreeGltfExporters(gltfDependencies, { replace: true });
  }
  for (let index = 0; index < total; index++) {
    if (signal?.aborted) throw new DOMException("A kötegelt konvertálás megszakítva.", "AbortError");
    const file = files[index];
    const item = { index, name: file?.name || "model", status: "processing", progress: 0 };
    try {
      const imported = await importAny3DModel(file);
      const asset = createAssetFromImportedMesh(imported.mesh, { unitOverride });
      const exportPlan = planExport(asset, target);
      if (!exportPlan.available) {
        const error = new Error("A célformátumhoz nincs aktív exportadapter: " + target);
        error.code = "adapter-unavailable";
        throw error;
      }
      const report = lossReport(asset, target, exportPlan);
      if (signal?.aborted) throw new DOMException("A kötegelt konvertálás megszakítva.", "AbortError");
      const exported = await exportVerifiedAsset(asset, target, exportOptions);
      item.status = "success";
      item.blob = exported.blob || null;
      item.url = exported.url || null;
      item.filename = baseName(file.name) + "." + target;
      item.lossReport = report;
      item.readback = exported.readback;
      item.warnings = [...(imported.warnings || []), ...(exported.warnings || [])];
      item.assetSummary = {
        meshCount: asset.meshes.length,
        vertexCount: asset.meshes.reduce((sum, mesh) => sum + mesh.vertexCount, 0),
        triangleCount: asset.meshes.reduce((sum, mesh) => sum + mesh.triangleCount, 0)
      };
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      item.status = "failed";
      item.error = error instanceof Error ? error.message : String(error);
    }
    results.push(item);
    const publicItem = Object.freeze({ ...item, blob: undefined });
    onItem?.(publicItem);
    onProgress?.({ completed: index + 1, total, ratio: (index + 1) / total, item: publicItem });
  }
  return { targetFormat: target, total, successful: results.filter(item => item.status === "success").length,
    failed: results.filter(item => item.status === "failed").length, results };
}
