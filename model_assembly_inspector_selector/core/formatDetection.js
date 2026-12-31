/**
 * MAIS content-based format verification.
 * ZIP is only a container signature; the native 3MF importer remains responsible
 * for validating [Content_Types].xml, 3D/3dmodel.model and package relationships.
 */
import { detectMeshFormatFromContent } from "../../js/conversion/formatRegistry.js";
const ZIP_SIGNATURES = new Set(["504b0304","504b0506","504b0708"]);
const decode = bytes => new TextDecoder("utf-8", { fatal: false }).decode(bytes);

function extensionOf(file) {
  const name=String(file?.name||"").toLowerCase();
  return name.includes(".")?name.split(".").pop():"";
}
function isZip(bytes) {
  if(bytes.length<4)return false;
  return ZIP_SIGNATURES.has([...bytes.subarray(0,4)].map(x=>x.toString(16).padStart(2,"0")).join(""));
}
function inspectSTL(bytes,fileSize) {
  if(bytes.length>=84){
    const count=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(80,true);
    if(84+count*50===fileSize&&count>0)return {format:"stl",kind:"binary-stl",confidence:"strong"};
  }
  const sample=decode(bytes.subarray(0,Math.min(bytes.length,8192))).trimStart();
  if(/^solid(?:\s|$)/i.test(sample)&&/\bfacet\s+normal\b/i.test(sample)&&/\bvertex\s+/i.test(sample))
    return {format:"stl",kind:"ascii-stl",confidence:"strong"};
  return null;
}
function inspectText(bytes,truncated) {
  const sample=decode(bytes.subarray(0,Math.min(bytes.length,65536))).replace(/^\uFEFF/,"").trimStart();
  if(/^ply\s*\r?\nformat\s+(ascii|binary_little_endian|binary_big_endian)\s+1\.[01]/i.test(sample))
    return {format:"ply",kind:"ply",confidence:"strong"};
  // Valós OBJ-ben az összes csúcs megelőzheti az első lapot, ezért csonka mintánál a lapsor nem követelhető meg.
  if(/^[ \t]*v[ \t]+[-+\d.eE]+[ \t]+[-+\d.eE]+[ \t]+[-+\d.eE]+/m.test(sample)
    &&(truncated||/^[ \t]*f[ \t]+\S+[ \t]+\S+[ \t]+\S+/m.test(sample)))
    return {format:"obj",kind:"obj-text",confidence:"probable"};
  if(sample.startsWith("{")){
    const header=sample.slice(0,Math.min(sample.length,65536));
    // A beágyazott pufferek az asset/meshes blokkokat a mintán kívülre tolhatják.
    const gltfKeys=new Set(header.match(/"(?:asset|scenes?|nodes|meshes|accessors|bufferViews|buffers|materials)"\s*:/g)||[]);
    if((truncated&&gltfKeys.size>=1)||/"asset"\s*:\s*\{[^}]*"version"\s*:/s.test(header)
      &&(/"meshes"\s*:\s*\[/.test(header)||/"nodes"\s*:\s*\[/.test(header)))
      return {format:"gltf",kind:"gltf-json",confidence:"probable"};
  }
  return null;
}
export async function detectAssemblyFileFormat(file) {
  if(!(file instanceof Blob))throw new TypeError("A File or Blob is required.");
  const extension=extensionOf(file);
  const bytes=new Uint8Array(await file.slice(0,Math.min(file.size,65536)).arrayBuffer());
  let detected=null;
  if(bytes.length>=4&&bytes[0]===0x67&&bytes[1]===0x6c&&bytes[2]===0x54&&bytes[3]===0x46){
    if(file.size<12)throw new Error("A GLB header is truncated.");
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const version=view.getUint32(4,true),declaredLength=view.getUint32(8,true);
    if(version!==2||declaredLength!==file.size)throw new Error("The GLB header version or declared file length is invalid.");
    detected={format:"glb",kind:"glb-binary",confidence:"strong"};
  }else if(detectMeshFormatFromContent(bytes)==="amf"){
    detected={format:"amf",kind:isZip(bytes)?"zip-container":"amf-xml",confidence:"strong"};
  }else if(isZip(bytes)){
    detected={format:"3mf",kind:"zip-container",confidence:"container-only",
      note:"ZIP signature confirmed; the 3MF package structure must still be validated by the 3MF importer."};
  }else{
    detected=inspectSTL(bytes,file.size)||inspectText(bytes,file.size>bytes.length);
  }
  if(!detected)throw new Error("The file content does not match a supported 3D format signature.");
  if(extension&&extension!==detected.format)
    throw new Error(`File extension .${extension} does not match detected content ${detected.format.toUpperCase()}.`);
  if(!extension)throw new Error(`Content detected as ${detected.format.toUpperCase()}, but the importer requires a matching file extension.`);
  return Object.freeze({...detected,extension});
}
