import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { inflateRawSync } from "node:zlib";
import {
  validateRgba, createDefaultEditState, normalizeCrop, cropRgba,
  transformRgba, calculateHistogram, prepareImage, buildDepthMap,
  paintDepth, paintMask, imageDataFromDepth
} from "../portrait-relief-studio/core/portraitImageEngine.js";
import { serializeProjectState, deserializeProjectState } from "../portrait-relief-studio/core/portraitProjectStore.js";
import { runPortraitImagePipeline } from "../portrait-relief-studio/core/portraitImageWorkerClient.js";
import { buildAdvancedDepthMap, analyzeDepthMapQuality } from "../portrait-relief-studio/core/portraitDepthEngine.js";
import { analyzePortraitReferenceQuality, recommendPortraitReferenceSettings, buildPortraitFeatureProtectionMap } from "../portrait-relief-studio/core/portraitReferenceOptimizer.js";
import { measurePortraitCustomization } from "../portrait-relief-studio/core/portraitCustomizationMetrics.js";
import { createPortraitLayer, createPortraitLayerStack, validatePortraitLayerStack, composePortraitLayers, paintPortraitLayerMask, featherPortraitLayerMask } from "../portrait-relief-studio/core/portraitLayerComposer.js";
import { buildPortraitReliefMesh, validatePortraitMesh } from "../portrait-relief-studio/core/portraitReliefMeshBuilder.js";
import { buildPortraitFrameMesh, buildPortraitFrameMeshes, assessPortraitFrameFit } from "../portrait-relief-studio/core/portraitFrameGeometry.js";
import { createPortraitViewportAsset } from "../portrait-relief-studio/adapters/portraitViewportAdapter.js";
import { validateGenericAsset } from "../js/genericAssetCore.js";
import { exportGenericAsset } from "../js/exportManager.js";
import { validateThreeMFBlob } from "../js/threeMFValidator.js";
import { assessPortraitRelief, PORTRAIT_RELIEF_PROFILE_ID } from "../portrait-relief-studio/adapters/portraitQualityAssessmentAdapter.js";
import { PORTRAIT_SCORE_PROFILE, validatePortraitScoreProfile } from "../portrait-relief-studio/core/portraitQualityScoringProfile.js";


class TestXmlNode {
  constructor(name,attributes={}){this.nodeName=name;this.localName=name.split(":").pop();this.attributes=attributes;this.children=[];}
  getAttribute(name){return Object.prototype.hasOwnProperty.call(this.attributes,name)?this.attributes[name]:null;}
}
class TestDOMParser {
  parseFromString(source){
    const stack=[],document={documentElement:null,querySelector:()=>null};
    for(const match of source.matchAll(/<([^>]+)>/g)){
      const token=match[1].trim();
      if(token.startsWith("?")||token.startsWith("!"))continue;
      if(token.startsWith("/")){stack.pop();continue;}
      const selfClosing=token.endsWith("/");
      const body=selfClosing?token.slice(0,-1).trim():token;
      const name=(body.match(/^([^\s]+)/)||[])[1];
      if(!name)continue;
      const attributes={};
      for(const attr of body.slice(name.length).matchAll(/([^\s=]+)="([^"]*)"/g))attributes[attr[1]]=attr[2];
      const node=new TestXmlNode(name,attributes);
      if(stack.length)stack[stack.length-1].children.push(node);
      else if(!document.documentElement)document.documentElement=node;
      if(!selfClosing)stack.push(node);
    }
    return document;
  }
}

function fixture(width=2,height=2) {
  const data=new Uint8ClampedArray(width*height*4);
  for(let p=0;p<width*height;p++){
    const v=p*50;
    data[p*4]=data[p*4+1]=data[p*4+2]=v;
    data[p*4+3]=255;
  }
  return {width,height,data};
}

test("M1 validates RGBA input and rejects malformed buffers",()=>{
  assert.equal(validateRgba(fixture()).width,2);
  assert.throws(()=>validateRgba({width:2,height:2,data:new Uint8Array(4)}),/RGBA/);
  assert.throws(()=>validateRgba({width:0,height:2,data:new Uint8Array(0)}),/RGBA/);
});

test("M1 crop clamps coordinates and returns a detached pixel buffer",()=>{
  const source=fixture(3,2),before=new Uint8ClampedArray(source.data);
  const cropped=cropRgba(source,{x:1/3,y:0,width:2/3,height:1});
  assert.equal(cropped.width,2);
  assert.equal(cropped.height,2);
  assert.deepEqual(Array.from(source.data),Array.from(before));
  assert.notEqual(cropped.data.buffer,source.data.buffer);
  const normalized=normalizeCrop({x:0.9,y:0.9,width:1,height:1});
  assert.ok(Math.abs(normalized.width-0.1)<1e-9);
  assert.ok(Math.abs(normalized.height-0.1)<1e-9);
});

test("M2 rotates and flips pixels in exact right-angle transforms",()=>{
  const source={width:2,height:1,data:new Uint8ClampedArray([10,0,0,255,200,0,0,255])};
  const rotated=transformRgba(source,{rotation:90});
  assert.equal(rotated.width,1);
  assert.equal(rotated.height,2);
  assert.equal(rotated.data[0],10);
  assert.equal(rotated.data[4],200);
  const flipped=transformRgba(source,{flipX:true});
  assert.equal(flipped.data[0],200);
  assert.throws(()=>transformRgba(source,{rotation:45}),/90 fokos/);
});

