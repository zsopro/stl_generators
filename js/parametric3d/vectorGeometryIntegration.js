/**
 * M08 – Versioned bridge between Vector Document v9 and Parametric Scene v1.
 * 2D topology remains owned by VectorEngine; 3D solids are produced by the
 * existing Manifold kernel and stored in the existing Parametric Scene model.
 */
import { VERSION as VECTOR_DOCUMENT_VERSION } from "../vector/document.js";
import { validateCompoundPath } from "../vector/compoundPathValidator.js";
import { convertVectorObjectsToCompoundProfiles } from "../vector/vectorToCompoundProfile.js";
import { getManifoldKernel } from "./manifoldKernel.js";
import { createParametricScene, addParametricObject, validateParametricScene } from "./sceneDocument.js";
import { createGenericAssetFromParametricScene } from "./assetAdapter.js";

export const VECTOR_PROFILE_SCHEMA_VERSION = 1;
const finite = (value,label) => {
  const number=Number(value);
  if(!Number.isFinite(number))throw new TypeError(`M08: ${label} must be finite.`);
  return number;
};
function normalizeTransform(value={}) {
  const scale=value.scale??[1,1],position=value.positionMm??[0,0,0],rotation=finite(value.rotationDeg??0,"rotationDeg");
  if(!Array.isArray(scale)||scale.length!==2||!scale.every(v=>Number.isFinite(v)&&v>0))throw new TypeError("M08: XY scale must contain two positive finite values.");
  if(!Array.isArray(position)||position.length!==3||!position.every(Number.isFinite))throw new TypeError("M08: positionMm must be a finite XYZ vector.");
  return {scale:[...scale],positionMm:[...position],rotationDeg:rotation};
}
function transformPoint(point,transform) {
  const angle=transform.rotationDeg*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const x=point.x*transform.scale[0],y=point.y*transform.scale[1];
  return [x*c-y*s+transform.positionMm[0],x*s+y*c+transform.positionMm[1]];
}

/**
 * Each source compoundPath is a separate filled region. Its own rings use
 * even-odd semantics (so holes survive); different source objects are unioned
 * later by the Manifold CrossSection backend rather than XORed together.
 */
export function createVectorProfile(documentOrEngine,{objectIds=null,transform={},name="Vector profile"}={}) {
  const document=typeof documentOrEngine?.getDocument==="function"?documentOrEngine.getDocument():documentOrEngine;
  if(!document||document.version!==VECTOR_DOCUMENT_VERSION||!Array.isArray(document.objects))
    throw new TypeError("M08: Vector Document v9 szükséges a profilátadáshoz.");
  const requested=objectIds==null?null:new Set(Array.isArray(objectIds)?objectIds:[objectIds]);
  const supported=new Set(["compoundPath","rect","roundedRect","ellipse","polygon","star","polyline","bezier"]);
  const selected=requested?document.objects.filter(object=>requested.has(object.id)):document.objects.filter(object=>supported.has(object.type));
  if(requested&&selected.length!==requested.size)throw new Error("M10: a kijelölt profilobjektumok egy része nem található.");
  if(!selected.length)throw new Error("M08: nincs kiválasztott (kijelölt) zárt vektorprofil.");
  const converted=convertVectorObjectsToCompoundProfiles(document,{objectIds:selected.map(object=>object.id)});
  const objects=converted.document.objects;
  const placement=normalizeTransform(transform),contours=[],contourGroups=[],ringMap=[],sources=[];
  for(const object of objects) {
    const report=validateCompoundPath(object);
    if(!report.valid)throw new Error(`M08: érvénytelen ${object.id} profil: ${report.errors.join(" ")}`);
    sources.push({objectId:object.id,analysisSource:object.analysisSource??null});
    const groupContours=[];
    for(const ring of object.rings) {
      const points=ring.points.map(point=>transformPoint(point,placement));
      if(points.length<3||points.some(point=>!point.every(Number.isFinite)))throw new Error("M08: a transzformáció érvénytelen kontúrt eredményezett.");
      contours.push(points);groupContours.push(points);
      ringMap.push({objectId:object.id,ringId:ring.id,role:ring.role,parentRingId:ring.parentRingId??null});
    }
    contourGroups.push({objectId:object.id,contours:groupContours,ringRoles:object.rings.map(ring=>ring.role)});
  }
  return {schemaVersion:VECTOR_PROFILE_SCHEMA_VERSION,sourceDocumentVersion:document.version,
    name:String(name||"Vector profile").slice(0,120),unit:"mm",fillRule:"evenOdd",
    contours,contourGroups,ringMap,transform:placement,provenance:{sources}};
}

