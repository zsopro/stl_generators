/** PHR 2.0-02 central algorithm inventory.
 * "partial"/"planned" entries are deliberately visible; they are not executable plugins.
 */
import {createAlgorithmRegistry} from "./algorithmSdk.js";
import {percentileStretch,gammaCorrect,toneCurve,grayWorldWhiteBalance,maxRgbWhiteBalance,shadesOfGrayWhiteBalance,histogramMatch,clahe,deltaE2000} from "../processing/toneColor.js";
import {medianDenoise,gaussianDenoise,bilateralDenoise,waveletDenoise,nonLocalMeansDenoise,estimateNoiseSigma} from "../processing/denoise.js";
import {rollingBallBackground,singleScaleRetinex} from "../processing/toneColorAdvanced.js";
import {adaptiveMedianDenoise,guidedDenoise,wienerDenoise,anisotropicDiffusion,totalVariationDenoise,chromaDenoise,estimateNoiseModel,wavelet2DDenoise} from "../processing/denoiseAdvanced.js";
import {gaussianPsf,motionPsf,wienerDeconvolution,richardsonLucy,unsharpMask,detectSharpeningArtifacts,vignetteCorrect,radialDistortionCorrect,chromaticAberrationCorrect,rollingShutterCorrect} from "../processing/deconvolution.js";
import {harmonicInpaint,teleaInpaint,navierStokesInpaint,poissonBlend,edgeGuidedInpaint} from "../processing/inpaintingAdvanced.js";
import {estimateHomography,warpPerspective,sauvolaBinarize,niblackBinarize,wolfBinarize,flattenDocumentBackground,estimateDocumentSkew} from "../processing/documentRestoration.js";
import {invertFilmNegative,flatFieldCorrect,correctScanlineBanding,detectGlare} from "../processing/filmScanner.js";
import {calculatePsnr,calculateSsim,buildUncertaintyMap,evaluateReferencePair} from "../quality/advancedQuality.js";
import {planRestoration} from "./adaptivePlanner.js";
import {estimateTranslation,translateImage,medianExposureFusion} from "../processing/multiImageRestoration.js";
import {estimatePoissonGaussianNoise,anscombeTransform,inverseAnscombe,speckleDenoise,filmGrainDenoise,collaborativePatchDenoise} from "../processing/noiseModels.js";
import {exemplarPatchInpaint} from "../processing/textureInpainting.js";
import {registerSpectralChannels,createFalseColorComposite,analyzeRakingLight} from "../processing/spectralAnalysis.js";
import {createProvenanceNode,validateProvenanceGraph,forensicIndicators} from "../forensics/provenance.js";
import {evaluateAiEligibility,createAiProvenance} from "../ai/hybridPolicy.js";
import {buildEventTimeline,replayEventState} from "./eventTimeline.js";
import {estimateProcessingBudget,validateImageImport} from "./resourceBudget.js";
import {runClassicalStage,listClassicalStageOperations} from "../processing/classicalStageRunner.js";
import {maxRgbWhiteBalance,shadesOfGrayWhiteBalance,flattenIllumination,chromaticAberrationCorrect,radialLensCorrection,connectedComponents,euclideanDistanceTransform,niblackBinarize,wolfBinarize,suppressBleedThrough,dilateMask,erodeMask,openMask,closeMask,detectDirectionalLinearDefects} from "../processing/phr07to11Extensions.js";
export const phrAlgorithmRegistry=createAlgorithmRegistry();
const entries=[
 ["PHR.CORE.IMAGE-DOCUMENT","ImageDocument contract","core","document","implemented","imageDocument.js"],
 ["PHR.CORE.VERSION-GRAPH","Image version graph","core","versioning","partial","imageDocument.js"],
 ["PHR.ANALYSIS.DIAGNOSTICS","Image diagnostics","analysis","diagnostics","partial","analysis/diagnostics.js"],
 ["PHR.DAMAGE.SCRATCH","Scratch detector","damage","detection","partial","analysis/damageDetectors.js"],
 ["PHR.DAMAGE.DUST","Dust detector","damage","detection","partial","analysis/damageDetectors.js"],
 ["PHR.DAMAGE.CREASE","Crease detector","damage","detection","partial","analysis/damageDetectors.js"],
 ["PHR.MASK.COMBINE","Candidate mask combination","processing","mask","implemented","processing/maskOps.js"],
 ["PHR.MASK.PROTECT","Protected region mask","processing","mask","implemented","processing/maskOps.js"],
 ["PHR.REPAIR.LOCAL","Local masked repair","repair","inpainting","partial","processing/localRepair.js"],
 ["PHR.REPAIR.PATCH","Source patch repair","repair","inpainting","partial","processing/patchRepair.js"],
 ["PHR.COLOR.REFERENCE-TRANSFER","Reference color transfer","color","color-transfer","partial","processing/referenceColor.js"],
 ["PHR.FILTER.BILATERAL","Bilateral denoise","filter","denoise","implemented","processing/classicalAdvanced.js"],
 ["PHR.TONE.STRETCH","Tone stretch","tone","tone","implemented","processing/classicalAdvanced.js"],
 ["PHR.SHARPEN.EDGE-AWARE","Edge-aware sharpen","filter","sharpen","implemented","processing/classicalAdvanced.js"],
 ["PHR.TILE.PROCESSOR","Tiled processing","runtime","tiling","partial","processing/tiles.js"],
 ["PHR.QUALITY.RESTORATION-GATE","Restoration quality gate","quality","quality","partial","quality/restorationGate.js"],
 ["PHR.QUALITY.PRESERVATION","Content preservation","quality","quality","partial","quality/preservation.js"],
 ["PHR.COLOR.SEMANTIC","Semantic colorization","color","colorization","partial","colorization/semanticColorizer.js"],
 ["PHR.COLOR.PALETTE","Palette colorization","color","colorization","partial","colorization/palette.js"],
 ["PHR.WORKER.RESTORATION","Restoration worker","runtime","worker","partial","workers/restoration.worker.js"],
 ["PHR.LEARNING.CASE-REPOSITORY","Learning case repository","learning","learning","implemented","learning/learningRepository.js"],
 ["PHR.LEARNING.BACKUP","Learning backup and integrity","learning","backup","implemented","learning/learningBackup.js"],
 ["PHR.AI.ORCHESTRATOR","Optional AI orchestrator","ai","restoration","partial","ai/aiOrchestrator.js"],
 ["PHR.RAW.DECODER","RAW/DNG decoder","import","raw","planned",null],
 ["PHR.ICC.COLOR-MANAGEMENT","ICC profile color management","color","icc","planned",null],
 ["PHR.METADATA.ROUNDTRIP","EXIF/XMP/IPTC round-trip","metadata","metadata","planned",null],
 ["PHR.FACE.LANDMARKS","Face and landmark detection","analysis","face","planned",null],
 ["PHR.OCR.TEXT-PROTECTION","OCR and text protection","analysis","ocr","planned",null],
 ["PHR.MULTI.IMAGE-FUSION","Multi-image fusion","fusion","fusion","planned",null],
 ["PHR.SPECTRAL.ANALYSIS","Multispectral analysis","analysis","spectral","planned",null],
 ["PHR.FORENSIC.PROVENANCE","Forensic provenance analysis","forensics","provenance","planned",null],
 ["PHR.QA.TRANSACTION","QA transaction and rollback","quality","transaction","partial","core/restorationTransactions.js"],
 ["PHR.IMPORT.SOURCE-NORMALIZER","Source inspection and normalization","import","normalization","partial","import/sourceNormalizer.js"],
 ["PHR.ANALYSIS.STATISTICS","Image statistics and histogram","analysis","statistics","implemented","analysis/imageAnalysis.js"],
 ["PHR.ANALYSIS.EDGES","Sobel edge and orientation maps","analysis","edges","implemented","analysis/imageAnalysis.js"],
 ["PHR.ANALYSIS.TEXTURE","GLCM and local texture features","analysis","texture","partial","analysis/imageAnalysis.js"],
 ["PHR.DIAG.NOISE","Noise residual diagnostics","diagnostics","noise","partial","analysis/degradationDiagnostics.js"],
 ["PHR.DIAG.BLUR","Blur suspicion estimator","diagnostics","blur","partial","analysis/degradationDiagnostics.js"],
 ["PHR.DIAG.IMPULSE","Impulse noise candidate mask","diagnostics","impulse","partial","analysis/degradationDiagnostics.js"],
 ["PHR.DIAG.LINEAR-DEFECT","Linear defect candidate mask","diagnostics","linear-defect","partial","analysis/degradationDiagnostics.js"],
 ["PHR.DIAG.COMPRESSION","Compression blocking suspicion","diagnostics","compression","partial","analysis/degradationDiagnostics.js"]
];
for(const [id,name,module,task,status,source] of entries)phrAlgorithmRegistry.register({id,name,version:"0.1.0",module,task,status,source,run:async()=>{throw new Error("Ez a regiszterbejegyzés leltárelem; végrehajtható adapter még nincs hozzárendelve.");}});
export function getAlgorithmInventory(){return phrAlgorithmRegistry.list().map(item=>({...item,executable:Boolean(item.adapter),implementationFile:item.source||null,gap:item.status==="planned"?"Nincs implementálva.":item.status==="partial"?"Részleges implementáció; külön validáció és adapter szükséges.":null}));}
export function getAlgorithmCoverage(){const all=getAlgorithmInventory();return {total:all.length,implemented:all.filter(x=>x.status==="implemented").length,partial:all.filter(x=>x.status==="partial").length,planned:all.filter(x=>x.status==="planned").length,external:all.filter(x=>x.status==="external").length,executableAdapters:all.filter(x=>x.executable).length,inventoryComplete:true};}

