/**
 * Format-independent export registry and planning layer.
 *
 * Exporters receive a validated Generic Asset and return an export result.
 * This module deliberately does not pretend that planned formats are available:
 * a format becomes available only after a concrete adapter is registered.
 */
import { validateGenericAsset } from "./genericAssetCore.js";
import { exportGenericAssetToOBJ } from "./objExporter.js";
import { exportGenericAssetToPLY } from "./plyExporter.js";
import { exportGenericAssetToSTL } from "./stlGenericExporter.js";
import { exportGenericAssetTo3MF } from "./threeMFGenericExporter.js";
import { createThreeGltfExporters } from "./gltfExporter.js";

const FORMAT_DEFINITIONS = [
  { id: "stl", label: "STL", family: "mesh", extensions: ["stl"], capabilities: ["geometry"], status: "planned", limitations: ["No color, material, or scene hierarchy support."] },
  { id: "obj", label: "OBJ", family: "mesh", extensions: ["obj"], capabilities: ["geometry", "normals", "uv", "materials", "textures"], status: "planned", limitations: ["Keep the MTL and texture files next to the OBJ file."] },
  { id: "ply", label: "PLY", family: "mesh", extensions: ["ply"], capabilities: ["geometry", "normals", "vertex-color"], status: "planned", limitations: ["Texture maps and scene hierarchy are not represented."] },
  { id: "3mf", label: "3MF", family: "manufacturing", extensions: ["3mf"], capabilities: ["geometry", "units", "materials", "colors", "assembly"], status: "planned", limitations: [] },
  { id: "amf", label: "AMF", family: "manufacturing", extensions: ["amf"], capabilities: ["geometry", "units", "materials", "colors"], status: "planned", limitations: [] },
  { id: "gltf", label: "glTF", family: "scene", extensions: ["gltf"], capabilities: ["geometry", "normals", "uv", "uv2", "materials", "textures", "scene"], status: "planned", limitations: [] },
  { id: "glb", label: "GLB", family: "scene", extensions: ["glb"], capabilities: ["geometry", "normals", "uv", "uv2", "materials", "textures", "scene"], status: "planned", limitations: [] },
  { id: "fbx", label: "FBX", family: "scene", extensions: ["fbx"], capabilities: ["geometry", "normals", "uv", "materials", "textures", "scene"], status: "planned", limitations: ["Implementation may require an external or server-side conversion tool."] },
  { id: "usd", label: "USD", family: "scene", extensions: ["usd", "usda", "usdc"], capabilities: ["geometry", "materials", "scene"], status: "planned", limitations: [] },
  { id: "usdz", label: "USDZ", family: "scene", extensions: ["usdz"], capabilities: ["geometry", "materials", "textures", "scene"], status: "planned", limitations: ["Requires a valid packaged USDZ pipeline."] },
  { id: "blend", label: "Blender", family: "application", extensions: ["blend"], capabilities: ["geometry", "materials", "scene"], status: "planned", limitations: ["Native .blend creation requires Blender or a compatible conversion service."] },
  { id: "step", label: "STEP", family: "cad", extensions: ["step", "stp"], capabilities: ["geometry", "cad-brep"], status: "planned", limitations: ["A triangle mesh export is not a native parametric CAD model; B-rep conversion is a separate capability."] },
  { id: "iges", label: "IGES", family: "cad", extensions: ["iges", "igs"], capabilities: ["geometry", "cad-brep"], status: "planned", limitations: ["A triangle mesh export is not a native parametric CAD model; B-rep conversion is a separate capability."] },
  { id: "sldprt", label: "SOLIDWORKS Part", family: "cad", extensions: ["sldprt"], capabilities: ["geometry", "cad-native"], status: "planned", limitations: ["Native output requires a licensed SOLIDWORKS integration or compatible conversion service."] },
  { id: "sldasm", label: "SOLIDWORKS Assembly", family: "cad", extensions: ["sldasm"], capabilities: ["geometry", "assembly", "cad-native"], status: "planned", limitations: ["Native output requires a licensed SOLIDWORKS integration or compatible conversion service."] }
];

const definitions = new Map(FORMAT_DEFINITIONS.map(item => [item.id, Object.freeze({ ...item, capabilities: Object.freeze([...item.capabilities]), extensions: Object.freeze([...item.extensions]), limitations: Object.freeze([...item.limitations]) })]));
const exporters = new Map();
exporters.set("stl", ({ asset, options }) => exportGenericAssetToSTL(asset, options));
exporters.set("3mf", ({ asset, options }) => exportGenericAssetTo3MF(asset, options));
exporters.set("obj", ({ asset, options }) => exportGenericAssetToOBJ(asset, options));
exporters.set("ply", ({ asset, options }) => exportGenericAssetToPLY(asset, options));

function normalizeFormatId(id) {
  const value = String(id || "").trim().toLowerCase().replace(/^\./, "");
  if (!definitions.has(value)) throw new Error(`Export Manager: unknown format "${value}".`);
  return value;
}

