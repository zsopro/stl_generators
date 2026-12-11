import { TextEncoder } from "./textEncoding.js";

const ALGORITHM = "SHA-256";
const VERSION = "mesh-canonical-v1";

function encodeNumber(value) {
  if (Number.isNaN(value)) return "NaN";
  if (value === Infinity) return "+Infinity";
  if (value === -Infinity) return "-Infinity";
  if (Object.is(value, -0)) return "-0";
  return String(value);
}

function canonicalValue(value, active) {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return "number:" + encodeNumber(value);
  if (typeof value === "bigint") return "bigint:" + value.toString();
  if (typeof value === "function" || typeof value === "symbol") {
    throw new TypeError("Fingerprint input must contain only plain mesh data.");
  }
  if (active.has(value)) throw new TypeError("Cyclic mesh data cannot be fingerprinted.");
  active.add(value);
  let result;
  if (value instanceof ArrayBuffer) {
    const bytes = new Uint8Array(value);
    result = "ArrayBuffer[" + Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("") + "]";
  } else if (ArrayBuffer.isView(value)) {
    if (value instanceof DataView) {
      const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      result = "DataView[" + Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("") + "]";
    } else {
      result = value.constructor.name + "[" +
        Array.from(value, item => typeof item === "bigint" ? item.toString() + "n" : encodeNumber(item)).join(",") + "]";
    }
  } else if (Array.isArray(value)) {
    result = "Array[" + Array.from({ length: value.length }, (_, index) =>
      Object.prototype.hasOwnProperty.call(value, index)
        ? canonicalValue(value[index], active)
        : "<hole>"
    ).join(",") + "]";
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError("Fingerprint input supports only plain objects and mesh array types.");
    }
    const entries = Object.keys(value).sort().map(key => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor)) {
        throw new TypeError("Accessor properties cannot be fingerprinted.");
      }
      return JSON.stringify(key) + ":" + canonicalValue(descriptor.value, active);
    });
    result = "Object{" + entries.join(",") + "}";
  }
  active.delete(value);
  return result;
}

export function stableSerialize(value) {
  return canonicalValue(value, new WeakSet());
}

export async function sha256Hex(value) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle || typeof subtle.digest !== "function") {
    throw new Error("A SHA-256 Web Crypto implementation is required for mesh provenance.");
  }
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  const digest = await subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Content fingerprint for the complete plain-data mesh, including geometry,
 * topology, vertex attributes, material assignments and plain metadata.
 * Object key order is normalized; typed-array type and values remain significant.
 */
export async function fingerprintMesh(mesh, { maxBytes = 256 * 1024 * 1024 } = {}) {
  if (!mesh || typeof mesh !== "object" || Array.isArray(mesh)) {
    throw new TypeError("A mesh object is required to calculate its fingerprint.");
  }
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new RangeError("maxBytes must be a positive safe integer.");
  }
  const canonical = VERSION + "\n" + stableSerialize(mesh);
  const bytes = new TextEncoder().encode(canonical);
  if (bytes.byteLength > maxBytes) {
    throw new RangeError("Canonical mesh fingerprint input exceeds the configured byte limit.");
  }
  return {
    algorithm: ALGORITHM,
    version: VERSION,
    digest: await sha256Hex(bytes),
    byteLength: bytes.byteLength
  };
}

export async function verifyMeshFingerprint(mesh, expected, options = {}) {
  if (!expected || expected.algorithm !== ALGORITHM || expected.version !== VERSION ||
      !/^[a-f0-9]{64}$/.test(expected.digest ?? "")) return false;
  const actual = await fingerprintMesh(mesh, options);
  return actual.digest === expected.digest && actual.byteLength === expected.byteLength;
}