const bind=(id,name,task,run,parameters={})=>{const definition={id,name,version:"1.0.0",module:"tone-color",task,status:"implemented",adapter:true,source:"processing/toneColor.js",inputs:{colorSpaces:["srgb"],sampleFormats:["uint8","uint16","float32"]},parameters,run};return phrAlgorithmRegistry.has(id)?phrAlgorithmRegistry.replace(definition):phrAlgorithmRegistry.register(definition);};
bind("PHR.TONE.PERCENTILE-STRETCH","Percentile stretch","tone",({input,parameters})=>percentileStretch(input.data,parameters));
bind("PHR.TONE.GAMMA","Gamma correction","tone",({input,parameters})=>({data:gammaCorrect(input.data,parameters.gamma),format:"same"}),{gamma:{type:"number",min:.05,max:10,default:1}});
bind("PHR.TONE.CURVE","Tone curve","tone",({input,parameters})=>({data:toneCurve(input.data,parameters.points),format:"same"}),{points:{type:"string",required:true}});
bind("PHR.COLOR.GRAY-WORLD","Gray-world white balance","white-balance",({input,parameters})=>grayWorldWhiteBalance(input,parameters));
bind("PHR.COLOR.HISTOGRAM-MATCH","Histogram matching","color-transfer",({input,parameters})=>({data:histogramMatch(input.data,parameters.reference),format:"same"}));
bind("PHR.TONE.CLAHE","CLAHE","local-contrast",({input,parameters})=>clahe(input.data,input.width,input.height,parameters));
bind("PHR.COLOR.DELTA-E-2000","CIEDE2000","color-metric",({input,parameters})=>({deltaE:deltaE2000(input.lab,parameters.referenceLab)}));