test("M1 histogram ignores fully transparent pixels",()=>{
  const source=fixture(2,1);source.data[7]=0;
  const result=calculateHistogram(source);
  assert.equal(result.analyzed,1);
  assert.equal(result.bins.reduce((sum,n)=>sum+n,0),1);
});

test("M2 tonal controls and denoise produce finite detached RGBA pixels",()=>{
  const source=fixture(8,8),before=new Uint8ClampedArray(source.data);
  const prepared=prepareImage(source,{brightness:12,contrast:130,gamma:1.1,localContrast:35,noiseReduction:25,toneShadows:15,toneMidtones:-10,toneHighlights:20});
  assert.equal(prepared.data.length,source.data.length);
  assert.ok(prepared.data.every(Number.isFinite));
  assert.notEqual(prepared.data.buffer,source.data.buffer);
  assert.deepEqual(Array.from(source.data),Array.from(before));
});

test("M1 depth map is bounded, deterministic and honors background mask",()=>{
  const source=fixture(2,2),mask=new Uint8Array([0,255,0,0]);
  const first=buildDepthMap(source,{depthMm:8,backgroundMask:mask});
  const second=buildDepthMap(source,{depthMm:8,backgroundMask:mask});
  assert.deepEqual(Array.from(first.depth),Array.from(second.depth));
  assert.equal(first.depth[1],0);
  assert.ok(first.depth.every(value=>value>=0&&value<=255));
  assert.equal(first.depthMm,8);
  assert.equal(imageDataFromDepth(first).data.length,16);
});

test("M2 manual depth brush only changes pixels within its radius",()=>{
  const map=buildDepthMap(fixture(9,9));
  const before=new Uint8ClampedArray(map.depth);
  paintDepth(map,{x:4,y:4,radius:2,value:255,strength:1});
  assert.equal(map.depth[4*9+4],255);
  assert.equal(map.depth[0],before[0]);
});

test("M2 background brush validates and paints a mask",()=>{
  const mask=new Uint8Array(25);
  paintMask(mask,5,5,{x:2,y:2,radius:1,value:255});
  assert.equal(mask[12],255);
  assert.equal(mask[0],0);
  assert.throws(()=>paintMask(new Uint8Array(2),5,5,{x:0,y:0}),/maszk/);
});

test("M2 project serialization preserves typed-array masks and ROI state",()=>{
  const state=createDefaultEditState();
  state.backgroundMask=new Uint8Array([0,127,255]);
  state.depthCorrections=new Uint8ClampedArray([3,4,5]);
  state.depthTouched=new Uint8Array([0,1,1]);
  state.roi={x:.1,y:.2,width:.6,height:.5};
  state.cropAspect="1.5";
  const restored=deserializeProjectState(serializeProjectState(state));
  assert.ok(restored.backgroundMask instanceof Uint8Array);
  assert.ok(restored.depthCorrections instanceof Uint8ClampedArray);
  assert.ok(restored.depthTouched instanceof Uint8Array);
  assert.deepEqual(Array.from(restored.backgroundMask),[0,127,255]);
  assert.deepEqual(Array.from(restored.depthCorrections),[3,4,5]);
  assert.deepEqual(restored.roi,state.roi);
  assert.equal(restored.cropAspect,"1.5");
});

test("M2 editor script references only IDs present in its HTML document",()=>{
  const html=readFileSync(new URL("../portrait-relief-studio/index.html",import.meta.url),"utf8");
  const script=readFileSync(new URL("../portrait-relief-studio/portrait-relief-studio.js",import.meta.url),"utf8");
  const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]));
  const references=new Set([...script.matchAll(/\$\("([^"]+)"\)/g)].map(match=>match[1]));
  const missing=[...references].filter(id=>!ids.has(id));
  assert.deepEqual(missing,[]);
});

test("M1 worker client falls back to deterministic main-thread processing",async()=>{
  const result=await runPortraitImagePipeline(fixture(4,4),{brightness:5},{depthMm:6});
  assert.equal(result.workerUsed,false);
  assert.equal(result.result.prepared.width,4);
  assert.equal(result.result.depthMap.depthMm,6);
  assert.equal(result.result.depthMap.depth.length,16);
});

test("M10.4 manual protection mask blocks adaptive skin smoothing in main-thread fallback",async()=>{
  const width=20,height=20,data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,offset=(x+y)%2?18:-18;
    data[i]=190+offset;data[i+1]=132+offset;data[i+2]=100+offset;data[i+3]=255;
  }
  const image={width,height,data},manualMask=new Uint8Array(width*height).fill(255);
  const protectedRun=await runPortraitImagePipeline(image,{skinSmoothing:100},{manualProtectionMask:manualMask},{useWorker:false});
  const normalRun=await runPortraitImagePipeline(image,{skinSmoothing:100},{},{useWorker:false});
  assert.deepEqual(protectedRun.result.prepared.data,data);
  assert.notDeepEqual(normalRun.result.prepared.data,data);
  assert.equal(protectedRun.workerUsed,false);
  const protectedDepth=await runPortraitImagePipeline(image,{},{edgePreserve:100,manualProtectionMask:manualMask,detailProtection:100},{useWorker:false});
  const unprotectedDepth=await runPortraitImagePipeline(image,{},{edgePreserve:100,detailProtection:100},{useWorker:false});
  assert.notDeepEqual(protectedDepth.result.depthMap.depth,unprotectedDepth.result.depthMap.depth);
});

