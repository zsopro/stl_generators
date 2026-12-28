/** Deterministic memory budget estimator for imported and generated mesh assets.
 * Estimates retained CPU typed arrays and equivalent GPU upload buffers; it does not
 * claim to read browser/device memory counters or driver allocations.
 */
const ARRAY_FIELDS=["positions","indices","normals","uvs","vertexColors","triangleMaterials"];
function byteLength(value){
 if(value==null)return 0;
 if(ArrayBuffer.isView(value))return value.byteLength;
 if(Array.isArray(value))return value.length*8; // JS number-array upper-bound estimate (64-bit slots).
 throw new TypeError("Mesh attributes must be arrays or typed arrays.");
}
export function estimateMeshWorkingSet(sourceAsset,{lodAssets=[],rendererCopies=1,temporaryCopies=1}={}){
 if(!sourceAsset||!Array.isArray(sourceAsset.meshes)||!sourceAsset.meshes.length)throw new TypeError("A source Generic Asset is required.");
 if(!Array.isArray(lodAssets))throw new TypeError("lodAssets must be an array.");
 if(!Number.isInteger(rendererCopies)||rendererCopies<0||rendererCopies>4||!Number.isInteger(temporaryCopies)||temporaryCopies<0||temporaryCopies>4)throw new RangeError("Copy multipliers must be integers in [0, 4].");
 const measure=asset=>{
  if(!asset||!Array.isArray(asset.meshes))throw new TypeError("Each LOD must be a Generic Asset.");
  let cpuBytes=0,gpuBytes=0,vertices=0,triangles=0;
  for(const mesh of asset.meshes){
   const positions=byteLength(mesh.positions),indices=byteLength(mesh.indices),normals=byteLength(mesh.normals),uvs=byteLength(mesh.uvs),colors=byteLength(mesh.vertexColors),materials=byteLength(mesh.triangleMaterials);
   cpuBytes+=positions+indices+normals+uvs+colors+materials;
   const vertexCount=mesh.positions?.length/3||0,indexCount=mesh.indices?.length||0;
   vertices+=vertexCount;triangles+=Math.floor(indexCount/3);
   gpuBytes+=vertexCount*3*4+indexCount*4;
   gpuBytes+=normals?vertexCount*3*4:vertexCount*3*4;
   if(uvs)gpuBytes+=vertexCount*2*4;
   if(colors)gpuBytes+=vertexCount*4;
  }
  return {cpuBytes,gpuBytes,vertices,triangles,meshCount:asset.meshes.length};
 };
 const source=measure(sourceAsset),lods=lodAssets.map(measure);
 const lodCpuBytes=lods.reduce((sum,item)=>sum+item.cpuBytes,0),lodGpuBytes=lods.reduce((sum,item)=>sum+item.gpuBytes,0);
 const retainedCpuBytes=source.cpuBytes+lodCpuBytes;
 const gpuUploadBytes=(source.gpuBytes+lodGpuBytes)*rendererCopies;
 const temporaryCpuBytes=(source.cpuBytes+lodCpuBytes)*temporaryCopies;
 const estimatedPeakBytes=retainedCpuBytes+gpuUploadBytes+temporaryCpuBytes;
 return Object.freeze({
  source:Object.freeze(source),lods:Object.freeze(lods.map(Object.freeze)),
  sourceCpuBytes:source.cpuBytes,lodCpuBytes,retainedCpuBytes,gpuUploadBytes,temporaryCpuBytes,estimatedPeakBytes,
  rendererCopies,temporaryCopies,lodCount:lods.length,
  measurement:"deterministic-buffer-estimate",
  limitations:Object.freeze(["CPU typed-array sizes are exact for typed arrays; plain JavaScript arrays use an approximate 8-byte-per-element estimate.","GPU upload and temporary-copy values are estimates, not device-reported VRAM or browser process memory.","Driver overhead, textures, materials, scene graph objects and allocator fragmentation are not included."])
 });
}
export function formatWorkingSetBytes(bytes){
 if(!Number.isFinite(bytes)||bytes<0)throw new RangeError("bytes must be finite and nonnegative.");
 if(bytes<1024)return bytes+" B";
 const units=["KiB","MiB","GiB","TiB"];let value=bytes/1024,index=0;
 while(value>=1024&&index<units.length-1){value/=1024;index++;}
 return value.toFixed(2)+" "+units[index];
}