const bindD=(id,name,task,run,parameters={})=>{const definition={id,name,version:"1.0.0",module:"classical-processing",task,status:"implemented",source:"processing/denoise.js",inputs:{sampleFormats:["uint8","uint16","float32"]},parameters,run};return phrAlgorithmRegistry.has(id)?phrAlgorithmRegistry.replace(definition):phrAlgorithmRegistry.register(definition);};
bindD("PHR.DENOISE.MEDIAN","Median denoising","denoise",({input,parameters})=>({data:medianDenoise(input.data,input.width,input.height,parameters)}));
bindD("PHR.DENOISE.GAUSSIAN","Gaussian denoising","denoise",({input,parameters})=>({data:gaussianDenoise(input.data,input.width,input.height,parameters)}));
bindD("PHR.DENOISE.BILATERAL","Bilateral denoising","denoise",({input,parameters})=>({data:bilateralDenoise(input.data,input.width,input.height,parameters)}));
bindD("PHR.DENOISE.WAVELET","Wavelet shrinkage","denoise",({input,parameters})=>({data:wavelet2DDenoise(input.data,input.width,input.height,{...parameters,channels:parameters.channels??input.channels??1})}));
bindD("PHR.DENOISE.NLM","Non-local means","denoise",({input,parameters})=>({data:nonLocalMeansDenoise(input.data,input.width,input.height,parameters)}));
bindD("PHR.DENOISE.ESTIMATE","Noise sigma estimate","diagnostics",({input})=>estimateNoiseSigma(input.data));
bindD("PHR.TONE.ROLLING-BALL","Rolling-ball background","background-correction",({input,parameters})=>({data:rollingBallBackground(input.data,input.width,input.height,parameters)}));
bindD("PHR.TONE.RETINEX","Single-scale Retinex","illumination-correction",({input,parameters})=>({data:singleScaleRetinex(input.data,input.width,input.height,parameters)}));

