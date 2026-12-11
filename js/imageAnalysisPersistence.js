export const ANALYSIS_RESULT_SCHEMA_VERSION = 1;

const typedArrayConstructors = {
  Uint8Array, Uint8ClampedArray, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array,
  Float32Array, Float64Array
};

function encode(value) {
  if (ArrayBuffer.isView(value)) {
    const name=value.constructor.name;
    if(!typedArrayConstructors[name])throw new TypeError(`Nem támogatott typed array: ${name}`);
    return {__m06TypedArray:name,data:Array.from(value)};
  }
  if(Array.isArray(value))return value.map(encode);
  if(value&&typeof value==="object"){
    const output={};
    for(const [key,item] of Object.entries(value))output[key]=encode(item);
    return output;
  }
  if(typeof value==="number"&&!Number.isFinite(value))throw new TypeError("Az elemzési eredmény nem tartalmazhat nem véges számot.");
  if(typeof value==="function"||typeof value==="undefined"||typeof value==="bigint")throw new TypeError("Az elemzési eredmény nem JSON-kompatibilis értéket tartalmaz.");
  return value;
}

function decode(value) {
  if(Array.isArray(value))return value.map(decode);
  if(value&&typeof value==="object"){
    if(value.__m06TypedArray){
      const Constructor=typedArrayConstructors[value.__m06TypedArray];
      if(!Constructor||!Array.isArray(value.data))throw new TypeError("Ismeretlen vagy hibás M06 typed-array adat.");
      return new Constructor(value.data);
    }
    const output={};
    for(const [key,item] of Object.entries(value))output[key]=decode(item);
    return output;
  }
  return value;
}

export function serializeAnalysisResult(result) {
  if(!result||typeof result.version!=="string"||!result.segmentation||!Array.isArray(result.segmentation.regions)) {
    throw new TypeError("Érvénytelen M06 elemzési eredmény.");
  }
  return {schemaVersion:ANALYSIS_RESULT_SCHEMA_VERSION,engineVersion:result.version,payload:encode(result)};
}

export function deserializeAnalysisResult(record) {
  if(!record||record.schemaVersion!==ANALYSIS_RESULT_SCHEMA_VERSION||!record.payload) {
    throw new Error("Nem támogatott vagy hiányos M06 elemzési mentés.");
  }
  const result=decode(record.payload);
  if(result.version!==record.engineVersion||!result.segmentation?.mask||!result.segmentation?.labels||!Array.isArray(result.segmentation.regions)) {
    throw new Error("Az M06 elemzési mentés szerkezete sérült.");
  }
  return result;
}
