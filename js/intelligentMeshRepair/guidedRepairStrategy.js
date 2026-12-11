import { analyzeMeshPatterns } from "./meshPatternAnalyzer.js";
import { fingerprintMesh } from "./meshFingerprint.js";
import { RepairSession } from "./repairSession.js";

const STRATEGY_ID = "guided.boundary.contour-cap.v1";

function boundsDiagonal(mesh) {
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<mesh.positions.length;i+=3)for(let k=0;k<3;k++){
    min[k]=Math.min(min[k],mesh.positions[i+k]);max[k]=Math.max(max[k],mesh.positions[i+k]);
  }
  return Math.hypot(max[0]-min[0],max[1]-min[1],max[2]-min[2]);
}

function directedBoundaryLoops(mesh) {
  const edges=new Map();
  for(let i=0;i<mesh.indices.length;i+=3){
    const face=[mesh.indices[i],mesh.indices[i+1],mesh.indices[i+2]];
    for(let k=0;k<3;k++){
      const a=face[k],b=face[(k+1)%3],key=a<b?a+":"+b:b+":"+a;
      const item=edges.get(key)||{count:0,a,b};
      item.count++;edges.set(key,item);
    }
  }
  const boundary=[...edges.values()].filter(edge=>edge.count===1);
  const next=new Map(),incoming=new Map();
  for(const edge of boundary){
    if(next.has(edge.a))return [];
    next.set(edge.a,edge.b);
    incoming.set(edge.b,(incoming.get(edge.b)||0)+1);
  }
  if([...next.keys()].some(vertex=>incoming.get(vertex)!==1) ||
     [...incoming.keys()].some(vertex=>!next.has(vertex)))return [];
  const visited=new Set(),loops=[];
  for(const start of next.keys()){
    if(visited.has(start))continue;
    const loop=[];let current=start;
    for(let guard=0;guard<=boundary.length;guard++){
      if(visited.has(current))break;
      visited.add(current);loop.push(current);
      current=next.get(current);
      if(current===start)break;
    }
    if(current===start&&loop.length>=3)loops.push(loop);
  }
  return loops;
}

function sameCyclicLoop(a,b) {
  if(a.length!==b.length)return false;
  for(let start=0;start<b.length;start++){
    if(b[start]!==a[0])continue;
    let forward=true,reverse=true;
    for(let i=0;i<a.length;i++){
      if(a[i]!==b[(start+i)%b.length])forward=false;
      if(a[i]!==b[(start-i+b.length)%b.length])reverse=false;
    }
    if(forward||reverse)return true;
  }
  return false;
}

function mapContourToBoundary(mesh, contour, loops, tolerance) {
  if(!Array.isArray(contour?.anchors)||contour.anchors.length<3)throw new Error("A zárt kontúr legalább három felületi pontot igényel.");
  const mapped=[];
  for(const anchor of contour.anchors){
    let best=null,bestDistance=Infinity;
    for(let loopIndex=0;loopIndex<loops.length;loopIndex++){
      const loop=loops[loopIndex];
      if(Number.isInteger(anchor.vertexIndex)){
        const edgeIndex=loop.indexOf(anchor.vertexIndex);
        if(edgeIndex>=0){best={loopIndex,edgeIndex};bestDistance=0;break;}
      }
      for(let edgeIndex=0;edgeIndex<loop.length;edgeIndex++){
        const a=loop[edgeIndex]*3,b=loop[(edgeIndex+1)%loop.length]*3;
        const ab=[mesh.positions[b]-mesh.positions[a],mesh.positions[b+1]-mesh.positions[a+1],mesh.positions[b+2]-mesh.positions[a+2]];
        const ap=[anchor.position[0]-mesh.positions[a],anchor.position[1]-mesh.positions[a+1],anchor.position[2]-mesh.positions[a+2]];
        const length2=ab[0]*ab[0]+ab[1]*ab[1]+ab[2]*ab[2];
        if(length2<=1e-20)continue;
        const t=Math.max(0,Math.min(1,(ap[0]*ab[0]+ap[1]*ab[1]+ap[2]*ab[2])/length2));
        const dx=ap[0]-ab[0]*t,dy=ap[1]-ab[1]*t,dz=ap[2]-ab[2]*t;
        const distance=Math.hypot(dx,dy,dz);
        if(distance<bestDistance){bestDistance=distance;best={loopIndex,edgeIndex};}
      }
    }
    if(!best||bestDistance>tolerance)throw new Error("A kontúr egyik pontja nem illeszkedik kellő pontossággal egy határélre. Jelöld újra a lyuk peremén.");
    mapped.push(best);
  }
  const loopIds=new Set(mapped.map(item=>item.loopIndex));
  if(loopIds.size!==1)throw new Error("A kontúr pontjai több különböző határhurokra esnek.");
  const loopIndex=mapped[0].loopIndex,loop=loops[loopIndex],edgeIds=mapped.map(item=>item.edgeIndex);
  if(new Set(edgeIds).size!==edgeIds.length)throw new Error("A kontúr több pontja ugyanarra a határszakaszra esik. Jelölj legalább három különböző peremszakaszt.");
  const forward=edgeIds.reduce((sum,value,index)=>sum+(edgeIds[(index+1)%edgeIds.length]-value+loop.length)%loop.length,0);
  const reverse=edgeIds.reduce((sum,value,index)=>sum+(value-edgeIds[(index+1)%edgeIds.length]+loop.length)%loop.length,0);
  if(forward!==loop.length&&reverse!==loop.length)throw new Error("A kontúrpontokat a határvonal mentén, megszakítás nélküli sorrendben kell megadni.");
  return loop;
}