const bindAdvanced=(id,name,module,task,source,run,parameters={})=>{const definition={id,name,version:"1.0.0",module,task,status:"implemented",adapter:true,source,inputs:{sampleFormats:["uint8","uint16","float32"]},parameters,run};return phrAlgorithmRegistry.has(id)?phrAlgorithmRegistry.replace(definition):phrAlgorithmRegistry.register(definition);};
for(const [id,name,fn] of [["PHR.DENOISE.ADAPTIVE-MEDIAN","Adaptive median",adaptiveMedianDenoise],["PHR.DENOISE.GUIDED","Guided filter",guidedDenoise],["PHR.DENOISE.WIENER","Local Wiener",wienerDenoise],["PHR.DENOISE.ANISOTROPIC","Anisotropic diffusion",anisotropicDiffusion],["PHR.DENOISE.TV","Total variation",totalVariationDenoise],["PHR.DENOISE.CHROMA","Chroma denoising",chromaDenoise]])bindAdvanced(id,name,"denoise","denoise","processing/denoiseAdvanced.js",({input,parameters})=>({data:fn(input.data,input.width,input.height,{...parameters,channels:parameters.channels??input.channels??1})}));
bindAdvanced("PHR.DIAG.NOISE.MODEL","Noise model estimate","diagnostics","noise","processing/denoiseAdvanced.js",({input,parameters})=>estimateNoiseModel(input.data,{channels:parameters.channels??input.channels??1}));
bindAdvanced("PHR.DECONV.WIENER","Wiener deconvolution","deconvolution","deblur","processing/deconvolution.js",({input,parameters})=>({data:wienerDeconvolution(input.data,input.width,input.height,{...parameters,channels:parameters.channels??input.channels??1})}));
bindAdvanced("PHR.DECONV.RICHARDSON-LUCY","Richardson-Lucy deconvolution","deconvolution","deblur","processing/deconvolution.js",({input,parameters})=>({data:richardsonLucy(input.data,input.width,input.height,{...parameters,channels:parameters.channels??input.channels??1})}));
bindAdvanced("PHR.SHARPEN.UNSHARP-MASK","Unsharp mask","sharpen","sharpen","processing/deconvolution.js",({input,parameters})=>({data:unsharpMask(input.data,input.width,input.height,{...parameters,channels:parameters.channels??input.channels??1})}));
bindAdvanced("PHR.SHARPEN.ARTIFACT-QA","Sharpening artifact screen","quality","sharpen-qa","processing/deconvolution.js",({input,parameters})=>detectSharpeningArtifacts(input.before,input.data,{channels:parameters.channels??input.channels??1,threshold:parameters.threshold??24}));
bindAdvanced("PHR.PSF.GAUSSIAN","Gaussian PSF","deconvolution","psf","processing/deconvolution.js",({parameters})=>({kernel:gaussianPsf(parameters.radius??2,parameters.sigma??1)}));
bindAdvanced("PHR.PSF.MOTION","Motion PSF","deconvolution","psf","processing/deconvolution.js",({parameters})=>({kernel:motionPsf(parameters.length??7,parameters.angle??0)}));
bindAdvanced("PHR.INPAINT.HARMONIC","Harmonic inpainting","inpainting","repair","processing/inpaintingAdvanced.js",({input,parameters})=>harmonicInpaint(input.image,input.mask,parameters));
bindAdvanced("PHR.INPAINT.TELEA-STYLE","Telea-style inpainting","inpainting","repair","processing/inpaintingAdvanced.js",({input,parameters})=>teleaInpaint(input.image,input.mask,parameters));
bindAdvanced("PHR.INPAINT.NS-STYLE","Navier-Stokes-inspired inpainting","inpainting","repair","processing/inpaintingAdvanced.js",({input,parameters})=>navierStokesInpaint(input.image,input.mask,parameters));
bindAdvanced("PHR.INPAINT.POISSON","Poisson blending","inpainting","blending","processing/inpaintingAdvanced.js",({input,parameters})=>poissonBlend(input.source,input.target,input.mask,parameters));

