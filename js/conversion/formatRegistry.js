/**
 * Central format capability registry for the browser-based 3D asset pipeline.
 *
 * This registry describes verified current adapters; it does not claim that every
 * format pair can be converted without loss. Future converters must register their
 * read/write capabilities and loss notes here before appearing as available in UI.
 */
export const MESH_FORMAT_INFO = Object.freeze({
  stl: Object.freeze({
    label: "STL", status: "available", family: "mesh",
    readStatus: "available", writeStatus: "available",
    readAdapter: "mesh-import-core", writeAdapter: "stl-exporter",
    preserves: ["triangle-geometry", "units-after-explicit-normalization"],
    limitations: ["no-standard-materials", "no-scene-hierarchy", "no-uv-roundtrip"]
  }),
  "3mf": Object.freeze({
    label: "3MF", status: "available", family: "manufacturing",
    readStatus: "available", writeStatus: "available",
    readAdapter: "mesh-import-core", writeAdapter: "three-mf-exporter",
    preserves: ["triangle-geometry", "base-material-colors", "build-items"],
    limitations: ["textured-material-roundtrip-is-partial", "extensions-may-be-ignored"]
  }),
  obj: Object.freeze({
    label: "OBJ", status: "available", family: "mesh",
    readStatus: "available", writeStatus: "available",
    readAdapter: "obj-importer", writeAdapter: "obj-exporter",
    preserves: ["triangle-geometry", "available-normals", "available-uvs", "available-materials"],
    limitations: ["external-mtl-and-texture-resolution-depends-on-input"]
  }),
  ply: Object.freeze({
    label: "PLY", status: "available", family: "mesh",
    readStatus: "available", writeStatus: "available",
    readAdapter: "ply-importer", writeAdapter: "ply-exporter",
    preserves: ["triangle-geometry", "available-vertex-colors", "available-normals"],
    limitations: ["attribute-layout-varies-by-file"]
  }),
  gltf: Object.freeze({
    label: "glTF", status: "available", family: "scene",
    readStatus: "available", writeStatus: "available-adapter",
    readAdapter: "gltf-importer", writeAdapter: "gltf-exporter",
    preserves: ["mesh-hierarchy", "transforms", "available-materials", "available-uvs", "available-vertex-colors"],
    limitations: ["skinned-animation-roundtrip-not-guaranteed", "external-resource-resolution-depends-on-input"]
  }),
  glb: Object.freeze({
    label: "GLB", status: "available", family: "scene",
    readStatus: "available", writeStatus: "available-adapter",
    readAdapter: "gltf-importer", writeAdapter: "gltf-exporter",
    preserves: ["mesh-hierarchy", "transforms", "available-materials", "available-uvs", "available-vertex-colors"],
    limitations: ["skinned-animation-roundtrip-not-guaranteed"]
  }),
  amf: Object.freeze({
    label: "AMF", status: "available", family: "manufacturing",
    readStatus: "available", writeStatus: "planned",
    readAdapter: "amf-importer", writeAdapter: null,
    preserves: ["triangle-geometry", "base-material-colors", "build-items", "mesh-hierarchy", "transforms"],
    limitations: ["export-adapter-not-implemented", "curved-triangles-are-flattened", "textures-are-ignored"]
  }),
  step: Object.freeze({
    label: "STEP", status: "planned", family: "cad",
    readStatus: "planned", writeStatus: "planned",
    readAdapter: null, writeAdapter: null,
    preserves: [], limitations: ["requires-b-rep-cad-kernel-and-tessellation-policy"]
  }),
  iges: Object.freeze({
    label: "IGES", status: "planned", family: "cad",
    readStatus: "planned", writeStatus: "planned",
    readAdapter: null, writeAdapter: null,
    preserves: [], limitations: ["requires-b-rep-cad-kernel-and-tessellation-policy"]
  })
});

export function getMeshFormatInfo(format) {
  return MESH_FORMAT_INFO[String(format || "").toLowerCase()] || null;
}

