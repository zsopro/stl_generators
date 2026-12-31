/**
 * Deterministic, format-independent model splitting core.
 * No AI, browser globals, or Three.js dependency.
 */
import { createGenericAsset, validateGenericAsset } from "../../js/genericAssetCore.js";
import { pointInPolygon2D, traceCutLoops, buildCapGroups, triangulateRings } from "../../js/meshLoopCaps.js";
import { partitionMeshIntoSolids } from "../../js/regionSolidPartition.js";

const EPS = 1e-9;
const vec = (p, i) => [Number(p[i*3]), Number(p[i*3+1]), Number(p[i*3+2])];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm = a => Math.hypot(...a);
const unit = a => { const n=norm(a)||1; return a.map(x=>x/n); };
const pointKey = p => p.map(v=>Math.round(Number(v)*1e6)).join(",");
const keyGeometricEdge = (a,b) => {const x=pointKey(a),y=pointKey(b);return x<y?x+"|"+y:y+"|"+x;};

export function validateSplitMesh(mesh) {
  if (!mesh || !mesh.positions || !mesh.indices) throw new TypeError("Mesh positions and indices are required.");
  const v=mesh.positions.length/3, f=mesh.indices.length/3;
  if (!Number.isInteger(v) || !Number.isInteger(f) || f<1) throw new Error("Mesh buffers must contain vertices and complete triangles.");
  for (const x of mesh.positions) if (!Number.isFinite(Number(x))) throw new Error("Mesh contains a non-finite vertex.");
  for (const x of mesh.indices) if (!Number.isInteger(Number(x)) || x<0 || x>=v) throw new Error("Mesh contains an invalid vertex index.");
  if (mesh.triangleMaterials && mesh.triangleMaterials.length!==f) throw new Error("Triangle material count does not match face count.");
  return {vertexCount:v,faceCount:f};
}

export function buildMeshTopology(mesh) {
  validateSplitMesh(mesh);
  const faces=[], edgeFaces=new Map(), neighbors=Array.from({length:mesh.indices.length/3},()=>new Set());
  const vertexCount=mesh.positions.length/3,colorStride=mesh.vertexColors?mesh.vertexColors.length/vertexCount:0;
  for(let f=0;f<mesh.indices.length/3;f++){
    const ids=[mesh.indices[f*3],mesh.indices[f*3+1],mesh.indices[f*3+2]];
    const a=vec(mesh.positions,ids[0]),b=vec(mesh.positions,ids[1]),c=vec(mesh.positions,ids[2]);
    const n=unit(cross(sub(b,a),sub(c,a)));
    const centroid=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
    const area=norm(cross(sub(b,a),sub(c,a)))/2;
    const color=mesh.vertexColors?Array.from({length:3},(_,k)=>Math.round(ids.reduce((sum,id)=>sum+Number(mesh.vertexColors[id*colorStride+k]||0),0)/3)).join(","):null;
    faces.push({index:f,ids,normal:n,centroid,area,material:mesh.triangleMaterials?.[f]??0,color});
    for(const [x,y] of [[ids[0],ids[1]],[ids[1],ids[2]],[ids[2],ids[0]]]){
      const k=keyGeometricEdge(vec(mesh.positions,x),vec(mesh.positions,y)); if(!edgeFaces.has(k))edgeFaces.set(k,[]); edgeFaces.get(k).push(f);
    }
  }
  for(const fs of edgeFaces.values()) if(fs.length===2){neighbors[fs[0]].add(fs[1]);neighbors[fs[1]].add(fs[0]);}
  const boundaryEdges=[...edgeFaces].filter(([,fs])=>fs.length===1).map(([edge])=>edge);
  const nonManifoldEdges=[...edgeFaces].filter(([,fs])=>fs.length>2).map(([edge])=>edge);
  return {faces,neighbors:neighbors.map(s=>[...s]),edgeFaces,boundaryEdges,nonManifoldEdges};
}

export function analyzeMeshStructure(mesh) {
  const t=buildMeshTopology(mesh), visited=new Uint8Array(t.faces.length), components=[];
  for(let i=0;i<t.faces.length;i++) if(!visited[i]){
    const stack=[i], ids=[]; visited[i]=1;
    while(stack.length){const f=stack.pop();ids.push(f);for(const n of t.neighbors[f])if(!visited[n]){visited[n]=1;stack.push(n);}}
    components.push(ids);
  }
  const areas=t.faces.map(f=>f.area), totalArea=areas.reduce((a,b)=>a+b,0);
  return {
    faceCount:t.faces.length,vertexCount:mesh.positions.length/3,
    componentCount:components.length,components,
    boundaryEdgeCount:t.boundaryEdges.length,nonManifoldEdgeCount:t.nonManifoldEdges.length,
    surfaceArea:totalArea,
    bounds:boundsOf(mesh.positions),
    topology:t
  };
}

function boundsOf(p){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i+=3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],p[i+a]);max[a]=Math.max(max[a],p[i+a]);}
  return {min,max,size:max.map((x,i)=>x-min[i])};
}


