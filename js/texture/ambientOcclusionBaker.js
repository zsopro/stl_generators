import {triangleChartIds} from "./uvChartIds.js";
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normalize=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
function intersectRayTriangle(origin,direction,a,b,c,epsilon){
 const e1=b.map((v,i)=>v-a[i]),e2=c.map((v,i)=>v-a[i]),p=cross(direction,e2),det=dot(e1,p);
 if(Math.abs(det)<epsilon)return false;
 const inv=1/det,tv=origin.map((v,i)=>v-a[i]),u=dot(tv,p)*inv;if(u<0||u>1)return false;
 const q=cross(tv,e1),v=dot(direction,q)*inv;if(v<0||u+v>1)return false;
 return dot(e2,q)*inv>epsilon;
}

function buildTriangleBvh(faces,points,leafSize=8){
 const records=faces.map((ids,face)=>{const p=ids.map(id=>points[id]);const min=[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),max=[0,1,2].map(k=>Math.max(...p.map(v=>v[k])));return{face,ids,min,max,center:min.map((v,k)=>(v+max[k])*.5)};});
 let nodeCount=0;
 function build(items){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const item of items)for(let axis=0;axis<3;axis++){min[axis]=Math.min(min[axis],item.min[axis]);max[axis]=Math.max(max[axis],item.max[axis]);}
  const node={min,max,left:null,right:null,items:null};nodeCount++;
  if(items.length<=leafSize){node.items=items;return node;}
  const extent=max.map((v,k)=>v-min[k]),axis=extent.indexOf(Math.max(...extent));
  items.sort((a,b)=>a.center[axis]-b.center[axis]||a.face-b.face);
  const middle=Math.floor(items.length/2);
  node.left=build(items.slice(0,middle));node.right=build(items.slice(middle));return node;
 }
 return{root:records.length?build(records):null,nodeCount};
}
function rayIntersectsBounds(origin,direction,min,max){
 let near=0,far=Infinity;
 for(let axis=0;axis<3;axis++){
  if(Math.abs(direction[axis])<1e-14){if(origin[axis]<min[axis]||origin[axis]>max[axis])return false;continue;}
  let a=(min[axis]-origin[axis])/direction[axis],b=(max[axis]-origin[axis])/direction[axis];
  if(a>b)[a,b]=[b,a];near=Math.max(near,a);far=Math.min(far,b);if(far<near)return false;
 }
 return far>=0;
}
function traceBvh(root,origin,direction,vertex,faces,points,epsilon,budget){
 if(!root)return{hit:false,tests:0,exhausted:false};
 const stack=[root];let tests=0;
 while(stack.length){
  const node=stack.pop();if(!rayIntersectsBounds(origin,direction,node.min,node.max))continue;
  if(node.items){for(const item of node.items){
   if(item.ids.includes(vertex))continue;
   if(++tests>budget)return{hit:false,tests,exhausted:true};
   const ids=item.ids;if(intersectRayTriangle(origin,direction,points[ids[0]],points[ids[1]],points[ids[2]],epsilon))return{hit:true,tests,exhausted:false};
  }}else{stack.push(node.right,node.left);}
 }
 return{hit:false,tests,exhausted:false};
}

// BVH-accelerated ray queries with explicit work-budget accounting.
/** Bounded deterministic hemisphere-ray ambient occlusion baker.
 * It returns incomplete when its ray/triangle budget is reached; no false pass.
 */
