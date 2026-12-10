/**
 * Kompatibilitási adapter a korábbi vektoros rasztermodulhoz.
 * Az új, közös feldolgozó logika a js/image/imagePipeline.js fájlban él.
 */
export {fileToDataUrl,processImage,processRasterImage,normalizeImageOptions,rotatedImageDimensions,fitImageToBounds} from "../image/imagePipeline.js";