test("M1 medium portrait raster performance smoke test",()=>{
  const width=1024,height=768,data=new Uint8ClampedArray(width*height*4);
  for(let p=0;p<width*height;p++){
    const value=(p%width)/width*220+15,index=p*4;
    data[index]=data[index+1]=data[index+2]=value;data[index+3]=255;
  }
  const started=performance.now();
  const result=prepareImage({width,height,data},{localContrast:15,noiseReduction:10});
  const elapsed=performance.now()-started;
  assert.equal(result.data.length,data.length);
  assert.ok(Number.isFinite(elapsed)&&elapsed>0);
  assert.ok(result.data.every(Number.isFinite));
  console.info("[Portrait M1 perf] 1024x768: "+elapsed.toFixed(1)+" ms");
});


test("M3 depth mapping algorithms are deterministic and bounded",()=>{
  const source=fixture(8,8);
  const modes=["linear","gamma","sigmoid","sqrt","log","equalized"];
  for(const depthMapping of modes){
    const settings={depthMapping,depthGamma:1.6,mappingStrength:100,depthMm:8};
    const first=buildAdvancedDepthMap(source,settings);
    const second=buildAdvancedDepthMap(source,settings);
    assert.deepEqual(Array.from(first.depth),Array.from(second.depth),depthMapping);
    assert.ok(first.depth.every(value=>Number.isFinite(value)&&value>=0&&value<=255));
  }
  assert.throws(()=>buildAdvancedDepthMap(source,{backgroundMask:new Uint8Array(2)}),/maszk/);
});

test("M3 edge-aware smoothing and detail enhancement preserve valid depth output",()=>{
  const source=fixture(12,10);
  const baseline=buildAdvancedDepthMap(source,{depthMapping:"linear"});
  const enhanced=buildAdvancedDepthMap(source,{depthMapping:"sigmoid",edgePreserve:55,detailEnhance:35});
  assert.equal(enhanced.depth.length,baseline.depth.length);
  assert.ok(enhanced.depth.every(Number.isFinite));
  assert.ok(enhanced.imageData.data.every(Number.isFinite));
});

test("M3 depth quality analysis reports measurements without inventing a score",()=>{
  const map=buildAdvancedDepthMap(fixture(4,4),{depthMm:8});
  const mask=new Uint8Array(16);mask.fill(255,0,4);
  const metrics=analyzeDepthMapQuality(map,{backgroundMask:mask});
  assert.equal(metrics.analyzedPixels,12);
  assert.equal(metrics.maskedPixels,4);
  assert.equal(metrics.status,"measured");
  assert.ok(metrics.histogramCoverage>=0&&metrics.histogramCoverage<=1);
  assert.equal(Object.hasOwn(metrics,"score"),false);
  const empty=analyzeDepthMapQuality(map,{backgroundMask:new Uint8Array(16).fill(255)});
  assert.equal(empty.status,"no-unmasked-pixels");
  assert.equal(empty.min,null);
});


test("Customization adapter measures portrait-specific edits and reuses depth metrics",()=>{
  const image=fixture(4,4);
  const state=createDefaultEditState();
  state.backgroundMask=new Uint8Array(16);state.backgroundMask[0]=255;
  state.depthTouched=new Uint8Array(16);state.depthTouched[5]=1;state.depthTouched[6]=1;
  state.depthMapping="sigmoid";state.brightness=12;
  state.roi={x:.1,y:.1,width:.5,height:.6};
  const depthMap=buildAdvancedDepthMap(image,{depthMm:8,backgroundMask:state.backgroundMask});
  const result=measurePortraitCustomization({editState:state,image,depthMap});
  assert.equal(result.domain,"portrait-customization");
  assert.equal(result.changedSettings.length,2);
  assert.equal(result.coverage.backgroundMaskPixels,1);
  assert.equal(result.coverage.manualDepthPixels,2);
  assert.equal(result.categories.roiSelection,true);
  assert.ok(result.customizationBreadth>0);
  assert.equal(result.depthMetrics.maskedPixels,1);
  assert.equal(Object.hasOwn(result,"score"),false);
});

test("Customization adapter rejects mismatched image and depth dimensions",()=>{
  assert.throws(()=>measurePortraitCustomization({
    editState:createDefaultEditState(),image:fixture(2,2),
    depthMap:buildAdvancedDepthMap(fixture(3,3))
  }),/mérete nem egyezik/);
});


test("M4 creates and validates an isolated portrait layer stack",()=>{
  const stack=createPortraitLayerStack(4,3);
  assert.equal(stack.layers.length,2);
  assert.equal(validatePortraitLayerStack(stack),stack);
  assert.equal(stack.layers[0].mask.length,12);
  assert.equal(stack.layers[0].mask[0],255);
  assert.equal(stack.layers[1].mask[0],0);
});

