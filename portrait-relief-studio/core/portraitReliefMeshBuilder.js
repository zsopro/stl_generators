/**
 * M5 – zárt, mm-alapú portré relief mesh builder.
 * Képpont-rácsból épít top/bottom felületet és zárt oldalfalakat.
 */
const finite=(v,label)=>{if(!Number.isFinite(v))throw new TypeError(label+" csak véges szám lehet.");return v;};
export function buildPortraitReliefMesh(depthMap,{widthMm=100,heightMm=null,baseThicknessMm=2,depthScaleMm=8,maxGridSize=384,cutoutMask=null}={}) {
  const depthBuffer=ArrayBuffer.isView(depthMap?.depthMm)?depthMap.depthMm:depthMap?.depth;
  if(!depthMap||!Number.isInteger(depthMap.width)||!Number.isInteger(depthMap.height)||
     depthMap.width<2||depthMap.height<2||!ArrayBuffer.isView(depthBuffer)||
     depthBuffer.length!==depthMap.width*depthMap.height)throw new TypeError("Érvénytelen M5 mélységtérkép.");
  finite(widthMm,"widthMm");finite(baseThicknessMm,"baseThicknessMm");finite(depthScaleMm,"depthScaleMm");
  const sourceWidth=depthMap.width,sourceHeight=depthMap.height;
  const usesMm=ArrayBuffer.isView(depthMap.depthMm);
  const source=usesMm?depthMap.depthMm:depthMap.depth;
  if(source.length!==sourceWidth*sourceHeight)throw new TypeError("A mélységpuffer mérete hibás.");
  if(!Number.isInteger(maxGridSize)||maxGridSize<16||maxGridSize>1024)throw new RangeError("A maxGridSize 16 és 1024 közötti egész szám legyen.");
  const scale=Math.min(1,(maxGridSize-1)/Math.max(sourceWidth-1,sourceHeight-1));
  const w=Math.max(2,Math.round((sourceWidth-1)*scale)+1),h=Math.max(2,Math.round((sourceHeight-1)*scale)+1);
  if(cutoutMask&&cutoutMask.length!==sourceWidth*sourceHeight)throw new TypeError("A kivágómaszk mérete nem egyezik a mélységtérképpel.");
  const sample=(x,y)=>{
   const sx=x/(w-1)*(sourceWidth-1),sy=y/(h-1)*(sourceHeight-1),x0=Math.floor(sx),y0=Math.floor(sy);
   const x1=Math.min(sourceWidth-1,x0+1),y1=Math.min(sourceHeight-1,y0+1),fx=sx-x0,fy=sy-y0;
   const a=source[y0*sourceWidth+x0]*(1-fx)+source[y0*sourceWidth+x1]*fx;
   const b=source[y1*sourceWidth+x0]*(1-fx)+source[y1*sourceWidth+x1]*fx;
   return a*(1-fy)+b*fy;
  };
  heightMm=heightMm==null?widthMm*sourceHeight/sourceWidth:finite(heightMm,"heightMm");
  if(widthMm<=0||heightMm<=0||baseThicknessMm<=0||depthScaleMm<0)throw new RangeError("A méreteknek pozitívnak, a mélységskálának nemnegatívnak kell lennie.");
  const count=w*h,positions=new Float32Array(count*2*3),uvs=new Float32Array(count*2*2);
  let minDepth=Infinity,maxDepth=-Infinity;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=y*w+x,raw=Number(sample(x,y));
    if(!Number.isFinite(raw)||raw<0||(!usesMm&&raw>255))throw new RangeError(usesMm?"A mélység mm értékei csak véges, nemnegatív számok lehetnek.":"A mélységtérkép csak 0..255 véges értékeket tartalmazhat.");
    const relief=usesMm?raw:raw/255*depthScaleMm;
    const z=baseThicknessMm+relief;
    minDepth=Math.min(minDepth,relief);maxDepth=Math.max(maxDepth,relief);
    const i=p*3,px=(x/(w-1)-.5)*widthMm,py=(.5-y/(h-1))*heightMm;
    positions[i]=px;positions[i+1]=py;positions[i+2]=z;
    positions[(count+p)*3]=px;positions[(count+p)*3+1]=py;positions[(count+p)*3+2]=0;
    uvs[p*2]=x/(w-1);uvs[p*2+1]=y/(h-1);
    uvs[(count+p)*2]=x/(w-1);uvs[(count+p)*2+1]=y/(h-1);
  }
  const indices=[],sampledMask=new Uint8Array(w*h),validCells=new Uint8Array((w-1)*(h-1));
  const tri=(a,b,c)=>indices.push(a,b,c),cellIndex=(x,y)=>y*(w-1)+x;
  if(cutoutMask)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const sx=Math.min(sourceWidth-1,Math.round(x/(w-1)*(sourceWidth-1)));
    const sy=Math.min(sourceHeight-1,Math.round(y/(h-1)*(sourceHeight-1)));
    sampledMask[y*w+x]=cutoutMask[sy*sourceWidth+sx];
  }
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const a=y*w+x,b=a+1,c=a+w,d=c+1;
    validCells[cellIndex(x,y)]=(!cutoutMask||(sampledMask[a]<128&&sampledMask[b]<128&&sampledMask[c]<128&&sampledMask[d]<128))?1:0;
  }
  let solidCellCount=0,cutoutCellCount=0,cutoutPixelCount=0,topologyCleanupCellCount=0;
  if(cutoutMask){
    for(const value of cutoutMask)if(value>=128)cutoutPixelCount++;
    // Alpha masks can produce two diagonal-only solid cell contacts. Sharing the
    // corner's vertical edge would create a non-manifold four-face edge. Remove
    // the lower-priority cell at such a point contact; each remaining component
    // is then a closed, edge-manifold solid suitable for downstream validation.
    let changed=true;
    while(changed){
      changed=false;
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const nw=cellIndex(x-1,y-1),ne=cellIndex(x,y-1),sw=cellIndex(x-1,y),se=cellIndex(x,y);
        if(validCells[nw]&&validCells[se]&&!validCells[ne]&&!validCells[sw]){
          validCells[se]=0;topologyCleanupCellCount++;changed=true;
        }else if(validCells[ne]&&validCells[sw]&&!validCells[nw]&&!validCells[se]){
          validCells[sw]=0;topologyCleanupCellCount++;changed=true;
        }
      }
    }
  }
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const a=y*w+x,b=a+1,c=a+w,d=c+1;
    const valid=validCells[cellIndex(x,y)]===1;
    if(!valid){cutoutCellCount++;continue;}
    solidCellCount++;
    tri(a,b,c);tri(b,d,c);
    tri(count+a,count+c,count+b);tri(count+b,count+c,count+d);
  }
  const addWall=(u,v)=>{tri(u,count+u,v);tri(v,count+u,count+v);};
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    if(!validCells[cellIndex(x,y)])continue;
    const a=y*w+x,b=a+1,c=a+w,d=c+1;
    if(y===0||!validCells[cellIndex(x,y-1)])addWall(a,b);
    if(x===w-2||!validCells[cellIndex(x+1,y)])addWall(b,d);
    if(y===h-2||!validCells[cellIndex(x,y+1)])addWall(d,c);
    if(x===0||!validCells[cellIndex(x-1,y)])addWall(c,a);
  }
  if(solidCellCount===0)throw new RangeError("A kivágómaszk az egész domborművet eltávolítaná.");
  // A képtérkép sorindexe felülről lefelé nő, a 3D Y tengelye viszont felfelé.
  // A háromszögek sorrendjét is megfordítjuk, hogy a külső normálok és a pozitív
  // előjeles térfogat a tengelytükrözés után is helyes maradjon.
  for(let i=0;i<indices.length;i+=3){const t=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=t;}
  const mesh={positions,indices:Uint32Array.from(indices),uvs,widthMm,heightMm,baseThicknessMm,depthScaleMm,
    gridWidth:w,gridHeight:h,sourceGridWidth:sourceWidth,sourceGridHeight:sourceHeight,cutoutDiagnostics:{solidCellCount,cutoutCellCount,cutoutPixelCount,topologyCleanupCellCount},depthRangeMm:{min:minDepth,max:maxDepth}};
  mesh.normals=computeVertexNormals(mesh.positions,mesh.indices);
  mesh.bounds=calculateBounds(mesh.positions);
  mesh.validation=validatePortraitMesh(mesh);
  if(!mesh.validation.valid)throw new Error("Az M5 relief háló nem zárt vagy hibás: "+mesh.validation.errors.join("; "));
  return mesh;
}
export function computeVertexNormals(positions,indices){
  const normals=new Float32Array(positions.length);
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const abx=positions[b]-positions[a],aby=positions[b+1]-positions[a+1],abz=positions[b+2]-positions[a+2];
    const acx=positions[c]-positions[a],acy=positions[c+1]-positions[a+1],acz=positions[c+2]-positions[a+2];
    const nx=aby*acz-abz*acy,ny=abz*acx-abx*acz,nz=abx*acy-aby*acx;
    for(const k of [a,b,c]){normals[k]+=nx;normals[k+1]+=ny;normals[k+2]+=nz;}
  }
  for(let i=0;i<normals.length;i+=3){const len=Math.hypot(normals[i],normals[i+1],normals[i+2])||1;normals[i]/=len;normals[i+1]/=len;normals[i+2]/=len;}
  return normals;
}
export function calculateBounds(positions){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<positions.length;i+=3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],positions[i+a]);max[a]=Math.max(max[a],positions[i+a]);}
  return {min,max,size:max.map((v,i)=>v-min[i])};
}
export function validatePortraitMesh(mesh){
  const errors=[];
  if(!mesh||!ArrayBuffer.isView(mesh.positions)||mesh.positions.length<9||mesh.positions.length%3) return {valid:false,errors:["Hibás pozíciópuffer."],vertexCount:0,triangleCount:0};
  const vertexCount=mesh.positions.length/3,indices=mesh.indices;
  if(!ArrayBuffer.isView(indices)||indices.length<3||indices.length%3)errors.push("Hibás indexpuffer.");
  if(errors.length)return {valid:false,errors,vertexCount,triangleCount:0};
  for(let i=0;i<mesh.positions.length;i++)if(!Number.isFinite(mesh.positions[i])){errors.push("Nem véges koordináta: "+i);break;}
  const edges=new Map();let degenerateTriangles=0,signedVolume6=0;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(![a,b,c].every(v=>Number.isInteger(v)&&v>=0&&v<vertexCount)){errors.push("Érvénytelen vertex index.");break;}
    const ax=mesh.positions[a*3],ay=mesh.positions[a*3+1],az=mesh.positions[a*3+2];
    const bx=mesh.positions[b*3],by=mesh.positions[b*3+1],bz=mesh.positions[b*3+2];
    const cx=mesh.positions[c*3],cy=mesh.positions[c*3+1],cz=mesh.positions[c*3+2];
    signedVolume6+=ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx);
    const ux=bx-ax,uy=by-ay,uz=bz-az;
    const vx=mesh.positions[c*3]-ax,vy=mesh.positions[c*3+1]-ay,vz=mesh.positions[c*3+2]-az;
    if(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<1e-10)degenerateTriangles++;
    for(const [u,v] of [[a,b],[b,c],[c,a]]){const key=u<v?u+","+v:v+","+u;edges.set(key,(edges.get(key)||0)+1);}
  }
  let boundaryEdges=0,nonManifoldEdges=0;
  for(const n of edges.values()){if(n===1)boundaryEdges++;else if(n!==2)nonManifoldEdges++;}
  if(degenerateTriangles)errors.push("Degenerált háromszögek: "+degenerateTriangles);
  if(boundaryEdges)errors.push("Nyitott élek: "+boundaryEdges);
  if(nonManifoldEdges)errors.push("Nem-manifold élek: "+nonManifoldEdges);
  const signedVolume=signedVolume6/6;
  if(signedVolume<=1e-10)errors.push("A mesh normáliránya nem kifelé mutat vagy a térfogata nulla.");
  return {valid:errors.length===0,errors,vertexCount,triangleCount:indices.length/3,edgeCount:edges.size,boundaryEdges,nonManifoldEdges,degenerateTriangles,signedVolume};
}