function nearestBoundaryEdge(mesh, anchor, loops, tolerance) {
  const perLoop = [];
  for (let loopIndex = 0; loopIndex < loops.length; loopIndex++) {
    const loop = loops[loopIndex];
    let best = null;
    for (let edgeIndex = 0; edgeIndex < loop.length; edgeIndex++) {
      const a = loop[edgeIndex] * 3, b = loop[(edgeIndex + 1) % loop.length] * 3;
      const ab = [mesh.positions[b] - mesh.positions[a], mesh.positions[b + 1] - mesh.positions[a + 1], mesh.positions[b + 2] - mesh.positions[a + 2]];
      const ap = [anchor.position[0] - mesh.positions[a], anchor.position[1] - mesh.positions[a + 1], anchor.position[2] - mesh.positions[a + 2]];
      const length2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
      if (length2 <= 1e-20) continue;
      const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / length2));
      const distance = Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t);
      if (!best || distance < best.distance) best = { loopIndex, edgeIndex, distance };
    }
    if (best && best.distance <= tolerance) perLoop.push(best);
  }
  if (perLoop.length > 1) throw new Error("A kézi pont több határhurokhoz is közel esik; a kijelölés nem egyértelmű.");
  return perLoop[0] || null;
}

function selectBoundaryLoopForGuidance(mesh, item, loops, tolerance) {
  if (item.type === "closed-contour") return mapContourToBoundary(mesh, item, loops, tolerance);
  if (item.type !== "point" && item.type !== "path") {
    throw new Error("Ez a kézi jelöléstípus még nem használható irányított javításhoz.");
  }
  if (item.type === "path" && (!Array.isArray(item.anchors) || item.anchors.length < 2)) {
    throw new Error("A vezetővonalhoz legalább két felületi pont szükséges.");
  }
  const anchors = item.anchors;
  if (item.type === "point" && (!Array.isArray(anchors) || anchors.length < 1)) throw new Error("Pontvezérelt javításhoz legalább egy pontjelölés szükséges.");
  const mapped = anchors.map(anchor => {
    const best = nearestBoundaryEdge(mesh, anchor, loops, tolerance);
    if (!best || best.distance > tolerance) {
      throw new Error("A kézi jelölés nincs elég közel egy határhurokhoz. Jelöld a sérülés peremét.");
    }
    return best;
  });
  const loopIds = new Set(mapped.map(value => value.loopIndex));
  if (loopIds.size !== 1) throw new Error("A vezetővonal pontjai több különböző határhurokra esnek.");
  if (item.type === "path" && new Set(mapped.map(value => value.edgeIndex)).size < 2) {
    throw new Error("A vezetővonal legalább két különböző határélszakaszt érintsen.");
  }
  const loop = loops[mapped[0].loopIndex];
  return loop;
}

