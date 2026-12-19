/**
 * MAIS — Assembly Data Contract v2.
 *
 * Canonical, format-neutral assembly representation.
 * Matrix convention: 4x4 column-major arrays, matching glTF/WebGL conventions.
 * Coordinates are retained in source units; normalizedUnit is descriptive only.
 * Geometry buffers are treated as immutable by convention and are never mutated here.
 */
export const ASSEMBLY_CONTRACT_VERSION = "2.0.0";
export const ASSEMBLY_CONTRACT_SUPPORTED_VERSIONS = Object.freeze(["1.0.0", "2.0.0"]);
export const MATRIX_CONVENTION = "column-major";

const IDENTITY = Object.freeze([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
const finite3 = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
const matrix4 = value => (Array.isArray(value) || value instanceof Float32Array || value instanceof Float64Array)
  && value.length === 16 && Array.from(value).every(Number.isFinite);
const nonEmptyString = value => typeof value === "string" && value.trim().length > 0;
const cloneRecord = value => value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};

function normalizeGeometry(geometry, id) {
  if (!geometry) return null;
  const positions = geometry.positions;
  const indices = geometry.indices;
  if (!(positions instanceof Float32Array || Array.isArray(positions) || positions instanceof Float64Array)
    || !(indices instanceof Uint32Array || Array.isArray(indices))) {
    throw new Error(`Invalid geometry buffers for component ${id}.`);
  }
  if (positions.length % 3 !== 0 || indices.length % 3 !== 0) {
    throw new Error(`Geometry buffers must contain complete vertices and triangles for component ${id}.`);
  }
  for (const value of positions) if (!Number.isFinite(value)) throw new Error(`Non-finite vertex coordinate in component ${id}.`);
  const vertexCount = positions.length / 3;
  for (const index of indices) {
    if (!Number.isSafeInteger(index) || index < 0 || index >= vertexCount) {
      throw new Error(`Invalid vertex index in component ${id}.`);
    }
  }
  return geometry;
}

function normalizeBounds(bounds, id) {
  const value = bounds || {};
  const size = value.size || [0,0,0];
  const min = value.min || [0,0,0];
  const max = value.max || size;
  if (!finite3(size) || !finite3(min) || !finite3(max)) throw new Error(`Invalid bounds for component ${id}.`);
  if (size.some(v => v < 0) || min.some((v,i) => max[i] < v)) throw new Error(`Inconsistent bounds for component ${id}.`);
  return Object.freeze({ min: Object.freeze([...min]), max: Object.freeze([...max]), size: Object.freeze([...size]) });
}

function normalizeMaterial(item, index) {
  const material = cloneRecord(item);
  const id = String(material.id ?? `material-${index + 1}`);
  let color = material.baseColor ?? material.color ?? null;
  if(typeof color==="string"&&/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(color)){
    const hex=color.slice(1),channels=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255);
    color=[...channels,hex.length===8?parseInt(hex.slice(6,8),16)/255:1];
  }
  if (color !== null && (!Array.isArray(color) || ![3,4].includes(color.length) || !color.every(Number.isFinite))) {
    throw new Error(`Invalid base color for material ${id}.`);
  }
  const metallic = material.metallicFactor ?? material.metallic;
  const roughness = material.roughnessFactor ?? material.roughness;
  for (const [label, value] of [["metallic", metallic], ["roughness", roughness], ["opacity", material.opacity]]) {
    if (value !== undefined && value !== null && (!Number.isFinite(value) || value < 0 || value > 1)) {
      throw new Error(`Invalid ${label} value for material ${id}.`);
    }
  }
  return Object.freeze({
    ...material, id, name: String(material.name || id),
    baseColor: color ? Object.freeze([...color]) : null,
    metallicFactor: metallic ?? null, roughnessFactor: roughness ?? null,
    textureIds: Object.freeze([...(material.textureIds || [])].map(String)),
    metadata: Object.freeze(cloneRecord(material.metadata))
  });
}

