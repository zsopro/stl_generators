import { mkdir, writeFile } from "node:fs/promises";
import { createGenericAsset } from "../js/genericAssetCore.js";
import { exportGenericAsset } from "../js/exportManager.js";

const out=process.env.EXPORT_VALIDATION_DIR||"/tmp/stl-generators-export-validation";
await mkdir(out,{recursive:true});
const asset=createGenericAsset({id:"validation-fixture",name:"Validation Fixture",meshes:[
  {name:"Base",positions:[0,0,0,20,0,0,0,20,0],indices:[0,1,2],materials:[{name:"Blue",color:"#3366CC"}],triangleMaterials:[0]},
  {name:"Accent",positions:[0,0,2,10,0,2,0,10,2],indices:[0,1,2],transform:[1,0,0,0,0,1,0,0,0,0,1,0,2,0,0,1],materials:[{name:"Orange",color:"#EF8844"}],triangleMaterials:[0]}
]});
for(const [format,options] of [["stl",{filename:"fixture.stl"}],["3mf",{filename:"fixture.3mf"}],["obj",{filename:"fixture.obj"}],["ply",{filename:"fixture.ply",encoding:"binary"}],["ply-ascii",{filename:"fixture.ascii.ply",encoding:"ascii"}]]){
  const id=format==="ply-ascii"?"ply":format;
  const result=await exportGenericAsset(asset,id,options);
  const ext=format==="ply-ascii"?"ply":id;
  await writeFile(`${out}/fixture.${format==="ply-ascii"?"ascii.ply":ext}`,new Uint8Array(await result.blob.arrayBuffer()));
  for(const companion of result.companionFiles||[])await writeFile(`${out}/${companion.filename}`,new Uint8Array(await companion.blob.arrayBuffer()));
}
