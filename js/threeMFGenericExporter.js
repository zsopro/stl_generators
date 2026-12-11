/** 3MF Core exporter for Generic Assets. Mesh transforms are baked; coordinates remain millimeters. */
import { packageFilesAsZip } from "./zipPackager.js";
function xml(value){return String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");}
function safeName(value){return String(value||"asset").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g,"_").replace(/^_+|_+$/g,"")||"asset";}
function point(mesh,index){const i=index*3,p=mesh.positions,m=mesh.transform,x=p[i],y=p[i+1],z=p[i+2];return m?[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]:[x,y,z];}
function normalizeHex(value){const match=String(value||"").match(/^#?([0-9a-f]{6})$/i);return match?("#"+match[1].toUpperCase()):"#B8C0CC";}
function vertexColor(mesh,index){const colors=mesh.vertexColors;if(!colors)return null;const count=mesh.positions.length/3,channels=colors.length===count*4?4:3,at=index*channels;return "#"+[0,1,2].map(c=>Math.max(0,Math.min(255,Math.round(colors[at+c]))).toString(16).padStart(2,"0")).join("").toUpperCase();}
export async function exportGenericAssetTo3MF(asset,{filename=`${safeName(asset.name)}.3mf`}={}){
  const vertices=[],triangles=[],materials=[],materialMap=new Map();
  const addMaterial=(name,color)=>{const key=normalizeHex(color);if(materialMap.has(key))return materialMap.get(key);const id=materials.length;materials.push({name:String(name||("Material "+(id+1))),color:key});materialMap.set(key,id);return id;};
  for(const [mi,mesh] of asset.meshes.entries()){
    const offset=vertices.length;
    for(let i=0;i<mesh.positions.length;i+=3){const p=point(mesh,i/3);if(!p.every(Number.isFinite))throw new Error("3MF: nem véges csúcskoordináta.");vertices.push(p);}
    const baseMaterials=(mesh.materials||[]).map((mat,index)=>addMaterial(mat.name||`Mesh ${mi+1} material ${index+1}`,mat.color));
    const fallback=baseMaterials[0]??addMaterial(mesh.name||`Mesh ${mi+1}`,"#B8C0CC");
    for(let t=0;t<mesh.indices.length;t+=3){
      const ids=[mesh.indices[t],mesh.indices[t+1],mesh.indices[t+2]];
      let materialId=mesh.triangleMaterials?baseMaterials[mesh.triangleMaterials[t/3]]:fallback;
      if(mesh.vertexColors){const cols=ids.map(index=>vertexColor(mesh,index));if(cols.every(Boolean)){const rgb=[0,1,2].map(c=>Math.round(cols.reduce((sum,color)=>sum+parseInt(color.slice(1+c*2,3+c*2),16),0)/3));materialId=addMaterial("Vertex color", "#"+rgb.map(v=>v.toString(16).padStart(2,"0")).join(""));}}
      triangles.push({v:ids.map(index=>index+offset),pid:materialId});
    }
  }
  if(!vertices.length||!triangles.length)throw new Error("3MF: nincs exportálható háromszögháló.");
  const vertexXml=vertices.map(p=>`<vertex x="${p[0].toFixed(6)}" y="${p[1].toFixed(6)}" z="${p[2].toFixed(6)}"/>`).join("");
  const triangleXml=triangles.map(t=>`<triangle v1="${t.v[0]}" v2="${t.v[1]}" v3="${t.v[2]}" pid="2" p1="${t.pid}"/>`).join("");
  const materialXml=materials.map(m=>`<base name="${xml(m.name)}" displaycolor="${m.color}FF"/>`).join("");
  const modelXml=`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="2">${materialXml}</basematerials><object id="1" type="model" pid="2"><mesh><vertices>${vertexXml}</vertices><triangles>${triangleXml}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`;
  const types='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
  const rels='<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  const packed=await packageFilesAsZip([{filename:"[Content_Types].xml",content:types},{filename:"_rels/.rels",content:rels},{filename:"3D/3dmodel.model",content:modelXml}],{filename});
  return {blob:new Blob([await packed.blob.arrayBuffer()],{type:"model/3mf"}),filename,metadata:{meshCount:asset.meshes.length,vertexCount:vertices.length,triangleCount:triangles.length,materialCount:materials.length,coordinateUnit:"mm"}};
}
