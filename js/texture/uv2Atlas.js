import {unwrapPlanarFaces} from "./planarUvUnwrap.js";
import {analyzeUvLayout} from "./uvToolkit.js";
/** Generate a separate, non-overlapping UV2 lightmap atlas.
 * Current deterministic fallback uses one planar chart per triangle; it avoids UV0 edits
 * and documents the seam-heavy tradeoff. This creates coordinates only, not baked lighting.
 */
export function generateUv2Atlas(mesh,{resolution=1024,paddingPixels=4,padding:legacyPadding,mipLevels=4}={}){
 if(!Number.isInteger(resolution)||resolution<16||resolution>16384)throw new RangeError("UV2 resolution must be an integer in [16, 16384].");
 if(!Number.isInteger(paddingPixels)||paddingPixels<1||paddingPixels>Math.floor(resolution/8))throw new RangeError("UV2 paddingPixels is outside the supported range.");
 if(!Number.isInteger(mipLevels)||mipLevels<0||mipLevels>8)throw new RangeError("mipLevels must be an integer in [0, 8].");
 const effectivePaddingPixels=legacyPadding===undefined?paddingPixels*(2**mipLevels):null;
 const padding=legacyPadding??effectivePaddingPixels/resolution;
 if(!Number.isFinite(padding)||padding<=0||padding>=.25)throw new RangeError("UV2 normalized padding must be between 0 and 0.25.");
 const unwrapped=unwrapPlanarFaces(mesh,{padding});
 const uv0=mesh.uvs?[]:null;
 if(uv0)for(let face=0;face<mesh.indices.length/3;face++)for(let corner=0;corner<3;corner++){
  const source=mesh.indices[face*3+corner];uv0.push(mesh.uvs[source*2],mesh.uvs[source*2+1]);
 }
 const output={...unwrapped.mesh,uvs:uv0,uv2:unwrapped.mesh.uvs};
 const uv2Validation=analyzeUvLayout({...output,uvs:output.uv2});
 if(uv2Validation.status==="blocked"||uv2Validation.status==="incomplete"||uv2Validation.metrics.overlapPairCount>0||uv2Validation.metrics.degenerateUvTriangleCount>0)throw new Error("UV2 atlas validation failed: "+uv2Validation.status+"; overlap pairs="+uv2Validation.metrics.overlapPairCount+".");
 return Object.freeze({mesh:Object.freeze(output),report:Object.freeze({...unwrapped.report,uv2Validation,channel:"TEXCOORD_1",purpose:"lightmap-atlas",sourceUv0Preserved:Boolean(mesh.uvs),resolution,paddingPixels,mipLevels:legacyPadding===undefined?mipLevels:0,effectivePaddingPixels,effectivePadding:padding,mipSafe:legacyPadding===undefined,limitations:[
  "UV2 is generated as one planar chart per triangle; expect a high seam count.",
  "This creates a non-overlapping coordinate atlas, not AO, direct-light or environment-light textures.",
  "Mip-safe gutter is sized for the requested mipLevels; the renderer must clamp the generated mip chain to that maximum level."
 ]})});
}
