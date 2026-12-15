import { prepareImage, buildDepthMap } from "./portraitImageEngine.js";

self.onmessage = event => {
  const { requestId, image, imageSettings, depthSettings } = event.data || {};
  try {
    const prepared = prepareImage(image, imageSettings);
    const depthMap = buildDepthMap(prepared, depthSettings);
    const transfer = [prepared.data.buffer, depthMap.depth.buffer, depthMap.imageData.data.buffer];
    self.postMessage({ requestId, result: { prepared, depthMap } }, transfer);
  } catch (error) {
    self.postMessage({ requestId, error: { name: error?.name || "Error", message: error?.message || String(error) } });
  }
};
