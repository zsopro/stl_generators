/**
 * Three.js GLTFExporter adapter for Generic Assets.
 * The module is dependency-injected so the core export pipeline remains Node-testable.
 */
function safeName(value, fallback = "asset") {
  return String(value || fallback).replace(/[^a-zA-Z0-9_.-]+/g, "_") || fallback;
}

function makeMaterial(THREE, source = {}) {
  const color = /^#?[0-9a-f]{6}$/i.test(String(source.color || ""))
    ? `#${String(source.color).replace(/^#/, "")}`
    : "#cccccc";
  const opacity = Number.isFinite(Number(source.opacity)) ? Math.max(0, Math.min(1, Number(source.opacity))) : 1;
  return new THREE.MeshStandardMaterial({
    name: String(source.name || "Material"),
    color: new THREE.Color(color),
    metalness: Number.isFinite(Number(source.metalness)) ? Math.max(0, Math.min(1, Number(source.metalness))) : 0,
    roughness: Number.isFinite(Number(source.roughness)) ? Math.max(0, Math.min(1, Number(source.roughness))) : 0.8,
    opacity,
    transparent: opacity < 1,
    side: THREE.DoubleSide
  });
}

function buildScene(THREE, asset) {
  const scene = new THREE.Scene();
  scene.name = safeName(asset.name, "3D_asset");
  const unitRoot = new THREE.Group();
  unitRoot.name = "GenericAsset_mm_to_m";
  // Generic Asset coordinates are millimeters; glTF scene units are meters.
  unitRoot.scale.setScalar(0.001);
  scene.add(unitRoot);

  for (const [meshIndex, source] of asset.meshes.entries()) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(source.positions, 3));
    if (source.normals) geometry.setAttribute("normal", new THREE.Float32BufferAttribute(source.normals, 3));
    else geometry.computeVertexNormals();
    if (source.uvs) geometry.setAttribute("uv", new THREE.Float32BufferAttribute(source.uvs, 2));\n    if (source.uv2) geometry.setAttribute("uv1", new THREE.Float32BufferAttribute(source.uv2, 2));
    if (source.vertexColors) {
      const rgb = new Uint8Array((source.positions.length / 3) * 3);
      const channels = source.vertexColors.length / (source.positions.length / 3);
      for (let i = 0; i < rgb.length / 3; i++) {
        rgb[i * 3] = source.vertexColors[i * channels];
        rgb[i * 3 + 1] = source.vertexColors[i * channels + 1];
        rgb[i * 3 + 2] = source.vertexColors[i * channels + 2];
      }
      geometry.setAttribute("color", new THREE.Uint8BufferAttribute(rgb, 3, true));
    }
    geometry.setIndex(Array.from(source.indices));

    const sourceMaterials = source.materials?.length ? source.materials : [{ name: "Default", color: "#cccccc" }];
    const materials = sourceMaterials.map(material => makeMaterial(THREE, material));
    if (source.triangleMaterials) {
      let start = 0;
      let active = source.triangleMaterials[0];
      for (let triangle = 1; triangle <= source.triangleMaterials.length; triangle++) {
        const next = triangle < source.triangleMaterials.length ? source.triangleMaterials[triangle] : -1;
        if (next !== active) {
          geometry.addGroup(start * 3, (triangle - start) * 3, active);
          start = triangle;
          active = next;
        }
      }
    } else {
      geometry.addGroup(0, source.indices.length, 0);
    }

    const mesh = new THREE.Mesh(geometry, materials.length === 1 ? materials[0] : materials);
    mesh.name = safeName(source.name, `mesh_${meshIndex + 1}`);
    if (source.transform) {
      mesh.matrix.fromArray(source.transform);
      mesh.matrixAutoUpdate = false;
    }
    unitRoot.add(mesh);
  }
  return scene;
}

function parseWithExporter(exporter, scene, options) {
  return new Promise((resolve, reject) => {
    try {
      exporter.parse(scene, resolve, reject, options);
    } catch (error) {
      reject(error);
    }
  });
}

export function createThreeGltfExporters({ THREE, GLTFExporter }) {
  if (!THREE || typeof GLTFExporter !== "function") {
    throw new TypeError("glTF exporter requires Three.js and GLTFExporter dependencies.");
  }

  async function exportScene(asset, options, binary) {
    const scene = buildScene(THREE, asset);
    const exporter = new GLTFExporter();
    const output = await parseWithExporter(exporter, scene, {
      binary,
      onlyVisible: true,
      trs: false,
      embedImages: true,
      maxTextureSize: options.maxTextureSize || 4096
    });
    const filename = options.filename || `${safeName(asset.name)}.${binary ? "glb" : "gltf"}`;
    const blob = binary
      ? new Blob([output], { type: "model/gltf-binary" })
      : new Blob([JSON.stringify(output, null, 2)], { type: "model/gltf+json" });
    return {
      blob,
      filename,
      companionFiles: [],
      metadata: {
        meshCount: asset.meshes.length,
        coordinateUnit: "m",
        sourceCoordinateUnit: "mm",
        unitScale: 0.001,
        binary,
        embeddedImages: true,
        vertexColorAlphaPreserved: false
      }
    };
  }

  return {
    gltf: (asset, options = {}) => exportScene(asset, options, false),
    glb: (asset, options = {}) => exportScene(asset, options, true)
  };
}