export function bakeAmbientOcclusionLightmap(mesh,{resolution=256,samples=16,maxRayTriangleTests=2_000_000,epsilon=1e-5,paddingPixels=4,mipLevels=4,bvhLeafSize=8}={}){
 if(!mesh?.positions||!mesh?.indices||!mesh?.uv2)throw new TypeError("AO bake requires positions, indices and UV2.");
 if(!Number.isInteger(resolution)||resolution<16||resolution>2048)throw new RangeError("resolution must be in [16, 2048].");
 if(!Number.isInteger(samples)||samples<4||samples>128)throw new RangeError("samples must be in [4, 128].");
 if(!Number.isInteger(maxRayTriangleTests)||maxRayTriangleTests<1)throw new RangeError("maxRayTriangleTests must be positive.");
 if(!Number.isInteger(bvhLeafSize)||bvhLeafSize<2||bvhLeafSize>64)throw new RangeError("bvhLeafSize must be in [2, 64].");
 const count=mesh.positions.length/3,faceCount=mesh.indices.length/3;
 if(!Number.isInteger(count)||mesh.positions.length%3||mesh.indices.length%3||mesh.uv2.length!==count*2)throw new TypeError("AO geometry/UV2/index cardinality mismatch.");
 if(!Number.isFinite(epsilon)||epsilon<=0)throw new RangeError("epsilon must be finite and positive.");
 if(!Number.isInteger(paddingPixels)||paddingPixels<0||paddingPixels>32)throw new RangeError("paddingPixels must be an integer in [0, 32].");
 if(!Number.isInteger(mipLevels)||mipLevels<0||mipLevels>8)throw new RangeError("mipLevels must be an integer in [0, 8].");
 const effectivePaddingPixels=paddingPixels*(2**mipLevels);
 if(effectivePaddingPixels>Math.floor(resolution/2))throw new RangeError("Mip-safe AO padding exceeds half the texture resolution.");
 for(const value of mesh.positions)if(!Number.isFinite(value))throw new TypeError("AO positions must be finite.");
 for(const value of mesh.uv2)if(!Number.isFinite(value))throw new TypeError("AO UV2 coordinates must be finite.");
 for(const index of mesh.indices)if(!Number.isInteger(index)||index<0||index>=count)throw new RangeError("AO found invalid triangle index.");
 if(mesh.normals&&mesh.normals.length!==count*3)throw new TypeError("AO normal buffer cardinality mismatch.");
 if(mesh.normals)for(const value of mesh.normals)if(!Number.isFinite(value))throw new TypeError("AO normals must be finite.");
 const faces=Array.from({length:faceCount},(_,face)=>[mesh.indices[face*3],mesh.indices[face*3+1],mesh.indices[face*3+2]]);
 const points=Array.from({length:count},(_,i)=>mesh.positions.slice(i*3,i*3+3));
 const normals=Array.from({length:count},()=>[0,0,0]);
 for(const ids of faces){const n=cross(ids[1]===undefined?[0,0,0]:points[ids[1]].map((v,i)=>v-points[ids[0]][i]),points[ids[2]].map((v,i)=>v-points[ids[0]][i]));for(const id of ids)for(let k=0;k<3;k++)normals[id][k]+=n[k];}
 for(let i=0;i<count;i++)normals[i]=normalize(mesh.normals?.length===count*3?mesh.normals.slice(i*3,i*3+3):normals[i]);
 const bvh=buildTriangleBvh(faces,points,bvhLeafSize);
 const golden=Math.PI*(3-Math.sqrt(5)),ao=new Float32Array(count);ao.fill(1);let tests=0,complete=true,rayCount=0,processedVertices=0;
 for(let vertex=0;vertex<count;vertex++){
  const n=normals[vertex],helper=Math.abs(n[2])<.9?[0,0,1]:[0,1,0],t=normalize(cross(helper,n)),b=cross(n,t);let blocked=0,cast=0;
  for(let sample=0;sample<samples;sample++){
   const z=(sample+.5)/samples,r=Math.sqrt(Math.max(0,1-z*z)),phi=sample*golden;
   const local=[r*Math.cos(phi),r*Math.sin(phi),z],dir=normalize(t.map((v,k)=>v*local[0]+b[k]*local[1]+n[k]*local[2]));
   const origin=points[vertex].map((v,k)=>v+n[k]*epsilon);let hit=false;
   const traced=traceBvh(bvh.root,origin,dir,vertex,faces,points,epsilon,maxRayTriangleTests-tests);
   tests+=traced.tests;if(traced.exhausted||tests>maxRayTriangleTests){complete=false;break;}
   hit=traced.hit;
   if(!complete)break;cast++;rayCount++;if(hit)blocked++;
  }
  if(complete){ao[vertex]=cast?1-blocked/cast:1;processedVertices++;}
  if(!complete)break;
 }
 const data=new Uint8ClampedArray(resolution*resolution*4),coverage=new Uint8Array(resolution*resolution);
 const charts=triangleChartIds(mesh.indices),chartOwners=new Int32Array(resolution*resolution);chartOwners.fill(-1);
 for(let i=0;i<resolution*resolution;i++)data[i*4+3]=255;
 let rasterized=0;
 for(let face=0;face<faceCount;face++){
  const ids=faces[face],uv=ids.map(id=>[mesh.uv2[id*2]*resolution,(1-mesh.uv2[id*2+1])*resolution]);
  const minX=Math.max(0,Math.floor(Math.min(...uv.map(p=>p[0])))),maxX=Math.min(resolution-1,Math.ceil(Math.max(...uv.map(p=>p[0]))));
  const minY=Math.max(0,Math.floor(Math.min(...uv.map(p=>p[1])))),maxY=Math.min(resolution-1,Math.ceil(Math.max(...uv.map(p=>p[1]))));
  const edge=(a,b,p)=>(p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]),area=edge(uv[0],uv[1],uv[2]);if(Math.abs(area)<1e-10)continue;
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const p=[x+.5,y+.5],w0=edge(uv[1],uv[2],p)/area,w1=edge(uv[2],uv[0],p)/area,w2=1-w0-w1;if(w0< -1e-7||w1< -1e-7||w2< -1e-7)continue;
   const value=Math.round(Math.max(0,Math.min(1,ao[ids[0]]*w0+ao[ids[1]]*w1+ao[ids[2]]*w2))*255),at=(y*resolution+x)*4;data[at]=data[at+1]=data[at+2]=value;coverage[y*resolution+x]=1;chartOwners[y*resolution+x]=charts.ids[face];
  }rasterized++;
 }
 let dilatedTexels=0;
 if(paddingPixels>0){const distance=new Int16Array(coverage.length);distance.fill(-1);const queue=new Int32Array(coverage.length);let head=0,tail=0;for(let i=0;i<coverage.length;i++)if(coverage[i]){distance[i]=0;queue[tail++]=i;}
  while(head<tail){const i=queue[head++],d=distance[i];if(d>=effectivePaddingPixels)continue;const x=i%resolution,y=Math.floor(i/resolution);for(const j of [x?i-1:-1,x+1<resolution?i+1:-1,y?i-resolution:-1,y+1<resolution?i+resolution:-1]){if(j<0||distance[j]!==-1)continue;distance[j]=d+1;queue[tail++]=j;if(!coverage[j]){data.set(data.slice(i*4,i*4+4),j*4);coverage[j]=2;chartOwners[j]=chartOwners[i];dilatedTexels++;}}}
 }
 const coveredTexels=coverage.reduce((sum,v)=>sum+(v===1?1:0),0);
 return Object.freeze({width:resolution,height:resolution,data,coverage,chartOwners,report:Object.freeze({status:complete?"complete":"incomplete",complete,processedVertices,unprocessedVertices:count-processedVertices,resolution,vertexCount:count,triangleCount:faceCount,samplesPerVertex:samples,rayTriangleTests:tests,rayCount,bvhNodeCount:bvh.nodeCount,bvhLeafSize,rasterizedTriangleCount:rasterized,coveredTexels,dilatedTexels,paddingPixels,mipLevels,effectivePaddingPixels,coverageRatio:coveredTexels/(resolution*resolution),limitations:["Bounded hemisphere ray sampling accelerated by a deterministic triangle BVH; not a physically complete path tracer.",
 "AO dilation is sized for the requested mipLevels; clamp the renderer mip chain to this maximum level.","No material albedo or multiple-bounce indirect illumination.","Budget exhaustion returns incomplete; unprocessed vertices retain neutral AO=1 and are explicitly counted.","UV2 overlaps are last-triangle-wins; validate UV2 first."]})});
}
