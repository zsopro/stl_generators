import { buildPrimitiveGeometry } from "./primitiveGeometry.js";
import { validateParametricScene } from "./sceneDocument.js";
import { validateGenericAsset } from "../genericAssetCore.js";

export function createGenericAssetFromParametricScene(scene) {
  validateParametricScene(scene);
  const visible = scene.objects.filter(object => object.visible);
  if (!visible.length) throw new Error("Nincs exportálható, látható objektum a jelenetben.");
  const meshes = visible.map(object => {
    const geometry = buildPrimitiveGeometry(object.type, object.parameters);
    const [sx,sy,sz] = object.transform.scale;
    const [rx,ry,rz] = object.transform.rotationDeg.map(value => value * Math.PI / 180);
    const cx=Math.cos(rx),sxr=Math.sin(rx),cy=Math.cos(ry),syr=Math.sin(ry),cz=Math.cos(rz),szr=Math.sin(rz);
    const matrix=[
      cz*cy, szr*cy, -syr,
      cz*syr*sxr-szr*cx, szr*syr*sxr+cz*cx, cy*sxr,
      cz*syr*cx+szr*sxr, szr*syr*cx-cz*sxr, cy*cx
    ];
    const positions=new Float32Array(geometry.positions.length);
    for(let i=0;i<geometry.positions.length;i+=3){
      const x=geometry.positions[i]*sx,y=geometry.positions[i+1]*sy,z=geometry.positions[i+2]*sz;
      positions[i]=matrix[0]*x+matrix[3]*y+matrix[6]*z+object.transform.position[0];
      positions[i+1]=matrix[1]*x+matrix[4]*y+matrix[7]*z+object.transform.position[1];
      positions[i+2]=matrix[2]*x+matrix[5]*y+matrix[8]*z+object.transform.position[2];
    }
    return { id:object.id,name:object.name,positions,indices:geometry.indices,materials:[{name:"Default",color:"#B7C94A"}] };
  });
  const asset={schemaVersion:1,id:scene.id,name:scene.name,unit:"mm",meshes,metadata:{source:"parametric-3d-studio",sceneSchemaVersion:scene.schemaVersion}};
  validateGenericAsset(asset);
  return asset;
}
