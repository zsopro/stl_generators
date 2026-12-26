/** QAE publikus, verziózott API-felülete. Pontozást és modellmódosítást nem végez. */
import { createAssessmentProfileRegistry } from "../core/assessmentProfileRegistry.js";
import { runAssessment } from "../core/assessmentOrchestrator.js";
import { assertAssessmentResult } from "./assessmentContracts.js";

export const QAE_API_VERSION="1.0.0";
export function createQualityAssessmentApi({profileRegistry=createAssessmentProfileRegistry()}={}){
 if(!profileRegistry||typeof profileRegistry.register!=="function"||typeof profileRegistry.get!=="function"||typeof profileRegistry.list!=="function")
  throw new TypeError("Kompatibilis QAE profilregiszter szükséges.");
 return Object.freeze({
  version:QAE_API_VERSION,
  registerProfile(profile){return profileRegistry.register(profile);},
  getProfile(id,version){return profileRegistry.get(id,version);},
  listProfiles(options){return profileRegistry.list(options);},
  async assess(request){
   const result=await runAssessment(request,{profileRegistry});
   return assertAssessmentResult(result);
  }
 });
}