function sceneWithMesh(scene,geometry,{id,name,color,metadata}={}) {
  const meshObject={
    id:id||`m08-extrusion-${Date.now().toString(36)}`,name:name||"Extruded vector profile",
    type:"mesh",meshData:{positions:Array.from(geometry.positions),indices:Array.from(geometry.indices)},
    transform:{position:[0,0,0],rotationDeg:[0,0,0],scale:[1,1,1]},
    color:color||"#60A5FA",visible:true,locked:false,metadata
  };
  return scene?addParametricObject(scene,meshObject):addParametricObject(createParametricScene({id:"m08-scene",name:"M08 Vector extrusion"}),meshObject);
}

export async function extrudeVectorProfileToScene(documentOrEngine,{
  objectIds=null,transform={},heightMm,center=false,scene=null,id,name,color,kernel=null
}={}) {
  const profile=createVectorProfile(documentOrEngine,{objectIds,transform,name:name||"Vector profile"});
  const geometryKernel=kernel||await getManifoldKernel();
  const geometry=await geometryKernel.extrudeProfile(profile,{heightMm,zOffsetMm:profile.transform.positionMm[2],center});
  const resultScene=sceneWithMesh(scene,geometry,{
    id,name:name||profile.name,color,
    metadata:{m08:{profileSchemaVersion:profile.schemaVersion,sourceDocumentVersion:profile.sourceDocumentVersion,
      sourceObjectIds:profile.provenance.sources.map(source=>source.objectId),heightMm:geometry.heightMm,
      profileAreaMm2:geometry.profileAreaMm2,fillRule:profile.fillRule}}
  });
  const sceneValidation=validateParametricScene(resultScene);
  const asset=createGenericAssetFromParametricScene(resultScene);
  return {profile,geometry,scene:resultScene,sceneValidation,asset};
}

/** Revolves a vector profile around the profile Y axis using the shared Manifold kernel. */
export async function revolveVectorProfileToScene(documentOrEngine,{objectIds=null,transform={},revolveDegrees=360,quality=96,scene=null,id,name,color,kernel=null}={}) {
  const profile=createVectorProfile(documentOrEngine,{objectIds,transform,name:name||"Revolved vector profile"});
  const geometryKernel=kernel||await getManifoldKernel();
  const geometry=await geometryKernel.revolveProfile(profile,{revolveDegrees,quality,zOffsetMm:profile.transform.positionMm[2]});
  const resultScene=sceneWithMesh(scene,geometry,{id,name:name||profile.name,color,
    metadata:{m09:{operation:"revolve",profileSchemaVersion:profile.schemaVersion,sourceDocumentVersion:profile.sourceDocumentVersion,
      sourceObjectIds:profile.provenance.sources.map(source=>source.objectId),revolveDegrees,quality,profileAreaMm2:geometry.profileAreaMm2}}});
  const sceneValidation=validateParametricScene(resultScene),asset=createGenericAssetFromParametricScene(resultScene);
  return {profile,geometry,scene:resultScene,sceneValidation,asset};
}
/** Adds a derived Manifold Boolean result without mutating the source scene. */
export async function addParametricBooleanResult(scene,objectIds,operation,{id,name,color,kernel=null}={}) {
  validateParametricScene(scene);
  const ids=Array.isArray(objectIds)?objectIds:[];
  if(ids.length!==2||ids[0]===ids[1])throw new TypeError("M08: Boolean művelethez két külön objektum szükséges.");
  const objects=ids.map(objectId=>scene.objects.find(object=>object.id===objectId));
  if(objects.some(object=>!object))throw new Error("M08: a Boolean bemeneti objektum nem található a jelenetben.");
  const geometryKernel=kernel||await getManifoldKernel();
  const geometry=await geometryKernel.booleanOperation(objects,operation);
  const resultScene=sceneWithMesh(scene,geometry,{
    id,name:name||`Boolean ${operation}`,color,
    metadata:{m08:{operation,sourceObjectIds:ids.slice(),derived:true}}
  });
  return {scene:resultScene,geometry,sceneValidation:validateParametricScene(resultScene),
    asset:createGenericAssetFromParametricScene(resultScene)};
}

