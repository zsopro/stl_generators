import {unwrapPlanarFaces} from "./planarUvUnwrap.js";
/** Generate a separate, non-overlapping UV2 lightmap atlas.
 * Current deterministic fallback uses one planar chart per triangle; it avoids UV0 edits
 * and documents the seam-heavy tradeoff. This creates coordinates only, not baked lighting.
 */
export function generateUv2Atlas(mesh,{padding=.01}={}){
 const unwrapped=unwrapPlanarFaces(mesh,{padding});
 const uv0=mesh.uvs?[]:null;
 if(uv0)for(let face=0;face<mesh.indices.length/3;face++)for(let corner=0;corner<3;corner++){
  const source=mesh.indices[face*3+corner];uv0.push(mesh.uvs[source*2],mesh.uvs[source*2+1]);
 }
 const output={...unwrapped.mesh,uvs:uv0||unwrapped.mesh.uvs,uv2:unwrapped.mesh.uvs};
 return Object.freeze({mesh:Object.freeze(output),report:Object.freeze({...unwrapped.report,channel:"TEXCOORD_1",purpose:"lightmap-atlas",sourceUv0Preserved:Boolean(mesh.uvs),limitations:[
  "UV2 is generated as one planar chart per triangle; expect a high seam count.",
  "This creates a non-overlapping coordinate atlas, not AO, direct-light or environment-light textures.",
  "No texel-density target or texture-resolution-specific padding is applied."
 ]})});
}
