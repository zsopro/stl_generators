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
    label: "AMF", status: "planned", family: "manufacturing",
    readStatus: "planned", writeStatus: "planned",
    readAdapter: null, writeAdapter: null,
    preserves: [], limitations: ["adapter-not-implemented"]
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