import { buildLoftMesh, buildSweepMesh } from "./sweepLoft.js";
function vectorProfileRings(profile,{stableAcrossStations=false}={}) {
  const roleCounts=new Map(),ids=profile.ringMap.map(ring=>{
    const count=(roleCounts.get(ring.role)||0)+1;roleCounts.set(ring.role,count);
    return stableAcrossStations?`${ring.role}-${count}`:`${ring.objectId}:${ring.ringId}`;
  });
  const sourceToStableId=new Map(profile.ringMap.map((ring,index)=>[`${ring.objectId}:${ring.ringId}`,ids[index]]));
  return profile.ringMap.map((ring,index)=>({
    id:ids[index],
    role:ring.role,
    parentRingId:ring.parentRingId==null?null:(stableAcrossStations?sourceToStableId.get(`${ring.objectId}:${ring.parentRingId}`):`${ring.objectId}:${ring.parentRingId}`),
    points:profile.contours[index].map(point=>[point[0],point[1]])
  }));
}
/** Builds a solid loft from two or more Vector Document profile stations. */
export function loftVectorProfilesToScene(sectionSources,{scene=null,id,name="Vector profile loft",color,kernel=null}={}) {
  if(!Array.isArray(sectionSources)||sectionSources.length<2)throw new Error("M13: a lofthoz legalább két vektorprofil-szakasz szükséges.");
  const sections=sectionSources.map((source,index)=>{
    const profile=createVectorProfile(source.documentOrEngine,{objectIds:source.objectIds,transform:source.transform,name:source.name||`Loft section ${index+1}`});
    return {profile,rings:vectorProfileRings(profile,{stableAcrossStations:true}),position:source.position||[0,0,index*10],rotationDeg:source.rotationDeg||0};
  });
  const geometry=buildLoftMesh(sections);
  const sourceObjectIdsByStation=sections.map(section=>section.profile.provenance.sources.map(source=>source.objectId));
  const stationTransforms=sections.map(section=>({position:section.position.slice(),rotationDeg:section.rotationDeg,scale:section.profile.transform.scale.slice()}));
  const resultScene=sceneWithMesh(scene,geometry,{id,name,color,metadata:{m13:{operation:"loft",stationCount:sections.length,
    sourceDocumentVersion:sections[0].profile.sourceDocumentVersion,sourceObjectIdsByStation,stationTransforms}}});
  return {geometry,scene:resultScene,sceneValidation:validateParametricScene(resultScene),asset:createGenericAssetFromParametricScene(resultScene)};
}
/** Sweeps one selected Vector Document profile along an XYZ polyline. */
export function sweepVectorProfileToScene(documentOrEngine,{objectIds=null,transform={},pathPoints,scene=null,id,name="Vector profile sweep",color}={}) {
  const profile=createVectorProfile(documentOrEngine,{objectIds,transform,name});
  const geometry=buildSweepMesh({rings:vectorProfileRings(profile)},pathPoints);
  const resultScene=sceneWithMesh(scene,geometry,{id,name,color,metadata:{m13:{operation:"sweep",sourceObjectIds:profile.provenance.sources.map(source=>source.objectId),pathPointCount:pathPoints.length}}});
  return {profile,geometry,scene:resultScene,sceneValidation:validateParametricScene(resultScene),asset:createGenericAssetFromParametricScene(resultScene)};
}