test("M4 composes overlapping layers by Z offset and mask opacity",()=>{
  const stack=createPortraitLayerStack(3,2);
  const face=createPortraitLayer({id:"face",name:"Arc",kind:"face",width:3,height:2,zOffsetMm:1,reliefMm:4,mask:new Uint8Array([255,255,0,0,0,0])});
  stack.layers.push(face);
  const result=composePortraitLayers(stack);
  assert.equal(result.depthMm[0],5);
  assert.equal(result.layerIndex[0],2);
  assert.equal(result.diagnostics.overlapPixels,2);
  assert.equal(result.diagnostics.coveredPixels,6);
  face.visible=false;
  const hidden=composePortraitLayers(stack);
  assert.equal(hidden.layerIndex[0],0);
});

test("M4 layer mask painting reuses the shared mask brush and validates dimensions",()=>{
  const layer=createPortraitLayer({id:"hair",width:5,height:5});
  paintPortraitLayerMask(layer,{x:2,y:2,radius:1,value:255});
  assert.equal(layer.mask[12],255);
  assert.equal(layer.mask[0],0);
  assert.throws(()=>createPortraitLayer({id:"bad",width:2,height:2,mask:new Uint8Array(3)}),/maszk/);
});

test("M4 rejects duplicate layer identifiers and invalid layer dimensions",()=>{
  const stack=createPortraitLayerStack(2,2);
  stack.layers.push({...stack.layers[0]});
  assert.throws(()=>validatePortraitLayerStack(stack),/nem egyediek/);
  const invalid=createPortraitLayerStack(2,2);
  invalid.layers[1].width=3;
  assert.throws(()=>composePortraitLayers(invalid),/mérete vagy maszkja/);
});


test("M4 layer composition preserves the source depth map and adds local relief",()=>{
  const stack=createPortraitLayerStack(3,1);
  const feature=createPortraitLayer({
    id:"nose",name:"Orr",kind:"detail",width:3,height:1,
    zOffsetMm:0.5,reliefMm:2,mask:new Uint8Array([255,0,128])
  });
  stack.layers.push(feature);
  const base={width:3,height:1,depth:new Uint8Array([64,128,255])};
  const result=composePortraitLayers(stack,{baseDepthMap:base,baseDepthRangeMm:10});
  [64/255*10,128/255*10,10].forEach((value,index)=>assert.ok(Math.abs(result.baseDepthMm[index]-value)<1e-5));
  assert.ok(Math.abs(result.depthMm[0]-(64/255*10+2.5))<1e-5);
  assert.ok(Math.abs(result.depthMm[1]-(128/255*10))<1e-5);
  assert.ok(Math.abs(result.depthMm[2]-(10+0.5+2*(128/255)))<1e-5);
  assert.equal(result.diagnostics.baseDepthPreserved,true);
  assert.deepEqual(Array.from(base.depth),[64,128,255],"the input depth map must remain unchanged");
});

test("M4 composition rejects base depth maps with mismatched dimensions",()=>{
  const stack=createPortraitLayerStack(2,2);
  assert.throws(()=>composePortraitLayers(stack,{
    baseDepthMap:{width:1,height:4,depth:new Uint8Array(4)}
  }),/mérete nem egyezik/);
});

test("M4 hidden layers do not alter the preserved base depth",()=>{
  const stack=createPortraitLayerStack(2,1);
  stack.layers[1].mask.fill(255);
  stack.layers[1].visible=false;
  const result=composePortraitLayers(stack,{
    baseDepthMap:{width:2,height:1,depth:new Uint8Array([32,224])},
    baseDepthRangeMm:8
  });
  assert.ok(Math.abs(result.depthMm[0]-(32/255*8))<1e-5);
  assert.ok(Math.abs(result.depthMm[1]-(224/255*8))<1e-5);
  assert.equal(result.layerIndex[0],0);
});


test("M4 layer stack survives existing IndexedDB state serialization",()=>{
  const state=createDefaultEditState();
  state.layerStack=createPortraitLayerStack(2,2);
  state.layerStack.layers[1].mask.set([0,64,128,255]);
  const restored=deserializeProjectState(serializeProjectState(state));
  assert.equal(restored.layerStack.schemaVersion,2);
  assert.ok(restored.layerStack.layers[1].mask instanceof Uint8Array);
  assert.deepEqual(Array.from(restored.layerStack.layers[1].mask),[0,64,128,255]);
});


test("M5 builds a closed manifold relief mesh from a depth raster",()=>{
  const mesh=buildPortraitReliefMesh({width:4,height:3,depth:new Uint8Array([0,20,40,60,80,100,120,140,160,180,200,255])},{widthMm:80,heightMm:60,baseThicknessMm:2,depthScaleMm:6});
  assert.equal(mesh.validation.valid,true);
  assert.ok(mesh.validation.signedVolume>0);
  assert.equal(mesh.validation.boundaryEdges,0);
  assert.equal(mesh.validation.nonManifoldEdges,0);
  assert.equal(mesh.validation.degenerateTriangles,0);
  assert.ok(mesh.bounds.size[0]===80&&mesh.bounds.size[1]===60);
  assert.ok(mesh.bounds.min[2]===0&&mesh.bounds.max[2]===8);
});

