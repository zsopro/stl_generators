import { mountPlatformHeader } from "./PlatformHeader.js";
import { getPlatformHeaderConfig } from "./headerConfigs.js";

export function initializePlatformHeader(pageId) {
  return mountPlatformHeader(getPlatformHeaderConfig(pageId));
}
