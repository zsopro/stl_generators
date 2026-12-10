/**
 * Browser-only registration of the official Three.js glTF exporter.
 * Kept outside the dependency-injected exporter so Node tests do not need WebGL/Three.js.
 */
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { createThreeGltfExporters } from "./gltfExporter.js";
import { registerExporter } from "./exportManager.js";

let registered = false;

export function registerThreeGltfExporters() {
  if (registered) return;
  const adapters = createThreeGltfExporters({ THREE, GLTFExporter });
  registerExporter("gltf", ({ asset, options }) => adapters.gltf(asset, options), { replace: true });
  registerExporter("glb", ({ asset, options }) => adapters.glb(asset, options), { replace: true });
  registered = true;
}
