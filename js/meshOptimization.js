/**
 * Conservative, attribute-preserving mesh cleanup for Generic Assets.
 *
 * This is a topology cleanup pass, not a polygon decimator: it never changes
 * the shape by collapsing edges and never merges vertices with different
 * normals, UVs, colors, or material semantics.
 */
import { createGenericAsset, validateGenericAsset } from "./genericAssetCore.js";

const asArray = value => value == null ? null : Array.from(value);
const point = (positions, index) => [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]];
const crossLength = (a, b, c) => {
  const ab = [b[0]-a[0], b[1]-a[1], b[2]-a[2]];
  const ac = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
  return Math.hypot(ab[1]*ac[2]-ab[2]*ac[1], ab[2]*ac[0]-ab[0]*ac[2], ab[0]*ac[1]-ab[1]*ac[0]);
};
const quantize = (value, tolerance) => tolerance > 0 ? Math.round(value / tolerance) : value;
function attributeKey(mesh, vertex, tolerance) {
  const p = point(mesh.positions, vertex).map(v => quantize(v, tolerance));
  const parts = [p.join(",")];
  for (const [field, width] of [["normals",3],["uvs",2],["vertexColors",mesh.vertexColors?.length/(mesh.positions.length/3) || 0]]) {
    if (!mesh[field]) { parts.push("-"); continue; }
    const values = mesh[field].slice(vertex * width, vertex * width + width);
    parts.push(values.join(","));
  }
  return parts.join("|");
}
function faceKey(a,b,c,material) {
  const rotations = [[a,b,c],[b,c,a],[c,a,b]].map(face=>face.join(","));
  rotations.sort();
  return rotations[0]+"|"+(material == null ? "" : material);
}

/**
 * Remove exact/near duplicate vertices (only when all retained attributes match),
 * degenerate triangles, duplicate faces with identical material, and unused vertices.
 * Returns a new Generic Asset and a deterministic count report; input is never mutated.
 */