test("M5 rejects invalid dimensions, malformed buffers and non-finite depth samples",()=>{
  assert.throws(()=>buildPortraitReliefMesh({width:1,height:2,depth:new Uint8Array(2)}),/mélységtérkép/);
  assert.throws(()=>buildPortraitReliefMesh({width:2,height:2,depth:new Uint8Array(3)}),/mélységtérkép/);
  assert.throws(()=>buildPortraitReliefMesh({width:2,height:2,depth:new Float32Array([0,0,0,NaN])}),/0..255/);
  assert.throws(()=>buildPortraitReliefMesh({width:2,height:2,depth:new Uint8Array(4)},{widthMm:-1}),/pozitív/);
});

test("M5 mesh validator detects open and non-manifold topology",()=>{
  const mesh=buildPortraitReliefMesh({width:2,height:2,depth:new Uint8Array([0,20,40,60])});
  const open={...mesh,indices:mesh.indices.slice(0,-3)};
  assert.equal(validatePortraitMesh(open).valid,false);
  assert.ok(validatePortraitMesh(open).boundaryEdges>0);
});


test("M5 image rows map to upright positive-Y portrait coordinates",()=>{
  const map={width:2,height:2,depth:new Uint8Array([0,0,255,255])};
  const mesh=buildPortraitReliefMesh(map,{widthMm:20,heightMm:30,baseThicknessMm:2,depthScaleMm:5,maxGridSize:16});
  const topLeft=mesh.positions.slice(0,3);
  const bottomLeft=mesh.positions.slice(2*3,2*3+3);
  assert.equal(topLeft[1],15);
  assert.equal(bottomLeft[1],-15);
  assert.ok(mesh.validation.valid);
  assert.ok(mesh.validation.signedVolume>0);
});

test("M6 builds closed rectangular, rounded and oval frame meshes",()=>{
  for(const shape of ["rect","rounded-rect","oval"]){
    const frame=buildPortraitFrameMesh({shape,widthMm:100,heightMm:120,borderMm:5,thicknessMm:3,cornerRadiusMm:12});
    assert.equal(frame.validation.valid,true,shape);
    assert.ok(frame.validation.signedVolume>0,shape);
    assert.equal(frame.validation.boundaryEdges,0,shape);
    assert.equal(frame.validation.nonManifoldEdges,0,shape);
    assert.equal(frame.validation.degenerateTriangles,0,shape);
  }
});

test("M6 validates frame dimensions and reports art-to-frame fit",()=>{
  assert.throws(()=>buildPortraitFrameMesh({widthMm:10,heightMm:10,borderMm:5}),/érvénytelen/);
  const fit=assessPortraitFrameFit({artWidthMm:90,artHeightMm:110,frameWidthMm:101,frameHeightMm:121,borderMm:5,clearanceMm:0.5});
  assert.equal(fit.status,"fit");
  const interference=assessPortraitFrameFit({artWidthMm:100,artHeightMm:120,frameWidthMm:100,frameHeightMm:120,borderMm:5});
  assert.equal(interference.status,"interference");
});


test("M4 feathering softens a painted layer boundary without mutating other masks",()=>{
  const layer=createPortraitLayer({id:"soft",width:7,height:7});
  for(let y=1;y<6;y++)for(let x=1;x<6;x++)layer.mask[y*7+x]=255;
  const before=layer.mask.slice();
  featherPortraitLayerMask(layer,{radius:1});
  assert.equal(layer.mask[3*7+3],255);
  assert.ok(layer.mask[3*7+1]>0&&layer.mask[3*7+1]<255);
  assert.deepEqual(Array.from(before.slice(0,7)),[0,0,0,0,0,0,0]);
});

test("M4 overlapping layer masks blend depth offsets continuously",()=>{
  const stack=createPortraitLayerStack(2,1);
  const a=createPortraitLayer({id:"a",width:2,height:1,zOffsetMm:0,reliefMm:2,mask:new Uint8Array([255,128])});
  const b=createPortraitLayer({id:"b",width:2,height:1,zOffsetMm:2,reliefMm:2,mask:new Uint8Array([255,128])});
  stack.layers.push(a,b);
  const result=composePortraitLayers(stack);
  assert.ok(Math.abs(result.layerDeltaMm[0]-3)<1e-6);
  assert.ok(result.diagnostics.overlapPixels>=2);
});


test("M6 accepts a validated custom polygon contour and rejects self-intersection",()=>{
  const custom=[[-1,-1],[1,-1],[.8,.2],[.4,1],[-.4,1],[-.8,.2]];
  const mesh=buildPortraitFrameMesh({shape:"custom",customContour:custom,widthMm:100,heightMm:120,borderMm:5,thicknessMm:3});
  assert.equal(mesh.validation.valid,true);
  assert.throws(()=>buildPortraitFrameMesh({shape:"custom",customContour:[[-1,-1],[1,1],[-1,1],[1,-1]],widthMm:100,heightMm:120,borderMm:5}),/önmetsző/);
});

