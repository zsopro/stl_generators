/** File-ID: PHR-CORE-001 | PHR-01..11 shared contracts. */
export const PHR_VERSION="1.0.0";
export const ENTITLEMENTS=Object.freeze({AUTO:"photo.auto",DETAIL:"photo.detail",EXPERT:"photo.expert",AI:"photo.ai-assist"});
export class PhrError extends Error{constructor(code,message,details={}){super(message);this.name="PhrError";this.code=code;this.details=details;}}
export function assertImage(image){if(!image||!Number.isInteger(image.width)||!Number.isInteger(image.height)||!image.data||image.data.length!==image.width*image.height*4)throw new PhrError("INVALID_IMAGE","Érvénytelen RGBA képadat.");return image;}
export function cloneImage(image){assertImage(image);return {width:image.width,height:image.height,data:new Uint8ClampedArray(image.data),colorSpace:image.colorSpace||"srgb"};}
export function createJob(source,options={}){assertImage(source);return Object.freeze({jobId:globalThis.crypto?.randomUUID?.()||`phr-${Date.now()}-${Math.random().toString(16).slice(2)}`,source,sourceWidth:source.width,sourceHeight:source.height,options:Object.freeze({...options}),createdAt:new Date().toISOString(),schemaVersion:1});}
export function emitProgress(onProgress,stage,progress,status="running",details={}){onProgress?.({stage,progress,status,at:new Date().toISOString(),...details});}
