/** QAE publikus, verziózott API-felülete. Kalibrált pontozás kizárólag tanúsítványos profil mellett fut. */
import { createAssessmentProfileRegistry } from "../core/assessmentProfileRegistry.js";
import { runAssessment } from "../core/assessmentOrchestrator.js";
import { assertAssessmentResult } from "./assessmentContracts.js";

export const QAE_API_VERSION="1.1.0";
export function createQualityAssessmentApi({profileRegistry=createAssessmentProfileRegistry(),adapterRegistry=null,monitor=null}={}){
 if(!profileRegistry||typeof profileRegistry.register!=="function"||typeof profileRegistry.get!=="function"||typeof profileRegistry.list!=="function")
  throw new TypeError("Kompatibilis QAE profilregiszter szükséges.");
 if(adapterRegistry!==null&&typeof adapterRegistry.run!=="function")
  throw new TypeError("Kompatibilis QAE adapter-regiszter szükséges.");
 if(monitor!==null&&typeof monitor.record!=="function")
  throw new TypeError("Kompatibilis QAE monitor szükséges.");
 return Object.freeze({
  version:QAE_API_VERSION,
  registerProfile(profile){return profileRegistry.register(profile);},
  getProfile(id,version){return profileRegistry.get(id,version);},
  listProfiles(options){return profileRegistry.list(options);},
  async assess(request,options={}){
   const result=await runAssessment(request,{profileRegistry,adapterRegistry,monitor:options.monitor??monitor});
   return assertAssessmentResult(result);
  }
 });
}
