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
