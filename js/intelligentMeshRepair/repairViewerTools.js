import { collectBoundaryEdges } from "../meshBoundary.js";

/**
 * Raycast-based, non-destructive manual guidance tools for the mesh repair viewer.
 * Single-pointer taps create source-face anchors. Multi-touch gestures are ignored
 * by the drawing layer and remain available to OrbitControls for pan/zoom.
 */
export function createRepairSurfaceAnchor(THREE, modelObject, intersection) {
  if (!THREE?.Triangle || !modelObject || !intersection?.face || !Number.isInteger(intersection.faceIndex)) {
    throw new TypeError("A valid Three.js mesh intersection is required.");
  }
  const position = modelObject.geometry?.getAttribute("position");
  if (!position) throw new Error("The displayed mesh has no position attribute.");
  const { a, b, c } = intersection.face;
  const va = new THREE.Vector3().fromBufferAttribute(position, a);
  const vb = new THREE.Vector3().fromBufferAttribute(position, b);
  const vc = new THREE.Vector3().fromBufferAttribute(position, c);
  const localPoint = modelObject.worldToLocal(intersection.point.clone());
  const barycentric = THREE.Triangle.getBarycoord(localPoint, va, vb, vc, new THREE.Vector3());
  if (!barycentric || ![barycentric.x, barycentric.y, barycentric.z].every(Number.isFinite)) {
    throw new Error("The clicked surface point could not be resolved.");
  }
  const weights=[barycentric.x,barycentric.y,barycentric.z].map(value=>Math.max(0,value));
  const sum=weights.reduce((total,value)=>total+value,0);
  if(!Number.isFinite(sum)||sum<=1e-12)throw new Error("The surface barycentric coordinates are degenerate.");
  return {
    faceIndex: intersection.faceIndex,
    barycentric: weights.map(value=>value/sum),
    position: [localPoint.x, localPoint.y, localPoint.z]
  };
}

/**
 * Finds the visible open edge closest to the pointer on screen and returns an
 * anchor lying exactly on that edge, or null when none is within maxPixels.
 */
export function snapToBoundaryEdge({ THREE, camera, object, boundaryEdges, pointer, width, height, maxPixels, isVisible = () => true }) {
  const position = object?.geometry?.getAttribute("position");
  if (!position || !boundaryEdges?.length) return null;
  object.updateMatrixWorld();
  const matrix = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(object.matrixWorld);
  const clip = new THREE.Vector4();
  const toScreen = index => {
    clip.set(position.getX(index), position.getY(index), position.getZ(index), 1).applyMatrix4(matrix);
    return { x: (clip.x / clip.w + 1) * width / 2, y: (1 - clip.y / clip.w) * height / 2, w: clip.w };
  };
  const near = [];
  for (const edge of boundaryEdges) {
    const a = toScreen(edge.a), b = toScreen(edge.b);
    if (a.w <= 0 || b.w <= 0) continue;
    const dx = b.x - a.x, dy = b.y - a.y, length2 = dx * dx + dy * dy;
    const s = length2 > 0 ? Math.max(0, Math.min(1, ((pointer.x - a.x) * dx + (pointer.y - a.y) * dy) / length2)) : 0;
    const distance = Math.hypot(a.x + dx * s - pointer.x, a.y + dy * s - pointer.y);
    if (distance > maxPixels) continue;
    // Screen-space interpolation is not linear in 3D under perspective.
    const wa = (1 - s) / a.w, wb = s / b.w;
    near.push({ edge, distance, t: wb / (wa + wb) });
  }
  near.sort((left, right) => left.distance - right.distance);
  for (const { edge, t } of near) {
    const start = new THREE.Vector3().fromBufferAttribute(position, edge.a);
    const local = start.lerp(new THREE.Vector3().fromBufferAttribute(position, edge.b), t);
    if (!isVisible(object.localToWorld(local.clone()))) continue;
    const barycentric = [0, 0, 0];
    barycentric[edge.corner] = 1 - t;
    barycentric[(edge.corner + 1) % 3] = t;
    return { faceIndex: edge.face, barycentric, position: [local.x, local.y, local.z] };
  }
  return null;
}