export function listMeshFormatInfo() {
  return Object.entries(MESH_FORMAT_INFO).map(([id, info]) => ({ id, ...info }));
}

export function listAvailableMeshImportFormats() {
  return listMeshFormatInfo().filter((format) => format.readStatus === "available");
}

/** Detect supported mesh formats from file bytes; extension is only a fallback hint. */
export function detectMeshFormatFromContent(input, fileName = "", totalLength = null) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input || []);
  if (!bytes.length) return null;
  const ascii = new TextDecoder("utf-8", { fatal: false }).decode(bytes).replace(/^\uFEFF/, "");
  const lower = ascii.toLowerCase();
  if (bytes.length >= 4 && bytes[0] === 0x67 && bytes[1] === 0x6c && bytes[2] === 0x54 && bytes[3] === 0x46) return "glb";
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    if (lower.includes("3d/3dmodel.model") || lower.includes("[content_types].xml")) return "3mf";
    // A tömörített AMF első bejegyzése maga a modell (például a PrusaSlicer .zip.amf fájljaiban).
    const nameLength = bytes[26] | (bytes[27] << 8);
    return /\.amf$/i.test(new TextDecoder().decode(bytes.subarray(30, 30 + nameLength))) ? "amf" : null;
  }
  if (/^\s*(?:(?:<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>)\s*)*<(?:[\w.-]+:)?amf[\s>]/i.test(ascii)) return "amf";
  if (/^\s*ply\s*(?:\r?\n)/i.test(ascii)) return "ply";
  if (/^\s*\{/.test(ascii)) {
    try {
      const parsed = JSON.parse(new TextDecoder().decode(bytes));
      if (parsed?.asset?.version && (parsed.scene != null || Array.isArray(parsed.scenes) || Array.isArray(parsed.meshes))) return "gltf";
    } catch { /* not a complete glTF JSON document */ }
  }
  if (/^\s*(?:#.*\r?\n\s*)*(?:mtllib\s|o\s|g\s|v\s+-?[\d.]+\s+-?[\d.]+\s+-?[\d.]+\s|vn\s|vt\s|f\s)/m.test(ascii)) return "obj";
  if (/^\s*solid(?:\s|$)/i.test(ascii) && /\bfacet\s+normal\b/i.test(ascii) && /\bvertex\s+/i.test(ascii)) return "stl";
  if (bytes.length >= 84) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const triangleCount = view.getUint32(80, true);
    if (84 + triangleCount * 50 === (Number.isSafeInteger(totalLength) ? totalLength : bytes.length)) return "stl";
  }
  const extension = String(fileName).toLowerCase().split(".").pop();
  return MESH_FORMAT_INFO[extension]?.readStatus === "available" ? extension : null;
}

/** Plan a direct conversion only when the source reader and target writer are verified. */
export function planMeshConversion(sourceFormat, targetFormat) {
  const sourceId = String(sourceFormat || "").toLowerCase().replace(/^\./, "");
  const targetId = String(targetFormat || "").toLowerCase().replace(/^\./, "");
  const source = getMeshFormatInfo(sourceId), target = getMeshFormatInfo(targetId);
  if (!source || !target) return { available: false, reason: "unknown-format", warnings: [] };
  if (target.family === "cad") return { available: false, reason: "native-cad-kernel-required", warnings: ["Triangle mesh data cannot be exported as native CAD B-rep without a CAD kernel."] };
  if (source.readStatus !== "available" || target.writeStatus === "planned") {
    return { available: false, reason: "adapter-unavailable", warnings: [...source.limitations, ...target.limitations] };
  }
  const warnings = [...source.limitations, ...target.limitations];
  const lost = source.preserves.filter(key => !target.preserves.includes(key));
  if (lost.length) warnings.push("Potential attribute loss: " + lost.join(", ") + ".");
  return { available: true, source: sourceId, target: targetId, loss: lost.length ? "possible" : warnings.length ? "format-limitations" : "none", warnings };
}