bindAdvanced("PHR.DENOISE.WAVELET-2D","2D Haar wavelet denoising","denoise","denoise","processing/denoiseAdvanced.js",({input,parameters})=>({data:wavelet2DDenoise(input.data,input.width,input.height,{...parameters,channels:parameters.channels??input.channels??1})}));

bindAdvanced("PHR.DOCUMENT.HOMOGRAPHY","Perspective homography","document","geometry","processing/documentRestoration.js",({parameters})=>({matrix:estimateHomography(parameters.sourcePoints,parameters.destinationPoints)}));
bindAdvanced("PHR.DOCUMENT.WARP","Perspective correction","document","geometry","processing/documentRestoration.js",({input,parameters})=>warpPerspective(input.image,parameters.matrix,parameters.output||{}));
bindAdvanced("PHR.DOCUMENT.SAUVOLA","Sauvola adaptive binarization","document","binarize","processing/documentRestoration.js",({input,parameters})=>sauvolaBinarize(input.image,parameters));
bindAdvanced("PHR.DOCUMENT.SKEW","Document skew estimate","document","deskew","processing/documentRestoration.js",({input,parameters})=>estimateDocumentSkew(input.image,parameters));
bindAdvanced("PHR.FILM.NEGATIVE-INVERT","Film negative inversion","film-scanner","negative","processing/filmScanner.js",({input,parameters})=>invertFilmNegative(input.image,parameters));
bindAdvanced("PHR.SCANNER.FLAT-FIELD","Flat-field correction","film-scanner","scanner","processing/filmScanner.js",({input,parameters})=>flatFieldCorrect(input.image,input.field,parameters));
bindAdvanced("PHR.SCANNER.SCANLINE","Scanline banding correction","film-scanner","scanner","processing/filmScanner.js",({input,parameters})=>correctScanlineBanding(input.image,parameters));
bindAdvanced("PHR.DIAG.GLARE","Glare candidate map","diagnostics","glare","processing/filmScanner.js",({input,parameters})=>detectGlare(input.image,parameters));
bindAdvanced("PHR.QA.PSNR","PSNR","quality","metric","quality/advancedQuality.js",({input})=>calculatePsnr(input.reference,input.result));
bindAdvanced("PHR.QA.SSIM","SSIM","quality","metric","quality/advancedQuality.js",({input,parameters})=>calculateSsim(input.reference,input.result,parameters));
bindAdvanced("PHR.QA.UNCERTAINTY","Candidate disagreement map","quality","uncertainty","quality/advancedQuality.js",({input})=>buildUncertaintyMap(input.source,input.candidates));
bindAdvanced("PHR.PLAN.ADAPTIVE","Explainable classical planner","orchestration","planning","core/adaptivePlanner.js",({input,parameters})=>planRestoration(input.diagnostics,parameters));
bindAdvanced("PHR.MULTI.ALIGN-TRANSLATION","Translation registration","multi-image","registration","processing/multiImageRestoration.js",({input,parameters})=>estimateTranslation(input.reference,input.moving,parameters));
bindAdvanced("PHR.MULTI.TRANSLATE","Translation warp","multi-image","registration","processing/multiImageRestoration.js",({input,parameters})=>translateImage(input.image,parameters.dx,parameters.dy));
bindAdvanced("PHR.MULTI.MEDIAN-FUSION","Median exposure fusion","multi-image","fusion","processing/multiImageRestoration.js",({input})=>medianExposureFusion(input.images));

