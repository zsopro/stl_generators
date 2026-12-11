const TYPED_ARRAYS = Object.freeze({
  Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array,
  Int32Array, Uint32Array, Float32Array, Float64Array,
  ...(typeof BigInt64Array === "function" ? { BigInt64Array } : {}),
  ...(typeof BigUint64Array === "function" ? { BigUint64Array } : {})
});
const SCHEMA_VERSION = "imr-repair-session-v2";

export function createDecodeBudget(maxBytes = 512 * 1024 * 1024) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new RangeError("maxBytes must be a positive safe integer.");
  return { bytes: 0, nodes: 0, maxBytes, maxNodes: 10_000_000 };
}

function charge(budget, bytes) {
  budget.bytes += bytes;
  if (budget.bytes > budget.maxBytes) throw new RangeError("Repair session bundle exceeds the configured decoded byte limit.");
}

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

export function decodeSessionData(value, budget = createDecodeBudget()) {
  if (typeof value === "string") { charge(budget, value.length * 2); return value; }
  if (value === null || typeof value !== "object") { charge(budget, 8); return value; }
  if (++budget.nodes > budget.maxNodes) throw new RangeError("Repair session bundle contains too many data nodes.");
  if (Array.isArray(value)) {
    charge(budget, value.length * 8);
    return value.map(item => decodeSessionData(item, budget));
  }
  if (typeof value.$type === "string") {
    if (value.$type === "ArrayBuffer" || value.$type === "DataView") {
      if (!Array.isArray(value.bytes)) throw new TypeError("Malformed binary session data.");
      charge(budget, value.bytes.length);
      for (const byte of value.bytes) {
        if (!Number.isInteger(byte) || byte < 0 || byte > 255) throw new TypeError("Invalid byte in session binary data.");
      }
      const bytes = Uint8Array.from(value.bytes);
      return value.$type === "ArrayBuffer" ? bytes.buffer : new DataView(bytes.buffer);
    }
    if (!Object.hasOwn(TYPED_ARRAYS, value.$type) || !Array.isArray(value.values)) {
      throw new TypeError("Unsupported or malformed typed-array session data.");
    }
    const Constructor = TYPED_ARRAYS[value.$type];
    charge(budget, value.values.length * Constructor.BYTES_PER_ELEMENT);
    const values = value.$type.startsWith("Big") ? value.values.map(item => BigInt(item)) : value.values;
    return new Constructor(values);
  }
  const output = Object.create(null);
  for (const [key, item] of Object.entries(value)) {
    charge(budget, key.length * 2);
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
      !bundle.sourceFingerprint || !bundle.journalSeal || !bundle.historyDigest ||
      !bundle.sessionStateDigest || !Array.isArray(bundle.candidates)) {
    throw new TypeError("Unsupported or incomplete repair-session bundle.");
  }
  return true;
}

export const REPAIR_SESSION_BUNDLE_VERSION = SCHEMA_VERSION;