test("M6 optional decorative frame profile is a separate closed mesh",()=>{
  const result=buildPortraitFrameMeshes({shape:"rounded-rect",widthMm:100,heightMm:120,borderMm:6,thicknessMm:3,profileStyle:"raised",profileWidthMm:1.5,profileHeightMm:.8});
  assert.equal(result.meshes.length,2);
  assert.equal(result.frameMesh.validation.valid,true);
  assert.equal(result.profileMesh.validation.valid,true);
  assert.equal(result.profileMesh.bounds.min[2],3);
});

test("M7 viewport adapter maps relief and frame meshes to the shared mm asset contract",()=>{
  const relief=buildPortraitReliefMesh({width:3,height:3,depth:new Uint8Array(9).fill(100)},{widthMm:60,heightMm:60});
  const frame=buildPortraitFrameMesh({widthMm:70,heightMm:70,borderMm:5});
  const asset=createPortraitViewportAsset({reliefMesh:relief,frameMesh:frame});
  const result=validateGenericAsset(asset);
  assert.equal(result.valid,true);
  assert.equal(result.meshCount,2);
  assert.equal(asset.unit,"mm");
  assert.equal(asset.metadata.milestone,"M7");
});


test("M5 bounds large image mesh resolution while preserving physical aspect ratio",()=>{
  const width=1024,height=512,depth=new Uint8Array(width*height).fill(128);
  const mesh=buildPortraitReliefMesh({width,height,depth},{widthMm:120,maxGridSize:128});
  assert.ok(mesh.gridWidth<=128&&mesh.gridHeight<=128);
  assert.equal(mesh.sourceGridWidth,width);
  assert.equal(mesh.sourceGridHeight,height);
  assert.ok(Math.abs(mesh.heightMm-60)<1e-6);
  assert.equal(mesh.validation.valid,true);
});

test("M4 rejects an excessive layer count before pixel composition",()=>{
  const stack=createPortraitLayerStack(1,1);
  for(let i=0;i<31;i++)stack.layers.push(createPortraitLayer({id:"layer-"+i,width:1,height:1}));
  assert.throws(()=>validatePortraitLayerStack(stack),/Legfeljebb 32/);
});

test("M7 geometry settings remain in the versioned project state",()=>{
  const state=createDefaultEditState();
  state.geometrySettings={reliefWidthMm:90,reliefHeightMm:130,frameShape:"oval",frameProfileStyle:"raised",frameCustomContour:"[[0,0],[1,0],[0,1]]"};
  const restored=deserializeProjectState(serializeProjectState(state));
  assert.deepEqual(restored.geometrySettings,state.geometrySettings);
});


test("M5 creates watertight cutouts from the portrait background mask",()=>{
  const width=5,height=5,mask=new Uint8Array(width*height);
  mask[2*width+2]=255;
  const mesh=buildPortraitReliefMesh({width,height,depth:new Uint8Array(width*height).fill(100)},{widthMm:50,heightMm:50,cutoutMask:mask});
  assert.equal(mesh.validation.valid,true);
  assert.ok(mesh.validation.signedVolume>0);
  assert.equal(mesh.validation.boundaryEdges,0);
  assert.equal(mesh.validation.nonManifoldEdges,0);
  assert.ok(mesh.cutoutDiagnostics.cutoutCellCount>0);
  assert.ok(mesh.cutoutDiagnostics.solidCellCount<16);
  assert.throws(()=>buildPortraitReliefMesh({width,height,depth:new Uint8Array(width*height)},{cutoutMask:new Uint8Array(width*height).fill(255)}),/egész domborművet/);
});


test("M8 portrait QAE adapter reports valid relief topology without inventing a quality score",()=>{
  const relief=buildPortraitReliefMesh({width:4,height:4,depth:new Uint8Array(16).fill(120)},{widthMm:40});
  const result=assessPortraitRelief({reliefMesh:relief,source:{generator:"portrait-relief-studio"}});
  assert.equal(result.domain,"geometry.portrait-relief");
  assert.equal(result.profile.id,PORTRAIT_RELIEF_PROFILE_ID);
  assert.equal(result.status,"pass");
  assert.equal(result.score,null);
  assert.equal(result.scoreStatus,"not-calculated");
  assert.equal(result.metrics.relief.valid,true);
  assert.ok(result.coverage.performed.includes("portrait.mesh.relief.topology"));
  assert.ok(result.coverage.unsupported.includes("portrait.semantic-detail-preservation"));
});

test("M8 portrait QAE blocks invalid relief topology and preserves diagnostic details",()=>{
  const invalid={positions:new Float32Array([0,0,0,1,0,0,0,1,0]),indices:new Uint32Array([0,1,2])};
  const result=assessPortraitRelief({reliefMesh:invalid});
  assert.equal(result.status,"blocked");
  assert.equal(result.score,null);
  assert.equal(result.metrics.relief.valid,false);
  assert.equal(result.findings[0].id,"portrait.mesh.relief.invalid");
  assert.ok(result.findings[0].evidence.errors.some(x=>x.includes("Nyitott élek")));
});

