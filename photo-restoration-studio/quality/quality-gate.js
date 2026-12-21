/** File-ID: PHR-GATE-001 | PHR-05 */
import {verifyPreservation} from "./preservation.js";
export function evaluateQuality(source,result){const preservation=verifyPreservation(source,result);const accepted=preservation.passed;return Object.freeze({accepted,preservation,score:accepted?Math.max(0,100-preservation.mse/650):0,reasons:accepted?[]:["canvas-mismatch"],limitations:["A jelenlegi gate geometriai invariánst és pixelváltozást mér; nem állít szemantikai azonosságot."]});}
