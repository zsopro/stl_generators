const TYPED_ARRAYS = Object.freeze({
  Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array,
  Int32Array, Uint32Array, Float32Array, Float64Array,
  ...(typeof BigInt64Array === "function" ? { BigInt64Array } : {}),
  ...(typeof BigUint64Array === "function" ? { BigUint64Array } : {})
});
const SCHEMA_VERSION = "imr-repair-session-v1";

export function encodeSessionData(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value)) throw new TypeError("Session persistence does not support cyclic values.");
  seen.add(value);
  let result;
  if (value instanceof ArrayBuffer) {
    result = { $type: "ArrayBuffer", bytes: Array.from(new Uint8Array(value)) };
  } else if (value instanceof DataView) {
    result = { $type: "DataView", bytes: Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)) };
  } else if (ArrayBuffer.isView(value)) {
    const name = value.constructor.name;
    if (!Object.hasOwn(TYPED_ARRAYS, name)) throw new TypeError("Unsupported typed-array type in session bundle.");
    result = { $type: name, values: Array.from(value, item => typeof item === "bigint" ? item.toString() : item) };
  } else if (Array.isArray(value)) {
    result = value.map(item => encodeSessionData(item, seen));
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) throw new TypeError("Session persistence accepts plain objects only.");
    result = Object.create(null);
    for (const key of Object.keys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !("value" in descriptor)) throw new TypeError("Session persistence rejects accessor properties.");
      Object.defineProperty(result, key, {
        value: encodeSessionData(descriptor.value, seen),
        enumerable: true, writable: true, configurable: true
      });
    }
  }
  seen.delete(value);
  return result;
}

export function decodeSessionData(value, budget = { used: 0, max: 512 * 1024 * 1024 }) {
  if (value === null || typeof value !== "object") return value;
  if (++budget.used > budget.max) throw new RangeError("Session bundle contains too many data objects.");
  if (Array.isArray(value)) return value.map(item => decodeSessionData(item, budget));
  if (typeof value.$type === "string") {
    if (value.$type === "ArrayBuffer" || value.$type === "DataView") {
      if (!Array.isArray(value.bytes) || value.bytes.length > budget.max) throw new TypeError("Malformed binary session data.");
      const bytes = Uint8Array.from(value.bytes);
      return value.$type === "ArrayBuffer" ? bytes.buffer : new DataView(bytes.buffer);
    }
    if (!Object.hasOwn(TYPED_ARRAYS, value.$type) || !Array.isArray(value.values)) {
      throw new TypeError("Unsupported or malformed typed-array session data.");
    }
    const Constructor = TYPED_ARRAYS[value.$type];
    const values = value.$type.startsWith("Big") ? value.values.map(item => BigInt(item)) : value.values;
    return new Constructor(values);
  }
  const output = Object.create(null);
  for (const [key, item] of Object.entries(value)) {
    Object.defineProperty(output, key, {
      value: decodeSessionData(item, budget),
      enumerable: true, writable: true, configurable: true
    });
  }
  return output;
}

export function createSessionBundle(payload) {
  return { schemaVersion: SCHEMA_VERSION, ...payload };
}

export function assertSessionBundle(bundle) {
  if (!bundle || bundle.schemaVersion !== SCHEMA_VERSION || !bundle.sourceMesh ||
      !bundle.sourceFingerprint || !bundle.journalSeal || !Array.isArray(bundle.candidates)) {
    throw new TypeError("Unsupported or incomplete repair-session bundle.");
  }
  return true;
}

export const REPAIR_SESSION_BUNDLE_VERSION = SCHEMA_VERSION;
