import { prepareImage } from "./portraitImageEngine.js";
import { buildAdvancedDepthMap } from "./portraitDepthEngine.js";
import { buildPortraitSkinMask, smoothPortraitSkin } from "./portraitSkinSmoothing.js";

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
  let effectiveDepthSettings=depthSettings;
  if(depthSettings?.manualProtectionMask){
    const manual=depthSettings.manualProtectionMask,automatic=depthSettings.featureProtectionMap;
    let hasManual=false;for(let i=0;i<manual.length;i++)if(manual[i]>0){hasManual=true;break;}
    if(hasManual){
      const combined=new Uint8Array(manual.length),autoEnabled=Number(depthSettings.detailProtection)>0;
      for(let i=0;i<combined.length;i++)combined[i]=Math.max(manual[i],autoEnabled?(automatic?.[i]||0):0);
      effectiveDepthSettings={...depthSettings,featureProtectionMap:combined,detailProtection:100};
    }
  }
  const depthMap = buildAdvancedDepthMap(prepared, effectiveDepthSettings);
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
    const featureMap = depthSettings.featureProtectionMap ? new Uint8Array(depthSettings.featureProtectionMap) : null;
    const manualMask = depthSettings.manualProtectionMask ? new Uint8Array(depthSettings.manualProtectionMask) : null;
    const payload = {
      requestId,
      image: { width: image.width, height: image.height, data: imageData },
      imageSettings: {
        brightness:imageSettings.brightness, contrast:imageSettings.contrast,
        gamma:imageSettings.gamma, localContrast:imageSettings.localContrast,
        noiseReduction:imageSettings.noiseReduction,
        toneShadows:imageSettings.toneShadows, toneMidtones:imageSettings.toneMidtones,
        toneHighlights:imageSettings.toneHighlights, skinSmoothing:imageSettings.skinSmoothing
      },
      depthSettings: { ...depthSettings, backgroundMask: mask, featureProtectionMap: featureMap, manualProtectionMask: manualMask }
    };
    const transfer = [imageData.buffer];
    if (mask) transfer.push(mask.buffer);
    if (featureMap) transfer.push(featureMap.buffer);
    if (manualMask) transfer.push(manualMask.buffer);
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