export function optimizeGenericAsset(asset, {
  weldVertices = true,
  weldToleranceMm = 1e-5,
  removeDegenerateFaces = true,
  removeDuplicateFaces = true,
  minimumDoubleAreaMm2 = 0,
  assetId = null,
  onProgress = () => {}
} = {}) {
  validateGenericAsset(asset);
  if (!Number.isFinite(weldToleranceMm) || weldToleranceMm < 0) throw new RangeError("A csúcsösszevonási tűrés nemnegatív, véges érték legyen.");
  if (!Number.isFinite(minimumDoubleAreaMm2) || minimumDoubleAreaMm2 < 0) throw new RangeError("A minimális kétszeres háromszögterület nemnegatív, véges érték legyen.");

  const report = { meshCount: asset.meshes.length, beforeVertices: 0, afterVertices: 0, beforeTriangles: 0, afterTriangles: 0, weldedVertices: 0, removedDegenerateFaces: 0, removedDuplicateFaces: 0, removedUnusedVertices: 0 };
  const totalVertices=asset.meshes.reduce((sum,mesh)=>sum+mesh.positions.length/3,0),totalFaces=asset.meshes.reduce((sum,mesh)=>sum+mesh.indices.length/3,0);
  let processedVertices=0,processedFaces=0,lastProgress=-1;
  const progress=(stage,base,span,done,total)=>{const value=Math.min(99,Math.round(base+span*(total?done/total:1)));if(value!==lastProgress){lastProgress=value;onProgress({stage,progress:value,processed:done,total});}};
  const meshes = asset.meshes.map((mesh, meshIndex) => {
    const sourcePositions = asArray(mesh.positions), sourceIndices = asArray(mesh.indices);
    const vertexCount = sourcePositions.length / 3, triangleCount = sourceIndices.length / 3;
    report.beforeVertices += vertexCount; report.beforeTriangles += triangleCount;
    const remap = new Uint32Array(vertexCount), keptPositions = [], keptNormals = mesh.normals ? [] : null, keptUvs = mesh.uvs ? [] : null, keptColors = mesh.vertexColors ? [] : null;
    const vertexMap = new Map();
    for (let vertex = 0; vertex < vertexCount; vertex++) {
      const key = weldVertices ? attributeKey(mesh, vertex, weldToleranceMm) : String(vertex);
      let target = vertexMap.get(key);
      if (target == null) {
        target = keptPositions.length / 3; vertexMap.set(key, target);
        keptPositions.push(...sourcePositions.slice(vertex*3,vertex*3+3));
        if (keptNormals) keptNormals.push(...mesh.normals.slice(vertex*3,vertex*3+3));
        if (keptUvs) keptUvs.push(...mesh.uvs.slice(vertex*2,vertex*2+2));
        if (keptColors) { const width = mesh.vertexColors.length / vertexCount; keptColors.push(...mesh.vertexColors.slice(vertex*width,vertex*width+width)); }
      } else report.weldedVertices++;
      remap[vertex] = target;processedVertices++;if((processedVertices&4095)===0)progress("Csúcsok tisztítása",5,55,processedVertices,totalVertices);
    }
    progress("Csúcsok tisztítása",5,55,processedVertices,totalVertices);

    const outIndices = [], outTriangleMaterials = mesh.triangleMaterials ? [] : null, seenFaces = new Set();
    for (let face = 0; face < triangleCount; face++) {
      processedFaces++;if((processedFaces&4095)===0)progress("Lapok ellenőrzése",60,30,processedFaces,totalFaces);
      const old = [sourceIndices[face*3],sourceIndices[face*3+1],sourceIndices[face*3+2]];
      const tri = old.map(index => remap[index]);
      const material = mesh.triangleMaterials?.[face] ?? null;
      const repeated = new Set(tri).size !== 3;
      const area2 = repeated ? 0 : crossLength(point(keptPositions,tri[0]),point(keptPositions,tri[1]),point(keptPositions,tri[2]));
      if (removeDegenerateFaces && (repeated || !Number.isFinite(area2) || area2 <= minimumDoubleAreaMm2)) { report.removedDegenerateFaces++; continue; }
      const key = faceKey(...tri,material);
      if (removeDuplicateFaces && seenFaces.has(key)) { report.removedDuplicateFaces++; continue; }
      seenFaces.add(key); outIndices.push(...tri);
      if (outTriangleMaterials) outTriangleMaterials.push(material);
    }
    progress("Lapok ellenőrzése",60,30,processedFaces,totalFaces);
    progress("Lapok ellenőrzése",60,30,processedFaces,totalFaces);

    // Drop vertices no longer referenced by any retained face.
    const used = new Set(outIndices), compactMap = new Map(), compactPositions = [], compactNormals = keptNormals ? [] : null, compactUvs = keptUvs ? [] : null, compactColors = keptColors ? [] : null;
    const colorWidth = keptColors ? keptColors.length / (keptPositions.length / 3) : 0;
    for (const oldIndex of used) {
      const next = compactPositions.length / 3; compactMap.set(oldIndex,next);
      compactPositions.push(...keptPositions.slice(oldIndex*3,oldIndex*3+3));
      if (compactNormals) compactNormals.push(...keptNormals.slice(oldIndex*3,oldIndex*3+3));
      if (compactUvs) compactUvs.push(...keptUvs.slice(oldIndex*2,oldIndex*2+2));
      if (compactColors) compactColors.push(...keptColors.slice(oldIndex*colorWidth,oldIndex*colorWidth+colorWidth));
    }
    const compactIndices = outIndices.map(index=>compactMap.get(index));
    report.removedUnusedVertices += keptPositions.length/3 - compactPositions.length/3;
    report.afterVertices += compactPositions.length/3; report.afterTriangles += compactIndices.length/3;
    return {
      id: mesh.id, name: mesh.name, positions: compactPositions, indices: compactIndices,
      normals: compactNormals, uvs: compactUvs, vertexColors: compactColors,
      materials: mesh.materials, triangleMaterials: outTriangleMaterials,
      transform: mesh.transform, metadata: { ...(mesh.metadata||{}), optimizedBy: "conservative-mesh-cleanup-v1", sourceMeshIndex: meshIndex }
    };
  });

  const nonEmptyMeshes = meshes.filter(mesh => mesh.indices.length >= 3);
  if (!nonEmptyMeshes.length) throw new Error("Az optimalizálás minden háromszöget eltávolítana; az eredeti modell változatlan maradt.");
  const result = createGenericAsset({
    id: assetId || `${asset.id}-optimized`,
    name: `${asset.name || "3D modell"} – optimalizált`,
    source: { ...(asset.source||{}), type: "optimized", sourceAssetId: asset.id },
    unit: asset.unit,
    meshes: nonEmptyMeshes,
    metadata: { ...(asset.metadata||{}), optimizationReport: report }
  });
  return Object.freeze({ asset: result, report: Object.freeze({ ...report }), changed: report.weldedVertices + report.removedDegenerateFaces + report.removedDuplicateFaces + report.removedUnusedVertices > 0 });
}


