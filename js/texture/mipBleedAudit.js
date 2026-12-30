import {triangleChartIds} from "./uvChartIds.js";
/**
 * Mip-level bleeding audit for baked UV2 atlases.
 * Chart ids are written into the atlas as 0/255 bit planes, so after filtering any deviation from
 * the expected bit directly measures the weight of foreign or empty texels in the sample.
 * The same sample list is evaluated by a CPU reference sampler and by the real WebGL2 driver
 * (gpuMipSampler.js), therefore the two results are comparable.
 */
const CHANNELS=4;
function checkBake(mesh,bake){
 if(!mesh?.uv2||!mesh?.indices||mesh.indices.length%3)throw new TypeError("Mip audit: UV2 koordinátás, indexelt mesh szükséges.");
 const size=bake?.width;
 if(!Number.isInteger(size)||size!==bake.height||bake.chartOwners?.length!==size*size)throw new TypeError("Mip audit: négyzetes, chartOwners adatot tartalmazó bake szükséges.");
 return size;
}
/** One RGBA8 texture per four chart-id bits; code 0 is reserved for unowned texels. */
export function encodeChartIdPlanes(owners,chartCount){
 const bits=Math.max(1,Math.ceil(Math.log2(chartCount+1))),planes=[];
 for(let first=0;first<bits;first+=CHANNELS){
  const plane=new Uint8Array(owners.length*CHANNELS);
  for(let i=0;i<owners.length;i++){const code=owners[i]>=0?owners[i]+1:0;for(let c=0;c<CHANNELS;c++)plane[i*CHANNELS+c]=(code>>>(first+c))&1?255:0;}
  planes.push(plane);
 }
 return planes;
}
/** Samples along every triangle edge at no more than half-texel spacing, plus the centroid.
 * Chart borders are where bleeding appears first; coordinates are [u, 1-v] (row 0 = image top). */
export function collectAuditSamples(mesh,resolution,maxSamples=400000){
 const {ids,count}=triangleChartIds(mesh.indices),coords=[],charts=[];let truncated=false;
 for(let face=0;face<ids.length&&!truncated;face++){
  const p=[0,1,2].map(k=>{const v=mesh.indices[face*3+k];return[mesh.uv2[v*2],1-mesh.uv2[v*2+1]];});
  const add=(x,y)=>{coords.push(x,y);charts.push(ids[face]);};
  add((p[0][0]+p[1][0]+p[2][0])/3,(p[0][1]+p[1][1]+p[2][1])/3);
  for(let e=0;e<3;e++){
   const a=p[e],b=p[(e+1)%3],steps=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*resolution*2));
   if(charts.length+steps>maxSamples){truncated=true;break;}
   for(let s=0;s<steps;s++)add(a[0]+(b[0]-a[0])*s/steps,a[1]+(b[1]-a[1])*s/steps);
  }
 }
 return{coords:Float32Array.from(coords),charts:Int32Array.from(charts),chartCount:count,truncated};
}
/** Reference: 2×2 box mip chain with 8-bit storage and clamped bilinear lookup. */
export function createCpuMipSampler({size,planes,levels}){
 if(levels>0&&size%(2**levels))throw new RangeError("A CPU referencia csak a mip-szintekkel osztható felbontást támogat.");
 const chains=planes.map(plane=>{
  const chain=[plane];
  for(let level=1,n=size>>1;level<=levels;level++,n>>=1){
   const src=chain[level-1],out=new Uint8Array(n*n*CHANNELS),w=n*2;
   for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let c=0;c<CHANNELS;c++){const i=((y*2)*w+x*2)*CHANNELS+c;out[(y*n+x)*CHANNELS+c]=Math.round((src[i]+src[i+CHANNELS]+src[i+w*CHANNELS]+src[i+(w+1)*CHANNELS])/4);}
   chain.push(out);
  }
  return chain;
 });
 return{kind:"cpu-reference",sample(planeIndex,level,coords){
  const n=size>>level,data=chains[planeIndex][level],out=new Uint8Array(coords.length/2*CHANNELS),clamp=v=>Math.max(0,Math.min(n-1,v));
  for(let i=0;i<coords.length/2;i++){
   const x=coords[i*2]*n-.5,y=coords[i*2+1]*n-.5,x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0;
   const at=(xx,yy,c)=>data[(clamp(yy)*n+clamp(xx))*CHANNELS+c];
   for(let c=0;c<CHANNELS;c++)out[i*CHANNELS+c]=Math.round((at(x0,y0,c)*(1-fx)+at(x0+1,y0,c)*fx)*(1-fy)+(at(x0,y0+1,c)*(1-fx)+at(x0+1,y0+1,c)*fx)*fy);
  }
  return out;
 },dispose(){}};
}
/** Runs the audit with an injected sampler factory. Tolerance is in 8-bit steps. */
export function auditMipBleed(mesh,bake,{levels=bake?.report?.mipLevels??0,tolerance=3,maxSamples=400000,createSampler=createCpuMipSampler}={}){
 const size=checkBake(mesh,bake);
 if(!Number.isInteger(levels)||levels<0||2**levels>size)throw new RangeError("Mip audit: érvénytelen mip-szint.");
 const samples=collectAuditSamples(mesh,size,maxSamples),planes=encodeChartIdPlanes(bake.chartOwners,samples.chartCount);
 const sampler=createSampler({size,planes,levels}),perLevel=[];
 try{
  for(let level=0;level<=levels;level++){
   const deviation=new Uint8Array(samples.charts.length);
   for(let p=0;p<planes.length;p++){
    const values=sampler.sample(p,level,samples.coords);
    for(let i=0;i<samples.charts.length;i++)for(let c=0;c<CHANNELS;c++){
     const expected=((samples.charts[i]+1)>>>(p*CHANNELS+c))&1?255:0,d=Math.abs(values[i*CHANNELS+c]-expected);if(d>deviation[i])deviation[i]=d;
    }
   }
   let bad=0,max=0;for(const d of deviation){if(d>tolerance)bad++;if(d>max)max=d;}
   perLevel.push(Object.freeze({level,sampleCount:deviation.length,contaminatedSamples:bad,maxForeignWeight:max/255}));
  }
 }finally{sampler.dispose?.();}
 const failed=perLevel.find(item=>item.contaminatedSamples>0);
 return Object.freeze({status:failed?"fail":samples.truncated?"incomplete":"pass",sampler:sampler.kind,device:sampler.device??null,
  resolution:size,chartCount:samples.chartCount,auditedLevels:levels,firstFailingLevel:failed?.level??null,truncated:samples.truncated,levels:Object.freeze(perLevel)});
}