export function listExportFormats({ family = null, availableOnly = false } = {}) {
  return [...definitions.values()]
    .filter(item => (!family || item.family === family) && (!availableOnly || exporters.has(item.id)))
    .map(item => ({ ...item, status: exporters.has(item.id) ? "available" : "planned" }));
}

export function getExportFormat(id) {
  const key = normalizeFormatId(id);
  const item = definitions.get(key);
  return { ...item, status: exporters.has(key) ? "available" : "planned" };
}

/**
 * Register a concrete format adapter. The adapter receives { asset, options }.
 * It must return at least a Blob or a URL, plus an optional filename/metadata.
 */
export function registerExporter(id, exporter, { replace = false } = {}) {
  const key = normalizeFormatId(id);
  if (typeof exporter !== "function") throw new TypeError("Export Manager: exporter must be a function.");
  if (exporters.has(key) && !replace) throw new Error(`Export Manager: exporter "${key}" is already registered.`);
  exporters.set(key, exporter);
  return getExportFormat(key);
}

export function unregisterExporter(id) {
  return exporters.delete(normalizeFormatId(id));
}

/** Register the dependency-injected Three.js glTF/GLB adapters in the shared manager. */
export function registerThreeGltfExporters(dependencies, { replace = false } = {}) {
  const adapters = createThreeGltfExporters(dependencies);
  const registered = [];
  try {
    for (const id of ["gltf", "glb"]) {
      const format = registerExporter(id, ({ asset, options }) => adapters[id](asset, options), { replace });
      registered.push(format);
    }
  } catch (error) {
    if (!replace) for (const format of registered) unregisterExporter(format.id);
    throw error;
  }
  return registered;
}

export function getExportCapabilities(asset) {
  const validation = validateGenericAsset(asset);
  const meshes = asset.meshes;
  return {
    ...validation,
    hasNormals: meshes.every(mesh => Boolean(mesh.normals)),
    hasUvs: meshes.every(mesh => Boolean(mesh.uvs)),
    hasUv2: meshes.every(mesh => Boolean(mesh.uv2)),
    hasMaterials: meshes.some(mesh => mesh.materials?.length > 0),
    hasTriangleMaterials: meshes.some(mesh => mesh.triangleMaterials != null),
    hasVertexColors: meshes.some(mesh => mesh.vertexColors != null),
    hasTransforms: meshes.some(mesh => mesh.transform != null),
    hasSceneHierarchy: meshes.length > 1,
    hasTextures: meshes.some(mesh => mesh.materials?.some(material => material.baseColorTexture)),
    hasNativeCadData: false
  };
}

export function planExport(asset, formatId) {
  const format = getExportFormat(formatId);
  const capabilities = getExportCapabilities(asset);
  const missing = [];
  if (format.capabilities.includes("normals") && !capabilities.hasNormals) missing.push("Vertex normals are absent; the exporter must calculate them or report their omission.");
  if (format.capabilities.includes("uv") && !capabilities.hasUvs) missing.push("UV coordinates are absent.");
  if (format.capabilities.includes("uv2") && !capabilities.hasUv2) missing.push("Secondary UV coordinates (TEXCOORD_1/lightmap UV2) are absent.");
  if (format.capabilities.includes("materials") && !capabilities.hasMaterials) missing.push("Material definitions are absent.");
  if (format.capabilities.includes("colors") && !capabilities.hasMaterials) missing.push("Color/material assignments are absent.");
  if (format.capabilities.includes("vertex-color") && !capabilities.hasVertexColors) missing.push("Per-vertex RGB/RGBA color data is absent.");
  if (format.capabilities.includes("textures") && !capabilities.hasTextures) missing.push("Texture images are absent.");
  if (capabilities.hasTextures && format.id !== "obj") missing.push("Base-color textures are currently written only by the OBJ exporter; this format omits them.");
  if (format.capabilities.includes("cad-brep") && !capabilities.hasNativeCadData) missing.push("The asset contains triangle meshes, not native CAD B-rep geometry.");
  if (format.capabilities.includes("cad-native") && !capabilities.hasNativeCadData) missing.push("Native CAD feature data is not present.");
  if (format.capabilities.includes("assembly") && !capabilities.hasSceneHierarchy) missing.push("No multi-part assembly structure is available.");
  return {
    format,
    available: exporters.has(format.id),
    exportable: exporters.has(format.id),
    asset: capabilities,
    warnings: [...format.limitations, ...missing]
  };
}

export async function exportGenericAsset(asset, formatId, options = {}) {
  const plan = planExport(asset, formatId);
  if (!plan.available) {
    throw new Error(`Export Manager: ${plan.format.label} export is not implemented yet.`);
  }
  const result = await exporters.get(plan.format.id)({ asset, options, plan });
  if (!result || (typeof Blob !== "undefined" && !(result.blob instanceof Blob) && typeof result.url !== "string")) {
    throw new TypeError("Export Manager: exporter must return a Blob or URL.");
  }
  return { ...result, format: plan.format.id, warnings: [...plan.warnings, ...(Array.isArray(result.warnings) ? result.warnings : [])], validation: plan.asset };
}
