import { buildPrimitiveGeometry } from "./primitiveGeometry.js";
import { validateParametricScene } from "./sceneDocument.js";
import { validateGenericAsset } from "../genericAssetCore.js";

function weldPrimitiveGeometry(positions,indices){
  const uniquePositions=[],vertexMap=new Map(),remap=new Uint32Array(positions.length/3);
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i],y=positions[i+1],z=positions[i+2];
    const key=[x,y,z].map(value=>Math.round(value*1e6)).join(":");
    let index=vertexMap.get(key);
    if(index===undefined){index=uniquePositions.length/3;vertexMap.set(key,index);uniquePositions.push(x,y,z);}
    remap[i/3]=index;
  }
  const weldedIndices=[];
  for(let i=0;i<indices.length;i+=3){
    const a=remap[indices[i]],b=remap[indices[i+1]],c=remap[indices[i+2]];
    // Remove only triangles collapsed by welding coincident primitive vertices (e.g. a cone apex cap).
    if(a===b||b===c||a===c)continue;
    weldedIndices.push(a,b,c);
  }
  if(uniquePositions.length<9||weldedIndices.length<3)throw new Error("Parametric Asset: primitive welding produced an empty mesh.");
  return {positions:Float32Array.from(uniquePositions),indices:Uint32Array.from(weldedIndices)};
}

function normalizeColor(color) {
  const value=String(color||"#B7C94A");
  return /^#[0-9a-f]{6}$/i.test(value)?value:"#B7C94A";
}

export function createGenericAssetFromParametricScene(scene) {
  validateParametricScene(scene);
  const visible = scene.objects.filter(object => object.visible);
  if (!visible.length) throw new Error("Nincs exportálható, látható objektum a jelenetben.");
  const meshes = visible.map(object => {
    const geometry = object.type === "mesh" ? buildPrimitiveGeometry("mesh", object.meshData) : buildPrimitiveGeometry(object.type, object.parameters);
    const [sx,sy,sz] = object.transform.scale;
    const [rx,ry,rz] = object.transform.rotationDeg.map(value => value * Math.PI / 180);
    const cx=Math.cos(rx), ssx=Math.sin(rx), cy=Math.cos(ry), ssy=Math.sin(ry), cz=Math.cos(rz), ssz=Math.sin(rz);
    const r=[
      cy*cz, -cy*ssz, ssy,
      cx*ssz+ssx*sy*cz, cx*cz-ssx*sy*ssz, -ssx*cy,
      ssx*ssz-cx*sy*cz, ssx*cz+cx*sy*ssz, cx*cy
    ];
    const positions=new Float32Array(geometry.positions.length);
    for(let i=0;i<geometry.positions.length;i+=3){
      const x=geometry.positions[i]*sx,y=geometry.positions[i+1]*sy,z=geometry.positions[i+2]*sz;
      positions[i]=r[0]*x+r[1]*y+r[2]*z+object.transform.position[0];
      positions[i+1]=r[3]*x+r[4]*y+r[5]*z+object.transform.position[1];
      positions[i+2]=r[6]*x+r[7]*y+r[8]*z+object.transform.position[2];
    }
    const indexed=object.type==="mesh"?{positions,indices:geometry.indices}:weldPrimitiveGeometry(positions,geometry.indices);
    const color=normalizeColor(object.color);
    return {
      id:object.id,name:object.name,positions:indexed.positions,indices:indexed.indices,
      materials:[{name:"Alapanyag",color}],
      metadata:{sourceType:object.type,groupId:object.groupId||null,derived:object.type==="mesh",operation:object.metadata?.operation||null}
    };
  });
  const asset={schemaVersion:1,id:scene.id,name:scene.name,unit:"mm",meshes,metadata:{source:"parametric-3d-studio",sceneSchemaVersion:scene.schemaVersion}};
  validateGenericAsset(asset);
  return asset;
}
