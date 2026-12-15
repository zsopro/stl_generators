import { prepareImage } from "./portraitImageEngine.js";
import { buildAdvancedDepthMap } from "./portraitDepthEngine.js";

let activeWorker = null;
let activeReject = null;
let requestSequence = 0;

export function cancelPortraitProcessing() {
  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
  }
  if (activeReject) {
    const reject = activeReject;
    activeReject = null;
    const error = new Error("A portrékép feldolgozása megszakadt.");
    error.name = "AbortError";
    reject(error);
  }
}

function runMainThread(image, imageSettings, depthSettings, requestId) {
  const started = globalThis.performance?.now?.() ?? Date.now();
  const prepared = prepareImage(image, imageSettings);
  const depthMap = buildAdvancedDepthMap(prepared, depthSettings);
  return Promise.resolve({
    result: { prepared, depthMap },
    durationMs: (globalThis.performance?.now?.() ?? Date.now()) - started,
    workerUsed: false,
    requestId
  });
}

export function runPortraitImagePipeline(image, imageSettings = {}, depthSettings = {}, { useWorker = true } = {}) {
  cancelPortraitProcessing();
  const requestId = ++requestSequence;
  if (!useWorker || typeof Worker === "undefined") return runMainThread(image, imageSettings, depthSettings, requestId);

  let worker;
  try {
    worker = new Worker(new URL("./portraitImageWorker.js", import.meta.url), { type: "module" });
  } catch {
    return runMainThread(image, imageSettings, depthSettings, requestId);
  }

  return new Promise((resolve, reject) => {
    activeWorker = worker;
    activeReject = reject;
    const started = globalThis.performance?.now?.() ?? Date.now();
    const imageData = new Uint8ClampedArray(image.data);
    const mask = depthSettings.backgroundMask ? new Uint8Array(depthSettings.backgroundMask) : null;
    const payload = {
      requestId,
      image: { width: image.width, height: image.height, data: imageData },
      imageSettings: {
        brightness:imageSettings.brightness, contrast:imageSettings.contrast,
        gamma:imageSettings.gamma, localContrast:imageSettings.localContrast,
        noiseReduction:imageSettings.noiseReduction,
        toneShadows:imageSettings.toneShadows, toneMidtones:imageSettings.toneMidtones,
        toneHighlights:imageSettings.toneHighlights
      },
      depthSettings: { ...depthSettings, backgroundMask: mask }
    };
    const transfer = [imageData.buffer];
    if (mask) transfer.push(mask.buffer);
    const finish = () => {
      if (activeWorker === worker) activeWorker = null;
      if (activeReject === reject) activeReject = null;
      worker.terminate();
    };
    worker.onmessage = event => {
      if (event.data?.requestId !== requestId) return;
      finish();
      if (event.data.error) {
        const error = new Error(event.data.error.message);
        error.name = event.data.error.name || "Error";
        reject(error);
        return;
      }
      resolve({
        result: event.data.result,
        durationMs: (globalThis.performance?.now?.() ?? Date.now()) - started,
        workerUsed: true,
        requestId
      });
    };
    worker.onerror = () => {
      finish();
      runMainThread(image, imageSettings, depthSettings, requestId).then(resolve, reject);
    };
    try {
      worker.postMessage(payload, transfer);
    } catch {
      finish();
      runMainThread(image, imageSettings, depthSettings, requestId).then(resolve, reject);
    }
  });
}
