/**
 * js/threeViewport.js
 * Valódi térfogatú 3D renderelő Dombor és Litofán módhoz.
 * Minden alakzatnál és keretnél sima peremű szilárdtest-hálót renderel,
 * a referencia-rácsot pedig a modell alá helyezi, hogy ne metssze át a falakat.
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildStudioThreeGeometry } from "./studioCore.js";
import { validateGenericAsset } from "./genericAssetCore.js";
import { createLodDistanceThresholds, createLodScreenSpaceDistances, createLodHysteresis, lodDistancesNeedRefresh } from "./meshLodRuntime.js";
import { isPointInShape } from "./shapeMask.js";
import { createTriangleOverlay, disposeOverlay } from "./viewport/triangleOverlay.js";

function getMaterialColorHex(preset) {
  return ({ pla_white: "#E2E8F0", silk_white: "#F8FAFC", gold: "#EAB308", marble: "#D8DCE3", bronze: "#B45309" })[preset] || "#E2E8F0";
}
function isMarbleSpeckle(x, y) {
  const cell = 0.85, gx = Math.floor((x + 500) / cell), gy = Math.floor((y + 500) / cell);
  let h = Math.imul(gx + 374761393, 668265263) ^ Math.imul(gy + 1274126177, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) % 100 < 13;
}

export class ThreeViewport {
  constructor(containerEl) {
    this.containerEl = containerEl;
    this.webglAvailable = false;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.meshGroup = null;
    this.backLight = null;
    this.refGrid = null;
    this.lastModelData = null;
    this.lastGenericAsset = null;
    this._activeLod = null;
    this._lodSourceGroup = null;
    this._lodRadius = null;
    this._lodPixelThresholds = null;
    this.lastMaterialPreset = "pla_white";
    this.lastBacklit = true;
    this._initialized = false;

    if (document.readyState === "complete") {
      requestAnimationFrame(() => this.init());
    } else {
      window.addEventListener("load", () => {
        requestAnimationFrame(() => this.init());
      }, { once: true });
    }
  }

  init() {
    if (this._initialized || !this.containerEl) return;
    this._initialized = true;

    const width = Math.max(1, this.containerEl.clientWidth || 640);
    const height = Math.max(1, this.containerEl.clientHeight || 420);

    const renderer = this.createRendererSafe(width, height);
    if (!renderer) {
      this.webglAvailable = false;
      this.renderFallback2D();
      return;
    }

    this.webglAvailable = true;
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x101520);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 2000);
    this.camera.position.set(135, 95, 110);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    const dom = this.renderer.domElement;
    dom.style.display = "block";
    dom.style.width = "100%";
    dom.style.height = "100%";
    dom.style.touchAction = "none";

    dom.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.webglAvailable = false;
      this.renderFallback2D();
    });

    this.containerEl.innerHTML = "";
    this.containerEl.appendChild(dom);

    this.controls = new OrbitControls(this.camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = true;
    this.controls.enableZoom = true;
    this.controls.screenSpacePanning = true;
    // Mobilon egy ujjal a munkaterület mozgatható, két ujjal pedig
    // pásztázás + csippentéses nagyítás/kicsinyítés végezhető.
    // Az OrbitControls TOUCH beállításai csak érintéses gesztusokra hatnak;
    // az asztali egérforgatás és görgős zoom változatlan marad.
    this.controls.touches.ONE = THREE.TOUCH.ROTATE;
    this.controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    this.controls.minDistance = 20;
    this.controls.maxDistance = 550;

    this.setupLighting();
    this.meshGroup = new THREE.Group();
    this.meshGroup.rotation.y = Math.PI / 2;
    this.scene.add(this.meshGroup);

    if (this.lastGenericAsset) {
      try { this.updateGenericAsset(this.lastGenericAsset); } catch (error) { this.showModelError(error); }
    } else if (this.lastModelData) {
      try {
        this.updateSolidMesh(this.lastModelData, this.lastMaterialPreset, this.lastBacklit, this.lastColorMode);
      } catch (error) {
        this.showModelError(error);
      }
    }

    this.bindResize();
    this.animate();
  }

  createRendererSafe(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const opts = {
      antialias: true,
      failIfMajorPerformanceCaveat: false,
      powerPreference: "default"
    };

    try {
      const gl =
        canvas.getContext("webgl2", opts) ||
        canvas.getContext("webgl", opts) ||
        canvas.getContext("experimental-webgl", opts);
      if (!gl) return null;

      const renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl,
        antialias: true,
        powerPreference: "default"
      });
      return renderer && renderer.getContext() ? renderer : null;
    } catch (_) {
      return null;
    }
  }

  setupLighting() {
    const ambient = new THREE.AmbientLight(0xdbe7ff, 0.55);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(150, 190, 110);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.camera.left = -180;
    keyLight.shadow.camera.right = 180;
    keyLight.shadow.camera.top = 180;
    keyLight.shadow.camera.bottom = -180;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 500;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rimLight.position.set(-150, 120, -110);
    this.scene.add(rimLight);

    this.backLight = new THREE.PointLight(0xfff4d6, 1.8, 260);
    this.backLight.position.set(-90, 90, 0);
    this.backLight.intensity = 0.65;
    this.scene.add(this.backLight);

    const grid = new THREE.GridHelper(180, 18, 0x2c3648, 0x1a2230);
    // GridHelper alapértelmezett XZ síkja a vízszintes építőlap (Y-up).
    grid.position.y = 0;
    this.refGrid = grid;
    this.scene.add(grid);

    // A tengelyjelölő DOM-alapú, a 3D előnézet alatt jelenik meg.

  }

  /**
   * Render a versioned, generator-independent asset without changing the legacy
   * Litofán/Dombormű updateSolidMesh() pipeline.
   */
  updateGenericAsset(asset) {
    validateGenericAsset(asset);
    this._activeLod = null;
    this._lodSourceGroup = null;
    this._lodRadius = null;
    this._lodPixelThresholds = null;
    this.lastGenericAsset = asset;
    this.lastModelData = null;

    if (!this.webglAvailable || !this.scene || !this.meshGroup) {
      if (!this._initialized) return;
      this.renderFallback2D();
      return;
    }

    const disposedGeometry = new Set(), disposedMaterials = new Set();
    while (this.meshGroup.children.length > 0) {
      const child = this.meshGroup.children[0];
      child.traverse?.(node => {
        if (node.geometry && !disposedGeometry.has(node.geometry)) { disposedGeometry.add(node.geometry); node.geometry.dispose(); }
        const materials = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
        for (const material of materials) if (!disposedMaterials.has(material)) { disposedMaterials.add(material); material.dispose?.(); }
      });
      this.meshGroup.remove(child);
    }
    this.selectionOverlay = null;

    const boundsMin = [Infinity, Infinity, Infinity];
    const boundsMax = [-Infinity, -Infinity, -Infinity];
    for (const assetMesh of asset.meshes) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(assetMesh.positions), 3));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(assetMesh.indices), 1));
      if (assetMesh.normals) geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(assetMesh.normals), 3));
      else geometry.computeVertexNormals();
      if (assetMesh.uvs) geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(assetMesh.uvs), 2));

      if (assetMesh.transform) {
        const transform = new THREE.Matrix4().fromArray(assetMesh.transform);
        geometry.applyMatrix4(transform);
        geometry.computeVertexNormals();
      }

      const sourceMaterials = assetMesh.materials?.length ? assetMesh.materials : [{ name: "Default", color: "#E2E8F0" }];
      const materials = sourceMaterials.map((item, index) => new THREE.MeshStandardMaterial({
        name: String(item.name || `Material ${index + 1}`),
        color: item.color || "#E2E8F0",
        roughness: Number.isFinite(Number(item.roughness)) ? Number(item.roughness) : 0.48,
        metalness: Number.isFinite(Number(item.metalness)) ? Number(item.metalness) : 0.08,
        side: THREE.DoubleSide
      }));

      if (assetMesh.triangleMaterials) {
        let activeMaterial = Number(assetMesh.triangleMaterials[0]);
        let groupStart = 0;
        for (let triangle = 1; triangle <= assetMesh.triangleMaterials.length; triangle++) {
          const nextMaterial = triangle < assetMesh.triangleMaterials.length
            ? Number(assetMesh.triangleMaterials[triangle]) : -1;
          if (nextMaterial !== activeMaterial) {
            geometry.addGroup(groupStart * 3, (triangle - groupStart) * 3, activeMaterial);
            groupStart = triangle;
            activeMaterial = nextMaterial;
          }
        }
      } else {
        geometry.addGroup(0, assetMesh.indices.length, 0);
      }

      geometry.computeBoundingBox();
      if (geometry.boundingBox) {
        for (let axis = 0; axis < 3; axis++) {
          boundsMin[axis] = Math.min(boundsMin[axis], geometry.boundingBox.min.getComponent(axis));
          boundsMax[axis] = Math.max(boundsMax[axis], geometry.boundingBox.max.getComponent(axis));
        }
      }

      const object = new THREE.Mesh(geometry, materials.length === 1 ? materials[0] : materials);
      object.name = assetMesh.name || assetMesh.id;
      object.userData.assetMeshId = assetMesh.id;
      object.castShadow = true;
      object.receiveShadow = true;
      this.meshGroup.add(object);
    }

    this.meshGroup.position.set(0, 0, 0);
    this.meshGroup.updateMatrixWorld(true);
    const sourceBounds = new THREE.Box3().setFromObject(this.meshGroup);
    if (!sourceBounds.isEmpty()) {
      const sourceCenter = new THREE.Vector3();
      sourceBounds.getCenter(sourceCenter);
      // Imported files often use an arbitrary world origin. Center the part
      // over the build plate in X/Z and place its lowest point on Y=0.
      this.meshGroup.position.set(-sourceCenter.x, -sourceBounds.min.y, -sourceCenter.z);
    }
    this.meshGroup.updateMatrixWorld(true);
    const standingBounds = new THREE.Box3().setFromObject(this.meshGroup);
    const standingSize = new THREE.Vector3();
    const standingCenter = new THREE.Vector3();
    standingBounds.getSize(standingSize);
    standingBounds.getCenter(standingCenter);
    const largestDimension = Math.max(standingSize.x, standingSize.y, standingSize.z, 1);
    const radius = Math.max(standingSize.length() / 2, 1);
    // Keep the build grid visually attached to the imported model's scale.
    // The former fixed 180 mm grid looked detached for small parts and tiny
    // beside large assemblies.
    const gridSize = Math.max(40, Math.ceil(largestDimension * 1.5 / 10) * 10);
    if (this.refGrid && Math.abs((this.refGrid.userData.gridSize || 180) - gridSize) > 0.5) {
      this.scene.remove(this.refGrid);
      this.refGrid.geometry?.dispose();
      if (Array.isArray(this.refGrid.material)) this.refGrid.material.forEach(material => material.dispose());
      else this.refGrid.material?.dispose();
      this.refGrid = new THREE.GridHelper(gridSize, 20, 0x394761, 0x202c40);
      this.refGrid.userData.gridSize = gridSize;
      this.refGrid.position.y = 0;
      this.scene.add(this.refGrid);
    }
    if (this.refGrid) this.refGrid.position.y = 0;
    // Every newly imported model is framed again; do not inherit the previous
    // file's camera target or zoom.
    if (this.camera && this.controls) {
      this.controls.target.copy(standingCenter);
      const distance = Math.max(radius * 2.8, 24);
      this.camera.position.set(standingCenter.x + distance * 0.95, standingCenter.y + distance * 0.72, standingCenter.z + distance * 0.72);
      this.camera.near = Math.max(0.01, radius / 500);
      this.camera.far = Math.max(5000, radius * 20);
      this.controls.minDistance = Math.max(2, radius * 0.08);
      this.controls.maxDistance = Math.max(550, radius * 20);
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this._hasFramedModel = true;
    }
    this.containerEl?.querySelector(".model-error-overlay")?.remove();
  }


  /**
   * Attach pre-generated Generic Asset LODs to the general viewer.
   * The original mesh remains the near LOD; generated levels are switched by camera distance.
   */
  setGenericAssetLods(lodSet, { distances = null, pixelThresholds = null } = {}) {
    if (!this.meshGroup || !this.lastGenericAsset || !this.camera) throw new Error("A Generic Asset must be rendered before attaching LOD levels.");
    if (!lodSet || lodSet.sourceAssetId !== this.lastGenericAsset.id || !Array.isArray(lodSet.levels)) throw new TypeError("LOD set does not match the currently rendered source asset.");
    const sourceIds = new Set(this.lastGenericAsset.meshes.map(mesh => mesh.id));
    for (const level of lodSet.levels) {
      validateGenericAsset(level.asset);
      for (const mesh of level.asset.meshes) if (!sourceIds.has(mesh.id)) throw new Error("LOD mesh id does not match source asset: " + mesh.id);
    }
    if (this._activeLod && this._lodSourceGroup) {
      this.meshGroup.remove(this._activeLod);
      for (const levelObject of this._activeLod.children) if (levelObject !== this._lodSourceGroup) levelObject.traverse(node => node.geometry?.dispose());
      while (this._lodSourceGroup.children.length) this.meshGroup.add(this._lodSourceGroup.children[0]);
    }
    const sourceGroup = new THREE.Group();
    sourceGroup.name = "generic-asset-lod-source";
    while (this.meshGroup.children.length) sourceGroup.add(this.meshGroup.children[0]);
    const bounds = new THREE.Box3().setFromObject(sourceGroup);
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 0.001);
    const screenSpace = distances == null;
    const pixelLevels = pixelThresholds || lodSet.levels.map((_, index) => Math.max(12, 180 / (2 ** index)));
    const defaultDistances = screenSpace && this.camera.isPerspectiveCamera
      ? createLodScreenSpaceDistances(lodSet.levels.length, radius, Math.max(1, this.renderer.domElement.clientHeight), this.camera.fov, pixelLevels)
      : createLodDistanceThresholds(lodSet.levels.length, radius);
    const thresholds = distances || defaultDistances;
    if (!Array.isArray(thresholds) || thresholds.length !== lodSet.levels.length || thresholds.some((value, index) => !Number.isFinite(value) || value <= 0 || (index && value <= thresholds[index - 1]))) {
      while (sourceGroup.children.length) this.meshGroup.add(sourceGroup.children[0]);
      throw new RangeError("LOD distance thresholds must be positive, finite and strictly increasing.");
    }
    const lod = new THREE.LOD();
    const generatedGeometries = new Set();
    lod.name = "generic-asset-runtime-lod";
    try {
      lod.addLevel(sourceGroup, 0);
      const sourceMeshes = new Map(sourceGroup.children.map(object => [object.userData.assetMeshId, object]));
      for (let levelIndex = 0; levelIndex < lodSet.levels.length; levelIndex++) {
        const level = lodSet.levels[levelIndex];
        const group = new THREE.Group();
        group.name = String(level.id || "lod-" + (levelIndex + 1));
        for (const assetMesh of level.asset.meshes) {
          const sourceObject = sourceMeshes.get(assetMesh.id);
          if (!sourceObject) throw new Error("LOD mesh id does not match source asset: " + assetMesh.id);
          const geometry = new THREE.BufferGeometry();
          generatedGeometries.add(geometry);
          geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(assetMesh.positions), 3));
          geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(assetMesh.indices), 1));
          if (assetMesh.normals) geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(assetMesh.normals), 3));
          else geometry.computeVertexNormals();
          if (assetMesh.uvs) geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(assetMesh.uvs), 2));
          if (assetMesh.transform) { geometry.applyMatrix4(new THREE.Matrix4().fromArray(assetMesh.transform)); geometry.computeVertexNormals(); }
          if (assetMesh.triangleMaterials?.length) {
            let active = Number(assetMesh.triangleMaterials[0]), start = 0;
            for (let triangle = 1; triangle <= assetMesh.triangleMaterials.length; triangle++) {
              const next = triangle < assetMesh.triangleMaterials.length ? Number(assetMesh.triangleMaterials[triangle]) : -1;
              if (next !== active) { geometry.addGroup(start * 3, (triangle - start) * 3, active); start = triangle; active = next; }
            }
          } else geometry.addGroup(0, assetMesh.indices.length, 0);
          const object = new THREE.Mesh(geometry, sourceObject.material);
          object.name = sourceObject.name;
          object.userData.assetMeshId = assetMesh.id;
          object.castShadow = true;
          object.receiveShadow = true;
          group.add(object);
        }
        lod.addLevel(group, thresholds[levelIndex]);
      }
      this.meshGroup.add(lod);
    } catch (error) {
      // A malformed LOD must never leave the viewer without its original mesh.
      this.meshGroup.remove(lod);
      for (const geometry of generatedGeometries) geometry.dispose();
      while (sourceGroup.children.length) this.meshGroup.add(sourceGroup.children[0]);
      this._activeLod = null;
      this._lodSourceGroup = null;
      this._lodRadius = null;
      this._lodPixelThresholds = null;
      throw error;
    }
    // Hiszterézis a határtávolságon történő oda-vissza kapcsolás ellen.
    const hysteresis = createLodHysteresis(lodSet.levels.length, { fraction: 0.08 });
    for (let index = 0; index < hysteresis.length; index++) {
      if (lod.levels[index + 1]) lod.levels[index + 1].hysteresis = hysteresis[index];
    }
    this._activeLod = lod;
    this._lodSourceGroup = sourceGroup;
    this._lodRadius = radius;
    this._lodPixelThresholds = screenSpace && this.camera.isPerspectiveCamera ? [...pixelLevels] : null;
    this._lodDistanceState = null;
    lod.update(this.camera);
    return Object.freeze({ levelCount: lodSet.levels.length + 1, distances: Object.freeze([...thresholds]), pixelThresholds: this._lodPixelThresholds ? Object.freeze([...this._lodPixelThresholds]) : null, selectionPolicy: this._lodPixelThresholds ? "screen-space-pixels" : "world-distance", hysteresis: Object.freeze([...hysteresis]), sourceAssetId: lodSet.sourceAssetId });
  }

  /** Return the nearest Generic Asset triangle under a viewport pointer. */
  pickFaceFromClientPoint(clientX, clientY) {
    if (!this.webglAvailable || !this.camera || !this.renderer || !this.meshGroup) return null;
    const rect=this.renderer.domElement.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    const pointer=new THREE.Vector2(((clientX-rect.left)/rect.width)*2-1,-((clientY-rect.top)/rect.height)*2+1);
    const raycaster=new THREE.Raycaster();
    raycaster.setFromCamera(pointer,this.camera);
    const hits=raycaster.intersectObjects(this.meshGroup.children,true);
    const hit=hits.find(item=>Number.isInteger(item.faceIndex)&&item.object?.userData?.assetMeshId);
    if(!hit)return null;
    return {meshId:hit.object.userData.assetMeshId,faceIndex:hit.faceIndex,point:[hit.point.x,hit.point.y,hit.point.z],normal:hit.face?.normal?[hit.face.normal.x,hit.face.normal.y,hit.face.normal.z]:null,distance:hit.distance};
  }

  /** Render selected source faces as a non-destructive overlay. */
  setFaceSelectionOverlay(meshId, faceIndices, color="#8B5CF6") {
    if(!this.meshGroup||!this.lastGenericAsset)return false;
    this.selectionOverlay=disposeOverlay(this.selectionOverlay);
    const source=this.lastGenericAsset.meshes.find(mesh=>mesh.id===meshId);
    if(!source||!faceIndices?.length)return false;
    const positions=[];
    for(const face of new Set(faceIndices)){
      if(!Number.isInteger(face)||face<0||face>=source.indices.length/3)continue;
      for(let corner=0;corner<3;corner++){const id=source.indices[face*3+corner];positions.push(source.positions[id*3],source.positions[id*3+1],source.positions[id*3+2]);}
    }
    if(!positions.length)return false;
    this.selectionOverlay=createTriangleOverlay(THREE,positions,{color,name:"model-splitting-selection-overlay"});
    this.meshGroup.add(this.selectionOverlay);
    return true;
  }

  updateSolidMesh(modelData, materialPreset = "pla_white", backlit = true, colorMode = "color", backlightBrightness = 30) {
    this.lastModelData = modelData;
    this.lastGenericAsset = null;
    this._activeLod = null;
    this._lodSourceGroup = null;
    this.lastMaterialPreset = materialPreset;
    this.lastBacklit = backlit;
    this.lastColorMode = colorMode;
    this.lastBacklightBrightness = Math.max(0, Math.min(100, Number(backlightBrightness) || 0));

    if (!this.webglAvailable || !this.scene || !this.meshGroup) {
      if (!this._initialized) return;
      this.renderFallback2D();
      return;
    }

    while (this.meshGroup.children.length > 0) {
      const child = this.meshGroup.children[0];
      child.geometry?.dispose();
      child.material?.dispose();
      this.meshGroup.remove(child);
    }

    if (this.backLight) {
      // The point light is behind the upright image plane (negative X).
      // It stays subtle for normal viewing and only supports lithophane backlighting.
      this.backLight.intensity = (modelData.mode === "lithophane" && backlit) ? 0.015 + (this.lastBacklightBrightness / 100) * 0.42 : 0.015;
      this.backLight.position.set(-90, Number(modelData.artHeightMm || 80) / 2, 0);
    }

    let geometry;
    try {
      geometry = buildStudioThreeGeometry(modelData);
    } catch (error) {
      this.showModelError(error);
      throw error;
    }
    this.containerEl?.querySelector(".model-error-overlay")?.remove();
    geometry.computeBoundingSphere();
    if (!this._hasFramedModel && geometry.boundingSphere && this.camera && this.controls) {
      const center = geometry.boundingSphere.center.clone().applyEuler(this.meshGroup.rotation);
      const radius = Math.max(geometry.boundingSphere.radius, 1);
      const standingHeight = Number(modelData.artHeightMm || modelData.heightMm || 0);
      center.y += standingHeight / 2;
      const distance = radius * 2.8;
      this.controls.target.copy(center);
      this.camera.position.set(center.x + distance * 0.95, center.y + distance * 0.72, center.z + distance * 0.72);
      this.camera.near = Math.max(0.1, radius / 100);
      this.camera.far = Math.max(2000, radius * 12);
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this._hasFramedModel = true;
    }
    if (modelData.rgbGrid && colorMode !== "off" && colorMode !== "material") {
      const pos = geometry.getAttribute("position");
      const normal = geometry.getAttribute("normal");
      const colors = new Float32Array(pos.count * 3);
      const frameColor = new THREE.Color(getMaterialColorHex(materialPreset));
      const marbleDark = new THREE.Color("#17191F");
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        const isBackVertex = i % 2 === 1;
        const nz = normal ? normal.getZ(i) : 1;
        const isFrame = (modelData.frameEnabled && !isPointInShape(modelData.shapeId || "circle", x / (modelData.artWidthMm / 2), y / (modelData.artHeightMm / 2))) || Math.abs(nz) < 0.55 || (isBackVertex && (modelData.mode === "lithophane" || !modelData.twoSided));
        if (isFrame) {
          const color = materialPreset === "marble" && isMarbleSpeckle(x, y) ? marbleDark : frameColor;
          colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b; continue;
        }
        if (isBackVertex && (modelData.mode === "lithophane" || !modelData.twoSided)) {
          colors[i * 3] = frameColor.r; colors[i * 3 + 1] = frameColor.g; colors[i * 3 + 2] = frameColor.b; continue;
        }
        const sampleX = isBackVertex && modelData.mirrorBack ? -x : x;
        const col = Math.max(0, Math.min(modelData.cols - 1, Math.round((sampleX / modelData.artWidthMm + 0.5) * (modelData.cols - 1))));
        const row = Math.max(0, Math.min(modelData.rows - 1, Math.round((y / modelData.artHeightMm + 0.5) * (modelData.rows - 1))));
        const p = (row * modelData.cols + col) * 3;
        const previewRgb = modelData.displayRgbGrid || modelData.rgbGrid;
        let rr = previewRgb[p] / 255, gg = previewRgb[p + 1] / 255, bb = previewRgb[p + 2] / 255;
        if (modelData.mode === "lithophane" && backlit && modelData.lumGrid) {
          // Átvilágított litofán: a vékonyabb, világos képrészek több fényt engednek át.
          // A preview a nyomtatott litofán várható fényáteresztését mutatja, nem fehéríti ki az eredeti fotót.
          const transmission = Math.max(0, Math.min(1, Number(modelData.lumGrid[row * modelData.cols + col]) || 0));
          rr = gg = bb = Math.pow(transmission, 0.82);
        } else if (colorMode === "grayscale") { const lum = 0.299 * rr + 0.587 * gg + 0.114 * bb; rr = gg = bb = lum; }
        colors[i * 3] = rr; colors[i * 3 + 1] = gg; colors[i * 3 + 2] = bb;
      }
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    }
    geometry.computeBoundingBox();
    if (this.refGrid && geometry.boundingBox) {
      const minZ = geometry.boundingBox.min.z;
      this.refGrid.position.y = 0;
    }

    const material = this.createMaterial(modelData.mode, materialPreset, backlit, this.lastBacklightBrightness);
    // Keep the front face readable after changing to a Y-up workspace.
    material.side = THREE.DoubleSide;
    material.vertexColors = Boolean(modelData.rgbGrid && colorMode !== "off" && colorMode !== "material");
    // In full-color mode, keep the photograph's RGB values neutral; the frame
    // already carries its selected preset as vertex colors.
    if (material.vertexColors) {
      material.color.set(0xffffff);
      material.metalness = Math.min(material.metalness, 0.06);
    }
    material.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.meshGroup.add(mesh);
    // The source image plane is centered around the origin; after the visual
    // quarter-turn its lower edge is placed exactly on the build grid.
    // A tényleges háló befoglaló dobozából számoljuk a talppontot.
    // Ez a keret és az esetleges aszimmetrikus magasságadatok mellett is
    // közvetlenül az építőlap fölé helyezi a modellt.
    geometry.computeBoundingBox();
    const modelBottomY = Number.isFinite(geometry.boundingBox?.min?.y) ? geometry.boundingBox.min.y : 0;
    const gridClearanceMm = 0.35;
    this.meshGroup.position.set(0, -modelBottomY + gridClearanceMm, 0);
    this.meshGroup.updateMatrixWorld(true);
    if (this.refGrid) this.refGrid.position.y = 0;
  }

  createMaterial(mode, preset, backlit, backlightBrightness = 30) {
    if (mode === "lithophane") {
      return new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.35,
        metalness: 0.02,
        emissive: backlit ? new THREE.Color(0xfff1cc) : new THREE.Color(0x000000),
        emissiveIntensity: backlit ? (0.008 + (Math.max(0, Math.min(100, Number(backlightBrightness) || 0)) / 100) * 0.10) : 0.0
      });
    }

    switch (preset) {
      case "silk_white":
        return new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.25 });
      case "gold":
        return new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.55 });
      case "marble":
        return new THREE.MeshStandardMaterial({ color: 0xdbe2ec, roughness: 0.72, metalness: 0.05 });
      case "bronze":
        return new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.32, metalness: 0.5 });
      case "pla_white":
      default:
        return new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.08 });
    }
  }

  showModelError(error) {
    if (!this.containerEl) return;
    let overlay = this.containerEl.querySelector(".model-error-overlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.className = "model-error-overlay";
      Object.assign(overlay.style, {
        position: "absolute", zIndex: "8", left: "12px", right: "12px", bottom: "12px",
        padding: "10px 12px", border: "1px solid #b45309", borderRadius: "9px",
        background: "rgba(35, 22, 18, .94)", color: "#ffedd5",
        font: "12px/1.45 system-ui", overflowWrap: "anywhere"
      });
      this.containerEl.appendChild(overlay);
    }
    overlay.textContent = "A 3D modell nem építhető fel: " + (error?.message || "ismeretlen hiba");
  }

  renderFallback2D() {
    this.containerEl.innerHTML = `
      <div style="width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px;text-align:center;color:#cbd5e1;">
        <div style="font-size:0.9rem;font-weight:600;color:#93c5fd;">WebGL nem érhető el ezen a böngészőn (2D vastagságtér előnézet)</div>
        <canvas id="fallbackThicknessCanvas" width="300" height="200" style="border:1px solid #283246;border-radius:8px;max-width:100%;"></canvas>
      </div>
    `;
    const canvas = this.containerEl.querySelector("#fallbackThicknessCanvas");
    if (!this.lastModelData && this.lastGenericAsset) {
      const message = this.containerEl.querySelector("div");
      if (message) {
        const detail = document.createElement("div");
        detail.textContent = `${String(this.lastGenericAsset.name || "3D modell")} – ${this.lastGenericAsset.meshes.length} háló · 2D vetített előnézet`;
        message.appendChild(detail);
      }
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const vertices = [], faces = [];
      for (const mesh of this.lastGenericAsset.meshes) {
        const base = vertices.length;
        for (let i=0;i<mesh.positions.length;i+=3) vertices.push([mesh.positions[i],mesh.positions[i+1],mesh.positions[i+2]]);
        for (let i=0;i<mesh.indices.length;i+=3) faces.push([base+mesh.indices[i],base+mesh.indices[i+1],base+mesh.indices[i+2]]);
      }
      if (!vertices.length || !faces.length) return;
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      for(const p of vertices)for(let a=0;a<3;a++){min[a]=Math.min(min[a],p[a]);max[a]=Math.max(max[a],p[a]);}
      const span=max.map((v,i)=>Math.max(v-min[i],1e-6));
      const project=p=>[
        (p[0]-min[0])/span[0] - (p[2]-min[2])/span[2]*0.42,
        (p[1]-min[1])/span[1] + (p[2]-min[2])/span[2]*0.28
      ];
      const projected=vertices.map(project);
      const px=projected.map(p=>p[0]),py=projected.map(p=>p[1]);
      const bounds={minX:Math.min(...px),maxX:Math.max(...px),minY:Math.min(...py),maxY:Math.max(...py)};
      const scale=Math.min((canvas.width-36)/Math.max(bounds.maxX-bounds.minX,1e-6),(canvas.height-36)/Math.max(bounds.maxY-bounds.minY,1e-6));
      const offsetX=(canvas.width-(bounds.maxX-bounds.minX)*scale)/2,offsetY=(canvas.height-(bounds.maxY-bounds.minY)*scale)/2;
      const screen=p=>[offsetX+(p[0]-bounds.minX)*scale,canvas.height-offsetY-(p[1]-bounds.minY)*scale];
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle="#101827";ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.lineWidth=Math.max(0.45,Math.min(1.2,canvas.width/300));
      for(const face of faces){
        const points=face.map(i=>screen(projected[i]));
        ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);ctx.lineTo(points[1][0],points[1][1]);ctx.lineTo(points[2][0],points[2][1]);ctx.closePath();
        ctx.fillStyle="rgba(148,163,184,0.12)";ctx.fill();ctx.strokeStyle="rgba(147,197,253,0.38)";ctx.stroke();
      }
      return;
    }
    if (!canvas || !this.lastModelData) return;
    const ctx = canvas.getContext("2d");
    const { cols, rows, mask, thicknessGrid } = this.lastModelData;
    let maxT = 0.01;
    for (let i = 0; i < thicknessGrid.length; i++) {
      if (mask[i] && thicknessGrid[i] > maxT) maxT = thicknessGrid[i];
    }
    const img = ctx.createImageData(canvas.width, canvas.height);
    for (let py = 0; py < canvas.height; py++) {
      const r = Math.min(rows - 1, Math.floor((py / canvas.height) * rows));
      for (let px = 0; px < canvas.width; px++) {
        const c = Math.min(cols - 1, Math.floor((px / canvas.width) * cols));
        const idx = (rows - 1 - r) * cols + c;
        const p = (py * canvas.width + px) * 4;
        if (!mask[idx]) {
          img.data[p] = 16; img.data[p + 1] = 21; img.data[p + 2] = 32; img.data[p + 3] = 255;
        } else {
          const v = Math.round(60 + (thicknessGrid[idx] / maxT) * 180);
          img.data[p] = v; img.data[p + 1] = v; img.data[p + 2] = Math.min(255, v + 18); img.data[p + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  fitView() {
    if (!this.camera || !this.controls) return false;
    const width = Number(this.lastModelData?.widthMm) || 100;
    const height = Number(this.lastModelData?.heightMm) || 100;
    const span = Math.max(width, height, 40);
    this.controls.target.set(0, height / 2, 0);
    this.camera.position.set(span * 1.65, height / 2 + span * 1.2, span * 0.72);
    this.camera.near = Math.max(0.1, span / 1000);
    this.camera.far = Math.max(2000, span * 20);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    return true;
  }

  bindResize() {
    if (!this.renderer || !this.camera) return;
    const resize = () => {
      const w = Math.max(1, this.containerEl.clientWidth);
      const h = Math.max(1, this.containerEl.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };
    window.addEventListener("resize", resize, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      this.containerResizeObserver = new ResizeObserver(resize);
      this.containerResizeObserver.observe(this.containerEl);
    }
    resize();
  }

  updateViewportCoordinateKey() {
    const key = this.containerEl?.closest(".viewport-pane")?.querySelector(".viewport-coordinate-key");
    if (!key || !this.camera) return;

    // A jelölő origója az SVG és a keret geometriai középpontja.
    // Ugyanezt az origót és tengelyhosszt használjuk minden képkockán,
    // így nincs kezdeti (HTML) és animált pozíció közötti ugrás.
    const ox = 48, oy = 27, length = 24;
    this.camera.updateMatrixWorld(true);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    const axes = [
      { id: "X", vector: new THREE.Vector3(0, 0, -1) },
      { id: "Y", vector: new THREE.Vector3(1, 0, 0) },
      { id: "Z", vector: new THREE.Vector3(0, 1, 0) }
    ];

    for (const axis of axes) {
      // A Z a nyomtatási függőleges tengely; az X/Y a kamera síkjára vetül.
      const isVertical = axis.id === "Z";
      const dxRaw = isVertical ? 0 : axis.vector.dot(right);
      const dyRaw = isVertical ? -1 : -axis.vector.dot(up);
      const magnitude = Math.hypot(dxRaw, dyRaw);
      const dx = magnitude < 0.0001 ? 0 : dxRaw / magnitude * length;
      const dy = magnitude < 0.0001 ? 0 : dyRaw / magnitude * length;
      const x2 = ox + dx, y2 = oy + dy;
      const line = key.querySelector("#viewportAxis" + axis.id);
      const label = key.querySelector("#viewportAxis" + axis.id + "Label");
      if (line) {
        line.setAttribute("x1", ox.toFixed(2));
        line.setAttribute("y1", oy.toFixed(2));
        line.setAttribute("x2", x2.toFixed(2));
        line.setAttribute("y2", y2.toFixed(2));
      }
      if (label) {
        label.setAttribute("x", (ox + dx * 1.22 - 3).toFixed(2));
        label.setAttribute("y", (oy + dy * 1.22 + 3).toFixed(2));
      }
    }
    key.dataset.axisReady = "true";
  }

  animate() {
    if (!this.webglAvailable || !this.renderer || !this.scene || !this.camera) return;
    requestAnimationFrame(() => this.animate());
    this.controls?.update();
    this.updateViewportCoordinateKey();
    if (this._activeLod && this._lodPixelThresholds && this.camera.isPerspectiveCamera) {
      // Csak nézetablak-, látószög- vagy méretváltozáskor számolunk újra;
      // a képkockánkénti újraszámolás fölösleges allokációt okozna.
      const state = { viewportHeight: Math.max(1, this.renderer.domElement.clientHeight), fovDegrees: this.camera.fov, boundingRadius: this._lodRadius };
      if (lodDistancesNeedRefresh(this._lodDistanceState, state)) {
        const distances = createLodScreenSpaceDistances(this._lodPixelThresholds.length, state.boundingRadius, state.viewportHeight, state.fovDegrees, this._lodPixelThresholds);
        for (let index = 0; index < distances.length; index++) this._activeLod.levels[index + 1].distance = distances[index];
        this._lodDistanceState = state;
      }
    }
    this._activeLod?.update(this.camera);
    this.renderer.render(this.scene, this.camera);
  }
}
