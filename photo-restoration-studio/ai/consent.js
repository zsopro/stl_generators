/** Explicit, per-run consent gate for external AI image processing. */
export function requireExternalAiConsent(consent){
 if(consent!==true)throw new Error("Külső AI-feldolgozás csak külön, kifejezett engedéllyel indítható.");
 return Object.freeze({granted:true,scope:"single-restoration-run",grantedAt:new Date().toISOString()});
}
export function createAiDisclosure({provider="configured AI provider",retention="provider-defined"}={}){
 return Object.freeze({externalProcessing:true,provider,retention,notice:"A fénykép külső AI-szolgáltatóhoz kerülhet feldolgozásra. A szolgáltató adatmegőrzési feltételeit feldolgozás előtt ellenőrizni kell."});
}
