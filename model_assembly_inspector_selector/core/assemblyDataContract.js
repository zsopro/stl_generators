/**
 * Model Assembly Inspector & Selector — Assembly Data Contract v1.
 * Canonical, format-neutral representation. Source geometry is never mutated.
 */
export const ASSEMBLY_CONTRACT_VERSION = "1.0.0";
const finite3 = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
const matrix4 = value => Array.isArray(value) && value.length === 16 && value.every(Number.isFinite);

export function createAssemblyDocument(input = {}) {
  if (!input || typeof input !== "object") throw new TypeError("Assembly input must be an object.");
  const source = input.source || {};
  const components = Array.isArray(input.components) ? input.components : [];
  const ids = new Set();
  const normalized = components.map((item, index) => {
    const id = String(item.id ?? "");
    if (!id || ids.has(id)) throw new Error("Every assembly component needs a unique, non-empty id.");
    ids.add(id);
    const bounds = item.bounds || {};
    const size = bounds.size || [0, 0, 0];
    const min = bounds.min || [0, 0, 0];
    const max = bounds.max || size;
    if (!finite3(size) || !finite3(min) || !finite3(max)) throw new Error(`Invalid bounds for component ${id}.`);
    const transform = item.transform || {};
    const localMatrix = transform.localMatrix || [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
    const worldMatrix = transform.worldMatrix || localMatrix;
    if (!matrix4(localMatrix) || !matrix4(worldMatrix)) throw new Error(`Invalid transform for component ${id}.`);
    const geometry = item.geometry || null;
    if (geometry && (!(geometry.positions instanceof Float32Array || Array.isArray(geometry.positions)) ||
      !(geometry.indices instanceof Uint32Array || Array.isArray(geometry.indices)))) {
      throw new Error(`Invalid geometry buffers for component ${id}.`);
    }
    return Object.freeze({
      id, name: String(item.name || `Object ${index + 1}`), kind: item.kind || "mesh",
      parentId: item.parentId == null ? null : String(item.parentId),
      childIds: Object.freeze([...(item.childIds || [])].map(String)),
      transform: Object.freeze({ localMatrix: Object.freeze([...localMatrix]), worldMatrix: Object.freeze([...worldMatrix]) }),
      bounds: Object.freeze({ min: Object.freeze([...min]), max: Object.freeze([...max]), size: Object.freeze([...size]) }),
      geometry, materialIds: Object.freeze([...(item.materialIds || [])].map(String)),
      triangleCount: Number.isSafeInteger(item.triangleCount) ? item.triangleCount : geometry ? Math.floor(geometry.indices.length / 3) : 0,
      vertexCount: Number.isSafeInteger(item.vertexCount) ? item.vertexCount : geometry ? geometry.positions.length / 3 : 0,
      visible: item.visible !== false, selectable: item.selectable !== false,
      metadata: Object.freeze({ ...(item.metadata || {}) })
    });
  });
  for (const component of normalized) {
    if (component.parentId && !ids.has(component.parentId)) throw new Error(`Unknown parent ${component.parentId} for ${component.id}.`);
    for (const childId of component.childIds) if (!ids.has(childId)) throw new Error(`Unknown child ${childId} for ${component.id}.`);
  }
  const materialIds = new Set((input.materials || []).map(material => String(material.id)));
  for (const component of normalized) for (const id of component.materialIds) {
    if (materialIds.size && !materialIds.has(id)) throw new Error(`Unknown material ${id} on component ${component.id}.`);
  }
  return Object.freeze({
    contractVersion: ASSEMBLY_CONTRACT_VERSION,
    id: String(input.id || globalThis.crypto?.randomUUID?.() || `assembly-${Date.now()}`),
    name: String(input.name || source.name || "Untitled assembly"),
    source: Object.freeze({ name: String(source.name || ""), format: String(source.format || "unknown").toLowerCase(),
      sizeBytes: Number.isFinite(source.sizeBytes) ? source.sizeBytes : null, unit: source.unit || "unknown",
      checksum: source.checksum || null }),
    components: Object.freeze(normalized),
    materials: Object.freeze((input.materials || []).map(item => Object.freeze({ ...item, id: String(item.id) }))),
    roots: Object.freeze(normalized.filter(item => !item.parentId).map(item => item.id)),
    warnings: Object.freeze([...(input.warnings || [])].map(String)),
    metadata: Object.freeze({ ...(input.metadata || {}) })
  });
}

export function getAssemblyComponent(assembly, id) {
  return assembly.components.find(item => item.id === String(id)) || null;
}
export function getAssemblySelection(assembly, ids) {
  const selected = new Set([...ids].map(String));
  return assembly.components.filter(item => selected.has(item.id) && item.selectable);
}