function heapPush(heap,item) {
  let i=heap.length;heap.push(item);
  while(i>0){const p=(i-1)>>1;if(heap[p].d<=item.d)break;heap[i]=heap[p];i=p;}
  heap[i]=item;
}
function heapPop(heap) {
  if(!heap.length)return null;
  const root=heap[0],last=heap.pop();
  if(heap.length){let i=0;while(true){let child=i*2+1;if(child>=heap.length)break;if(child+1<heap.length&&heap[child+1].d<heap[child].d)child++;if(heap[child].d>=last.d)break;heap[i]=heap[child];i=child;}heap[i]=last;}
  return root;
}

export function growFaceRegion(topology, seedFaces, options={}) {
  const seeds=[...new Set(seedFaces.map(Number))].filter(i=>Number.isInteger(i)&&i>=0&&i<topology.faces.length);
  if(!seeds.length) return {faces:[],stopReasons:{},seedFaces:[]};
  const maxAngle=(options.maxAngleDegrees??35)*Math.PI/180;
  const maxDistance=Number.isFinite(options.maxGeodesicDistance)?options.maxGeodesicDistance:Infinity;
  const materialAware=options.materialAware!==false, colorAware=options.colorAware===true;
  const allowedMaterials=options.allowedMaterials?new Set(options.allowedMaterials):null;
  const distance=new Float64Array(topology.faces.length);distance.fill(Infinity);
  const queue=[];for(const s of seeds){distance[s]=0;heapPush(queue,{i:s,d:0});}
  const selected=new Set(seeds),stopReasons={};
  while(queue.length){
    const current=heapPop(queue);if(current.d!==distance[current.i]||selected.has(current.i)&&!seeds.includes(current.i))continue;selected.add(current.i);const face=topology.faces[current.i];
    for(const ni of topology.neighbors[current.i]){
      if(selected.has(ni))continue;
      const next=topology.faces[ni],angle=Math.acos(Math.max(-1,Math.min(1,dot(face.normal,next.normal))));
      if(angle>maxAngle){stopReasons.curvature=(stopReasons.curvature||0)+1;continue;}
      if(materialAware&&face.material!==next.material){stopReasons.materialBoundary=(stopReasons.materialBoundary||0)+1;continue;}
      if(colorAware&&face.color!==next.color){stopReasons.colorBoundary=(stopReasons.colorBoundary||0)+1;continue;}
      if(allowedMaterials&&!allowedMaterials.has(next.material)){stopReasons.materialFilter=(stopReasons.materialFilter||0)+1;continue;}
      const d=current.d+norm(sub(face.centroid,next.centroid));
      if(d>maxDistance){stopReasons.distance=(stopReasons.distance||0)+1;continue;}
      if(d<distance[ni]){distance[ni]=d;heapPush(queue,{i:ni,d});}
    }
  }
  return {faces:[...selected].sort((a,b)=>a-b),seedFaces:seeds,stopReasons};
}

export function segmentByMaterial(mesh, options={}) {
  validateSplitMesh(mesh);
  const topology=buildMeshTopology(mesh),vertexCount=mesh.positions.length/3;
  const colorStride=mesh.vertexColors ? mesh.vertexColors.length/vertexCount : 0;
  const tolerance=Math.max(0,Number(options.colorTolerance??0));
  const bucket=Math.max(1,tolerance+1);
  const faceKeys=topology.faces.map(face=>{
    const material=face.material;
    let color=null;
    if(mesh.vertexColors){
      const channels=[0,0,0];
      for(const id of face.ids)for(let k=0;k<3;k++)channels[k]+=Number(mesh.vertexColors[id*colorStride+k]??0)/3;
      color=channels.map(v=>Math.round(v/bucket)*bucket).join(",");
    }
    return {material,color,key:color===null?"material:"+material:"material:"+material+"|rgb:"+color};
  });
  // A color/material label is not itself a physical part. Keep disconnected
  // islands separate so later extraction cannot silently combine unrelated shells.
  const visited=new Uint8Array(topology.faces.length),regions=[];
  for(let seed=0;seed<topology.faces.length;seed++){
    if(visited[seed])continue;
    const label=faceKeys[seed],stack=[seed],faces=[];
    visited[seed]=1;
    while(stack.length){
      const face=stack.pop();faces.push(face);
      for(const next of topology.neighbors[face]){
        if(visited[next]||faceKeys[next].key!==label.key)continue;
        visited[next]=1;stack.push(next);
      }
    }
    regions.push({material:label.material,color:label.color,faces:faces.sort((a,b)=>a-b)});
  }
  return regions.map((group,i)=>({
    id:"color-region-"+(i+1),label:"Color "+(i+1),material:group.material,
    color:group.color,faces:group.faces
  }));
}

export function segmentByGeometry(mesh, options={}) {
  const topology=buildMeshTopology(mesh), visited=new Uint8Array(topology.faces.length), regions=[];
  const maxAngle=(options.maxAngleDegrees??45)*Math.PI/180;
  for(let i=0;i<topology.faces.length;i++)if(!visited[i]){
    const stack=[i],faces=[];visited[i]=1;
    while(stack.length){const f=stack.pop();faces.push(f);for(const n of topology.neighbors[f]){
      if(visited[n])continue;
      const angle=Math.acos(Math.max(-1,Math.min(1,dot(topology.faces[f].normal,topology.faces[n].normal))));
      if(angle<=maxAngle){visited[n]=1;stack.push(n);}
    }}
    regions.push({id:"geometry-region-"+(regions.length+1),label:"Part "+(regions.length+1),faces:faces.sort((a,b)=>a-b)});
  }
  return regions;
}

