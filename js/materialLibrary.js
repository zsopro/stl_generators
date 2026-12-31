/** Wavefront MTL olvasó. Független az OBJ geometriától, ezért más modul is használhatja. */
const MAP_FIELDS=Object.freeze({map_kd:"map",map_ks:"specularMap",map_ka:"ambientMap",map_d:"alphaMap",map_ke:"emissiveMap",map_bump:"bumpMap",bump:"bumpMap",norm:"normalMap",map_kn:"normalMap",map_pr:"roughnessMap",map_pm:"metalnessMap"});
// Kapcsoló → argumentumszám; az -o/-s/-t legfeljebb három számot fogad.
const MAP_OPTIONS=Object.freeze({"-blendu":1,"-blendv":1,"-boost":1,"-mm":2,"-o":3,"-s":3,"-t":3,"-texres":1,"-clamp":1,"-bm":1,"-imfchan":1,"-type":1,"-cc":1});
const clamp01=value=>Math.max(0,Math.min(1,value));

function mapReference(raw) {
  const tokens=raw.split(/\s+/),options={};let i=0;
  while(i<tokens.length&&Object.hasOwn(MAP_OPTIONS,tokens[i].toLowerCase())){
    const key=tokens[i++].toLowerCase(),values=[],numeric=["-o","-s","-t"].includes(key);
    for(let n=0;n<MAP_OPTIONS[key]&&i<tokens.length;n++){if(numeric&&!Number.isFinite(Number(tokens[i])))break;values.push(tokens[i++]);}
    options[key.slice(1)]=numeric?values.map(Number):values.join(" ");
  }
  return {uri:tokens.slice(i).join(" ").replace(/^"(.*)"$/,"$1"),options};
}
export function parseMTL(text) {
  const materials=[];let current=null;
  for(const raw of String(text).replace(/^\uFEFF/,"").split(/\r?\n/)){
    const line=raw.trim();if(!line||line.startsWith("#"))continue;
    const [tag]=line.split(/\s+/,1),key=tag.toLowerCase(),rest=line.slice(tag.length).trim();
    if(key==="newmtl"){current={name:rest||"Default",baseColor:null,opacity:1,roughnessFactor:null,metallicFactor:null,maps:[],metadata:{}};materials.push(current);continue;}
    if(!current)continue;
    const numbers=rest.split(/\s+/).map(Number),first=numbers[0];
    if(["kd","ka","ks","ke"].includes(key)){
      if(!Number.isFinite(first))continue; // "spectral"/"xyz" változat: nincs RGB érték
      const rgb=(numbers.length>=3&&numbers.slice(0,3).every(Number.isFinite)?numbers.slice(0,3):[first,first,first]).map(clamp01);
      if(key==="kd")current.baseColor=rgb;else current.metadata[key]=rgb;
    }else if(MAP_FIELDS[key]){const map=mapReference(rest);if(map.uri)current.maps.push({field:MAP_FIELDS[key],...map});}
    else if(Number.isFinite(first)){
      if(key==="d")current.opacity=clamp01(first);
      else if(key==="tr")current.opacity=clamp01(1-first);
      else if(key==="pr")current.roughnessFactor=clamp01(first);
      else if(key==="pm")current.metallicFactor=clamp01(first);
      else if(["ns","ni","illum"].includes(key))current.metadata[key]=first;
    }
  }
  for(const item of materials)if(item.baseColor)item.baseColor=[...item.baseColor,item.opacity];
  return materials;
}
