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
  let solidCellCount=0,cutoutCellCount=0,cutoutPixelCount=0;
  if(cutoutMask)for(const value of cutoutMask)if(value>=128)cutoutPixelCount++;
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const a=y*w+x,b=a+1,c=a+w,d=c+1;
    const valid=!cutoutMask||(sampledMask[a]<128&&sampledMask[b]<128&&sampledMask[c]<128&&sampledMask[d]<128);
    validCells[cellIndex(x,y)]=valid?1:0;
    if(valid)solidCellCount++;else cutoutCellCount++;
  }
  // Split vertex fans by edge-connected solid-cell components. Alpha masks can
  // create diagonally touching islands; sharing their corner vertices would
  // produce non-manifold vertical edges. Separate component-local vertices keep
  // every island closed without eroding narrow text strokes or logo details.
  const cellComponents=new Int32Array(validCells.length);cellComponents.fill(-1);
  const componentCells=[];
  for(let seed=0;seed<validCells.length;seed++){
    if(!validCells[seed]||cellComponents[seed]!==-1)continue;
    const component=componentCells.length,queue=[seed],members=[];
    cellComponents[seed]=component;
    for(let head=0;head<queue.length;head++){
      const current=queue[head],x=current%(w-1),y=Math.floor(current/(w-1));
      members.push(current);
      for(const next of [x>0?current-1:-1,x+1<w-1?current+1:-1,y>0?current-(w-1):-1,y+1<h-1?current+(w-1):-1]){
        if(next>=0&&validCells[next]&&cellComponents[next]===-1){cellComponents[next]=component;queue.push(next);}
      }
    }
    componentCells.push(members);
  }
  const meshPositions=[],meshUvs=[],componentVertexMaps=componentCells.map(()=>new Map());
  // A single edge-connected component can still touch itself diagonally at a grid
  // vertex (for example around the counters and joins of rasterized glyphs). Such
  // diagonal contacts must not share the vertical top-to-bottom edge: doing so
  // creates a four-face non-manifold edge. Build a local fan id for each
  // (grid vertex, adjacent solid cell) pair and share vertices only inside that fan.
  const localFanByVertexCell=new Map();
  for(let vy=0;vy<h;vy++)for(let vx=0;vx<w;vx++){
    const sourceIndex=vy*w+vx,around=[
      vx>0&&vy>0?cellIndex(vx-1,vy-1):-1,
      vx<w-1&&vy>0?cellIndex(vx,vy-1):-1,
      vx>0&&vy<h-1?cellIndex(vx-1,vy):-1,
      vx<w-1&&vy<h-1?cellIndex(vx,vy):-1
    ].filter(index=>index>=0&&validCells[index]);
    const remaining=new Set(around);
    while(remaining.size){
      const seed=Math.min(...remaining),queue=[seed],fan=[seed];remaining.delete(seed);
      for(let head=0;head<queue.length;head++){
        const current=queue[head],cx=current%(w-1),cy=Math.floor(current/(w-1));
        for(const candidate of [...remaining]){
          const nx=candidate%(w-1),ny=Math.floor(candidate/(w-1));
          if(Math.abs(cx-nx)+Math.abs(cy-ny)===1){
            remaining.delete(candidate);queue.push(candidate);fan.push(candidate);
          }
        }
      }
      for(const cell of fan)localFanByVertexCell.set(sourceIndex+":"+cell,seed);
    }
  }
  const vertexFor=(component,sourceIndex,cell)=>{
    const sourceVertex=sourceIndex%count;
    const fan=localFanByVertexCell.get(sourceVertex+":"+cell)??cell;
    const map=componentVertexMaps[component],key=sourceIndex+":"+fan;
    let target=map.get(key);
    if(target===undefined){
      target=meshPositions.length/3;map.set(key,target);
      meshPositions.push(positions[sourceIndex*3],positions[sourceIndex*3+1],positions[sourceIndex*3+2]);
      meshUvs.push(uvs[sourceIndex*2],uvs[sourceIndex*2+1]);
    }
    return target;
  };
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const cell=cellIndex(x,y),component=cellComponents[cell];
    if(component<0)continue;
    const a=y*w+x,b=a+1,c=a+w,d=c+1;
    const ta=vertexFor(component,a,cell),tb=vertexFor(component,b,cell),tc=vertexFor(component,c,cell),td=vertexFor(component,d,cell);
    const ba=vertexFor(component,count+a,cell),bb=vertexFor(component,count+b,cell),bc=vertexFor(component,count+c,cell),bd=vertexFor(component,count+d,cell);
    tri(ta,tb,tc);tri(tb,td,tc);
    tri(ba,bc,bb);tri(bb,bc,bd);
  }
  const addWall=(component,u,v,cell)=>{
    tri(vertexFor(component,u,cell),vertexFor(component,count+u,cell),vertexFor(component,v,cell));
    tri(vertexFor(component,v,cell),vertexFor(component,count+u,cell),vertexFor(component,count+v,cell));
  };
  for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
    const cell=cellIndex(x,y),component=cellComponents[cell];
    if(component<0)continue;
    const a=y*w+x,b=a+1,c=a+w,d=c+1;
    if(y===0||!validCells[cellIndex(x,y-1)])addWall(component,a,b,cell);
    if(x===w-2||!validCells[cellIndex(x+1,y)])addWall(component,b,d,cell);
    if(y===h-2||!validCells[cellIndex(x,y+1)])addWall(component,d,c,cell);
    if(x===0||!validCells[cellIndex(x-1,y)])addWall(component,c,a,cell);
  }
  if(solidCellCount===0)throw new RangeError("A kivágómaszk az egész domborművet eltávolítaná.");
  // A képtérkép sorindexe felülről lefelé nő, a 3D Y tengelye viszont felfelé.
  // A háromszögek sorrendjét is megfordítjuk, hogy a külső normálok és a pozitív
  // előjeles térfogat a tengelytükrözés után is helyes maradjon.
  for(let i=0;i<indices.length;i+=3){const t=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=t;}
  const mesh={positions:Float32Array.from(meshPositions),indices:Uint32Array.from(indices),uvs:Float32Array.from(meshUvs),widthMm,heightMm,baseThicknessMm,depthScaleMm,
    gridWidth:w,gridHeight:h,sourceGridWidth:sourceWidth,sourceGridHeight:sourceHeight,cutoutDiagnostics:{solidCellCount,cutoutCellCount,cutoutPixelCount,connectedSolidComponents:componentCells.length},depthRangeMm:{min:minDepth,max:maxDepth}};
  mesh.normals=computeVertexNormals(mesh.positions,mesh.indices);
  mesh.bounds=calculateBounds(mesh.positions);
  mesh.validation=validatePortraitMesh(mesh);
  if(!mesh.validation.valid)throw new Error("Az M5 relief háló nem zárt vagy hibás: "+mesh.validation.errors.join("; ")+"; edge minták: "+JSON.stringify(mesh.validation.nonManifoldEdgeSamples||[]));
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
    for(const [u,v] of [[a,b],[b,c],[c,a]]) {
      const key=u<v?u+","+v:v+","+u,entry=edges.get(key)||{count:0,direction:0};
      entry.count++;entry.direction+=u<v?1:-1;edges.set(key,entry);
    }
  }
  let boundaryEdges=0,nonManifoldEdges=0,inconsistentEdges=0;const nonManifoldEdgeSamples=[],inconsistentEdgeSamples=[];
  for(const [key,entry] of edges){
    if(entry.count===1)boundaryEdges++;
    else if(entry.count!==2){nonManifoldEdges++;if(nonManifoldEdgeSamples.length<8){const [a,b]=key.split(",").map(Number);nonManifoldEdgeSamples.push({count:entry.count,a:[mesh.positions[a*3],mesh.positions[a*3+1],mesh.positions[a*3+2]],b:[mesh.positions[b*3],mesh.positions[b*3+1],mesh.positions[b*3+2]]});}}
    if(entry.count===2&&entry.direction!==0){inconsistentEdges++;if(inconsistentEdgeSamples.length<8){const [a,b]=key.split(",").map(Number);inconsistentEdgeSamples.push({a,b,direction:entry.direction});}}
  }
  if(degenerateTriangles)errors.push("Degenerált háromszögek: "+degenerateTriangles);
  if(boundaryEdges)errors.push("Nyitott élek: "+boundaryEdges);
  if(nonManifoldEdges)errors.push("Nem-manifold élek: "+nonManifoldEdges);
  if(inconsistentEdges)errors.push("Inkonzisztens élirányok: "+inconsistentEdges);
  const signedVolume=signedVolume6/6;
  if(signedVolume<=1e-10)errors.push("A mesh normáliránya nem kifelé mutat vagy a térfogata nulla.");
  return {valid:errors.length===0,errors,vertexCount,triangleCount:indices.length/3,edgeCount:edges.size,boundaryEdges,nonManifoldEdges,inconsistentEdges,nonManifoldEdgeSamples,inconsistentEdgeSamples,degenerateTriangles,signedVolume};
}