bindAdvanced("PHR.SPECTRAL.REGISTER","Spectral channel registration","spectral","registration","processing/spectralAnalysis.js",({input,parameters})=>registerSpectralChannels(input.reference,input.moving,parameters));
bindAdvanced("PHR.SPECTRAL.FALSE-COLOUR","Measured-channel false colour","spectral","composite","processing/spectralAnalysis.js",({input,parameters})=>createFalseColorComposite(input.channels,parameters));
bindAdvanced("PHR.SPECTRAL.RAKING-LIGHT","Raking-light surface indicator","spectral","surface-analysis","processing/spectralAnalysis.js",({input,parameters})=>analyzeRakingLight(input.image,parameters));
bindAdvanced("PHR.PROVENANCE.VALIDATE-GRAPH","Provenance graph validation","forensics","provenance","forensics/provenance.js",({input})=>validateProvenanceGraph(input.nodes));
bindAdvanced("PHR.FORENSIC.INDICATORS","Forensic technical indicators","forensics","analysis","forensics/provenance.js",({input})=>forensicIndicators(input));
bindAdvanced("PHR.AI.ELIGIBILITY","AI consent and eligibility gate","ai","policy","ai/hybridPolicy.js",({input})=>evaluateAiEligibility(input));
bindAdvanced("PHR.AI.PROVENANCE","AI output provenance","ai","provenance","ai/hybridPolicy.js",({input})=>createAiProvenance(input));
bindAdvanced("PHR.TIMELINE.BUILD","Engine event timeline","runtime","timeline","core/eventTimeline.js",({input})=>buildEventTimeline(input.events));
bindAdvanced("PHR.TIMELINE.REPLAY","Engine event replay","runtime","timeline","core/eventTimeline.js",({input})=>replayEventState(input.events));
bindAdvanced("PHR.RESOURCE.BUDGET","Processing resource budget","runtime","resources","core/resourceBudget.js",({input,parameters})=>estimateProcessingBudget({...input,...parameters}));
bindAdvanced("PHR.IMPORT.LIMITS","Image import limits","import","validation","core/resourceBudget.js",({input,parameters})=>validateImageImport({...input,...parameters}));

