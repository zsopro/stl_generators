import {packUvIslands} from "./uvIslandPacker.js";
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length=a=>Math.hypot(...a);
const normalize=a=>{const n=length(a);if(n<1e-12)throw new Error("UV unwrap cannot project a degenerate triangle.");return a.map(v=>v/n);};
/** Conservative per-face planar unwrap. Every triangle becomes an independent UV island.
 * This is a robust fallback for arbitrary triangle meshes, not a distortion-minimizing chart unwrap.
 */
export function unwrapPlanarFaces(mesh,{padding=.01,epsilon=1e-7}={}){
 if(!mesh||!(Array.isArray(mesh.positions)||ArrayBuffer.isView(mesh.positions))||!(Array.isArray(mesh.indices)||ArrayBuffer.isView(mesh.indices))||mesh.positions.length%3||mesh.indices.length%3||!mesh.indices.length)throw new TypeError("Planar UV unwrap requires non-empty indexed triangle geometry.");
 const count=mesh.positions.length/3,faceCount=mesh.indices.length/3;
 for(const i of mesh.indices)if(!Number.isInteger(i)||i<0||i>=count)throw new RangeError("UV unwrap found invalid vertex index.");
 const positions=[],indices=[],uvs=[],uv2=mesh.uv2?[]:null,normals=mesh.normals?[]:null,vertexColors=mesh.vertexColors?[]:null;
 const colorWidth=vertexColors?mesh.vertexColors.length/count:0;
 if(normals&&mesh.normals.length!==count*3)throw new TypeError("UV unwrap received invalid normal buffer.");
 if(vertexColors&&(!Number.isInteger(colorWidth)||colorWidth<3||colorWidth>4))throw new TypeError("UV unwrap received invalid vertex color buffer.");
 let totalArea=0;
 for(let face=0;face<faceCount;face++){
  const ids=[mesh.indices[face*3],mesh.indices[face*3+1],mesh.indices[face*3+2]];
  const p=ids.map(i=>mesh.positions.slice(i*3,i*3+3));
  const edge=sub(p[1],p[0]),normal=normalize(cross(edge,sub(p[2],p[0]))),u=normalize(edge),v=normalize(cross(normal,u));
  const projected=p.map(point=>[dot(sub(point,p[0]),u),dot(sub(point,p[0]),v)]);
  const area=Math.abs((projected[1][0]*projected[2][1]-projected[2][0]*projected[1][1])/2);
  totalArea+=area;
  for(let corner=0;corner<3;corner++){
   const source=ids[corner];positions.push(...p[corner]);indices.push(indices.length);
   uvs.push(...projected[corner]);
   if(normals)normals.push(...mesh.normals.slice(source*3,source*3+3));\n   if(uv2)uv2.push(...mesh.uv2.slice(source*2,source*2+2));
   if(vertexColors)vertexColors.push(...mesh.vertexColors.slice(source*colorWidth,source*colorWidth+colorWidth));
  }
 }
 const expanded={...mesh,positions,indices,uvs,uv2,normals,vertexColors,triangleMaterials:mesh.triangleMaterials?Array.from(mesh.triangleMaterials):null};
 const packed=packUvIslands(expanded,{padding,epsilon});
 return Object.freeze({mesh:packed.mesh,report:Object.freeze({...packed.report,method:"per-face-planar",sourceTriangleCount:faceCount,uvIslandCount:faceCount,sourceSurfaceArea:totalArea,limitations:[
  "Each triangle is an independent UV island; seams are introduced on every triangle edge.",
  "This is a deterministic fallback unwrap, not angle-based or distortion-minimizing chart segmentation.",
  "Texture continuity across adjacent faces is not preserved; inspect seams before production use."
 ]})});
}
