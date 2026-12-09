/**
 * Shared 3D Studio Core boundary.
 * Owns the canonical model-data contract and the single geometry-build entry point.
 * Generator algorithms remain independent; this adapter deliberately preserves their existing output.
 */
import { buildStudioModelData } from "./modelBuilder.js";
import { buildSmoothSolidMeshArrays, buildSmoothThreeGeometry } from "./solidGeometryBuilder.js";

const REQUIRED_GRIDS = ["frontZ", "backZ", "lumGrid", "mask", "thicknessGrid"];

export function validateStudioModelData(model, { requireColors = false } = {}) {
  if (!model || typeof model !== "object") throw new TypeError("Studio Core: model data is required.");
  const cols = Number(model.cols), rows = Number(model.rows);
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 2 || rows < 2) {
    throw new Error("Studio Core: invalid model grid dimensions.");
  }
  const count = cols * rows;
  for (const key of REQUIRED_GRIDS) {
    const value = model[key];
    if (!value || typeof value.length !== "number" || value.length !== count) {
      throw new Error(`Studio Core: ${key} must contain exactly ${count} grid values.`);
    }
  }
  if (!model.rgbGrid || typeof model.rgbGrid.length !== "number" || model.rgbGrid.length !== count * 3) {
    throw new Error(`Studio Core: rgbGrid must contain exactly ${count} RGB triplets (${count * 3} channel values).`);
  }
  if (requireColors && !model.rgbGrid) throw new Error("Studio Core: color data is required for this operation.");
  for (const key of ["widthMm", "heightMm", "artWidthMm", "artHeightMm"]) {
    if (!Number.isFinite(Number(model[key])) || Number(model[key]) <= 0) {
      throw new Error(`Studio Core: ${key} must be a positive finite number.`);
    }
  }
  if (!model.mode || !["lithophane", "emboss"].includes(model.mode)) {
    throw new Error("Studio Core: unsupported generator mode.");
  }
  return { cols, rows, sampleCount: count, mode: model.mode };
}

export function createStudioModelData(sourceImage, generatorState) {
  if (!sourceImage) throw new Error("Studio Core: source image is required.");
  const model = buildStudioModelData(sourceImage, generatorState);
  validateStudioModelData(model);
  return model;
}

export function buildStudioMesh(modelData) {
  validateStudioModelData(modelData);
  const mesh = buildSmoothSolidMeshArrays(modelData);
  if (!mesh || !mesh.positions || !mesh.indices) throw new Error("Studio Core: geometry builder returned an invalid mesh.");
  if (mesh.positions.length === 0 || mesh.indices.length === 0 || mesh.indices.length % 3 !== 0) {
    throw new Error("Studio Core: generated mesh is empty or has an invalid triangle index count.");
  }
  const vertexCount = mesh.positions.length / 3;
  for (let i = 0; i < mesh.positions.length; i++) {
    if (!Number.isFinite(mesh.positions[i])) throw new Error(`Studio Core: non-finite vertex coordinate at ${i}.`);
  }
  for (let i = 0; i < mesh.indices.length; i++) {
    const index = mesh.indices[i];
    if (!Number.isInteger(index) || index < 0 || index >= vertexCount) {
      throw new Error(`Studio Core: out-of-range mesh index at ${i}.`);
    }
  }
  return { ...mesh, vertexCount, triangleCount: mesh.indices.length / 3, bounds: calculateBounds(mesh.positions) };
}

export function calculateBounds(positions) {
  if (!positions || positions.length < 3 || positions.length % 3 !== 0) throw new Error("Studio Core: invalid position buffer.");
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const value = positions[i + axis];
      if (!Number.isFinite(value)) throw new Error("Studio Core: non-finite position encountered.");
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
  }
  return { min, max, size: max.map((value, axis) => value - min[axis]) };
}

export function getStudioCoreInfo(modelData) {
  const model = validateStudioModelData(modelData);
  return { ...model, frameEnabled: Boolean(modelData.frameEnabled), twoSided: Boolean(modelData.twoSided),
    hasColorPalette: Array.isArray(modelData.paletteColors) && modelData.paletteColors.length > 0 };
}
export function buildStudioThreeGeometry(modelData) {
  validateStudioModelData(modelData);
  const geometry = buildSmoothThreeGeometry(modelData);
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  if (!position || position.count === 0 || !index || index.count === 0 || index.count % 3 !== 0) {
    geometry.dispose(); throw new Error("Studio Core: generated preview geometry is empty or incomplete.");
  }
  for (let i = 0; i < position.count; i++) {
    if (!Number.isFinite(position.getX(i)) || !Number.isFinite(position.getY(i)) || !Number.isFinite(position.getZ(i))) {
      geometry.dispose(); throw new Error(`Studio Core: invalid preview vertex at ${i}.`);
    }
  }
  for (let i = 0; i < index.count; i++) {
    const value = index.getX(i);
    if (!Number.isInteger(value) || value < 0 || value >= position.count) {
      geometry.dispose(); throw new Error(`Studio Core: invalid preview index at ${i}.`);
    }
  }
  return geometry;
}