export class RepairViewerTools {
  constructor({ THREE, renderer, camera, scene, controls, getModelObject, getGuidance, onChange = () => {} } = {}) {
    if (!THREE || !renderer?.domElement || !camera || !scene || typeof getModelObject !== "function" ||
        typeof getGuidance !== "function") throw new TypeError("A complete repair viewer context is required.");
    this.THREE = THREE;
    this.renderer = renderer;
    this.camera = camera;
    this.scene = scene;
    this.controls = controls;
    this.getModelObject = getModelObject;
    this.getGuidance = getGuidance;
    this.onChange = onChange;
    this.mode = "none";
    this.visible = true;
    this.pointerIds = new Set();
    this.multiTouch = false;
    this.pendingAnchor = null;
    this.pointerStarts = new Map();
    this.pointerMoveThreshold = 8;
    this.draft = [];
    this.overlay = new THREE.Group();
    this.overlay.name = "repair-guidance-overlay";
    scene.add(this.overlay);
    this.raycaster = new THREE.Raycaster();
    this.snapPixels = { mouse: 14, touch: 26 };
    this._boundaryCache = new WeakMap();
    this._onPointerDown = event => this.handlePointerDown(event);
    this._onPointerMove = event => this.handlePointerMove(event);
    this._onPointerUp = event => this.handlePointerUp(event);
    this._onPointerCancel = event => this.handlePointerCancel(event);
    const element = renderer.domElement;
    element.addEventListener("pointerdown", this._onPointerDown);
    element.addEventListener("pointermove", this._onPointerMove);
    element.addEventListener("pointerup", this._onPointerUp);
    element.addEventListener("pointercancel", this._onPointerCancel);
    element.addEventListener("lostpointercapture", this._onPointerCancel);
  }

  setMode(mode) {
    if (!["none", "point", "path", "closed-contour"].includes(mode)) throw new TypeError("Unsupported guidance mode.");
    this.mode = mode;
    this.draft = [];
    // Rotation stays enabled: taps mark, drags beyond the move threshold rotate.
    this.render();
    this.onChange(this.getState());
    return this.getState();
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    this.overlay.visible = this.visible;
  }

  handlePointerDown(event) {
    if (this.mode === "none" || event.button !== 0) return;
    this.pointerIds.add(event.pointerId);
    this.pointerStarts.set(event.pointerId, { x: event.clientX, y: event.clientY, moved: false });
    if (this.pointerIds.size > 1) {
      this.multiTouch = true;
      this.pendingAnchor = null;
      return;
    }
    this.pendingAnchor = this.pick(event);
  }

  handlePointerMove(event) {
    const start = this.pointerStarts.get(event.pointerId);
    if (!start || start.moved) return;
    const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (distance > this.pointerMoveThreshold) {
      start.moved = true;
      this.pendingAnchor = null;
    }
  }

  handlePointerUp(event) {
    if (!this.pointerIds.has(event.pointerId)) return;
    const start = this.pointerStarts.get(event.pointerId);
    const canCommit = !this.multiTouch && this.pointerIds.size === 1 && start && !start.moved;
    this.pointerIds.delete(event.pointerId);
    this.pointerStarts.delete(event.pointerId);
    if (canCommit && this.pendingAnchor) this.commit(this.pendingAnchor);
    this.pendingAnchor = null;
    if (this.pointerIds.size === 0) this.multiTouch = false;
  }

  handlePointerCancel(event) {
    this.pointerIds.delete(event.pointerId);
    this.pointerStarts.delete(event.pointerId);
    this.pendingAnchor = null;
    if (this.pointerIds.size === 0) this.multiTouch = false;
  }

