/**
 * Modellfájlhoz együtt kiválasztott kísérőfájlok (MTL, textúra, glTF .bin) kezelése.
 * Csak a felhasználó által átadott fájlokból dolgozik; hálózati címet soha nem tölt le.
 */
import { MESH_FORMAT_INFO } from "./conversion/formatRegistry.js";

const IMAGE_TYPES=Object.freeze({png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",bmp:"image/bmp",gif:"image/gif"});
const COMPANION_EXTENSIONS=new Set(["mtl","bin",...Object.keys(IMAGE_TYPES)]);
const extensionOf=name=>{const text=String(name||"").toLowerCase();return text.includes(".")?text.split(".").pop():"";};
export const imageMimeType=name=>IMAGE_TYPES[extensionOf(name)]||null;

/** Egy fájllistát modellre és kísérőkre bont. Több modell esetén hibát ad. */
export function partitionModelFiles(files) {
  const models=[],companions=[],ignored=[];
  for(const file of files||[]){
    const extension=extensionOf(file.name);
    if(COMPANION_EXTENSIONS.has(extension))companions.push(file);
    else if(MESH_FORMAT_INFO[extension]?.readStatus==="available")models.push(file);
    else ignored.push(file);
  }
  if(models.length>1)throw new Error("Egyszerre egy modellfájl tölthető be. Kiválasztva: "+models.map(file=>file.name).join(", "));
  // Kiterjesztés nélküli vagy ismeretlen fájlnál az importáló ad pontos hibaüzenetet.
  const model=models[0]||(ignored.length===1&&!companions.length?ignored.shift():null);
  if(!model&&(companions.length||ignored.length))throw new Error("A kiválasztott fájlok között nincs támogatott 3D modell (STL, 3MF, OBJ, PLY, glTF, GLB).");
  return {model,companions,ignored};
}

const normalizePath=value=>{
  let text=String(value||"").split(/[?#]/)[0];
  try{text=decodeURIComponent(text);}catch{/* a nem kódolt % jel megengedett */}
  return text.replace(/\\/g,"/").replace(/^(?:\.\/)+/,"").toLowerCase();
};
/** Hivatkozás → átadott fájl; teljes útvonal-végződés előnyt élvez a puszta fájlnévvel szemben. */
export function createCompanionResolver(files=[]) {
  const entries=[...files].map(file=>({file,path:normalizePath(file.webkitRelativePath||file.name)}));
  return uri=>{
    if(!uri||/^(?:data|blob|https?):|^\/\//i.test(uri))return null;
    const wanted=normalizePath(uri),base=wanted.split("/").pop();
    const exact=entries.find(({path})=>path===wanted||path.endsWith("/"+wanted));
    if(exact)return exact.file;
    const sameName=entries.filter(({path})=>path.split("/").pop()===base);
    return sameName.length===1?sameName[0].file:null;
  };
}