bindAdvanced("PHR.NOISE.POISSON-GAUSSIAN-ESTIMATE","Poisson-Gaussian noise estimate","noise","model","processing/noiseModels.js",({input,parameters})=>estimatePoissonGaussianNoise(input.data,parameters));
bindAdvanced("PHR.NOISE.ANSCOMBE","Anscombe variance stabilization","noise","transform","processing/noiseModels.js",({input,parameters})=>anscombeTransform(input.data,parameters));
bindAdvanced("PHR.NOISE.INVERSE-ANSCOMBE","Inverse Anscombe transform","noise","transform","processing/noiseModels.js",({input,parameters})=>inverseAnscombe(input.data,parameters));
bindAdvanced("PHR.NOISE.SPECKLE","Speckle denoising","noise","denoise","processing/noiseModels.js",({input,parameters})=>speckleDenoise(input.data,input.width,input.height,parameters));
bindAdvanced("PHR.NOISE.FILM-GRAIN","Film grain denoising","noise","denoise","processing/noiseModels.js",({input,parameters})=>filmGrainDenoise(input.data,input.width,input.height,parameters));
bindAdvanced("PHR.NOISE.COLLABORATIVE-PATCH","Collaborative patch denoising","noise","denoise","processing/noiseModels.js",({input,parameters})=>collaborativePatchDenoise(input.data,input.width,input.height,parameters));
bindAdvanced("PHR.INPAINT.EXEMPLAR-PATCH","Exemplar patch inpainting","inpainting","repair","processing/textureInpainting.js",({input,parameters})=>exemplarPatchInpaint(input.image,input.mask,parameters));

// Unified preview-only adapters for PHR 2.0-07..11. A technical pass never implies visual-quality approval.
for(const operation of listClassicalStageOperations())bindAdvanced("PHR.STAGE."+operation.id.toUpperCase().replace(/[^A-Z0-9]+/g,"-"),operation.id,"classical-stage",operation.stage,"processing/classicalStageRunner.js",({input,parameters})=>runClassicalStage(input.image,{operation:operation.id,parameters,protectedMask:input.protectedMask||null}));

bindAdvanced("PHR.COLOR.MAX-RGB","Max-RGB white balance","tone-color","white-balance","processing/phr07to11Extensions.js",({input,parameters})=>maxRgbWhiteBalance(input.image,parameters));
bindAdvanced("PHR.COLOR.SHADES-OF-GRAY","Shades-of-gray white balance","tone-color","white-balance","processing/phr07to11Extensions.js",({input,parameters})=>shadesOfGrayWhiteBalance(input.image,parameters));
bindAdvanced("PHR.TONE.ILLUMINATION-FLATTEN","Local illumination flattening","tone-color","illumination","processing/phr07to11Extensions.js",({input,parameters})=>flattenIllumination(input.image,parameters));
bindAdvanced("PHR.OPTICS.CHROMATIC-ABERRATION","Chromatic aberration channel correction","optics","lens-correction","processing/phr07to11Extensions.js",({input,parameters})=>chromaticAberrationCorrect(input.image,parameters));
bindAdvanced("PHR.OPTICS.RADIAL-LENS","Radial lens distortion correction","optics","lens-correction","processing/phr07to11Extensions.js",({input,parameters})=>radialLensCorrection(input.image,parameters));
bindAdvanced("PHR.DAMAGE.CONNECTED-COMPONENTS","Damage connected components","damage","segmentation","processing/phr07to11Extensions.js",({input,parameters})=>connectedComponents(input.mask,input.width,input.height,parameters));
bindAdvanced("PHR.DAMAGE.DISTANCE-TRANSFORM","Damage distance transform","damage","mask-analysis","processing/phr07to11Extensions.js",({input})=>euclideanDistanceTransform(input.mask,input.width,input.height));
bindAdvanced("PHR.DOCUMENT.NIBLACK","Niblack document binarization","document","binarize","processing/phr07to11Extensions.js",({input,parameters})=>niblackBinarize(input.image,parameters));
bindAdvanced("PHR.DOCUMENT.WOLF","Wolf document binarization","document","binarize","processing/phr07to11Extensions.js",({input,parameters})=>wolfBinarize(input.image,parameters));
bindAdvanced("PHR.DOCUMENT.BLEED-THROUGH","Duplex bleed-through suppression","document","cleanup","processing/phr07to11Extensions.js",({input,parameters})=>suppressBleedThrough(input.front,input.back,parameters));
\nbindAdvanced("PHR.DOCUMENT.NIBLACK","Niblack adaptive binarization","document","binarize","processing/documentRestoration.js",({input,parameters})=>niblackBinarize(input.image,parameters));\nbindAdvanced("PHR.DOCUMENT.WOLF","Wolf adaptive binarization","document","binarize","processing/documentRestoration.js",({input,parameters})=>wolfBinarize(input.image,parameters));\nbindAdvanced("PHR.DOCUMENT.BACKGROUND-FLATTEN","Document background flattening","document","background","processing/documentRestoration.js",({input,parameters})=>flattenDocumentBackground(input.image,parameters));\n\nbindAdvanced("PHR.COLOR.MAX-RGB-WB","Max-RGB white balance","color","white-balance","processing/toneColor.js",({input,parameters})=>maxRgbWhiteBalance(input.image,parameters));\nbindAdvanced("PHR.COLOR.SHADES-OF-GRAY-WB","Shades-of-gray white balance","color","white-balance","processing/toneColor.js",({input,parameters})=>shadesOfGrayWhiteBalance(input.image,parameters));\n
bindAdvanced("PHR.OPTICS.VIGNETTE","Vignette correction","optics","correction","processing/deconvolution.js",({input,parameters})=>vignetteCorrect(input.image,parameters));
bindAdvanced("PHR.OPTICS.LENS-DISTORTION","Radial/tangential lens correction","optics","correction","processing/deconvolution.js",({input,parameters})=>radialDistortionCorrect(input.image,parameters));
bindAdvanced("PHR.OPTICS.CHROMATIC-ABERRATION","Chromatic aberration correction","optics","correction","processing/deconvolution.js",({input,parameters})=>chromaticAberrationCorrect(input.image,parameters));
bindAdvanced("PHR.OPTICS.ROLLING-SHUTTER","Rolling shutter correction","optics","correction","processing/deconvolution.js",({input,parameters})=>rollingShutterCorrect(input.image,parameters));

