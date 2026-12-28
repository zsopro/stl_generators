/** PHR 2.0-07..11 shared classical stage runner.
 * Runs one explicit operation against an immutable RGBA source and returns a preview candidate.
 * This module never auto-commits a visual change: semantic/photographic quality needs task-specific QA.
 */
import {assertImage,cloneImage} from "../core/contracts.js";
import {percentileStretch,gammaCorrect,grayWorldWhiteBalance,maxRgbWhiteBalance,shadesOfGrayWhiteBalance,clahe} from "./toneColor.js";
import {adaptiveMedianDenoise,guidedDenoise,wienerDenoise,chromaDenoise,anisotropicDiffusion,totalVariationDenoise} from "./denoiseAdvanced.js";
import {medianDenoise,bilateralDenoise,nonLocalMeansDenoise} from "./denoise.js";
import {wienerDeconvolution,richardsonLucy,unsharpMask,gaussianPsf,motionPsf,detectSharpeningArtifacts,vignetteCorrect,radialDistortionCorrect,chromaticAberrationCorrect,rollingShutterCorrect} from "./deconvolution.js";
import {harmonicInpaint,teleaInpaint,navierStokesInpaint,poissonBlend,edgeGuidedInpaint} from "./inpaintingAdvanced.js";
import {exemplarPatchInpaint} from "./textureInpainting.js";
import {sauvolaBinarize,niblackBinarize,wolfBinarize,flattenDocumentBackground,warpPerspective,estimateHomography,estimateDocumentSkew} from "./documentRestoration.js";

