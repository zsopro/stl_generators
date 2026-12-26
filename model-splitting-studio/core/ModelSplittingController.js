import {
  analyzeMeshStructure, buildMeshTopology, growFaceRegion, segmentByGeometry,
  segmentByMaterial, combineRegions, editFaceSelection, extractFaceSubmesh,
  buildSplitPlan, createExplodedTransforms, assessPartManufacturability,
  extractSplitPlanParts, createAssemblyManifest, validateAssemblyManifest, splitMeshByPlane
} from "./modelSplittingCore.js";

/** Shared controller for geometry and color splitting modes. */
export class ModelSplittingController {
  constructor(asset,{historyLimit=50}={}) {
    if(!asset?.meshes?.length) throw new TypeError("A Generic Asset is required.");
    this.asset=asset; this.historyLimit=historyLimit; this.history=[]; this.future=[];
    this.mode="geometry"; this.activeMeshId=asset.meshes[0].id;
    this.selection=[]; this.regions=[]; this.plan=null; this.explodedProgress=0;
    this.revision=0; this.topologyCache=new Map();
  }
  get activeMesh(){return this.asset.meshes.find(m=>m.id===this.activeMeshId)||this.asset.meshes[0];}
  getTopology(){const m=this.activeMesh;if(!this.topologyCache.has(m.id))this.topologyCache.set(m.id,buildMeshTopology(m));return this.topologyCache.get(m.id);}
  snapshot(){return {mode:this.mode,activeMeshId:this.activeMeshId,selection:[...this.selection],regions:this.regions.map(r=>({...r,faces:[...r.faces]})),plan:this.plan,explodedProgress:this.explodedProgress,revision:this.revision};}
  commit(){this.history.push(this.snapshot());if(this.history.length>this.historyLimit)this.history.shift();this.future=[];this.revision++;}
  restore(s){this.mode=s.mode;this.activeMeshId=s.activeMeshId;this.selection=[...s.selection];this.regions=s.regions.map(r=>({...r,faces:[...r.faces]}));this.plan=s.plan;this.explodedProgress=s.explodedProgress;this.revision=s.revision;}
  setMode(mode){if(!["geometry","color","combined","manual"].includes(mode))throw new Error("Unknown splitting mode.");this.commit();this.mode=mode;return mode;}
  selectMesh(meshId){if(!this.asset.meshes.some(m=>m.id===meshId))throw new Error("Unknown mesh id.");this.commit();this.activeMeshId=meshId;this.selection=[];return this.activeMesh;}
  analyze(){return analyzeMeshStructure(this.activeMesh);}
  suggest(options={}){this.commit();const g=segmentByGeometry(this.activeMesh,options.geometry||{}),c=segmentByMaterial(this.activeMesh,options.color||{});this.regions=this.mode==="color"?c:this.mode==="combined"?combineRegions(g,c):g;return this.regions;}
  brush(seedFaces,options={}){this.commit();const r=growFaceRegion(this.getTopology(),seedFaces,options);this.selection=editFaceSelection(this.selection,r.faces,options.operation||"add");return {...r,selection:[...this.selection]};}
  selectFaces(faces,operation="add"){this.commit();this.selection=editFaceSelection(this.selection,faces,operation);return [...this.selection];}
  createRegionFromSelection(name){if(!this.selection.length)throw new Error("No faces selected.");this.commit();const r={id:"manual-region-"+(this.regions.length+1),label:name||"Manual part "+(this.regions.length+1),faces:[...this.selection]};this.regions.push(r);this.selection=[];return r;}
  extractRegion(regionId){const r=this.regions.find(x=>x.id===regionId);if(!r)throw new Error("Unknown region.");return extractFaceSubmesh(this.activeMesh,r.faces,r.label);}
  createPlan(options={}){this.commit();this.plan=buildSplitPlan(this.asset,{...options,mode:options.mode||this.mode,sourceRevision:this.revision});return this.plan;}
  cutActiveMesh(plane){return splitMeshByPlane(this.activeMesh,plane);}
  extractPlanParts(){if(!this.plan)throw new Error("Create a split plan before extracting parts.");return extractSplitPlanParts(this.asset,this.plan);}
  createAssembly(joints=[]){const parts=this.extractPlanParts();return createAssemblyManifest(this.asset,parts,joints);}
  validateAssembly(manifest){return validateAssemblyManifest(manifest);}
  setExplodedProgress(progress){this.explodedProgress=Math.max(0,Math.min(100,Number(progress)||0));return this.getExplodedTransforms();}
  getExplodedTransforms(options={}){return createExplodedTransforms(this.regions,this.explodedProgress,options);}
  assess(options={}){return assessPartManufacturability(this.activeMesh,options);}
  undo(){if(!this.history.length)return false;this.future.push(this.snapshot());this.restore(this.history.pop());return true;}
  redo(){if(!this.future.length)return false;this.history.push(this.snapshot());this.restore(this.future.pop());return true;}
}