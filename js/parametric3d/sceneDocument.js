/** Versioned, renderer-independent document model for the Parametric 3D Studio. */
export const PARAMETRIC_SCENE_SCHEMA_VERSION = 1;
const PRIMITIVE_TYPES = new Set(["box", "cylinder", "sphere", "cone"]);
const DEFAULT_GROUPS = () => [];
const DEFAULT_TRANSFORM = () => ({ position: [0, 0, 0], rotationDeg: [0, 0, 0], scale: [1, 1, 1] });

function finiteVector(value, label, { positive = false } = {}) {
  if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) {
    throw new TypeError(`Parametric Scene: ${label} must be a finite XYZ vector.`);
  }
  if (positive && value.some(component => component <= 0)) {
    throw new RangeError(`Parametric Scene: ${label} components must be greater than zero.`);
  }
}
function normalizeParameters(type, parameters = {}) {
  const p = { ...parameters };
  const positive = (key, fallback) => {
    p[key] = Number(p[key] ?? fallback);
    if (!Number.isFinite(p[key]) || p[key] <= 0) throw new RangeError(`Parametric Scene: ${type} ${key} must be positive.`);
  };
  const segments = (key, fallback, min, max) => {
    p[key] = Number(p[key] ?? fallback);
    if (!Number.isInteger(p[key]) || p[key] < min || p[key] > max) {
      throw new RangeError(`Parametric Scene: ${type} ${key} must be an integer between ${min} and ${max}.`);
    }
  };
  if (type === "box") { positive("widthMm", 20); positive("depthMm", 20); positive("heightMm", 20); }
  if (type === "cylinder") {
    p.radiusTopMm = Number(p.radiusTopMm ?? 10);
    if (!Number.isFinite(p.radiusTopMm) || p.radiusTopMm < 0) throw new RangeError("Parametric Scene: cylinder radiusTopMm must be zero or positive.");
    positive("radiusBottomMm", 10); positive("heightMm", 20);
    segments("radialSegments", 32, 3, 256);
  }
  if (type === "cone") { positive("radiusMm", 10); positive("heightMm", 20); segments("radialSegments", 32, 3, 256); }
  if (type === "sphere") { positive("radiusMm", 10); segments("widthSegments", 32, 3, 256); segments("heightSegments", 16, 2, 256); }
  return p;
}
function normalizeObject(object, index) {
  if (!object || typeof object !== "object") throw new TypeError(`Parametric Scene: object ${index} is invalid.`);
  const id = String(object.id || "").trim();
  if (!id) throw new TypeError(`Parametric Scene: object ${index} requires an id.`);
  if (!PRIMITIVE_TYPES.has(object.type)) throw new TypeError(`Parametric Scene: unsupported primitive type ${object.type}.`);
  const transform = object.transform || DEFAULT_TRANSFORM();
  finiteVector(transform.position, `${id}.position`);
  finiteVector(transform.rotationDeg, `${id}.rotationDeg`);
  finiteVector(transform.scale, `${id}.scale`, { positive: true });
  return {
    id, name: String(object.name || `Object ${index + 1}`), type: object.type, groupId: object.groupId == null ? null : String(object.groupId),
    parameters: normalizeParameters(object.type, object.parameters),
    transform: { position: [...transform.position], rotationDeg: [...transform.rotationDeg], scale: [...transform.scale] },
    visible: object.visible !== false, locked: object.locked === true
  };
}
export function createParametricScene({ id, name = "Untitled parametric scene", objects = [] } = {}) {
  const scene = { schemaVersion: PARAMETRIC_SCENE_SCHEMA_VERSION, id: String(id || `scene-${Date.now().toString(36)}`), name: String(name), unit: "mm", objects: objects.map(normalizeObject) };
  validateParametricScene(scene);
  return scene;
}
export function validateParametricScene(scene) {
  if (!scene || scene.schemaVersion !== PARAMETRIC_SCENE_SCHEMA_VERSION) throw new Error("Parametric Scene: unsupported or missing schema version.");
  if (!scene.id || scene.unit !== "mm" || !Array.isArray(scene.objects)) throw new TypeError("Parametric Scene: id, mm unit and objects are required.");
  const ids = new Set();
  scene.objects.forEach((object, index) => {
    const normalized = normalizeObject(object, index);
    if (ids.has(normalized.id)) throw new Error(`Parametric Scene: duplicate object id ${normalized.id}.`);
    ids.add(normalized.id);
  });
  return { valid: true, objectCount: scene.objects.length, schemaVersion: scene.schemaVersion };
}
export function addParametricObject(scene, object) {
  validateParametricScene(scene);
  const normalized = normalizeObject(object, scene.objects.length);
  if (scene.objects.some(item => item.id === normalized.id)) throw new Error(`Parametric Scene: duplicate object id ${normalized.id}.`);
  return { ...scene, objects: [...scene.objects, normalized] };
}
export function updateParametricObject(scene, objectId, patch) {
  validateParametricScene(scene);
  let found = false;
  const objects = scene.objects.map(object => {
    if (object.id !== objectId) return object;
    found = true;
    return normalizeObject({ ...object, ...patch, parameters: patch.parameters ? { ...object.parameters, ...patch.parameters } : object.parameters,
      transform: patch.transform ? { ...object.transform, ...patch.transform } : object.transform }, 0);
  });
  if (!found) throw new Error(`Parametric Scene: object ${objectId} was not found.`);
  return { ...scene, objects };
}
export function removeParametricObject(scene, objectId) {
  validateParametricScene(scene);
  if (!scene.objects.some(object => object.id === objectId)) return scene;
  const objects = scene.objects.filter(object => object.id !== objectId);\n  const groups = (scene.groups || []).filter(group => objects.some(object => object.groupId === group.id));\n  return { ...scene, objects, groups };
}
export function cloneParametricScene(scene) {
  validateParametricScene(scene);
  return createParametricScene(JSON.parse(JSON.stringify(scene)));
}