/** Read actual WebGL limits and renderer allocation counts without claiming VRAM bytes. */
export function inspectWebGLCapabilities(renderer){
 const gl=renderer?.getContext?.();
 if(!gl||typeof gl.getParameter!=="function")return Object.freeze({available:false,reason:"WebGL context unavailable."});
 const read=parameter=>{try{return gl.getParameter(parameter);}catch(_){return null;}};
 const memory=renderer.info?.memory||{};
 const render=renderer.info?.render||{};
 return Object.freeze({available:true,version:read(gl.VERSION),shadingLanguageVersion:read(gl.SHADING_LANGUAGE_VERSION),
  maxTextureSize:read(gl.MAX_TEXTURE_SIZE),maxCubeMapTextureSize:read(gl.MAX_CUBE_MAP_TEXTURE_SIZE),
  maxRenderbufferSize:read(gl.MAX_RENDERBUFFER_SIZE),maxVertexAttributes:read(gl.MAX_VERTEX_ATTRIBS),
  maxCombinedTextureUnits:read(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS),maxVertexTextureUnits:read(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
  maxFragmentTextureUnits:read(gl.MAX_TEXTURE_IMAGE_UNITS),
  allocatedGeometryCount:Number.isFinite(memory.geometries)?memory.geometries:null,
  allocatedTextureCount:Number.isFinite(memory.textures)?memory.textures:null,
  drawCalls:Number.isFinite(render.calls)?render.calls:null,
  triangles:Number.isFinite(render.triangles)?render.triangles:null,
  measurement:"webgl-capabilities-and-renderer-allocation-counts",
  limitations:["WebGL does not expose a portable GPU VRAM byte counter.","Allocation counts describe renderer-tracked resources, not total driver memory or other tabs."]});
}
/** Measure real browser-side mesh scan throughput while yielding between chunks.
 * Device memory fields are capability hints only; no private process/VRAM counter is assumed.
 */
export async function benchmarkMeshAsset(sourceAsset,{
 iterations=2,chunkVertices=65536,signal=null,yieldControl=()=>new Promise(resolve=>setTimeout(resolve,0)),onProgress=()=>{},
 now=()=>globalThis.performance?.now?.()??Date.now(),navigatorRef=globalThis.navigator,performanceRef=globalThis.performance,rendererRef=null
}={}){
 if(!sourceAsset?.meshes?.length)throw new TypeError("A source mesh asset is required for device benchmarking.");
 if(!Number.isInteger(iterations)||iterations<1||iterations>10)throw new RangeError("iterations must be in [1,10].");
 if(!Number.isInteger(chunkVertices)||chunkVertices<1024||chunkVertices>1048576)throw new RangeError("chunkVertices must be in [1024,1048576].");
 if(typeof onProgress!=="function")throw new TypeError("onProgress must be a function.");
 const estimate=estimateMeshWorkingSet(sourceAsset),started=now();let scannedVertices=0,scannedIndices=0,checksum=0;
 const buffers=sourceAsset.meshes.map(mesh=>({positions:mesh.positions,indices:mesh.indices}));
 const totalVertices=buffers.reduce((sum,mesh)=>sum+mesh.positions.length/3,0)*iterations,totalIndices=buffers.reduce((sum,mesh)=>sum+mesh.indices.length,0)*iterations,totalWork=totalVertices+totalIndices;
 const progress=(stage,iteration)=>{try{onProgress(Object.freeze({progress:Math.min(1,(scannedVertices+scannedIndices)/Math.max(1,totalWork)),stage,iteration,iterations,scannedVertices,scannedIndices,totalVertices,totalIndices}));}catch(_){}};
 for(let pass=0;pass<iterations;pass++)for(const mesh of buffers){
  for(let start=0;start<mesh.positions.length;start+=chunkVertices*3){
   if(signal?.aborted)throw new DOMException("Device benchmark aborted.","AbortError");
   const end=Math.min(mesh.positions.length,start+chunkVertices*3);
   for(let i=start;i<end;i++)checksum+=(Number(mesh.positions[i])||0)*(1+(i%17));
   scannedVertices+=(end-start)/3;progress("vertices",pass+1);
   await yieldControl();if(signal?.aborted)throw new DOMException("Device benchmark aborted.","AbortError");
  }
  for(let start=0;start<mesh.indices.length;start+=chunkVertices*3){
   if(signal?.aborted)throw new DOMException("Device benchmark aborted.","AbortError");
   const end=Math.min(mesh.indices.length,start+chunkVertices*3);
   for(let i=start;i<end;i++)checksum+=(Number(mesh.indices[i])||0)*.0001;
   scannedIndices+=end-start;progress("indices",pass+1);await yieldControl();if(signal?.aborted)throw new DOMException("Device benchmark aborted.","AbortError");
  }
 }
 progress("complete",iterations);
 const elapsedMs=Math.max(.001,now()-started),memory=performanceRef?.memory||null;
 return Object.freeze({measurement:"browser-runtime-mesh-scan",iterations,elapsedMs,
  scannedVertices,scannedTriangles:Math.floor(scannedIndices/3),verticesPerSecond:Math.round(scannedVertices/(elapsedMs/1000)),
  trianglesPerSecond:Math.round((scannedIndices/3)/(elapsedMs/1000)),checksum,
  device:Object.freeze({hardwareConcurrency:Number.isFinite(navigatorRef?.hardwareConcurrency)?navigatorRef.hardwareConcurrency:null,
   deviceMemoryGiB:Number.isFinite(navigatorRef?.deviceMemory)?navigatorRef.deviceMemory:null,
   jsHeapUsedBytes:Number.isFinite(memory?.usedJSHeapSize)?memory.usedJSHeapSize:null,
   jsHeapLimitBytes:Number.isFinite(memory?.jsHeapSizeLimit)?memory.jsHeapSizeLimit:null}),
  estimatedWorkingSet:estimate,gpu:inspectWebGLCapabilities(rendererRef),limitations:Object.freeze(["This measures JavaScript CPU scan throughput, not GPU rendering, slicing, browser peak RSS or thermal throttling.","GPU limits and renderer allocation counts are real WebGL observations; VRAM byte usage remains unavailable through standard browser APIs.","deviceMemory and hardwareConcurrency are browser hints; JS heap metrics are optional and browser-specific.","Run more than once and compare on the target device under representative thermal and power conditions."])});
}