function projectLoop(mesh, loop) {
  const points=loop.map(id=>Array.from(mesh.positions.slice(id*3,id*3+3)));
  const origin=points[0],normal=[0,0,0];
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    normal[0]+=(a[1]-b[1])*(a[2]+b[2]);
    normal[1]+=(a[2]-b[2])*(a[0]+b[0]);
    normal[2]+=(a[0]-b[0])*(a[1]+b[1]);
  }
  const length=Math.hypot(...normal);
  if(length<1e-12)throw new Error("A kézi kontúr területe túl kicsi.");
  const n=normal.map(v=>v/length);
  const maxDeviation=Math.max(...points.map(p=>Math.abs((p[0]-origin[0])*n[0]+(p[1]-origin[1])*n[1]+(p[2]-origin[2])*n[2])));
  const diagonal=boundsDiagonal(mesh);
  if(maxDeviation>Math.max(1e-7,diagonal*1e-4))throw new Error("Az irányított lezárás első változata csak közel síkbeli kontúrt támogat.");
  let u=[points[1][0]-origin[0],points[1][1]-origin[1],points[1][2]-origin[2]];
  const ul=Math.hypot(...u);if(ul<1e-12)throw new Error("A kontúr első éle degenerált.");
  u=u.map(v=>v/ul);
  const v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
  return {points:points.map(p=>{const d=p.map((x,i)=>x-origin[i]);return [d[0]*u[0]+d[1]*u[1]+d[2]*u[2],d[0]*v[0]+d[1]*v[1]+d[2]*v[2]];}),normal:n};
}

function cross2(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function segmentsIntersect(a,b,c,d,eps=1e-10){
  const ab1=cross2(a,b,c),ab2=cross2(a,b,d),cd1=cross2(c,d,a),cd2=cross2(c,d,b);
  return ((ab1>eps&&ab2< -eps)||(ab1< -eps&&ab2>eps))&&((cd1>eps&&cd2< -eps)||(cd1< -eps&&cd2>eps));
}
function triangulateSimplePolygon(points, startOffset = 0) {
  const n=points.length;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    if(j===i||j===(i+1)%n||i===(j+1)%n)continue;
    if(segmentsIntersect(points[i],points[(i+1)%n],points[j],points[(j+1)%n]))throw new Error("A kézi kontúr önmetsző; a lezárás nem biztonságos.");
  }
  let area=0;for(let i=0;i<n;i++){const a=points[i],b=points[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1];}
  if(Math.abs(area)<1e-10)throw new Error("A kézi kontúr vetületi területe túl kicsi.");
  const orientation=Math.sign(area),remaining=Array.from({length:n},(_,i)=>i),triangles=[];
  const inside=(p,a,b,c)=>{
    const x=orientation*cross2(a,b,p),y=orientation*cross2(b,c,p),z=orientation*cross2(c,a,p);
    return x>=-1e-9&&y>=-1e-9&&z>=-1e-9;
  };
  let guard=0;
  while(remaining.length>3&&guard++<n*n){
    let clipped=false;
    for(let step=0;step<remaining.length;step++){
      const i=(startOffset+step)%remaining.length;
      const prev=remaining[(i-1+remaining.length)%remaining.length],cur=remaining[i],next=remaining[(i+1)%remaining.length];
      if(orientation*cross2(points[prev],points[cur],points[next])<=1e-10)continue;
      if(remaining.some(id=>id!==prev&&id!==cur&&id!==next&&inside(points[id],points[prev],points[cur],points[next])))continue;
      triangles.push([prev,cur,next]);remaining.splice(i,1);clipped=true;break;
    }
    if(!clipped)throw new Error("A kontúr nem triangulálható biztonságosan (önmetszés vagy degenerált szakasz).");
  }
  if(remaining.length!==3)throw new Error("A kontúr triangulációja nem fejeződött be.");
  triangles.push(remaining);
  // Reverse the contour's directed boundary orientation so each cap edge
  // opposes the existing surface boundary edge.
  return triangles.map(([a,b,c])=>[c,b,a]);
}

/**
 * First conservative guided strategy: cap one user-selected, simple, planar
 * boundary loop. Sparse contour anchors must map to distinct boundary edges
 * in cyclic order; the selected loop itself is triangulated in full.
 */