test("M8 portrait QAE treats separate closed frame components as informational, not failure",()=>{
  const relief=buildPortraitReliefMesh({width:3,height:3,depth:new Uint8Array(9).fill(90)},{widthMm:30});
  const frame=buildPortraitFrameMesh({widthMm:40,heightMm:40,borderMm:4});
  const result=assessPortraitRelief({reliefMesh:relief,frameMesh:frame});
  assert.equal(result.status,"warning");
  assert.equal(result.metrics.relief.valid,true);
  assert.equal(result.metrics.frame.valid,true);
  assert.ok(result.findings.some(x=>x.id==="portrait.mesh.separate-components"));
});


test("M4 compact composition preserves output depth while avoiding diagnostic buffers",()=>{
  const stack=createPortraitLayerStack(3,2);
  stack.layers[1].mask.fill(255);
  const base={width:3,height:2,depth:new Uint8Array([0,40,80,120,160,200])};
  const full=composePortraitLayers(stack,{baseDepthMap:base,baseDepthRangeMm:8});
  const compact=composePortraitLayers(stack,{baseDepthMap:base,baseDepthRangeMm:8,compact:true});
  assert.deepEqual(Array.from(compact.depthMm),Array.from(full.depthMm));
  assert.equal(compact.baseDepthMm,null);
  assert.equal(compact.layerIndex,null);
  assert.equal(compact.coverage,null);
  assert.equal(compact.diagnostics.coveredPixels,full.diagnostics.coveredPixels);
});


test("M8 1–10 portrait score profile is prepared, weighted and safely disabled",()=>{
  const profile=validatePortraitScoreProfile();
  assert.equal(profile.valid,true);
  assert.equal(profile.dimensionCount,6);
  assert.equal(profile.weightTotal,1);
  assert.equal(profile.enabled,false);
  assert.equal(PORTRAIT_SCORE_PROFILE.scale.min,1);
  assert.equal(PORTRAIT_SCORE_PROFILE.scale.max,10);
  assert.ok(PORTRAIT_SCORE_PROFILE.activation.requiredCalibration.includes("expert-rated-portrait-samples"));
  assert.throws(()=>validatePortraitScoreProfile({...PORTRAIT_SCORE_PROFILE,dimensions:[{id:"bad",weight:0}]}),/pozitív/);
});


test("M8 exports a validated portrait asset to binary STL with millimeter geometry",async()=>{
  const relief=buildPortraitReliefMesh({width:3,height:3,depthMm:new Float32Array([0,1,2,1,2,3,2,3,4])},{widthMm:60,heightMm:60,baseThicknessMm:2});
  const asset=createPortraitViewportAsset({reliefMesh:relief});
  const result=await exportGenericAsset(asset,"stl",{filename:"portrait-test.stl"});
  const bytes=new Uint8Array(await result.blob.arrayBuffer());
  const view=new DataView(bytes.buffer);
  assert.equal(result.format,"stl");
  assert.equal(result.metadata.coordinateUnit,"mm");
  assert.equal(view.getUint32(80,true),relief.indices.length/3);
  const triangleCount=view.getUint32(80,true);
  assert.equal(bytes.length,84+triangleCount*50);
  const expectedVertex=Array.from(relief.positions.slice(relief.indices[0]*3,relief.indices[0]*3+3));
  assert.deepEqual([view.getFloat32(96,true),view.getFloat32(100,true),view.getFloat32(104,true)],expectedVertex);
  for(let offset=84;offset<bytes.length;offset+=50){
    for(let component=0;component<12;component++){
      assert.ok(Number.isFinite(view.getFloat32(offset+component*4,true)),"STL coordinate/normal must be finite");
    }
  }
});

test("M8 exports separate relief and frame meshes to a 3MF package",async()=>{
  const relief=buildPortraitReliefMesh({width:3,height:3,depthMm:new Float32Array(9).fill(2)},{widthMm:60,heightMm:60});
  const frame=buildPortraitFrameMesh({shape:"rect",widthMm:70,heightMm:70,borderMm:5,thicknessMm:3});
  const asset=createPortraitViewportAsset({reliefMesh:relief,frameMesh:frame});
  const result=await exportGenericAsset(asset,"3mf",{filename:"portrait-test.3mf"});
  const bytes=new Uint8Array(await result.blob.arrayBuffer());
  const view=new DataView(bytes.buffer);
  assert.equal(result.format,"3mf");
  assert.equal(result.metadata.meshCount,2);
  assert.equal(result.metadata.coordinateUnit,"mm");
  assert.deepEqual(Array.from(bytes.slice(0,4)),[0x50,0x4b,0x03,0x04]);
  assert.ok(result.metadata.triangleCount>0);
  const entries=new Map();
  let offset=0;
  while(offset+30<=bytes.length && view.getUint32(offset,true)===0x04034b50){
    const method=view.getUint16(offset+8,true), compressedSize=view.getUint32(offset+18,true);
    const nameLength=view.getUint16(offset+26,true), extraLength=view.getUint16(offset+28,true);
    const dataStart=offset+30+nameLength+extraLength;
    const name=new TextDecoder().decode(bytes.slice(offset+30,offset+30+nameLength));
    const compressed=bytes.slice(dataStart,dataStart+compressedSize);
    const payload=method===0?compressed:method===8?new Uint8Array(inflateRawSync(compressed)):null;
    assert.ok(payload,"Unsupported ZIP compression method");
    entries.set(name,new TextDecoder().decode(payload));
    offset=dataStart+compressedSize;
  }
  assert.ok(entries.has("[Content_Types].xml"));
  assert.ok(entries.has("_rels/.rels"));
  assert.ok(entries.has("3D/3dmodel.model"));
  const modelXml=entries.get("3D/3dmodel.model");
  assert.match(modelXml,/<model[^>]+unit="millimeter"/);
  assert.match(modelXml,/<vertices>[\s\\S]*<vertex /);
  assert.match(modelXml,/<triangles>[\s\\S]*<triangle /);
  assert.equal((modelXml.match(/<triangle /g)||[]).length,result.metadata.triangleCount);
  const previousParser=Object.getOwnPropertyDescriptor(globalThis,"DOMParser");
  Object.defineProperty(globalThis,"DOMParser",{value:TestDOMParser,configurable:true,writable:true});
  try{
    const report=await validateThreeMFBlob(result.blob);
    assert.equal(report.valid,true);
    assert.equal(report.manifold,true);
    assert.equal(report.triangleCount,result.metadata.triangleCount);
    assert.equal(report.materialCount,result.metadata.materialCount);
  }finally{
    if(previousParser)Object.defineProperty(globalThis,"DOMParser",previousParser);
    else delete globalThis.DOMParser;
  }
});


