/** PHR-25 restrained palette utilities; colors are estimates, never recovered facts. */
export const DEFAULT_PALETTE=Object.freeze({skin:[196,145,120],hair:[76,54,43],clothing:[92,112,132],background:[112,105,98]});
export function validatePalette(palette){for(const [key,rgb] of Object.entries(palette||{})){if(!Array.isArray(rgb)||rgb.length!==3||rgb.some(v=>!Number.isFinite(v)||v<0||v>255))throw new RangeError("Invalid RGB palette entry: "+key);}return true;}
