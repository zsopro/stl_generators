/** File-ID: PHR-ACCESS-001 | PHR-11 */
import {ENTITLEMENTS,PhrError} from "./contracts.js";
export function authorize(capability,context={}){const grants=new Set(context.entitlements||[ENTITLEMENTS.AUTO]);if(!Object.values(ENTITLEMENTS).includes(capability))throw new PhrError("UNKNOWN_CAPABILITY","Ismeretlen képjavító jogosultság.");if(!grants.has(capability))throw new PhrError("ENTITLEMENT_REQUIRED","Ehhez a funkcióhoz külön jogosultság szükséges.",{capability});if(capability===ENTITLEMENTS.AI&&!context.aiConsent)throw new PhrError("AI_CONSENT_REQUIRED","AI-feldolgozás csak külön, kifejezett engedéllyel indulhat.");return true;}
export function createAccessContext({entitlements=[ENTITLEMENTS.AUTO],aiConsent=false}={}){return Object.freeze({entitlements:[...entitlements],aiConsent});}