/**
 * Bounded-error spatial vertex clustering decimator.
 * This is intentionally not advertised as QEM: it merges only vertices that
 * share a spatial cell AND identical shading/UV/color attributes. A vertex is
 * merged only when its distance to the retained representative <= maxError.
 * Material boundaries remain protected by per-face material IDs.
 */
export function decimateGenericAsset(asset, {
  targetRatio = 0.5,
  maxErrorMm = 0.05,
  preserveAttributes = true,
  assetId = null,
  onProgress = () => {}
} = {}) {
  validateGenericAsset(asset);
  if (!Number.isFinite(targetRatio) || targetRatio <= 0 || targetRatio >= 1)
    throw new RangeError("A targetRatio 0 és 1 közötti szám legyen.");
  if (!Number.isFinite(maxErrorMm) || maxErrorMm <= 0)
    throw new RangeError("A maxErrorMm pozitív, véges érték legyen.");

  const report={algorithm:"bounded-spatial-clustering-v1",beforeVertices:0,afterVertices:0,beforeTriangles:0,afterTriangles:0,collapsedVertices:0,removedDegenerateFaces:0,removedDuplicateFaces:0,maxObservedVertexDisplacementMm:0,targetRatio,requestedMaxErrorMm:maxErrorMm,attributeBoundariesPreserved:Boolean(preserveAttributes)};
  const totalVertices=asset.meshes.reduce((sum,mesh)=>sum+mesh.positions.length/3,0),totalFaces=asset.meshes.reduce((sum,mesh)=>sum+mesh.indices.length/3,0);
  let processedVertices=0,processedFaces=0,lastProgress=-1;
  const progress=(stage,base,span,done,total)=>{const value=Math.min(99,Math.round(base+span*(total?done/total:1)));if(value!==lastProgress){lastProgress=value;onProgress({stage,progress:value,processed:done,total});}};
  const meshes=asset.meshes.map((mesh,meshIndex)=>{
    const positions=asArray(mesh.positions),indices=asArray(mesh.indices),count=positions.length/3;
    report.beforeVertices+=count;report.beforeTriangles+=indices.length/3;
    const remap=new Uint32Array(count),outP=[],outN=mesh.normals?[]:null,outUv=mesh.uvs?[]:null,outColor=mesh.vertexColors?[]:null;
    const colorWidth=outColor?mesh.vertexColors.length/count:0;
    const buckets=new Map(),representatives=[];
    const attr=(i)=>{const a=[];if(preserveAttributes){for(const [field,width] of [["normals",3],["uvs",2],["vertexColors",colorWidth]]){const values=mesh[field];a.push(values?Array.from(values.slice(i*width,i*width+width)).join(","):"-");}}return a.join("|");};
    for(let i=0;i<count;i++){
      const p=point(positions,i),cell=p.map(v=>Math.floor(v/maxErrorMm)).join(","),key=cell+"#"+attr(i);
      const candidates=buckets.get(key)||[];
      let target=candidates.find(j=>dist3(p,representatives[j])<=maxErrorMm);
      if(target===undefined){
        target=representatives.length;representatives.push(p);outP.push(...p);
        if(outN)outN.push(...mesh.normals.slice(i*3,i*3+3));
        if(outUv)outUv.push(...mesh.uvs.slice(i*2,i*2+2));
        if(outColor)outColor.push(...mesh.vertexColors.slice(i*colorWidth,i*colorWidth+colorWidth));
        candidates.push(target);buckets.set(key,candidates);
      }else{
        report.collapsedVertices++;
        report.maxObservedVertexDisplacementMm=Math.max(report.maxObservedVertexDisplacementMm,dist3(p,representatives[target]));
      }
      remap[i]=target;processedVertices++;if((processedVertices&4095)===0)progress("Térbeli csoportosítás",5,55,processedVertices,totalVertices);
    }
    progress("Térbeli csoportosítás",5,55,processedVertices,totalVertices);
    const outI=[],outTM=mesh.triangleMaterials?[]:null,seen=new Set();
    for(let f=0;f<indices.length/3;f++){
      processedFaces++;if((processedFaces&4095)===0)progress("Háromszögek újraépítése",60,30,processedFaces,totalFaces);
      const tri=[remap[indices[f*3]],remap[indices[f*3+1]],remap[indices[f*3+2]]],material=mesh.triangleMaterials?.[f]??null;
      if(new Set(tri).size!==3||crossLength(point(outP,tri[0]),point(outP,tri[1]),point(outP,tri[2]))<=1e-14){report.removedDegenerateFaces++;continue;}
      const key=faceKey(...tri,material);
      if(seen.has(key)){report.removedDuplicateFaces++;continue;}
      seen.add(key);outI.push(...tri);if(outTM)outTM.push(material);
    }
    progress("Háromszögek újraépítése",60,30,processedFaces,totalFaces);
    progress("Háromszögek újraépítése",60,30,processedFaces,totalFaces);
    const used=[...new Set(outI)],compact=new Map(),cp=[],cn=outN?[]:null,cu=outUv?[]:null,cc=outColor?[]:null;
    for(const old of used){const next=cp.length/3;compact.set(old,next);cp.push(...outP.slice(old*3,old*3+3));if(cn)cn.push(...outN.slice(old*3,old*3+3));if(cu)cu.push(...outUv.slice(old*2,old*2+2));if(cc)cc.push(...outColor.slice(old*colorWidth,old*colorWidth+colorWidth));}
    const compactI=outI.map(i=>compact.get(i));
    report.afterVertices+=cp.length/3;report.afterTriangles+=compactI.length/3;
    return {id:mesh.id,name:mesh.name,positions:cp,indices:compactI,normals:cn,uvs:cu,vertexColors:cc,materials:mesh.materials,triangleMaterials:outTM,transform:mesh.transform,metadata:{...(mesh.metadata||{}),decimatedBy:report.algorithm,sourceMeshIndex:meshIndex}};
  });
  const nonEmpty=meshes.filter(m=>m.indices.length>=3);
  if(!nonEmpty.length)throw new Error("A decimálás minden háromszöget eltávolítana; az eredeti modell változatlan maradt.");
  report.actualTriangleRatio=report.beforeTriangles?report.afterTriangles/report.beforeTriangles:1;
  report.targetReached=report.actualTriangleRatio<=targetRatio;
  report.errorBoundVerified=report.maxObservedVertexDisplacementMm<=maxErrorMm;
  const result=createGenericAsset({id:assetId||asset.id+"-decimated",name:(asset.name||"3D modell")+" – decimált",source:{...(asset.source||{}),type:"decimated",sourceAssetId:asset.id},unit:asset.unit,meshes:nonEmpty,metadata:{...(asset.metadata||{}),decimationReport:report}});
  return Object.freeze({asset:result,report:Object.freeze({...report}),changed:report.collapsedVertices+report.removedDegenerateFaces+report.removedDuplicateFaces>0});
}
function dist3(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);}