export function combineRegions(geometryRegions,colorRegions,options={}) {
  const colorByFace=new Map();for(const r of colorRegions)for(const f of r.faces)colorByFace.set(f,r.material);
  const out=[];
  for(const g of geometryRegions){
    const buckets=new Map();
    for(const f of g.faces){const m=colorByFace.get(f)??0;if(!buckets.has(m))buckets.set(m,[]);buckets.get(m).push(f);}
    if(options.preferGeometry){out.push({...g,faces:[...g.faces]});continue;}
    for(const [material,faces] of buckets)out.push({id:"combined-"+(out.length+1),label:"Part "+(out.length+1),material,faces});
  }
  return out;
}

export function editFaceSelection(selection,faces,operation="add") {
  const a=new Set(selection||[]),b=new Set(faces||[]);
  if(operation==="replace")return [...b].sort((x,y)=>x-y);
  if(operation==="add"){for(const x of b)a.add(x);}
  else if(operation==="subtract"){for(const x of b)a.delete(x);}
  else if(operation==="intersect"){for(const x of a){if(!b.has(x))a.delete(x);}}
  else if(operation!=="replace")throw new Error("Unknown selection operation.");
  return [...a].sort((x,y)=>x-y);
}

export function extractFaceSubmesh(mesh, faceIndices, name="Part") {
  validateSplitMesh(mesh);
  const sourceFaces=[...new Set(faceIndices)].filter(f=>Number.isInteger(f)&&f>=0&&f<mesh.indices.length/3);
  if(!sourceFaces.length)throw new Error("Cannot extract an empty part.");
  const vertexMap=new Map(),positions=[],indices=[],normals=[],uvs=[],colors=[],triangleMaterials=[];
  const hasNormals=!!mesh.normals,hasUvs=!!mesh.uvs,hasColors=!!mesh.vertexColors;
  for(const f of sourceFaces)for(let c=0;c<3;c++){
    const old=mesh.indices[f*3+c];let ni=vertexMap.get(old);
    if(ni===undefined){ni=vertexMap.size;vertexMap.set(old,ni);positions.push(...vec(mesh.positions,old));if(hasNormals)normals.push(...mesh.normals.slice(old*3,old*3+3));if(hasUvs)uvs.push(...mesh.uvs.slice(old*2,old*2+2));if(hasColors){const stride=mesh.vertexColors.length/(mesh.positions.length/3);colors.push(...mesh.vertexColors.slice(old*stride,old*stride+stride));}}
    indices.push(ni);
  }
  const materials=mesh.materials||[];
  for(const f of sourceFaces)triangleMaterials.push(mesh.triangleMaterials?.[f]??0);
  return createGenericAsset({name,source:{type:"model-splitting",sourceMeshId:mesh.id||null,sourceFaces},unit:"mm",meshes:[{id:"part-mesh",name,positions,indices,normals:hasNormals?normals:null,uvs:hasUvs?uvs:null,vertexColors:hasColors?colors:null,materials,triangleMaterials:materials.length?triangleMaterials:null}]});
}

export function createCutPlaneCandidate(bounds,axis="x",offset=null) {
  const ai=({x:0,y:1,z:2})[axis];if(ai===undefined)throw new Error("Cut axis must be x, y, or z.");
  const value=offset==null?(bounds.min[ai]+bounds.max[ai])/2:Number(offset);
  if(value<bounds.min[ai]||value>bounds.max[ai])throw new RangeError("Cut plane lies outside model bounds.");
  return {type:"plane",normal:[0,0,0].map((_,i)=>i===ai?1:0),offset:value,axis,score:1-Math.abs(value-(bounds.min[ai]+bounds.max[ai])/2)/Math.max(EPS,bounds.size[ai]/2)};
}

export function planJoint(type,options={}) {
  const allowed=["round_pin","keyed_pin","dovetail","tongue_groove","snap_fit","sliding"];
  if(!allowed.includes(type))throw new Error("Unsupported joint type.");
  const diameter=Number(options.diameter??4),clearance=Number(options.clearance??0.2),depth=Number(options.depth??6);
  if(!(diameter>0&&clearance>=0&&clearance<diameter/2&&depth>0))throw new RangeError("Joint dimensions must be positive; clearance must be non-negative and smaller than half the diameter.");
  const maleCompensation=Number(options.maleCompensation??0),femaleCompensation=Number(options.femaleCompensation??0);
  const maleDiameter=diameter-2*clearance-maleCompensation,femaleDiameter=diameter+2*clearance+femaleCompensation;
  if(!(maleDiameter>0&&femaleDiameter>0))throw new RangeError("Pin and hole compensation produce an invalid diameter.");
  return {type,nominal:{diameter,depth},male:{diameter:maleDiameter,compensation:maleCompensation},female:{diameter:femaleDiameter,compensation:femaleCompensation},clearance,fit:options.fit||"sliding",units:"mm",requiresCalibration:options.calibrated!==true};
}