  pick(event) {
    const object = this.getModelObject();
    if (!object) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const pointer = new this.THREE.Vector2(
      ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    this.camera.updateMatrixWorld();
    const snapped = this.snap(event, rect, object);
    if (snapped) return snapped;
    this.raycaster.setFromCamera(pointer, this.camera);
    const hit = this.raycaster.intersectObject(object, false)[0];
    if (!hit) return null;
    try { return createRepairSurfaceAnchor(this.THREE, object, hit); }
    catch (_) { return null; }
  }

  snap(event, rect, object) {
    const index = object.geometry?.index;
    if (!index) return null;
    let boundaryEdges = this._boundaryCache.get(object.geometry);
    if (!boundaryEdges) {
      boundaryEdges = collectBoundaryEdges(index.array);
      this._boundaryCache.set(object.geometry, boundaryEdges);
    }
    const origin = this.camera.position;
    const isVisible = world => {
      const direction = world.clone().sub(origin), distance = direction.length();
      this.raycaster.set(origin, direction.normalize());
      const hit = this.raycaster.intersectObject(object, false)[0];
      return !hit || hit.distance >= distance * (1 - 1e-3);
    };
    return snapToBoundaryEdge({
      THREE: this.THREE, camera: this.camera, object, boundaryEdges, isVisible,
      pointer: { x: event.clientX - rect.left, y: event.clientY - rect.top },
      width: Math.max(1, rect.width), height: Math.max(1, rect.height),
      maxPixels: event.pointerType === "touch" ? this.snapPixels.touch : this.snapPixels.mouse
    });
  }

  commit(anchor) {
    const guidance = this.getGuidance();
    if (!guidance) return;
    try {
      if (this.mode === "point") guidance.addPoint(anchor);
      else this.draft.push(anchor);
      this.render();
      this.onChange(this.getState());
    } catch (error) {
      this.onChange({ ...this.getState(), error: error.message || String(error) });
    }
  }

  finish() {
    const guidance = this.getGuidance();
    if (!guidance) throw new Error("Nincs aktív kézi jelölési munkamenet.");
    if (this.mode === "path") guidance.addPath(this.draft);
    else if (this.mode === "closed-contour") guidance.addClosedContour(this.draft);
    else throw new Error("Előbb válassz vonal vagy zárt kontúr módot.");
    this.draft = [];
    this.render();
    this.onChange(this.getState());
    return this.getState();
  }

  undo() {
    if (this.draft.length) this.draft.pop();
    else {
      const items = this.getGuidance()?.getItems() ?? [];
      if (items.length) this.getGuidance().remove(items[items.length - 1].id);
    }
    this.render();
    this.onChange(this.getState());
    return this.getState();
  }

  clear() {
    this.draft = [];
    this.getGuidance()?.clear();
    this.render();
    this.onChange(this.getState());
    return this.getState();
  }

  getState() {
    return {
      mode: this.mode,
      draftAnchorCount: this.draft.length,
      itemCount: this.getGuidance()?.getItems().length ?? 0,
      visible: this.visible
    };
  }

  render() {
    for (const child of [...this.overlay.children]) {
      child.geometry?.dispose();
      if (Array.isArray(child.material)) child.material.forEach(material => material.dispose());
      else child.material?.dispose();
      this.overlay.remove(child);
    }
    this.overlay.visible = this.visible;
    if (!this.visible) return;
    const object = this.getModelObject();
    if (!object) return;
    const THREE = this.THREE;
    const items = this.getGuidance()?.getItems() ?? [];
    const world = anchor => object.localToWorld(new THREE.Vector3(...anchor.position));
    if (!object.geometry.boundingSphere) object.geometry.computeBoundingSphere();
    const markerRadius = Math.max(object.geometry.boundingSphere?.radius || 0, 1e-6) * 0.02;
    const addMarker = point => {
      const geometry = new THREE.SphereGeometry(markerRadius, 10, 8);
      const material = new THREE.MeshBasicMaterial({ color: 0x38d9ff, depthTest: false });
      const marker = new THREE.Mesh(geometry, material);
      marker.position.copy(point);
      marker.renderOrder = 20;
      this.overlay.add(marker);
    };
    const addLine = (anchors, closed, color = 0xffc15a) => {
      if (anchors.length < 2) return;
      const points = anchors.map(world);
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const material = new THREE.LineBasicMaterial({ color, depthTest: false, linewidth: 2 });
      const line = closed
        ? new THREE.LineLoop(geometry, material)
        : new THREE.Line(geometry, material);
      line.renderOrder = 19;
      this.overlay.add(line);
    };
    for (const item of items) {
      item.anchors.forEach(anchor => addMarker(world(anchor)));
      if (item.type !== "point") addLine(item.anchors, item.closed);
    }
    this.draft.forEach(anchor => addMarker(world(anchor)));
    addLine(this.draft, this.mode === "closed-contour");
  }

  dispose() {
    const element = this.renderer.domElement;
    element.removeEventListener("pointerdown", this._onPointerDown);
    element.removeEventListener("pointermove", this._onPointerMove);
    element.removeEventListener("pointerup", this._onPointerUp);
    element.removeEventListener("pointercancel", this._onPointerCancel);
    element.removeEventListener("lostpointercapture", this._onPointerCancel);
    this.setMode("none");
    this.clear();
    this.scene.remove(this.overlay);
  }
}