function validateHierarchy(components) {
  const byId = new Map(components.map(item => [item.id, item]));
  const parents = new Map(components.map(item => [item.id, item.parentId]));
  for (const component of components) {
    if (component.parentId && !byId.has(component.parentId)) {
      throw new Error(`Unknown parent ${component.parentId} for ${component.id}.`);
    }
    for (const childId of component.childIds) {
      if (!byId.has(childId)) throw new Error(`Unknown child ${childId} for ${component.id}.`);
      if (parents.get(childId) !== component.id) {
        throw new Error(`Parent/child relationship mismatch between ${component.id} and ${childId}.`);
      }
    }
  }
  const state = new Map();
  const visit = id => {
    if (state.get(id) === 1) throw new Error(`Assembly hierarchy cycle detected at ${id}.`);
    if (state.get(id) === 2) return;
    state.set(id, 1);
    const item = byId.get(id);
    for (const childId of item.childIds) visit(childId);
    state.set(id, 2);
  };
  for (const item of components) visit(item.id);
}

export function createAssemblyDocument(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("Assembly input must be an object.");
  const source = cloneRecord(input.source);
  const rawComponents = Array.isArray(input.components) ? input.components : [];
  const ids = new Set();
  for (const item of rawComponents) {
    const id = String(item?.id ?? "");
    if (!id || ids.has(id)) throw new Error("Every assembly component needs a unique, non-empty id.");
    ids.add(id);
  }

  const childrenByParent = new Map();
  for (const item of rawComponents) {
    if (item.parentId != null) {
      const parentId = String(item.parentId);
      if (!childrenByParent.has(parentId)) childrenByParent.set(parentId, []);
      childrenByParent.get(parentId).push(String(item.id));
    }
  }

  const components = rawComponents.map((item, index) => {
    const id = String(item.id);
    const transform = cloneRecord(item.transform);
    const localMatrix = transform.localMatrix || IDENTITY;
    const worldMatrix = transform.worldMatrix || localMatrix;
    if (!matrix4(localMatrix) || !matrix4(worldMatrix)) throw new Error(`Invalid transform for component ${id}.`);
    const parentId = item.parentId == null ? null : String(item.parentId);
    const derivedChildren = childrenByParent.get(id) || [];
    const declaredChildren = item.childIds == null ? [] : [...item.childIds].map(String);
    if (new Set(declaredChildren).size !== declaredChildren.length) throw new Error(`Duplicate child reference in component ${id}.`);
    const providedChildren = [...new Set([...declaredChildren, ...derivedChildren])];
    const geometry = normalizeGeometry(item.geometry, id);
    const geometryId = item.geometryId == null ? null : String(item.geometryId);
    const bounds = normalizeBounds(item.bounds, id);
    const kind = String(item.kind || (geometry || geometryId ? "mesh" : "node"));
    const triangleCount = item.triangleCount ?? (geometry ? geometry.indices.length / 3 : 0);
    const vertexCount = item.vertexCount ?? (geometry ? geometry.positions.length / 3 : 0);
    if (!Number.isSafeInteger(triangleCount) || triangleCount < 0 || !Number.isSafeInteger(vertexCount) || vertexCount < 0) {
      throw new Error(`Invalid geometry counts for component ${id}.`);
    }
    return Object.freeze({
      id, name: String(item.name || `Object ${index + 1}`), kind,
      parentId, childIds: Object.freeze(providedChildren),
      transform: Object.freeze({
        localMatrix: Object.freeze(Array.from(localMatrix)),
        worldMatrix: Object.freeze(Array.from(worldMatrix)),
        matrixConvention: MATRIX_CONVENTION,
        translation: finite3(transform.translation) ? Object.freeze([...transform.translation]) : null,
        rotation: Array.isArray(transform.rotation) && transform.rotation.length === 4 && transform.rotation.every(Number.isFinite)
          ? Object.freeze([...transform.rotation]) : null,
        scale: finite3(transform.scale) ? Object.freeze([...transform.scale]) : null
      }),
      geometry, geometryId, bounds,
      materialIds: Object.freeze([...(item.materialIds || [])].map(String)),
      triangleCount, vertexCount,
      visible: item.visible !== false, selectable: item.selectable !== false,
      sourceRef: Object.freeze(cloneRecord(item.sourceRef)),
      metadata: Object.freeze(cloneRecord(item.metadata))
    });
  });
  validateHierarchy(components);

  const materials = (input.materials || []).map(normalizeMaterial);
  const materialIds = new Set(materials.map(item => item.id));
  if(materialIds.size!==materials.length) throw new Error("Duplicate material ID in assembly.");
  for (const component of components) for (const id of component.materialIds) {
    if (!materialIds.has(id)) throw new Error(`Unknown material ${id} on component ${component.id}.`);
  }

  const textures = (input.textures || []).map((item, index) => {
    const texture = cloneRecord(item);
    const id = String(texture.id ?? `texture-${index + 1}`);
    return Object.freeze({ ...texture, id, metadata: Object.freeze(cloneRecord(texture.metadata)) });
  });
  const textureIds = new Set(textures.map(item => item.id));
  if(textureIds.size!==textures.length) throw new Error("Duplicate texture ID in assembly.");
  for (const material of materials) for (const id of material.textureIds) {
    if (!textureIds.has(id)) throw new Error(`Unknown texture ${id} on material ${material.id}.`);
  }

  const geometries = (input.geometries || []).map((item, index) => {
    const geometry = cloneRecord(item);
    const id = String(geometry.id ?? `geometry-${index + 1}`);
    if (geometry.positions || geometry.indices) normalizeGeometry(geometry, id);
    return Object.freeze({ ...geometry, id });
  });
  const geometryIds = new Set(geometries.map(item => item.id));
  if(geometryIds.size!==geometries.length) throw new Error("Duplicate geometry ID in assembly.");
  for (const component of components) {
    if (component.geometryId && !geometryIds.has(component.geometryId)) {
      throw new Error(`Unknown geometry ${component.geometryId} on component ${component.id}.`);
    }
  }

  const capabilities = Object.freeze({
    nativeHierarchy: source.format === "stl" ? false : Boolean(source.capabilities?.nativeHierarchy),
    preservesTransforms: Boolean(source.capabilities?.preservesTransforms),
    preservesMaterials: Boolean(source.capabilities?.preservesMaterials),
    preservesTextures: Boolean(source.capabilities?.preservesTextures),
    supportsInstances: Boolean(source.capabilities?.supportsInstances),
    ...(cloneRecord(source.capabilities))
  });
  return Object.freeze({
    contractVersion: ASSEMBLY_CONTRACT_VERSION,
    id: String(input.id || globalThis.crypto?.randomUUID?.() || `assembly-${Date.now()}`),
    name: String(input.name || source.name || "Untitled assembly"),
    source: Object.freeze({
      name: String(source.name || ""), format: String(source.format || "unknown").toLowerCase(),
      sizeBytes: Number.isFinite(source.sizeBytes) ? source.sizeBytes : null,
      unit: String(source.unit || "unknown"), normalizedUnit: String(source.normalizedUnit || "mm"),
      coordinateSystem: String(source.coordinateSystem || "unknown"),
      upAxis: String(source.upAxis || "unknown"), handedness: String(source.handedness || "unknown"),
      checksum: source.checksum || null, capabilities
    }),
    components: Object.freeze(components),
    geometries: Object.freeze(geometries),
    materials: Object.freeze(materials),
    textures: Object.freeze(textures),
    roots: Object.freeze(components.filter(item => !item.parentId).map(item => item.id)),
    warnings: Object.freeze([...(input.warnings || [])].map(String)),
    metadata: Object.freeze(cloneRecord(input.metadata))
  });
}

export function getAssemblyComponent(assembly, id) {
  return assembly.components.find(item => item.id === String(id)) || null;
}
export function getAssemblySelection(assembly, ids) {
  const selected = new Set([...ids].map(String));
  return assembly.components.filter(item => selected.has(item.id) && item.selectable);
}