export function calibrateFit(samples,options={}) {
  if(!Array.isArray(samples)||samples.length<2)throw new Error("At least two calibration samples are required.");
  const xs=samples.map(s=>Number(s.nominal)),ys=samples.map(s=>Number(s.measured));
  if(xs.some(x=>!Number.isFinite(x)||x<=0)||ys.some(y=>!Number.isFinite(y)||y<=0))throw new Error("Calibration dimensions must be positive finite values.");
  const mean=x=>x.reduce((a,b)=>a+b,0)/x.length,mx=mean(xs),my=mean(ys);
  const slope=xs.reduce((s,x,i)=>s+(x-mx)*(ys[i]-my),0)/xs.reduce((s,x)=>s+(x-mx)**2,0);
  const intercept=my-slope*mx;
  if(!Number.isFinite(slope)||Math.abs(slope)<EPS)throw new Error("Calibration samples do not define a usable dimensional response.");
  return {slope,intercept,axis:options.axis||"xy",printer:options.printer||"unspecified",material:options.material||"unspecified",sampleCount:samples.length,correctionFor:(nominal,target=nominal)=>Math.max(0,(target-intercept)/slope-nominal)};
}

export function createExplodedTransforms(parts,progress=0,options={}) {
  const t=Math.max(0,Math.min(1,Number(progress)/100)),distance=Number(options.distance??20);
  return parts.map((part,index)=>{const d=part.direction||[index%2?1:-1,0,index%3?0:1],n=norm(d)||1;return {partId:part.id,translation:d.map(x=>x/n*distance*t),progress:t*100};});
}

export function assessPartManufacturability(mesh,options={}) {
  const topology=buildMeshTopology(mesh),bounds=boundsOf(mesh.positions);
  const degenerate=topology.faces.filter(f=>f.area<=EPS).length;
  const minWall=Number(options.minimumWallThickness??0);
  return {valid:degenerate===0&&topology.nonManifoldEdges.length===0,degenerateFaceCount:degenerate,boundaryEdgeCount:topology.boundaryEdges.length,nonManifoldEdgeCount:topology.nonManifoldEdges.length,bounds,minimumWallThicknessTarget:minWall,wallThicknessMeasured:false,warnings:minWall>0?["A pontos falvastagság-vizsgálathoz lokális vastagságmérő szükséges."]:[]};
}

export function buildSplitPlan(asset,options={}) {
  const validation=validateGenericAsset(asset),plans=[];
  for(const mesh of asset.meshes){
    const geometry=segmentByGeometry(mesh,options.geometry||{}),colors=segmentByMaterial(mesh);
    const regions=options.mode==="color"?colors:options.mode==="combined"?combineRegions(geometry,colors):geometry;
    plans.push({meshId:mesh.id,regions:regions.map((r,i)=>({...r,number:i+1,color:palette(i)}))});
  }
  return {assetId:asset.id,sourceRevision:options.sourceRevision||0,mode:options.mode||"geometry",partition:options.partition||null,validation,meshes:plans,createdAt:new Date().toISOString()};
}
function palette(i){return ["#8B5CF6","#06B6D4","#22C55E","#F59E0B","#EF4444","#3B82F6","#EC4899","#84CC16"][i%8];}


export function generateCutPlaneCandidates(mesh,options={}) {
  const b=boundsOf(mesh.positions),axes=options.axes||["x","y","z"],fractions=options.fractions||[0.25,0.5,0.75];
  const candidates=[];
  for(const axis of axes){const ai=({x:0,y:1,z:2})[axis];if(ai===undefined)continue;
    for(const fraction of fractions){if(!(fraction>0&&fraction<1))continue;const offset=b.min[ai]+b.size[ai]*fraction;
      candidates.push({...createCutPlaneCandidate(b,axis,offset),fraction,source:"bounds-sampling"});
    }
  }
  return candidates.sort((a,b)=>b.score-a.score);
}

function regionColorHex(mesh,faces){
  if(!mesh.vertexColors)return null;
  const stride=mesh.vertexColors.length/(mesh.positions.length/3),sum=[0,0,0];
  for(const f of faces)for(let c=0;c<3;c++)for(let k=0;k<3;k++)sum[k]+=Number(mesh.vertexColors[mesh.indices[f*3+c]*stride+k]);
  return "#"+sum.map(v=>Math.round(v/(faces.length*3)).toString(16).padStart(2,"0")).join("").toUpperCase();
}
/** Zárt test asset a közös térfogati felosztás egy részéből; a belső lapok a régió színét kapják. */
function createSolidPartAsset(mesh,solid,strategy){
  const label=solid.region.label||solid.region.id,hex=regionColorHex(mesh,solid.sourceFaces),triangleCount=solid.indices.length/3;
  let materials=mesh.materials||[],triangleMaterials=null;
  if(hex){materials=[{name:label,color:hex}];triangleMaterials=Array(triangleCount).fill(0);}
  else if(materials.length){
    const surface=solid.sourceFaces.map(f=>mesh.triangleMaterials?.[f]??0),inner=solid.region.material??surface[0];
    triangleMaterials=[...surface,...Array(triangleCount-surface.length).fill(inner)];
  }
  return createGenericAsset({name:label,source:{type:"model-splitting",sourceMeshId:mesh.id||null,sourceFaces:solid.sourceFaces},unit:"mm",
    meshes:[{id:"part-mesh",name:label,positions:solid.positions,indices:solid.indices,materials,triangleMaterials,transform:mesh.transform,
      metadata:{partition:{strategy,innerTriangleCount:solid.innerTriangleCount,volumeMm3:solid.volumeMm3}}}]});
}

