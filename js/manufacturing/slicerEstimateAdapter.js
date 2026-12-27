/** M09.4 – Import/normalization boundary for external slicer-reported estimates. */
const HASH=/^[a-f0-9]{64}$/i;
function positive(value,label,{allowZero=false}={}){
 const number=Number(value);
 if(!Number.isFinite(number)||(allowZero?number<0:number<=0))throw new RangeError("A szeletelői becslés "+label+" mezője csak "+(allowZero?"nemnegatív":"pozitív")+", véges szám lehet.");
 return number;
}
export function normalizeSlicerEstimate(input,{expectedSourceHash}={}){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("A szeletelői becslés objektum formátumú legyen.");
 if(input.schemaVersion!==1)throw new TypeError("Nem támogatott slicer estimate schemaVersion; az 1-es verzió szükséges.");
 const source=String(input.source||"").trim();
 if(!source)throw new TypeError("A szeletelő neve/verziója kötelező.");
 const sourceHash=String(input.sourceHash||"").toLowerCase();
 if(!HASH.test(sourceHash))throw new TypeError("A slicer estimate sourceHash mezője 64 karakteres SHA-256 legyen.");
 if(expectedSourceHash&&sourceHash!==String(expectedSourceHash).toLowerCase())throw new Error("A slicer becslés más forrásmodellhez tartozik; a forrás SHA-256 hash nem egyezik.");
 const timeSeconds=positive(input.timeSeconds,"timeSeconds");
 const filamentMassG=input.filamentMassG==null?null:positive(input.filamentMassG,"filamentMassG",{allowZero:true});
 const filamentLengthMm=input.filamentLengthMm==null?null:positive(input.filamentLengthMm,"filamentLengthMm",{allowZero:true});
 const materialVolumeMm3=input.materialVolumeMm3==null?null:positive(input.materialVolumeMm3,"materialVolumeMm3",{allowZero:true});
 const layerCount=input.layerCount==null?null:Number(input.layerCount);
 if(layerCount!=null&&(!Number.isInteger(layerCount)||layerCount<=0))throw new RangeError("A szeletelői layerCount pozitív egész legyen.");
 return Object.freeze({schemaVersion:1,source,sourceHash,timeSeconds,filamentMassG,filamentLengthMm,materialVolumeMm3,layerCount,
  generatedAt:input.generatedAt==null?null:String(input.generatedAt),profileName:input.profileName==null?null:String(input.profileName)});
}
export function parseSlicerEstimateJSON(source,options={}){
 let input;try{input=typeof source==="string"?JSON.parse(source):source;}catch(error){throw new Error("A szeletelői JSON nem olvasható: "+error.message);}
 return normalizeSlicerEstimate(input,options);
}
