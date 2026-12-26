/**
 * Browser-only registration of the official Three.js glTF exporter.
 * The shared Export Manager owns registration and capability reporting.
 */
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { registerThreeGltfExporters as registerSharedGltfExporters } from "./exportManager.js";

let registered = false;

export function registerThreeGltfExporters() {
  if (registered) return;
  registerSharedGltfExporters({ THREE, GLTFExporter }, { replace: true });
  registered = true;
}