export function extractSplitPlanParts(asset,plan) {
  validateGenericAsset(asset);
  if(plan.assetId!==asset.id)throw new Error("Split plan belongs to a different source asset.");
  const parts=[],isClosed=q=>q.boundaryEdgeCount===0&&q.nonManifoldEdgeCount===0&&q.degenerateFaceCount===0;
  for(const meshPlan of plan.meshes){
    const mesh=asset.meshes.find(m=>m.id===meshPlan.meshId);if(!mesh)throw new Error("Split plan references a missing mesh.");
    let entries=meshPlan.regions.map(region=>{
      const part=extractFaceSubmesh(mesh,region.faces,region.label||region.id),quality=assessPartManufacturability(part.meshes[0]);
      return {region,part,quality,sourceFaces:[...region.faces],partition:null};
    });
    // A color label is only a surface classification. Open color regions become
    // solids through shared, verified internal surfaces, or the export is blocked.
    if((plan.mode==="color"||(plan.mode==="combined"&&plan.partition))&&entries.some(e=>!isClosed(e.quality))){
      let result;
      try{result=partitionMeshIntoSolids(mesh,meshPlan.regions,plan.partition||{});}
      catch(error){
        const open=entries.find(e=>!isClosed(e.quality));
        throw new Error("A(z) "+(open.region.label||open.region.id)+" színrégió nem zárt térfogati alkatrész, és belső felülettel sem zárható le biztonságosan; az export blokkolva. "+error.message);
      }
      entries=result.parts.map(solid=>{
        const part=createSolidPartAsset(mesh,solid,result.strategy);
        return {region:solid.region,part,quality:assessPartManufacturability(part.meshes[0]),sourceFaces:solid.sourceFaces,
          partition:{strategy:result.strategy,volumeMm3:solid.volumeMm3,warnings:result.warnings}};
      });
      const bad=entries.find(e=>!isClosed(e.quality));
      if(bad)throw new Error("A(z) "+(bad.region.label||bad.region.id)+" színrégió lezárás után sem zárt térfogati alkatrész; az export blokkolva.");
    }
    for(const {region,part,quality,sourceFaces,partition} of entries){
      const closed=isClosed(quality),number=region.number??parts.length+1;
      part.metadata={...part.metadata,splitRegionId:region.id,splitNumber:number,sourceAssetId:asset.id,sourceMeshId:mesh.id,sourceRevision:plan.sourceRevision,manufacturing:{closed,quality,partition}};
      parts.push({id:region.id,number,label:region.label||region.id,color:region.color||null,asset:part,sourceFaces,manufacturing:{closed,quality,partition}});
    }
  }
  return parts;
}

/**
 * Egyetlen Generic Asset az alkatrészekből, alkatrészenként külön hálóval.
 * Közös alap a széthúzott nézethez és az összeillesztett 3MF exporthoz; a geometria
 * változatlan, az eltolás csak transzformációként kerül rá.
 * @param translations alkatrészenkénti [x,y,z] eltolás vagy {translation} rekord
 */