export async function generateGuidedBoundaryCandidate({session,guidance,contourId=null}={}) {
  if(!(session instanceof RepairSession))throw new TypeError("An active RepairSession is required.");
  if(session.status!=="open")throw new Error("Guided repair requires an open repair session.");
  if(!guidance||typeof guidance.export!=="function")throw new TypeError("Source-bound RepairGuidance is required.");
  const source=session.getSourceMesh(),fingerprint=session.sourceFingerprint;
  const exported=guidance.export();
  if(!fingerprint||exported.sourceFingerprint.digest!==fingerprint.digest)throw new Error("A kézi jelölések másik vagy módosult forrásmodellhez tartoznak.");
  const guidedItems=exported.items.filter(item=>
    ["point","path","closed-contour"].includes(item.type)&&(!contourId||item.id===contourId)
  );
  let guidedItem;
  if(guidedItems.length===1) guidedItem=guidedItems[0];
  else if(guidedItems.length>1&&guidedItems.every(item=>item.type==="point")) {
    guidedItem={id:guidedItems.map(item=>item.id).join("+"),type:"point",anchors:guidedItems.flatMap(item=>item.anchors)};
  } else {
    throw new Error("Az irányított javításhoz egy zárt kontúr, egy vezetővonal vagy pontjelölések csoportja szükséges. A különböző jelöléstípusokat külön használd.");
  }
  const analysis=analyzeMeshPatterns(source);
  const loops=directedBoundaryLoops(source);
  const diagonal=boundsDiagonal(source),tolerance=Math.max(1e-7,diagonal*0.003);
  const loop=selectBoundaryLoopForGuidance(source,guidedItem,loops,tolerance);
  const projected=projectLoop(source,loop);
  const candidateRecords=[];
  const seenTriangulations=new Set();
  const variantCount=Math.min(3,loop.length);
  for(let variant=0;variant<variantCount;variant++){
    const faces=triangulateSimplePolygon(projected.points,variant);
    const signature=faces.map(face=>face.slice().sort((a,b)=>a-b).join(",")).sort().join("|");
    if(seenTriangulations.has(signature))continue;
    seenTriangulations.add(signature);
    const faceIndices=faces.flatMap(face=>face.map(index=>loop[index]));
    const positions=new Float32Array(source.positions);
    const indices=new Uint32Array([...source.indices,...faceIndices]);
    const triangleMaterials=source.triangleMaterials
      ? new Uint32Array([...source.triangleMaterials,...Array(faceIndices.length/3).fill(0xffffffff)])
      : source.triangleMaterials;
    const mesh={...source,positions,indices,triangleMaterials,vertexCount:source.vertexCount,triangleCount:indices.length/3};
    const candidateFingerprint=await fingerprintMesh(mesh);
    const candidate=session.createCandidate({
      strategyId:STRATEGY_ID,
      mesh,
      metadata:{
        generatorSchema:"imr-guided-repair-v1",
        adapterId:"guided.boundary.simple-planar-loop.v1",
        guidanceType:guidedItem.type,
        triangulationVariant:"ear-offset-"+variant,
        sourceFingerprint:fingerprint,
        candidateFingerprint,
        guidanceId:guidedItem.id,
        matchedBoundaryVertices:loop.slice(),
        matchedRegionIds:analysis.regions.filter(region=>region.family==="boundary_loop"&&region.vertexIds.length===loop.length&&region.vertexIds.every(vertex=>loop.includes(vertex))).map(region=>region.id),
        risk:"medium",
        changes:{filledLoops:1,filledTriangles:faceIndices.length/3,addedVertices:0},
        finalizationAllowed:false
      },
      diagnostics:{preliminary:true,authoritative:false,afterChecks:[]}
    });
    candidateRecords.push({candidate,addedTriangleCount:faceIndices.length/3,triangulationVariant:"ear-offset-"+variant});
  }
  if(!candidateRecords.length)throw new Error("Nem sikerült különböző, érvényes triangulációs jelöltet előállítani.");
  return {
    candidate:candidateRecords[0].candidate,
    candidates:candidateRecords.map(record=>record.candidate),
    candidateCount:candidateRecords.length,
    loopVertexCount:loop.length,
    addedTriangleCount:candidateRecords[0].addedTriangleCount,
    strategyId:STRATEGY_ID,
    guidanceType:guidedItem.type
  };
}

export const GUIDED_BOUNDARY_STRATEGY_ID=STRATEGY_ID;
