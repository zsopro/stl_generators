const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const normalize=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
function triangleChartIds(indices){
 const count=indices.length/3,parent=Array.from({length:count},(_,i)=>i),find=value=>{let root=value;while(parent[root]!==root)root=parent[root];while(parent[value]!==value){const next=parent[value];parent[value]=root;value=next;}return root;};
 const join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a;},edges=new Map();
 for(let face=0;face<count;face++)for(let edge=0;edge<3;edge++){const a=indices[face*3+edge],b=indices[face*3+(edge+1)%3],key=a<b?a+":"+b:b+":"+a,other=edges.get(key);if(other===undefined)edges.set(key,face);else join(face,other);}
 const ids=new Int32Array(count),mapping=new Map();let next=0;for(let face=0;face<count;face++){const root=find(face);if(!mapping.has(root))mapping.set(root,next++);ids[face]=mapping.get(root);}return{ids,count:next};
}
/** CPU lightmap baker: UV2 rasterization with ambient + one directional Lambert light.
 * This is deterministic and deliberately does not claim shadow/AO baking.
 */
export function bakeDirectionalLightmap(mesh,{resolution=256,ambient=.25,directional= .75,lightDirection=[-1,-1,-2],background=0,paddingPixels=4,mipLevels=0}={}){
 if(!mesh||!mesh.positions||!mesh.indices||!mesh.uv2)throw new TypeError("Lightmap bake requires positions, indices and UV2.");
 if(!Number.isInteger(resolution)||resolution<16||resolution>2048)throw new RangeError("Lightmap resolution must be an integer in [16, 2048].");
 if(!Number.isInteger(paddingPixels)||paddingPixels<0||paddingPixels>32)throw new RangeError("paddingPixels must be an integer in [0, 32].");
 if(!Number.isInteger(mipLevels)||mipLevels<0||mipLevels>8)throw new RangeError("mipLevels must be an integer in [0, 8].");
 const effectivePaddingPixels=paddingPixels*(2**mipLevels);
 if(effectivePaddingPixels>Math.floor(resolution/2))throw new RangeError("Mip-safe lightmap padding exceeds half the texture resolution.");
 for(const [name,value] of Object.entries({ambient,directional,background}))if(!Number.isFinite(value)||value<0||value>1)throw new RangeError(name+" must be within 0..1.");
 const vertices=mesh.positions.length/3,triangles=mesh.indices.length/3;
 if(mesh.uv2.length!==vertices*2||mesh.indices.length%3)throw new TypeError("Lightmap UV2/index buffer cardinality is invalid.");
 for(const value of mesh.uv2)if(!Number.isFinite(value)||value< -1e-6||value>1+1e-6)throw new RangeError("Lightmap UV2 coordinates must be finite and inside the 0..1 atlas.");
 for(const index of mesh.indices)if(!Number.isInteger(index)||index<0||index>=vertices)throw new RangeError("Lightmap found invalid triangle index.");
 const direction=normalize(lightDirection),pixels=new Uint8ClampedArray(resolution*resolution*4),coverage=new Uint8Array(resolution*resolution);
 for(let i=0;i<resolution*resolution;i++){const p=i*4;pixels[p]=pixels[p+1]=pixels[p+2]=Math.round(background*255);pixels[p+3]=255;}
 const charts=triangleChartIds(mesh.indices),chartOwners=new Int32Array(resolution*resolution);chartOwners.fill(-1);let rasterized=0,overlapTexels=0;
 for(let face=0;face<triangles;face++){
  const ids=[mesh.indices[face*3],mesh.indices[face*3+1],mesh.indices[face*3+2]];
  const uv=ids.map(id=>[mesh.uv2[id*2]*(resolution-1),(1-mesh.uv2[id*2+1])*(resolution-1)]);
  if(!uv.flat().every(Number.isFinite))throw new TypeError("Lightmap UV2 contains non-finite values.");
  const minX=Math.max(0,Math.floor(Math.min(...uv.map(p=>p[0])))),maxX=Math.min(resolution-1,Math.ceil(Math.max(...uv.map(p=>p[0]))));
  const minY=Math.max(0,Math.floor(Math.min(...uv.map(p=>p[1])))),maxY=Math.min(resolution-1,Math.ceil(Math.max(...uv.map(p=>p[1]))));
  const edge=(a,b,p)=>(p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]);
  const area=edge(uv[0],uv[1],uv[2]);if(Math.abs(area)<1e-10)continue;
  const p=ids.map(id=>mesh.positions.slice(id*3,id*3+3));
  const faceNormal=normalize([ (p[1][1]-p[0][1])*(p[2][2]-p[0][2])-(p[1][2]-p[0][2])*(p[2][1]-p[0][1]),(p[1][2]-p[0][2])*(p[2][0]-p[0][0])-(p[1][0]-p[0][0])*(p[2][2]-p[0][2]),(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]) ]);
  for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
   const point=[x+.5,y+.5],w0=edge(uv[1],uv[2],point)/area,w1=edge(uv[2],uv[0],point)/area,w2=1-w0-w1;
   if(w0< -1e-7||w1< -1e-7||w2< -1e-7)continue;
   let normal=faceNormal;
   if(mesh.normals&&mesh.normals.length===vertices*3)normal=normalize([0,1,2].map(axis=>mesh.normals[ids[0]*3+axis]*w0+mesh.normals[ids[1]*3+axis]*w1+mesh.normals[ids[2]*3+axis]*w2));
   const lambert=Math.max(0,dot(normal,direction.map(v=>-v))),light=Math.max(0,Math.min(1,ambient+directional*lambert));
   const index=y*resolution+x,at=index*4,value=Math.round(light*255),chartId=charts.ids[face];
   if(coverage[index]===1&&chartOwners[index]!==chartId){if(chartOwners[index]!==-2){chartOwners[index]=-2;overlapTexels++;}continue;}
   if(chartOwners[index]===-2)continue;
   pixels[at]=pixels[at+1]=pixels[at+2]=value;pixels[at+3]=255;coverage[index]=1;chartOwners[index]=chartId;
  }
  rasterized++;
 }
 const coveredTexels=coverage.reduce((sum,value)=>sum+(value===1?1:0),0);
 let dilatedTexels=0,ambiguousPaddingTexels=0;
 if(paddingPixels>0&&coveredTexels){
  const distance=new Int16Array(resolution*resolution);distance.fill(-1);
  const queue=new Int32Array(resolution*resolution);let head=0,tail=0;
  for(let i=0;i<coverage.length;i++)if(coverage[i]===1&&chartOwners[i]>=0){distance[i]=0;queue[tail++]=i;}
  while(head<tail){
   const index=queue[head++],d=distance[index],chartId=chartOwners[index];if(chartId<0||d>=effectivePaddingPixels)continue;
   const x=index%resolution,y=Math.floor(index/resolution),nextDistance=d+1;
   for(const next of [x>0?index-1:-1,x+1<resolution?index+1:-1,y>0?index-resolution:-1,y+1<resolution?index+resolution:-1]){
    if(next<0||coverage[next]===1||chartOwners[next]===-2)continue;
    if(distance[next]===-1){
     distance[next]=nextDistance;chartOwners[next]=chartId;coverage[next]=2;
     const from=index*4,to=next*4;pixels[to]=pixels[from];pixels[to+1]=pixels[from+1];pixels[to+2]=pixels[from+2];pixels[to+3]=255;queue[tail++]=next;
    }else if(coverage[next]===2&&distance[next]===nextDistance&&chartOwners[next]!==chartId){
     chartOwners[next]=-2;coverage[next]=0;distance[next]=-1;const at=next*4;pixels[at]=pixels[at+1]=pixels[at+2]=Math.round(background*255);pixels[at+3]=255;ambiguousPaddingTexels++;
    }
   }
  }
  for(let i=0;i<coverage.length;i++)if(coverage[i]===2)dilatedTexels++;
 }
 return Object.freeze({width:resolution,height:resolution,data:pixels,coverage,chartOwners,report:Object.freeze({
  resolution,triangleCount:triangles,rasterizedTriangleCount:rasterized,chartCount:charts.count,coveredTexels,dilatedTexels,overlapTexelCount:overlapTexels,ambiguousPaddingTexels,bleedSafe:overlapTexels===0,paddingPixels,mipLevels,effectivePaddingPixels,mipSafe:true,coverageRatio:coveredTexels/(resolution*resolution),
  lighting:{model:"ambient+single-directional-lambert",ambient,directional,lightDirection:direction},
  limitations:["No ray-traced shadows or ambient occlusion.","No multiple-bounce/global illumination.","No material albedo, texture, emission or normal-map integration.","UV2 overlaps cause last-triangle-wins texel writes; run UV2 overlap validation first.","Padding dilation is a four-neighbour texel expansion sized for the requested mipLevels; clamp the renderer mip chain to this maximum level."]
 })});
}