bindAdvanced("PHR.MASK.DILATE","Mask dilation","mask","morphology","processing/phr07to11Extensions.js",({input,parameters})=>dilateMask(input.mask,input.width,input.height,parameters));
bindAdvanced("PHR.MASK.ERODE","Mask erosion","mask","morphology","processing/phr07to11Extensions.js",({input,parameters})=>erodeMask(input.mask,input.width,input.height,parameters));
bindAdvanced("PHR.MASK.OPEN","Mask opening","mask","morphology","processing/phr07to11Extensions.js",({input,parameters})=>openMask(input.mask,input.width,input.height,parameters));
bindAdvanced("PHR.MASK.CLOSE","Mask closing","mask","morphology","processing/phr07to11Extensions.js",({input,parameters})=>closeMask(input.mask,input.width,input.height,parameters));
bindAdvanced("PHR.DAMAGE.DIRECTIONAL-LINE","Directional linear defect candidates","damage","detection","processing/phr07to11Extensions.js",({input,parameters})=>detectDirectionalLinearDefects(input.image,parameters));
\nbindAdvanced("PHR.MASK.DISTANCE-TRANSFORM","Chamfer distance transform","mask","distance","processing/maskOps.js",({input,parameters})=>distanceTransform(input.mask,parameters));\nbindAdvanced("PHR.MASK.UNCERTAINTY-BAND","Damage uncertainty band","mask","uncertainty","processing/maskOps.js",({input,parameters})=>uncertaintyBand(input.mask,parameters));\n\nbindAdvanced("PHR.INPAINT.EDGE-GUIDED","Edge-guided inpainting","inpainting","repair","processing/inpaintingAdvanced.js",({input,parameters})=>edgeGuidedInpaint(input.image,input.mask,parameters));\n