/** Verziózott, explicit QAE profilregiszter. Nem tartalmaz pontozó algoritmust. */
const isRecord=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const nonEmpty=value=>typeof value==="string"&&value.trim().length>0;
function cloneAndFreeze(value){
 if(Array.isArray(value))return Object.freeze(value.map(cloneAndFreeze));
 if(isRecord(value)){
  const out={};
  for(const [key,item] of Object.entries(value)){
   if(typeof item==="function"||typeof item==="undefined")throw new TypeError("A profil csak JSON-kompatibilis adatokat tartalmazhat.");
   out[key]=cloneAndFreeze(item);
  }
  return Object.freeze(out);
 }
 if(typeof value==="number"&&!Number.isFinite(value))throw new TypeError("A profil nem tartalmazhat nem véges számot.");
 if(["function","undefined","symbol","bigint"].includes(typeof value))throw new TypeError("A profil csak JSON-kompatibilis adatokat tartalmazhat.");
 return value;
}
export function validateAssessmentProfile(profile){
 const errors=[];
 if(!isRecord(profile))return {valid:false,errors:["A profilnak objektumnak kell lennie."]};
 if(!nonEmpty(profile.id))errors.push("A profilazonosító kötelező.");
 if(!Number.isSafeInteger(profile.version)||profile.version<1)errors.push("A profilverzió pozitív egész szám legyen.");
 if(!nonEmpty(profile.domain))errors.push("A profil domain kötelező.");
 if(!nonEmpty(profile.label))errors.push("A profil megnevezése kötelező.");
 if(profile.description!==undefined&&!nonEmpty(profile.description))errors.push("A profil leírása nem lehet üres.");
 for(const key of ["requiredInputs","supportedChecks"]){
  if(profile[key]!==undefined&&(!Array.isArray(profile[key])||profile[key].some(item=>!nonEmpty(item))))
   errors.push(`A ${key} szöveges azonosítók tömbje legyen.`);
 }
 if(profile.parameters!==undefined&&!isRecord(profile.parameters))errors.push("A parameters objektum legyen.");
 if(profile.calibration!==undefined){
  if(!isRecord(profile.calibration)||profile.calibration.status!=="uncalibrated")
   errors.push("A pontozás nélküli S1 profil kalibrációs státusza kizárólag uncalibrated lehet.");
 }
 if(profile.scoreEnabled!==undefined&&profile.scoreEnabled!==false)
  errors.push("Az S1 profilregiszter nem engedélyezhet pontszámítást.");
 return {valid:errors.length===0,errors};
}
export function createAssessmentProfileRegistry(){
 const profiles=new Map();
 function key(id,version){return `${id}@${version}`;}
 return Object.freeze({
  register(profile){
   const validation=validateAssessmentProfile(profile);
   if(!validation.valid)throw new TypeError(`Érvénytelen QAE profil: ${validation.errors.join(" ")}`);
   const profileKey=key(profile.id.trim(),profile.version);
   if(profiles.has(profileKey))throw new Error(`A QAE profilverzió már regisztrálva van: ${profileKey}`);
   const stored=cloneAndFreeze({
    id:profile.id.trim(),version:profile.version,domain:profile.domain.trim(),label:profile.label.trim(),
    ...(profile.description!==undefined?{description:profile.description.trim()}:{}),
    requiredInputs:profile.requiredInputs||[],supportedChecks:profile.supportedChecks||[],
    parameters:profile.parameters||{},calibration:{status:"uncalibrated"},scoreEnabled:false
   });
   profiles.set(profileKey,stored);
   return stored;
  },
  get(id,version){
   if(version!==undefined)return profiles.get(key(id,version))||null;
   const matches=[...profiles.values()].filter(item=>item.id===id).sort((a,b)=>b.version-a.version);
   return matches[0]||null;
  },
  list({domain}={}){
   return [...profiles.values()].filter(item=>domain===undefined||item.domain===domain)
    .sort((a,b)=>a.id.localeCompare(b.id)||a.version-b.version);
  },
  has(id,version){return profiles.has(key(id,version));},
  get size(){return profiles.size;}
 });
}
