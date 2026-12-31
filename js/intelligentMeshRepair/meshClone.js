/**
 * Defensive cloning for the plain-data mesh contract used by Intelligent Mesh Repair.
 *
 * Supported values: primitives, arrays, plain objects, ArrayBuffer, DataView and
 * typed arrays. Class instances, accessors, functions, symbols and host objects
 * (File, Blob, DOM nodes, Three.js objects, etc.) are intentionally rejected.
 */
function cloneValue(value, seen) {
  if (value === null || (typeof value !== "object" && typeof value !== "function")) {
    if (typeof value === "function" || typeof value === "symbol") {
      throw new TypeError("A mesh metadata only supports serializable plain-data values.");
    }
    return value;
  }
  if (typeof value === "function") {
    throw new TypeError("Functions are not supported in mesh data.");
  }
  if (seen.has(value)) return seen.get(value);

  if (value instanceof ArrayBuffer) {
    const copy = value.slice(0);
    seen.set(value, copy);
    return copy;
  }

  if (ArrayBuffer.isView(value)) {
    const buffer = cloneValue(value.buffer, seen);
    let copy;
    if (value instanceof DataView) {
      copy = new DataView(buffer, value.byteOffset, value.byteLength);
    } else {
      const Constructor = value.constructor;
      if (typeof Constructor !== "function" || !Number.isInteger(Constructor.BYTES_PER_ELEMENT)) {
        throw new TypeError("Unsupported typed-array implementation in mesh data.");
      }
      copy = new Constructor(buffer, value.byteOffset, value.length);
    }
    seen.set(value, copy);
    return copy;
  }

  if (Array.isArray(value)) {
    const copy = new Array(value.length);
    seen.set(value, copy);
    for (const key of Object.keys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor)) {
        throw new TypeError("Accessor properties are not supported in mesh data.");
      }
      copy[key] = cloneValue(descriptor.value, seen);
    }
    return copy;
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("Only plain objects are supported in mesh data; host and class instances must stay outside the mesh.");
  }

  const copy = Object.create(prototype);
  seen.set(value, copy);
  for (const key of Object.keys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !("value" in descriptor)) {
      throw new TypeError("Accessor properties are not supported in mesh data.");
    }
    copy[key] = cloneValue(descriptor.value, seen);
  }
  return copy;
}

/**
 * Returns an independent copy of a mesh and all supported nested attributes.
 * Shared ArrayBuffer relationships between views are preserved within the copy.
 */
export function cloneMeshData(mesh) {
  if (!mesh || typeof mesh !== "object" || Array.isArray(mesh)) {
    throw new TypeError("A mesh must be a plain object.");
  }
  return cloneValue(mesh, new WeakMap());
}

/**
 * Independent copy of any supported plain-data value, including arrays such as
 * the diagnostic check lists returned by inspectStudioMesh().
 */
export function clonePlainData(value) {
  return cloneValue(value, new WeakMap());
}