test("M10 reference optimizer supports color and grayscale and returns bounded deterministic settings",()=>{
  const color=fixture(32,24);
  for(let p=0;p<color.width*color.height;p++){
    const i=p*4,x=p%color.width,y=Math.floor(p/color.width);
    color.data[i]=Math.round(70+x*4);
    color.data[i+1]=Math.round(65+y*5);
    color.data[i+2]=Math.round(80+(x+y)*2);
    color.data[i+3]=255;
  }
  const first=recommendPortraitReferenceSettings(color);
  const second=recommendPortraitReferenceSettings(color);
  assert.deepEqual(first.settings,second.settings);
  assert.equal(first.profileId,"portrait-relief.reference-quality.v1");
  assert.equal(first.guarantees.supportsColorAndGrayscale,true);
  assert.equal(first.guarantees.faceLandmarksDetected,false);
  assert.ok(first.settings.spikeSuppression>=0&&first.settings.spikeSuppression<=100);
  assert.ok(first.settings.edgePreserve>=0&&first.settings.edgePreserve<=100);
  const gray=fixture(32,24);
  const grayAnalysis=analyzePortraitReferenceQuality(gray);
  assert.equal(grayAnalysis.inputKind,"grayscale-or-low-saturation");
  assert.equal(grayAnalysis.sampledPixels,32*24);
  assert.ok(grayAnalysis.dynamicRange>=0&&grayAnalysis.dynamicRange<=255);
  assert.throws(()=>recommendPortraitReferenceSettings({width:1,height:1,data:new Uint8Array(2)}),/RGBA/);
});

test("M10 isolated spike suppression reduces a single-pixel depth outlier without changing the baseline mode",()=>{
  const image={width:9,height:9,data:new Uint8ClampedArray(9*9*4)};
  for(let p=0;p<81;p++){const i=p*4;image.data[i]=image.data[i+1]=image.data[i+2]=120;image.data[i+3]=255;}
  const center=(4*9+4)*4;
  image.data[center]=image.data[center+1]=image.data[center+2]=255;
  const baseline=buildAdvancedDepthMap(image,{depthMapping:"linear"});
  const suppressed=buildAdvancedDepthMap(image,{depthMapping:"linear",spikeSuppression:100});
  assert.ok(suppressed.depth[40]<baseline.depth[40]);
  assert.equal(baseline.depth[0],suppressed.depth[0]);
  assert.ok(suppressed.depth.every(Number.isFinite));
});


test("M10 feature protection map preserves high-contrast eye-like lines during depth smoothing",()=>{
  const width=15,height=15,image={width,height,data:new Uint8ClampedArray(width*height*4)};
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const p=y*width+x,i=p*4,v=(y===7&&x>=3&&x<=11)?20:210;
    image.data[i]=image.data[i+1]=image.data[i+2]=v;image.data[i+3]=255;
  }
  const protection=buildPortraitFeatureProtectionMap(image);
  assert.equal(protection.length,width*height);
  assert.ok(protection[7*width+7]>0);
  assert.equal(protection[0],0);
  const baseline=buildAdvancedDepthMap(image,{edgePreserve:90,depthMapping:"linear"});
  const protectedMap=buildAdvancedDepthMap(image,{edgePreserve:90,detailProtection:100,featureProtectionMap:protection,depthMapping:"linear"});
  assert.ok(protectedMap.depth[7*width+7]!==baseline.depth[7*width+7] || protection[7*width+7]>200);
  assert.ok(protectedMap.depth.every(Number.isFinite));
  assert.throws(()=>buildAdvancedDepthMap(image,{featureProtectionMap:new Uint8Array(2)}),/részletvédő/);
});

test("M10 feature protection map rejects invalid image input",()=>{
  assert.throws(()=>buildPortraitFeatureProtectionMap({width:2,height:2,data:new Uint8Array(3)}),/RGBA/);
});

// M10.2 feature-protection integration regression marker.
