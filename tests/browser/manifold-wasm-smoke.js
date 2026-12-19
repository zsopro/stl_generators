import {createManifoldKernel} from "../../js/parametric3d/manifoldKernel.js";

const button=document.querySelector("#run");
const output=document.querySelector("#result");
const report=(message)=>{output.textContent=message;};
const ring=(points)=>points.map(([x,y])=>[x,y]);
const outer=ring([[0,0],[10,0],[10,10],[0,10]]);
const hole=ring([[3,3],[3,7],[7,7],[7,3]]);

button.addEventListener("click",async()=>{
  button.disabled=true;
  report("Manifold WASM modul betöltése és extrudálás…");
  try{
    const kernel=createManifoldKernel();
    const geometry=await kernel.extrudeProfile({contours:[outer,hole]},{heightMm:2});
    const expectedVolume=168;
    const volumeError=Math.abs(geometry.volumeMm3-expectedVolume);
    if(!Number.isFinite(geometry.volumeMm3)||volumeError>0.02)
      throw new Error(`Térfogateltérés: ${geometry.volumeMm3} mm³, elvárt ${expectedVolume} mm³.`);
    if(!geometry.positions.length||!geometry.indices.length||geometry.indices.length%3!==0)
      throw new Error("A kernel nem adott érvényes háromszöghálót.");
    if(geometry.triangleCount!==geometry.indices.length/3)
      throw new Error("A háromszögszám és az indexlista hossza eltér.");
    await kernel.extrudeProfile({contours:[outer,hole]},{heightMm:2,zOffsetMm:5});
    await kernel.extrudeProfile({contours:[outer]},{heightMm:2,nDivisions:2,twistDegrees:15,scaleTop:0.9});
    let rejected=false;
    try{await kernel.extrudeProfile({contours:[outer]},{heightMm:0});}
    catch(error){rejected=/vastagság/.test(error.message);}
    if(!rejected)throw new Error("A hibás, nulla extrudálási vastagságot nem utasította el.");
    report([
      "SIKERES – valós Manifold WASM",
      `Térfogat: ${geometry.volumeMm3.toFixed(4)} mm³ (elvárt: 168 mm³)`,
      `Eltérés: ${volumeError.toFixed(6)} mm³`,
      `Háromszögek: ${geometry.triangleCount}`,
      `Vertex koordináták: ${geometry.positions.length/3}`,
      "Lyukas profil: megőrizve a térfogat alapján",
      "Z-eltolás: sikeres",
      "Csavarás és felső skálázás: sikeres",
      "Érvénytelen vastagság: helyesen elutasítva"
    ].join("\n"));
  }catch(error){
    report("SIKERTELEN – valós Manifold WASM\n"+(error?.stack||error));
  }finally{button.disabled=false;}
});
