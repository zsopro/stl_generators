/**
 * Browser-native 3MF exporter with per-triangle base-material colors.
 * Uses uncompressed ZIP entries so no third-party ZIP dependency is required.
 */
import { validateThreeMFBlob } from "./threeMFValidator.js";
import { isPointInShape } from "./shapeMask.js";

const enc = new TextEncoder();
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(data) {
  let c = 0xffffffff;
  for (const b of data) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function u16(v) { return [v & 255, (v >>> 8) & 255]; }
function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
function zipStore(files) {
  const local = [], central = [];
  let offset = 0;
  for (const file of files) {
    const name = enc.encode(file.name), data = typeof file.data === "string" ? enc.encode(file.data) : file.data;
    const crc = crc32(data);
    const header = new Uint8Array([
      0x50,0x4b,0x03,0x04, 20,0, 0,0, 0,0, 0,0,0,0,
      ...u32(crc), ...u32(data.length), ...u32(data.length),
      ...u16(name.length), 0,0, ...name
    ]);
    local.push(header, data);
    const ch = new Uint8Array([
      0x50,0x4b,0x01,0x02, 20,0, 20,0, 0,0, 0,0, 0,0, 0,0,
      ...u32(crc), ...u32(data.length), ...u32(data.length),
      ...u16(name.length), 0,0, 0,0, 0,0, 0,0, ...u32(0), ...u32(offset), ...name
    ]);
    central.push(ch);
    offset += header.length + data.length;
  }
  const centralSize = central.reduce((n, a) => n + a.length, 0);
  const end = new Uint8Array([0x50,0x4b,0x05,0x06, 0,0, 0,0, ...u16(files.length), ...u16(files.length), ...u32(centralSize), ...u32(offset), 0,0]);
  return new Blob([...local, ...central, end], { type: "application/vnd.ms-package.3dmanufacturing-3dmodel+zip" });
}
function frameColorHex(preset) {
  const colors = { pla_white: "E2E8F0", silk_white: "F8FAFC", gold: "EAB308", marble: "D8DCE3", bronze: "B45309" };
  return "#" + (colors[preset] || colors.pla_white);
}

function marbleSpeckle(model, x, y) {
  if (model.materialPreset !== "marble") return false;
  const cell = 0.85;
  const gx = Math.floor((x + model.widthMm) / cell);
  const gy = Math.floor((y + model.heightMm) / cell);
  let h = Math.imul(gx + 374761393, 668265263) ^ Math.imul(gy + 1274126177, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return h % 100 < 13;
}
function quantizeColor(r, g, b) {
  const qr = Math.min(3, Math.floor(r / 64));
  const qg = Math.min(3, Math.floor(g / 64));
  const qb = Math.min(3, Math.floor(b / 64));
  const index = qr * 16 + qg * 4 + qb;
  const channel = q => Math.round((q * 64 + 31.5));
  return { index, hex: [channel(qr), channel(qg), channel(qb)].map(v => v.toString(16).padStart(2, "0")).join("").toUpperCase() + "FF" };
}
function faceColor(model, a, b, c, colorMode = "color") {
  const frameIndex = Array.isArray(model.paletteColors) ? model.paletteColors.length : 0;
  const speckleIndex = frameIndex + 1;
  if (colorMode === "material") return frameIndex;
  const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
  const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
  const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
  // Csak a két, közel vízszintes domború képfelületet színezzük;
  // az oldalfal és a keret maradjon a keret/anyag színével.
  if (Math.abs(nz) < Math.hypot(nx,ny) * 2 || !model.rgbGrid) {
    const cx=(a[0]+b[0]+c[0])/3, cy=(a[1]+b[1]+c[1])/3;
    return marbleSpeckle(model,cx,cy) ? speckleIndex : frameIndex;
  }
  const isBack = nz < 0;
  if (isBack && !model.twoSided) return frameIndex;
  const x=(a[0]+b[0]+c[0])/3, y=(a[1]+b[1]+c[1])/3;
  if (model.frameEnabled && !isPointInShape(model.shapeId || "circle", x / (model.artWidthMm / 2), y / (model.artHeightMm / 2))) {
    return marbleSpeckle(model,x,y) ? speckleIndex : frameIndex;
  }
  // A tükrözött hátoldali dombormű színmintáját is tükrözzük, hogy
  // a színek az adott oldalon látható képrészhez igazodjanak.
  const sampleX = isBack && model.mirrorBack ? -x : x;
  const col=Math.max(0,Math.min(model.cols-1,Math.round(((sampleX/model.artWidthMm)+0.5)*(model.cols-1))));
  const row=Math.max(0,Math.min(model.rows-1,Math.round(((y/model.artHeightMm)+0.5)*(model.rows-1))));
  const i=row*model.cols+col;
  if (model.paletteIndexGrid) return model.paletteIndexGrid[i];
  const p=i*3;
  let red=model.rgbGrid[p], green=model.rgbGrid[p+1], blue=model.rgbGrid[p+2];
  if (colorMode === "grayscale") {
    const gray=Math.round(0.299*red+0.587*green+0.114*blue);
    red=green=blue=gray;
  }
  return quantizeColor(red,green,blue).index;
}
export async function exportSolidModelTo3MF(modelData, filename="model.3mf", target="bambu", colorMode="color", { download = true, mesh: suppliedMesh = null } = {}) {
  if (!modelData) return;
  if (!modelData.rgbGrid) throw new Error("A modell nem tartalmaz színadatokat. Töltsd újra a képet.");
  const {buildStudioMesh}=await import("./studioCore.js");
  const {positions,indices}=suppliedMesh || buildStudioMesh(modelData);
  const vertices=[];
  for(let i=0;i<positions.length;i+=3) vertices.push(`<vertex x="${positions[i].toFixed(5)}" y="${positions[i+1].toFixed(5)}" z="${positions[i+2].toFixed(5)}"/>`);
  const photoPalette = Array.isArray(modelData.paletteColors) && modelData.paletteColors.length
    ? modelData.paletteColors : ["#404040", "#B0B0B0", "#FFFFFF", "#000000"];
  const frameHex = frameColorHex(modelData.materialPreset || "pla_white");
  const colors = photoPalette.map(hex => hex.replace("#", "").toUpperCase() + "FF");
  colors.push(frameHex.replace("#", "").toUpperCase() + "FF");
  if (modelData.materialPreset === "marble") colors.push("17191FFF");
  const tris=[];
  for(let i=0;i<indices.length;i+=3){
    const ia=indices[i],ib=indices[i+1],ic=indices[i+2];
    const a=[positions[ia*3],positions[ia*3+1],positions[ia*3+2]];
    const b=[positions[ib*3],positions[ib*3+1],positions[ib*3+2]];
    const c=[positions[ic*3],positions[ic*3+1],positions[ic*3+2]];
    const p=faceColor(modelData,a,b,c,colorMode);
    tris.push(`<triangle v1="${ia}" v2="${ib}" v3="${ic}" pid="2" p1="${p}"/>`);
  }
  const modelXml=`<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<resources><basematerials id="2">${colors.map(c=>`<base name="#${c.slice(0,6)}" displaycolor="#${c}"/>`).join("")}</basematerials>
<object id="1" type="model" pid="2"><mesh><vertices>${vertices.join("")}</vertices><triangles>${tris.join("")}</triangles></mesh></object></resources>
<build><item objectid="1"/></build></model>`;
  const contentTypes='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
  const rels='<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  const blob=zipStore([{name:"[Content_Types].xml",data:contentTypes},{name:"_rels/.rels",data:rels},{name:"3D/3dmodel.model",data:modelXml}]);
  // A teljes ZIP/XML ellenőrzés a Blob elkészülte után, még a letöltés előtt lefut.
  const validation = await validateThreeMFBlob(blob);
  if (download) {
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download=filename;a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  return { blob, filename, target, validation };
}


/**
 * Export selected assembly components as separate 3MF build objects.
 * Geometry is baked into world space and converted to millimeters/Z-up;
 * individual object boundaries and material-per-face assignments are retained.
 */
export function buildAssembly3MFPackage(assembly,selectedIds,{filename}={}){
  if(!assembly||!Array.isArray(assembly.components))throw new TypeError("A valid assembly document is required.");
  const selected=new Set([...selectedIds].map(String));
  const components=assembly.components.filter(item=>selected.has(item.id)&&item.selectable!==false);
  const geometries=new Map((assembly.geometries||[]).map(item=>[String(item.id),item]));
  const sourceUnit=assembly.source?.unit||"unknown";
  const unitScale=({micron:.001,millimeter:1,centimeter:10,inch:25.4,foot:304.8,meter:1000})[sourceUnit]||1;
  const sourceUp=String(assembly.source?.upAxis||"Z").toUpperCase();
  const warnings=[];
  if(!({micron:1,millimeter:1,centimeter:1,inch:1,foot:1,meter:1})[sourceUnit])warnings.push("A forrás mértékegysége ismeretlen; a koordinátákat milliméterként kezeltük.");
  if(!["X","Y","Z"].includes(sourceUp))warnings.push("A forrás fel tengelye ismeretlen; Z-fel irányt feltételeztünk.");
  if(assembly.source?.handedness==="unknown"||!assembly.source?.handedness)warnings.push("A forrás koordinátarendszerének jobb/balkezessége ismeretlen; jobbkezes rendszert feltételeztünk.");
  if(components.some(item=>item.parentId))warnings.push("Az alkatrészek külön 3MF build objektumként maradnak meg; az eredeti csoportosítás build objektumokra lapul, a világpozíciók megőrzésével.");
  const materials=assembly.materials||[];
  const materialIds=new Map(materials.map((item,index)=>[String(item.id),index]));
  const toHex=material=>{
    if(Array.isArray(material?.baseColor)){
      const [r,g,b,a=1]=material.baseColor;
      return [r,g,b,a].map(v=>Math.max(0,Math.min(255,Math.round(v*255))).toString(16).padStart(2,"0")).join("").toUpperCase();
    }
    const raw=String(material?.color||"").replace("#","");
    return /^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(raw)?(raw.length===6?raw+"FF":raw).toUpperCase():"BFC7D5FF";
  };
  const xmlEscape=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
  const colorList=materials.length?materials:[{id:"default",name:"Default",baseColor:[.75,.78,.82,1]}];
  const baseMaterials=`<basematerials id="2">${colorList.map(item=>`<base name="${xmlEscape(item.name||item.id)}" displaycolor="#${toHex(item)}"/>`).join("")}</basematerials>`;
  const objects=[],buildItems=[];
  let objectId=1,totalTriangles=0;
  for(const component of components){
    const geometry=component.geometry||geometries.get(String(component.geometryId||""));
    if(!geometry?.positions?.length||!geometry?.indices?.length)continue;
    const positions=geometry.positions,indices=geometry.indices,matrix=component.transform?.worldMatrix||[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
    if(matrix.length!==16||!Array.from(matrix).every(Number.isFinite))throw new Error("Érvénytelen transzformáció: "+component.name);
    const vertices=[];
    for(let i=0;i<positions.length;i+=3){
      const x=positions[i],y=positions[i+1],z=positions[i+2];
      let wx=(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])*unitScale;
      let wy=(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])*unitScale;
      let wz=(matrix[2]*x+matrix[6]*y+matrix[10]*z+matrix[14])*unitScale;
      if(sourceUp==="Y"){[wy,wz]=[-wz,wy];}
      else if(sourceUp==="X"){[wx,wy,wz]=[wy,wz,wx];}
      if(assembly.source?.handedness==="left")wx=-wx;
      if(![wx,wy,wz].every(Number.isFinite))throw new Error("Nem véges koordináta a kiválasztott alkatrészben: "+component.name);
      vertices.push(`<vertex x="${wx.toFixed(5)}" y="${wy.toFixed(5)}" z="${wz.toFixed(5)}"/>`);
    }
    const partMaterials=component.metadata?.triangleMaterialIndices,partMaterialIds=component.metadata?.triangleMaterialIds;
    const fallbackMaterial=component.materialIds?.length?materialIds.get(String(component.materialIds[0])):0;
    const triangles=[];
    for(let i=0;i<indices.length;i+=3){
      let [a,b,d]=[indices[i],indices[i+1],indices[i+2]];
      if([a,b,d].some(v=>!Number.isInteger(v)||v<0||v>=positions.length/3))throw new Error("Érvénytelen háromszögindex: "+component.name);
      if(assembly.source?.handedness==="left"){[b,d]=[d,b];}
      let materialIndex=0;
      if(partMaterials)materialIndex=Number(partMaterials[i/3]);
      else if(partMaterialIds)materialIndex=materialIds.get(String(partMaterialIds[i/3]))??0;
      else if(fallbackMaterial!==undefined)materialIndex=fallbackMaterial;
      if(!Number.isInteger(materialIndex)||materialIndex<0||materialIndex>=colorList.length)materialIndex=0;
      triangles.push(`<triangle v1="${a}" v2="${b}" v3="${d}" pid="2" p1="${materialIndex}"/>`);
    }
    const id=objectId;objectId+=2;
    objects.push(`<object id="${id}" name="${xmlEscape(component.name)}" type="model"><mesh><vertices>${vertices.join("")}</vertices><triangles>${triangles.join("")}</triangles></mesh></object>`);
    buildItems.push(`<item objectid="${id}"/>`);
    totalTriangles+=triangles.length;
    if(geometry.colors?.length&&!component.materialIds?.length)warnings.push("A(z) "+component.name+" csúcsszínei nem kerülnek át a 3MF exportba.");
    if(component.materialIds?.some(id=>materials.find(m=>String(m.id)===String(id))?.textureIds?.length))warnings.push("A(z) "+component.name+" textúrái nem kerültek beágyazásra a 3MF exportba.");
  }
  if(!buildItems.length)throw new Error("A kijelölt assembly nem tartalmaz exportálható mesh geometriát.");
  const modelXml=`<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<resources>${baseMaterials}${objects.join("")}</resources><build>${buildItems.join("")}</build></model>`;
  const contentTypes='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
  const rels='<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  const blob=zipStore([{name:"[Content_Types].xml",data:contentTypes},{name:"_rels/.rels",data:rels},{name:"3D/3dmodel.model",data:modelXml}]);
  const outputName=filename||((assembly.name||"assembly").replace(/\.[^.]+$/,"")+"_selected.3mf");
  return {blob,filename:outputName,warnings,objectCount:buildItems.length,triangleCount:totalTriangles};
}

export async function exportAssemblyTo3MF(assembly,selectedIds,{download=true,filename}={}){
  const result=buildAssembly3MFPackage(assembly,selectedIds,{filename});
  const validation=await validateThreeMFBlob(result.blob);
  if(download){const url=URL.createObjectURL(result.blob),a=document.createElement("a");a.href=url;a.download=result.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  return {...result,validation};
}
