import { buildPrimitiveGeometry } from "./primitiveGeometry.js";
import { validateParametricScene } from "./sceneDocument.js";
import { validateGenericAsset } from "../genericAssetCore.js";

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
    const color=normalizeColor(object.color);
    return {
      id:object.id,name:object.name,positions,indices:geometry.indices,
      materials:[{name:"Alapanyag",color}],
      metadata:{sourceType:object.type,groupId:object.groupId||null,derived:object.type==="mesh",operation:object.metadata?.operation||null}
    };
  });
  const asset={schemaVersion:1,id:scene.id,name:scene.name,unit:"mm",meshes,metadata:{source:"parametric-3d-studio",sceneSchemaVersion:scene.schemaVersion}};
  validateGenericAsset(asset);
  return asset;
}
