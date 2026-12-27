import {requireExternalAiConsent,createAiDisclosure} from "./consent.js";
import {getAiProfile} from "./restorationProfiles.js";
import {RestorationBackendClient} from "./providerClient.js";
/** Opt-in orchestration. Classic processing remains independent and available offline. */
export class AiRestorationOrchestrator{
 constructor({client=new RestorationBackendClient()}={}){this.client=client;}
 async restoreAll({imageBlob,profileIds=["A","B","C"],externalAiConsent=false,signal}={}){
  const consent=requireExternalAiConsent(externalAiConsent);
  const results=[];
  for(const id of profileIds){
   if(signal?.aborted)throw new DOMException("AI-feldolgozás megszakítva","AbortError");
   const profile=getAiProfile(id);
   const response=await this.client.restore({imageBlob,profile,consent,signal});
   const item=response.variants.find(v=>v.id===id);
   if(!item||!item.image)throw new Error("Az AI-backend nem adott vissza "+id+" változatot.");
   results.push({...item,disclosure:createAiDisclosure({provider:response.provider||"configured backend",retention:response.retention||"unknown"})});
  }
  return Object.freeze({engine:"external-ai",variants:results,consentScope:consent.scope});
 }
}