export function createAssemblyAsset(parts,{name="Assembly",translations=null,source={type:"model-splitting-assembly"}}={}) {
  if(!parts?.length)throw new Error("Az összeállításhoz legalább egy alkatrész szükséges.");
  if(translations&&translations.length!==parts.length)throw new Error("Minden alkatrészhez pontosan egy eltolás tartozhat.");
  const meshes=parts.map((part,index)=>{
    const mesh=part.asset?.meshes?.[0];
    if(!mesh)throw new Error("A(z) "+(part.label||part.id||index+1)+" alkatrész nem tartalmaz exportálható hálót.");
    const move=translations?.[index]?.translation??translations?.[index]??null;
    if(move&&(move.length!==3||!move.every(Number.isFinite)))throw new RangeError("Az alkatrész eltolása három véges mm érték legyen.");
    const base=mesh.transform?Array.from(mesh.transform,Number):[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
    const transform=move?base.map((v,i)=>i>=12&&i<15?v+move[i-12]:v):mesh.transform?base:null;
    return {...mesh,id:"part-"+(part.number??index+1),name:part.label||mesh.name||("Part "+(index+1)),transform};
  });
  return createGenericAsset({name,source,unit:"mm",meshes});
}

export function createAssemblyManifest(sourceAsset,parts,joints=[]) {
  validateGenericAsset(sourceAsset);
  const ids=new Set();
  for(const part of parts){if(!part.id||ids.has(part.id))throw new Error("Assembly part IDs must be unique and non-empty.");ids.add(part.id);}
  for(const joint of joints){if(!ids.has(joint.partA)||!ids.has(joint.partB)||joint.partA===joint.partB)throw new Error("Assembly joint references invalid parts.");}
  return {schemaVersion:1,sourceAssetId:sourceAsset.id,sourceRevision:sourceAsset.metadata?.revision??0,parts:parts.map(p=>({id:p.id,label:p.label||p.id,sourceFaces:[...(p.sourceFaces||[])]})),joints:joints.map(j=>({...j})),createdAt:new Date().toISOString()};
}

export function validateAssemblyManifest(manifest) {
  if(!manifest||manifest.schemaVersion!==1||!Array.isArray(manifest.parts)||!Array.isArray(manifest.joints))throw new Error("Invalid assembly manifest.");
  const ids=new Set();
  for(const part of manifest.parts){if(!part.id||ids.has(part.id))throw new Error("Assembly manifest contains duplicate or missing part IDs.");ids.add(part.id);}
  for(const joint of manifest.joints){if(!ids.has(joint.partA)||!ids.has(joint.partB)||joint.partA===joint.partB)throw new Error("Assembly manifest contains an invalid joint reference.");}
  return {valid:true,partCount:manifest.parts.length,jointCount:manifest.joints.length};
}


function interpolateAttribute(a,b,t) {
  if(!a||!b)return null;
  return Array.from(a,(value,i)=>Number(value)+(Number(b[i])-Number(value))*t);
}
function clipPolygonByPlane(vertices,normal,offset,keepPositive) {
  const out=[];
  for(let i=0;i<vertices.length;i++){
    const current=vertices[i],next=vertices[(i+1)%vertices.length];
    const dc=dot(current.position,normal)-offset,dn=dot(next.position,normal)-offset;
    const insideC=keepPositive?dc>=-EPS:dc<=EPS,insideN=keepPositive?dn>=-EPS:dn<=EPS;
    if(insideC)out.push(current);
    if(insideC!==insideN){
      const t=dc/(dc-dn);
      out.push({position:current.position.map((v,k)=>v+(next.position[k]-v)*t),
        normal:interpolateAttribute(current.normal,next.normal,t),
        uv:interpolateAttribute(current.uv,next.uv,t),
        color:interpolateAttribute(current.color,next.color,t),
        material:current.material});
    }
  }
  return out;
}

/**
 * Clips triangles into the two half-spaces of a plane.
 * The result is deliberately marked open: cap triangulation is a separate,
 * explicit manufacturing step and must not be silently implied.
 */

/**
 * Plane split with contour tracing and planar cap triangulation.
 * Rejects ambiguous/open contours instead of returning falsely printable parts.
 * Supports multiple contours and nested holes on the cut plane.
 */
export function splitMeshByPlane(mesh,plane) {
  validateSplitMesh(mesh);
  if(!plane?.normal||plane.normal.length!==3||!plane.normal.every(Number.isFinite)||!Number.isFinite(plane.offset))throw new Error("A finite plane normal and offset are required.");
  const rawLength=norm(plane.normal);if(rawLength<=EPS)throw new Error("The cut plane normal cannot be zero.");
  const normal=plane.normal.map(v=>v/rawLength),offset=plane.offset/rawLength;
  const extent=Math.max(...boundsOf(mesh.positions).size,1),tolerance=Math.max(1e-8,extent*1e-8);
  const sides=[{positions:[],indices:[],normals:[],uvs:[],colors:[],triangleMaterials:[]},{positions:[],indices:[],normals:[],uvs:[],colors:[],triangleMaterials:[]}];
  const vertexCount=mesh.positions.length/3,colorStride=mesh.vertexColors?mesh.vertexColors.length/vertexCount:0,segments=[],segmentKeys=new Set();
  const cutKey=p=>p.map(v=>Math.round(v/tolerance)).join(",");
  const addSegment=(a,b)=>{const ka=cutKey(a),kb=cutKey(b);if(ka===kb)return;const key=ka<kb?ka+"|"+kb:kb+"|"+ka;if(!segmentKeys.has(key)){segmentKeys.add(key);segments.push([a,b]);}};
  for(let face=0;face<mesh.indices.length/3;face++){
    const poly=[];
    for(let corner=0;corner<3;corner++){
      const id=mesh.indices[face*3+corner];
      poly.push({position:vec(mesh.positions,id),normal:mesh.normals?Array.from(mesh.normals.slice(id*3,id*3+3)):null,uv:mesh.uvs?Array.from(mesh.uvs.slice(id*2,id*2+2)):null,color:mesh.vertexColors?Array.from(mesh.vertexColors.slice(id*colorStride,id*colorStride+colorStride)):null,material:mesh.triangleMaterials?.[face]??0});
    }
    const ds=poly.map(v=>dot(v.position,normal)-offset);
    const crossings=[];
    for(let e=0;e<3;e++){
      const a=poly[e],b=poly[(e+1)%3],da=ds[e],db=ds[(e+1)%3];
      if(Math.abs(da)<=tolerance)crossings.push(a.position);
      if((da< -tolerance&&db>tolerance)||(da>tolerance&&db< -tolerance)){
        const t=da/(da-db);crossings.push(a.position.map((x,k)=>x+(b.position[k]-x)*t));
      }
    }
    const unique=new Map(crossings.map(p=>[cutKey(p),p]));
    if(unique.size===2){const [a,b]=[...unique.values()];addSegment(a,b);}
    for(let side=0;side<2;side++){
      const clipped=clipPolygonByPlane(poly,normal,offset,side===0);
      if(clipped.length<3)continue;
      for(let tri=1;tri<clipped.length-1;tri++){
        for(const v of [clipped[0],clipped[tri],clipped[tri+1]]){
          const index=sides[side].positions.length/3;sides[side].indices.push(index);sides[side].positions.push(...v.position);
          if(mesh.normals)sides[side].normals.push(...(v.normal||[0,0,1]));
          if(mesh.uvs)sides[side].uvs.push(...(v.uv||[0,0]));
          if(mesh.vertexColors)sides[side].colors.push(...(v.color||Array(colorStride).fill(255)));
        }
        sides[side].triangleMaterials.push(poly[0].material);
      }
    }
  }
  if(!sides[0].indices.length||!sides[1].indices.length)throw new Error("The plane does not divide the mesh into two non-empty parts.");
  if(!segments.length)throw new Error("The cut did not produce a closed contour; no cap can be generated.");
  const loops=traceCutLoops(segments,tolerance);
  const helper=Math.abs(normal[0])<0.8?[1,0,0]:[0,1,0],u=unit(cross(normal,helper)),v=unit(cross(normal,u));
  const origin=loops[0][0],{projected,groups}=buildCapGroups(loops,origin,u,v);
  if(!groups.length)throw new Error("No valid cap contour could be classified.");
  const capMaterial=Number.isInteger(plane.capMaterial)?plane.capMaterial:0;
  if(mesh.materials?.length&& (capMaterial<0||capMaterial>=mesh.materials.length))throw new RangeError("Cap material index is outside the material table.");
  const joint=plane.joint||null;
  if(joint&&joint.type!=="round_pin")throw new Error("A vágási síkba integrált geometriai kötés jelenleg a kör csap/furat típust támogatja; a többi kötéstípus még csak méretezési terv.");
  if(joint&&(!(Number(joint.male?.diameter)>0)||!(Number(joint.female?.diameter)>0)||!(Number(joint.depth??joint.nominal?.depth)>0)))throw new RangeError("A kör csap/furat kötéshez érvényes csap-, furatátmérő és mélység szükséges.");
  let capTriangleCount=0,jointWorldCenter=null,jointHoleRadii=null;
  const polygonCentroid=poly=>{
    let area=0,cx=0,cy=0;
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],k=a[0]*b[1]-b[0]*a[1];area+=k;cx+=(a[0]+b[0])*k;cy+=(a[1]+b[1])*k;}
    if(Math.abs(area)<EPS)return poly.reduce((s,p)=>[s[0]+p[0]/poly.length,s[1]+p[1]/poly.length],[0,0]);
    return [cx/(3*area),cy/(3*area)];
  };
  const distanceToEdges=(p,poly)=>{
    let min=Infinity;
    for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ab=[b[0]-a[0],b[1]-a[1]],ap=[p[0]-a[0],p[1]-a[1]],t=Math.max(0,Math.min(1,(ap[0]*ab[0]+ap[1]*ab[1])/(ab[0]*ab[0]+ab[1]*ab[1]||1))),q=[a[0]+ab[0]*t,a[1]+ab[1]*t];min=Math.min(min,Math.hypot(p[0]-q[0],p[1]-q[1]));}
    return min;
  };
  const appendTriangle=(side,points,targetNormal)=>{
    let pts=[...points];
    if(dot(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])),targetNormal)<0)pts=[pts[0],pts[2],pts[1]];
    for(const p of pts){const index=side.positions.length/3;side.indices.push(index);side.positions.push(...p);if(mesh.normals)side.normals.push(...targetNormal);if(mesh.uvs){const d=sub(p,origin);side.uvs.push(dot(d,u),dot(d,v));}if(mesh.vertexColors)side.colors.push(...mesh.vertexColors.slice(0,colorStride));}
    side.triangleMaterials.push(capMaterial);
  };
  const addJointSolid=()=>{
    if(!joint)return;
    const depth=Number(joint.depth??joint.nominal?.depth),axis=normal.map(x=>-x),segmentsCount=32;
    const maleRadius=Number(joint.male.diameter)/2,femaleRadius=Number(joint.female.diameter)/2;
    const makeRing=radius=>Array.from({length:segmentsCount},(_,i)=>jointWorldCenter.map((x,k)=>x+u[k]*Math.cos(i*2*Math.PI/segmentsCount)*radius+v[k]*Math.sin(i*2*Math.PI/segmentsCount)*radius));
    const maleBase=makeRing(maleRadius),maleTip=maleBase.map(p=>p.map((x,k)=>x+axis[k]*depth)),femaleMouth=makeRing(femaleRadius),femaleBottom=femaleMouth.map(p=>p.map((x,k)=>x+axis[k]*depth)),maleTipCenter=jointWorldCenter.map((x,k)=>x+axis[k]*depth),femaleBottomCenter=jointWorldCenter.map((x,k)=>x+axis[k]*depth);
    const maleSide=sides[0],femaleSide=sides[1];
    for(let i=0;i<segmentsCount;i++){
      const n=(i+1)%segmentsCount,mid=unit(u.map((x,k)=>x*Math.cos((i+.5)*2*Math.PI/segmentsCount)+v[k]*Math.sin((i+.5)*2*Math.PI/segmentsCount)));
      appendTriangle(maleSide,[maleBase[i],maleBase[n],maleTip[n]],mid);appendTriangle(maleSide,[maleBase[i],maleTip[n],maleTip[i]],mid);
      const inward=mid.map(x=>-x);
      appendTriangle(femaleSide,[femaleMouth[i],femaleBottom[n],femaleMouth[n]],inward);appendTriangle(femaleSide,[femaleMouth[i],femaleBottom[i],femaleBottom[n]],inward);
      appendTriangle(maleSide,[maleTipCenter,maleTip[n],maleTip[i]],axis);
      appendTriangle(femaleSide,[femaleBottomCenter,femaleBottom[i],femaleBottom[n]],normal);
    }
    jointHoleRadii={male:maleRadius,female:femaleRadius,depth,segments:segmentsCount};
  };
  const addCaps=(sideIndex,normalSign)=>{
    const side=sides[sideIndex];
    for(const group of groups){
      const ringIds=[group.outer,...group.holes],ringPolys=ringIds.map(id=>projected[id]),ringWorld=ringIds.map(id=>loops[id]);
      let center2=null,centerWorld=null,radius=null;
      if(joint&&group===groups[0]){
        const outer=projected[group.outer];
        center2=joint.center?(()=>{const d=sub(joint.center,origin);return [dot(d,u),dot(d,v)];})():polygonCentroid(outer);
        const chosenRadius=sideIndex===0?Number(joint.male.diameter)/2:Number(joint.female.diameter)/2;
        if(!pointInPolygon2D(center2,outer)||distanceToEdges(center2,outer)<chosenRadius*1.25)throw new Error("A csap/furat nem fér el biztonságosan a vágási felületen; adj meg másik középpontot vagy kisebb átmérőt.");
        if(ringPolys.slice(1).some(poly=>pointInPolygon2D(center2,poly)))throw new Error("A csap/furat középpontja egy meglévő belső kontúrba esik.");
        radius=chosenRadius;
        const circle2=Array.from({length:32},(_,i)=>[center2[0]+Math.cos(i*2*Math.PI/32)*radius,center2[1]+Math.sin(i*2*Math.PI/32)*radius]);
        const circle3=circle2.map(p=>origin.map((x,k)=>x+u[k]*p[0]+v[k]*p[1]));
        ringPolys.push(circle2);ringWorld.push(circle3);
        if(sideIndex===0)jointWorldCenter=circle3.reduce((s,p)=>s.map((x,k)=>x+p[k]/circle3.length),[0,0,0]);
        else if(!jointWorldCenter)jointWorldCenter=circle3.reduce((s,p)=>s.map((x,k)=>x+p[k]/circle3.length),[0,0,0]);
      }
      const contourPoints=ringWorld.flat(),triangles=triangulateRings(ringPolys);
      capTriangleCount+=triangles.length/3;
      for(let t=0;t<triangles.length;t+=3){
        let ids=[triangles[t],triangles[t+1],triangles[t+2]];
        const p0=contourPoints[ids[0]],p1=contourPoints[ids[1]],p2=contourPoints[ids[2]],capNormal=normal.map(x=>x*normalSign);
        if(dot(cross(sub(p1,p0),sub(p2,p0)),capNormal)<0)ids=[ids[0],ids[2],ids[1]];
        for(const id of ids){const p=contourPoints[id];side.indices.push(side.positions.length/3);side.positions.push(...p);if(mesh.normals)side.normals.push(...capNormal);if(mesh.uvs){const d=sub(p,origin);side.uvs.push(dot(d,u),dot(d,v));}if(mesh.vertexColors)side.colors.push(...mesh.vertexColors.slice(0,colorStride));}
        side.triangleMaterials.push(capMaterial);
      }
    }
  };
  addCaps(0,-1);addCaps(1,1);addJointSolid();
  const build=(data,name)=>createGenericAsset({name,source:{type:"model-splitting-cut",sourceMeshId:mesh.id||null},unit:"mm",meshes:[{id:name.toLowerCase().replace(/[^a-z0-9]+/g,"-"),name,positions:data.positions,indices:data.indices,normals:mesh.normals?data.normals:null,uvs:mesh.uvs?data.uvs:null,vertexColors:mesh.vertexColors?data.colors:null,materials:mesh.materials||[],triangleMaterials:mesh.materials?.length?data.triangleMaterials:null,metadata:{cutPlane:{normal,offset},capRequired:false,watertight:"pending-validation"}}]});
  const positive=build(sides[0],"Positive cut part"),negative=build(sides[1],"Negative cut part");
  const qa=[positive,negative].map(part=>assessPartManufacturability(part.meshes[0]));
  const watertight=qa.every(q=>q.boundaryEdgeCount===0&&q.nonManifoldEdgeCount===0&&q.degenerateFaceCount===0);
  if(!watertight)throw new Error("The generated caps did not produce watertight parts. The cut is rejected; adjust the plane or repair the source mesh.");
  for(const part of [positive,negative])part.meshes[0].metadata={...part.meshes[0].metadata,watertight:true,capRequired:false};
  return {positive,negative,cutSegments:segments.length,capRequired:false,watertight:true,capTriangleCount,jointGeometry:jointHoleRadii?{type:joint.type,center:jointWorldCenter,...jointHoleRadii}:null,quality:qa,warning:"Both cut parts were capped and passed closed-manifold edge validation."};
}