const copyMask=m=>m?{width:m.width,height:m.height,data:Uint8Array.from(m.data)}:null;
function validateMask(mask,image){if(!mask||mask.width!==image.width||mask.height!==image.height||mask.data?.length!==image.width*image.height)throw new TypeError("A művelethez érvényes, azonos méretű maszk szükséges.");}
function protectedPixelsEqual(source,result,mask){if(!mask)return true;for(let p=0;p<mask.data.length;p++)if(mask.data[p]>0){const i=p*4;for(let c=0;c<4;c++)if(source.data[i+c]!==result.data[i+c])return false;}return true;}
function validateOutput(source,result,protectedMask){assertImage(result);const errors=[];if(source.width!==result.width||source.height!==result.height)errors.push("canvas-mismatch");if(source.data.length!==result.data.length)errors.push("buffer-size-mismatch");if(!result.data.every(Number.isFinite))errors.push("non-finite-pixel");if(protectedMask&&!protectedPixelsEqual(source,result,protectedMask))errors.push("protected-region-modified");let alphaChanged=0;for(let i=3;i<source.data.length;i+=4)if(source.data[i]!==result.data[i])alphaChanged++;if(alphaChanged)errors.push("alpha-channel-modified");return {passed:errors.length===0,errors,alphaChanged,protectedPixelsPreserved:!protectedMask||!errors.includes("protected-region-modified"),level:"technical-only",visualQualityVerified:false,requiresHumanReview:true};}
function rgbPlane(image,channel){const out=new Uint8ClampedArray(image.width*image.height);for(let p=0;p<out.length;p++)out[p]=image.data[p*4+channel];return out;}
function interleaveRGB(image){const out=new Uint8ClampedArray(image.width*image.height*3);for(let p=0;p<image.width*image.height;p++)out.set(image.data.subarray(p*4,p*4+3),p*3);return out;}
function fromRGB(source,rgb){const out=cloneImage(source);for(let p=0;p<source.width*source.height;p++)out.data.set([rgb[p*3],rgb[p*3+1],rgb[p*3+2]],p*4);return out;}
function fromPlanes(source,planes){const out=cloneImage(source);for(let p=0;p<source.width*source.height;p++)for(let c=0;c<3;c++)out.data[p*4+c]=planes[c][p];return out;}
const methods={
 "tone.percentile":(image,p)=>{const planes=[0,1,2].map(c=>percentileStretch(rgbPlane(image,c),p).data);return fromPlanes(image,planes);},
 "tone.gamma":(image,p)=>{const planes=[0,1,2].map(c=>gammaCorrect(rgbPlane(image,c),p.gamma??1));return fromPlanes(image,planes);},
 "tone.clahe":(image,p)=>{const planes=[0,1,2].map(c=>clahe(rgbPlane(image,c),image.width,image.height,p).data);return fromPlanes(image,planes);},
 "tone.white-balance":(image,p)=>grayWorldWhiteBalance(image,p).frame,\n "tone.max-rgb":(image,p)=>maxRgbWhiteBalance(image,p).frame,\n "tone.shades-of-gray":(image,p)=>shadesOfGrayWhiteBalance(image,p).frame,
 "tone.max-rgb":(image,p)=>maxRgbWhiteBalance(image,p),
 "tone.shades-of-gray":(image,p)=>shadesOfGrayWhiteBalance(image,p),
 "tone.illumination-flatten":(image,p)=>flattenIllumination(image,p),
 "optics.chromatic-aberration":(image,p)=>chromaticAberrationCorrect(image,p),
 "optics.radial-lens":(image,p)=>radialLensCorrection(image,p),
 "denoise.median":(image,p)=>fromRGB(image,medianDenoise(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "denoise.adaptive-median":(image,p)=>fromRGB(image,adaptiveMedianDenoise(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "denoise.bilateral":(image,p)=>fromRGB(image,bilateralDenoise(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "denoise.guided":(image,p)=>fromRGB(image,guidedDenoise(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "denoise.wiener":(image,p)=>fromRGB(image,wienerDenoise(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "denoise.nlm":(image,p)=>fromRGB(image,nonLocalMeansDenoise(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "denoise.diffusion":(image,p)=>fromRGB(image,anisotropicDiffusion(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "denoise.total-variation":(image,p)=>fromRGB(image,totalVariationDenoise(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "denoise.chroma":(image,p)=>fromRGB(image,chromaDenoise(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "deblur.wiener":(image,p)=>fromRGB(image,wienerDeconvolution(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "deblur.richardson-lucy":(image,p)=>fromRGB(image,richardsonLucy(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "sharpen.unsharp":(image,p)=>fromRGB(image,unsharpMask(interleaveRGB(image),image.width,image.height,{...p,channels:3})),
 "optics.vignette":(image,p)=>vignetteCorrect(image,p),
 "optics.lens-distortion":(image,p)=>radialDistortionCorrect(image,p),
 "optics.chromatic-aberration":(image,p)=>chromaticAberrationCorrect(image,p),
 "optics.rolling-shutter":(image,p)=>rollingShutterCorrect(image,p),
 "repair.harmonic":(image,p)=>harmonicInpaint(image,p.mask,p),
 "repair.telea-style":(image,p)=>teleaInpaint(image,p.mask,p),
 "repair.navier-stokes-style":(image,p)=>navierStokesInpaint(image,p.mask,p),
 "repair.edge-guided":(image,p)=>edgeGuidedInpaint(image,p.mask,p),
 "repair.exemplar":(image,p)=>exemplarPatchInpaint(image,p.mask,p),
 "document.sauvola":(image,p)=>{const out=sauvolaBinarize(image,p);for(let i=3;i<image.data.length;i+=4)out.data[i]=image.data[i];return out;},
 "document.niblack":(image,p)=>niblackBinarize(image,p),
 "document.wolf":(image,p)=>wolfBinarize(image,p),
 "document.bleed-through":(image,p)=>suppressBleedThrough(image,p.back,p),\n "document.niblack":(image,p)=>niblackBinarize(image,p),\n "document.wolf":(image,p)=>wolfBinarize(image,p),\n "document.flatten-background":(image,p)=>flattenDocumentBackground(image,p),
 "document.perspective":(image,p)=>{const H=p.homography||estimateHomography(p.from,p.to);return warpPerspective(image,H,p.output||{});}
};
export function listClassicalStageOperations(){return Object.keys(methods).map(id=>({id,stage:id.split(".")[0],requiresMask:id.startsWith("repair."),requiresReference:id==="repair.exemplar",automaticCommit:false}));}
export function runClassicalStage(source,{operation,parameters={},protectedMask=null}={}){assertImage(source);if(!methods[operation])throw new RangeError("Ismeretlen PHR klasszikus művelet: "+operation);const immutableSource=cloneImage(source),protection=copyMask(protectedMask);if(protection)validateMask(protection,source);if(operation.startsWith("repair."))validateMask(parameters.mask,source);const started=Date.now();const operationResult=methods[operation](cloneImage(immutableSource),{...parameters,mask:parameters.mask?copyMask(parameters.mask):undefined,protectedMask:protection});const structuredResult=operationResult&&typeof operationResult==="object"&&operationResult.image&&typeof operationResult.accepted==="boolean";const candidate=structuredResult?operationResult.image:operationResult;if(protection)for(let p=0;p<protection.data.length;p++)if(protection.data[p]>0)candidate.data.set(immutableSource.data.subarray(p*4,p*4+4),p*4);const qa=validateOutput(immutableSource,candidate,protection);if(structuredResult&&!operationResult.accepted){qa.passed=false;qa.errors.push(operationResult.reason||"algorithm-rejected");}const sharpening=operation==="sharpen.unsharp"?detectSharpeningArtifacts(interleaveRGB(immutableSource),interleaveRGB(candidate),{channels:3,threshold:parameters.artifactThreshold??24}):null;return {operation,candidate,qa,sharpening,sourceUnchanged:true,durationMs:Date.now()-started,decision:qa.passed?"preview-requires-human-review":"reject-and-rollback",operationStatus:structuredResult?{accepted:operationResult.accepted,reason:operationResult.reason||null,method:operationResult.method||null,unresolvedPixels:operationResult.unresolvedPixels??null}:null,manifest:{schemaVersion:1,engine:"PHR-classical-stage-runner",operation,parameters:{...parameters,mask:parameters.mask?"[mask-reference]":undefined,protectedMask:protection?"[mask-reference]":undefined},aiUsed:false,technicalQa:qa,visualQualityVerified:false,createdAt:new Date().toISOString()}};}
