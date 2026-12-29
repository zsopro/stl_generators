import { prepareImage } from "./portraitImageEngine.js";
import { buildAdvancedDepthMap } from "./portraitDepthEngine.js";
import { buildPortraitSkinMask, smoothPortraitSkin } from "./portraitSkinSmoothing.js";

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
    const transfer = [prepared.data.buffer, depthMap.depth.buffer, depthMap.imageData.data.buffer];
    self.postMessage({ requestId, result: { prepared, depthMap } }, transfer);
  } catch (error) {
    self.postMessage({ requestId, error: { name: error?.name || "Error", message: error?.message || String(error) } });
  }
};
