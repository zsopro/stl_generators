import { prepareImage } from "./portraitImageEngine.js";
import { buildAdvancedDepthMap } from "./portraitDepthEngine.js";

self.onmessage = event => {
  const { requestId, image, imageSettings, depthSettings } = event.data || {};
  try {
    const prepared = prepareImage(image, imageSettings);
    const depthMap = buildAdvancedDepthMap(prepared, depthSettings);
    const transfer = [prepared.data.buffer, depthMap.depth.buffer, depthMap.imageData.data.buffer];
    self.postMessage({ requestId, result: { prepared, depthMap } }, transfer);
  } catch (error) {
    self.postMessage({ requestId, error: { name: error?.name || "Error", message: error?.message || String(error) } });
  }
};
