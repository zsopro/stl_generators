import { prepareImage } from "./portraitImageEngine.js";
import { buildAdvancedDepthMap } from "./portraitDepthEngine.js";

self.onmessage = event => {
  const { requestId, image, imageSettings, depthSettings } = event.data || {};
  try {
    let prepared = prepareImage(image, imageSettings);
    if (Number(imageSettings?.skinSmoothing) > 0) {
      const skinMask = buildPortraitSkinMask(prepared);
      const smoothed = smoothPortraitSkin(prepared, {
        skinMask, strength: imageSettings.skinSmoothing,
        featureProtectionMap: depthSettings?.featureProtectionMap,
        manualProtectionMask: depthSettings?.manualProtectionMask
      });
      prepared = { width: prepared.width, height: prepared.height, data: smoothed.data };
    }
    const depthMap = buildAdvancedDepthMap(prepared, depthSettings);
    const transfer = [prepared.data.buffer, depthMap.depth.buffer, depthMap.imageData.data.buffer];
    self.postMessage({ requestId, result: { prepared, depthMap } }, transfer);
  } catch (error) {
    self.postMessage({ requestId, error: { name: error?.name || "Error", message: error?.message || String(error) } });
  }
};
