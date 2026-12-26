import {unwrapUvCharts} from "./chartUvUnwrap.js";
import {unwrapUvLscm} from "./lscmUvUnwrap.js";
import {packUvIslands} from "./uvIslandPacker.js";

/** Split a mesh into deterministic normal-continuous charts, solve disk charts with LSCM,
 * keep an explicitly reported planar fallback for charts with multiple boundaries, then pack.
 */
export function unwrapUvLscmCharts(mesh,{padding=.02,angleThresholdDegrees=55,maxChartFaces=2000,maxIterations=12000,tolerance=1e-9}={}){
 const charted=unwrapUvCharts(mesh,{padding:0,angleThresholdDegrees,maxChartFaces});
 const source=charted.mesh,indices=Array.from(source.indices),faceCount=indices.length/3;
 const edgeFaces=new Map();
 for(let face=0;face<faceCount;face++)for(let edge=0;edge<3;edge++){
  const a=indices[face*3+edge],b=indices[face*3+(edge+1)%3],key=a<b?a+":"+b:b+":"+a;
  const list=edgeFaces.get(key)||[];list.push(face);edgeFaces.set(key,list);
 }
 const adjacency=Array.from({length:faceCount},()=>new Set());
 for(const faces of edgeFaces.values())for(let i=0;i<faces.length;i++)for(let j=i+1;j<faces.length;j++){adjacency[faces[i]].add(faces[j]);adjacency[faces[j]].add(faces[i]);}
 const visited=new Uint8Array(faceCount),groups=[];
 for(let seed=0;seed<faceCount;seed++){
  if(visited[seed])continue;
  const queue=[seed],faces=[];visited[seed]=1;
  for(let head=0;head<queue.length;head++){const face=queue[head];faces.push(face);for(const next of adjacency[face])if(!visited[next]){visited[next]=1;queue.push(next);}}
  groups.push(faces);
 }
 const positions=[],indicesOut=[],uvs=[],normals=source.normals?[]:null,vertexColors=source.vertexColors?[]:null,sourceVertexIndices=[];
 const colorWidth=source.vertexColors?source.vertexColors.length/(source.positions.length/3):0;
 const triangleMaterials=source.triangleMaterials?[]:null,charts=[];
 for(let chartIndex=0;chartIndex<groups.length;chartIndex++){
  const faces=groups[chartIndex],vertexIds=[...new Set(faces.flatMap(face=>indices.slice(face*3,face*3+3)))],local=new Map(vertexIds.map((id,index)=>[id,index]));
  const submesh={positions:[],indices:[]};
  for(const id of vertexIds){
   submesh.positions.push(...source.positions.slice(id*3,id*3+3));
   sourceVertexIndices.push(source.sourceVertexIndices?.[id]??id);
   if(normals)normals.push(...source.normals.slice(id*3,id*3+3));
   if(vertexColors)vertexColors.push(...source.vertexColors.slice(id*colorWidth,id*colorWidth+colorWidth));
  }
  for(const face of faces){
   for(const id of indices.slice(face*3,face*3+3))submesh.indices.push(local.get(id));
   if(triangleMaterials)triangleMaterials.push(source.triangleMaterials[face]);
  }
  let solved=null,fallbackReason=null;
  try{solved=unwrapUvLscm(submesh,{padding:0,maxIterations,tolerance});}
  catch(error){fallbackReason=error.message||String(error);}
  const uv=solved?solved.mesh.uvs:vertexIds.flatMap(id=>source.uvs.slice(id*2,id*2+2));
  for(let i=0;i<vertexIds.length;i++){positions.push(...submesh.positions.slice(i*3,i*3+3));uvs.push(uv[i*2],uv[i*2+1]);}
  const offset=positions.length/3-vertexIds.length;
  for(const id of submesh.indices)indicesOut.push(offset+id);
  charts.push({chartIndex,faceCount:faces.length,vertexCount:vertexIds.length,method:solved?"lscm":"planar-fallback",fallbackReason,solver:solved?.report||null});
 }
 const expanded={...mesh,positions,indices:indicesOut,uvs,uv2:null,normals,vertexColors,triangleMaterials,sourceVertexIndices};
 const packed=packUvIslands(expanded,{padding});
 return Object.freeze({mesh:packed.mesh,report:Object.freeze({...packed.report,method:"multi-chart-lscm",chartCount:charts.length,
  conformalChartCount:charts.filter(chart=>chart.method==="lscm").length,fallbackChartCount:charts.filter(chart=>chart.method!=="lscm").length,
  sourceTriangleCount:faceCount,angleThresholdDegrees,maxChartFaces,charts:Object.freeze(charts.map(chart=>Object.freeze(chart))),
  limitations:["Each chart is solved conformally only when its topology is a single-boundary disk.","Charts with multiple boundary loops or unsupported topology retain the angle-based planar UV fallback and are reported.","This is a CPU solver; GPU mipmap bleed must be validated on the target renderer."]})});
}
