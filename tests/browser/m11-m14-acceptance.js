import {createVectorEngine} from "../../js/vector/engine.js";
import {ProfileMeshRegenerator} from "../../js/parametric3d/profileMeshRegenerator.js";
import {ProfileMeshBinding} from "../../js/parametric3d/profileMeshBinding.js";
import {ParametricSceneController} from "../../js/parametric3d/sceneController.js";
import {createManifoldKernel} from "../../js/parametric3d/manifoldKernel.js";
import {createGenericAssetFromParametricScene} from "../../js/parametric3d/assetAdapter.js";
import {createSketch,addSketchConstraint,solveSketch,commitSketchToVectorEngine} from "../../js/parametric3d/sketchConstraints.js";
import {buildLoftMesh,buildSweepMesh} from "../../js/parametric3d/sweepLoft.js";

const button=document.querySelector("#run"),output=document.querySelector("#result");
const report=message=>{output.textContent=message;};
const makeDocument=()=>({
  version:9,name:"M11–M14 browser acceptance",width:100,height:100,units:"mm",
  layers:[{id:"layer-1",name:"Base",color:"#fff",visible:true,locked:false}],
  activeLayerId:"layer-1",nextId:2,nextLayerId:2,nextGroupId:1,
  objects:[{id:"profile-1",type:"rect",x:0,y:0,w:10,h:8,rotation:0,closed:true,layerId:"layer-1"}]
});
button.addEventListener("click",async()=>{
  button.disabled=true;const passed=[];
  try{
    const engine=createVectorEngine({document:makeDocument()});
    const kernel=createManifoldKernel();
    const scene=new ParametricSceneController();
    const regenerator=new ProfileMeshRegenerator({
      document:engine.getDocument(),objectId:"profile-1",parameters:{heightMm:4},
      buildMesh:async(profile,parameters)=>{
        const contours=profile.rings.map(ring=>ring.points.map(point=>[point.x,point.y]));
        return kernel.extrudeProfile({contours},{heightMm:parameters.heightMm});
      }
    });
    const binding=new ProfileMeshBinding({engine,regenerator,sceneController:scene,meshId:"acceptance-profile"});
    const first=await binding.regenerate();
    if(!first.applied||regenerator.isOutOfDate)throw new Error("M11 initial Manifold mesh regeneration failed.");
    passed.push("M11: real Manifold WASM extrusion and source provenance");
    engine.updateObject("profile-1",{w:12});
    if(!regenerator.isOutOfDate)throw new Error("M11 source edit did not mark the mesh stale.");
    await binding.regenerate();
    if(regenerator.isOutOfDate)throw new Error("M11 mesh did not refresh after the 2D edit.");
    const linked=scene.getState().scene.objects.find(item=>item.id==="acceptance-profile");
    if(linked.metadata.sourceObjectId!=="profile-1"||linked.metadata.sourceRevision!==regenerator.getState().sourceRevision)
      throw new Error("M11 regenerated scene mesh lost source provenance.");
    passed.push("M11: live 2D→3D link, stale-state protection and scene synchronization");

    const sketch=createSketch({points:[{id:"a",x:0,y:0},{id:"b",x:9,y:2},{id:"c",x:9,y:9}]});
    addSketchConstraint(sketch,{type:"fixed",point:"a",x:0,y:0});
    addSketchConstraint(sketch,{type:"horizontal",a:"a",b:"b"});
    addSketchConstraint(sketch,{type:"vertical",a:"b",b:"c"});
    addSketchConstraint(sketch,{type:"distance",a:"a",b:"b",value:6});
    const solved=solveSketch(sketch);
    if(!solved.solved)throw new Error("M12 constraint solver did not converge.");
    const committed=commitSketchToVectorEngine(engine,sketch,{name:"Browser constrained sketch"});
    if(!engine.getDocument().objects.some(item=>item.id===committed.objectId))throw new Error("M12 sketch was not committed to VectorEngine.");
    passed.push("M12: geometric constraints, solve and editable Vector Document commit");

    const square={rings:[{role:"outer",points:[[-2,-2],[2,-2],[2,2],[-2,2]]}]};
    const loft=buildLoftMesh([{...square,position:[0,0,0]},{...square,position:[0,0,8]}]);
    const sweep=buildSweepMesh(square,[[0,0,0],[0,0,4],[4,0,8]]);
    if(!loft.validation.valid||!sweep.validation.valid)throw new Error("M13 sweep/loft output is not a closed manifold.");
    passed.push("M13: loft and 3D path sweep with closed-manifold verification");

    const asset=createGenericAssetFromParametricScene(scene.getState().scene);
    if(!asset.meshes.length||!asset.meshes[0].positions.length)throw new Error("M14 parametric asset adapter produced no exportable mesh.");
    const wasmSmoke=await kernel.extrudeProfile({contours:[[[0,0],[10,0],[10,10],[0,10]],[[3,3],[3,7],[7,7],[7,3]]]},{heightMm:2});
    if(Math.abs(wasmSmoke.volumeMm3-168)>.02)throw new Error("M14 Manifold hole-volume acceptance failed.");
    passed.push("M14: browser WASM runtime, asset adapter and independent 168 mm³ hole-volume check");
    binding.dispose();
    report("SIKERES – M11–M14 browser core acceptance\n\n"+passed.map((item,index)=>(index+1)+". "+item).join("\n")+
      "\n\nParametric mesh: "+asset.meshes[0].positions.length/3+" vertices"+
      "\nManifold test volume: "+wasmSmoke.volumeMm3.toFixed(4)+" mm³");
  }catch(error){report("SIKERTELEN – M11–M14 browser acceptance\n"+(error?.stack||error));}
  finally{button.disabled=false;}
});
