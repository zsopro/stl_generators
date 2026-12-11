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

function addBudget(budget, amount) {
  budget.used += amount;
  if (budget.used > budget.maxLength) {
    throw new RangeError("Canonical mesh fingerprint input exceeds the configured byte limit.");
  }
}

function canonicalValue(value, active, budget) {
  if (value === null) { addBudget(budget, 4); return "null"; }
  if (value === undefined) { addBudget(budget, 9); return "undefined"; }
  if (typeof value === "string") {
    const encoded = JSON.stringify(value);
    addBudget(budget, encoded.length);
    return encoded;
  }
  if (typeof value === "boolean") { addBudget(budget, value ? 4 : 5); return value ? "true" : "false"; }
  if (typeof value === "number") {
    const encoded = "number:" + encodeNumber(value);
    addBudget(budget, encoded.length);
    return encoded;
  }
  if (typeof value === "bigint") {
    const encoded = "bigint:" + value.toString();
    addBudget(budget, encoded.length);
    return encoded;
  }
  if (typeof value === "function" || typeof value === "symbol") {
    throw new TypeError("Fingerprint input must contain only plain mesh data.");
  }
  if (active.has(value)) throw new TypeError("Cyclic mesh data cannot be fingerprinted.");
  active.add(value);
  let result;
  if (value instanceof ArrayBuffer) {
    const bytes = new Uint8Array(value);
    addBudget(budget, 13 + bytes.length * 2);
    let hex = "";
    for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
    result = "ArrayBuffer[" + hex + "]";
  } else if (ArrayBuffer.isView(value)) {
    if (value instanceof DataView) {
      const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
      addBudget(budget, 10 + bytes.length * 2);
      let hex = "";
      for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
      result = "DataView[" + hex + "]";
    } else {
      const parts = [];
      let innerLength = 0;
      for (const item of value) {
        const part = typeof item === "bigint" ? item.toString() + "n" : encodeNumber(item);
        parts.push(part);
        innerLength += part.length;
      }
      addBudget(budget, value.constructor.name.length + 2 + innerLength + Math.max(0, value.length - 1));
      result = value.constructor.name + "[" + parts.join(",") + "]";
    }
  } else if (Array.isArray(value)) {
    const parts = [];
    for (let index = 0; index < value.length; index++) {
      const hasIndex = Object.prototype.hasOwnProperty.call(value, index);
      const part = hasIndex ? canonicalValue(value[index], active, budget) : "<hole>";
      if (!hasIndex) addBudget(budget, part.length);
      parts.push(part);
    }
    addBudget(budget, 7 + Math.max(0, value.length - 1));
    result = "Array[" + parts.join(",") + "]";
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
      const encodedKey = JSON.stringify(key);
      const encodedValue = canonicalValue(descriptor.value, active, budget);
      addBudget(budget, encodedKey.length + 1);
      return encodedKey + ":" + encodedValue;
    });
    addBudget(budget, 8 + Math.max(0, entries.length - 1));
    result = "Object{" + entries.join(",") + "}";
  }
  active.delete(value);
  return result;
}

export function stableSerialize(value, { maxLength = Number.POSITIVE_INFINITY } = {}) {
  if (!(maxLength > 0)) throw new RangeError("maxLength must be positive.");
  return canonicalValue(value, new WeakSet(), { maxLength, used: 0 });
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
  const prefix = VERSION + "\n";
  if (maxBytes <= prefix.length) {
    throw new RangeError("Canonical mesh fingerprint input exceeds the configured byte limit.");
  }
  const canonical = prefix + stableSerialize(mesh, { maxLength: maxBytes - prefix.length });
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
