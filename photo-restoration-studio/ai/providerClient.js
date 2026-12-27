/** Browser-side client talks only to our own backend; provider secrets never enter the browser. */
export class RestorationBackendClient{
 constructor({endpoint="/api/photo-restoration/ai",fetchImpl=globalThis.fetch}={}){this.endpoint=endpoint;this.fetchImpl=fetchImpl;}
 async restore({imageBlob,profile,consent,signal}={}){
  if(consent?.granted!==true||consent.scope!=="single-restoration-run")throw new Error("Érvényes, erre a feldolgozásra szóló AI-engedély szükséges.");
  if(!(imageBlob instanceof Blob))throw new TypeError("A restauráláshoz képfájl szükséges.");
  if(!profile?.id||!["A","B","C"].includes(profile.id))throw new TypeError("Érvényes A/B/C profil szükséges.");
  if(typeof this.fetchImpl!=="function")throw new Error("A böngésző nem támogatja a backend-kapcsolatot.");
  const form=new FormData();form.append("image",imageBlob,"source-image.png");form.append("profile",profile.id);
  const response=await this.fetchImpl(this.endpoint,{method:"POST",body:form,credentials:"same-origin",headers:{"Accept":"application/json"},signal});
  if(!response.ok)throw new Error(response.status===404?"Az AI-backend még nincs telepítve vagy konfigurálva.":"Az AI-backend hibát jelzett ("+response.status+").");
  const payload=await response.json();
  if(payload?.schemaVersion!==1||!Array.isArray(payload.variants))throw new Error("Az AI-backend válasza nem felel meg a PHR AI válaszszerződésnek.");
  return payload;
 }
}
