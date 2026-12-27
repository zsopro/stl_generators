/** M09.3 – Shared report envelope with domain-specific laser and FDM checks. */
import { validateGenericAsset, calculateAssetBounds } from "../genericAssetCore.js";
import { validateClosedTriangleMesh } from "../parametric3d/geometryValidation.js";
import { validateToolpathResult, measureToolpathResult } from "../vector/toolpathMetrics.js";
import { validateOperation } from "../vector/operationModel.js";
import { validateManufacturingJob } from "./manufacturingJob.js";

const issue=(code,message,severity="error",sourceId=null)=>({code,message,severity,sourceId});
function profileMatches(reference,profile) {
  return !!profile&&profile.id===reference.id&&String(profile.version)===String(reference.version);
}
function mergeBounds(meshes) {
  const bounds=meshes.map(mesh=>calculateAssetBounds(mesh.positions));
  return {min:[0,1,2].map(axis=>Math.min(...bounds.map(item=>item.min[axis]))),
    max:[0,1,2].map(axis=>Math.max(...bounds.map(item=>item.max[axis])))};
}
export function validateManufacturingPackage({job,machineProfile,materialProfile,payload={}}={}) {
  const errors=[],warnings=[],metrics={};
  const contract=validateManufacturingJob(job);
  if(!contract.valid){errors.push(...contract.errors.map(message=>issue("job.invalid",message)));return {valid:false,errors,warnings,metrics};}
  const normalizedJob=contract.job;
  if(!profileMatches(normalizedJob.machineProfile,machineProfile))errors.push(issue("profile.machine-mismatch","A gépprofil azonosítója/verziója nem egyezik a Manufacturing Job hivatkozásával."));
  if(!profileMatches(normalizedJob.materialProfile,materialProfile))errors.push(issue("profile.material-mismatch","Az anyagprofil azonosítója/verziója nem egyezik a Manufacturing Job hivatkozásával."));
  if(!payload.sourceHash)errors.push(issue("source.hash-missing","A validált forrás tényleges SHA-256 hash-e hiányzik."));
  else if(payload.sourceHash.toLowerCase()!==normalizedJob.source.hash)errors.push(issue("source.hash-mismatch","A feldolgozott forrás hash-e eltér a munkacsomagban rögzítettől."));
  if(payload.sourceId&&payload.sourceId!==normalizedJob.source.id)errors.push(issue("source.id-mismatch","A feldolgozott forrás azonosítója eltér a munkacsomagban rögzítettől."));
  if(normalizedJob.process==="laser") {
    if(machineProfile?.type!=="laser")errors.push(issue("profile.machine-type","Lézeres feladathoz lézer gépprofil szükséges."));
    const safety=payload.operatorSafetyConfirmation;
    for(const [key,label] of [["enclosureClosed","A burkolat és a védőajtó zártságának visszaigazolása hiányzik."],["exhaustActive","Az elszívás működésének visszaigazolása hiányzik."],["materialVerified","Az anyag lézeres megmunkálhatóságának visszaigazolása hiányzik."],["fireWatchReady","A folyamatos felügyelet és tűzvédelmi készenlét visszaigazolása hiányzik."]])if(safety?.[key]!==true)errors.push(issue("laser.safety-confirmation-required",label));
    if(materialProfile?.type!=="laser-material")errors.push(issue("profile.material-type","Lézeres feladathoz lézeres anyagprofil szükséges."));
    const document=payload.document,toolpaths=payload.toolpaths;
    if(!document||!Array.isArray(document.objects))errors.push(issue("source.vector-missing","A lézeres validációhoz Vector Document szükséges."));
    else {
      if(document.units!=="mm")errors.push(issue("units.invalid","A Vector Document mértékegysége nem mm."));
      if(machineProfile?.workAreaMm&&(document.width>machineProfile.workAreaMm.width||document.height>machineProfile.workAreaMm.height))
        errors.push(issue("machine.work-area","A dokumentum mérete meghaladja a gép munkaterületét."));
      const known=new Map(document.objects.map(object=>[object.id,object]));
      for(const operation of normalizedJob.operations)for(const id of operation.objectIds)if(!known.has(id))errors.push(issue("source.object-missing",`A(z) ${id} objektum nem található a forrásdokumentumban.`,"error",id));
      for(const operation of normalizedJob.operations)for(const id of operation.objectIds){
        const object=known.get(id);if(!object)continue;
        const checked=validateOperation({...object.operation,...operation.settings});
        if(!checked.valid)errors.push(...checked.errors.map(message=>issue("laser.operation-invalid",message,"error",id)));
        else {
          if(machineProfile?.supportedModes&&!machineProfile.supportedModes.includes(checked.operation.mode))errors.push(issue("laser.mode-unsupported",`A gépprofil nem támogatja a(z) ${checked.operation.mode} módot.`,"error",id));
          if(machineProfile?.maxSpeedMmPerMin&&checked.operation.speed>machineProfile.maxSpeedMmPerMin)errors.push(issue("laser.speed-limit","A sebesség meghaladja a gépprofil korlátját.","error",id));
          const maxPower=Math.min(machineProfile?.maxPowerPercent??100,materialProfile?.maxPowerPercent??100);
          if(checked.operation.power>maxPower)errors.push(issue("laser.power-limit","A teljesítmény meghaladja a gép vagy az anyagprofil korlátját.","error",id));
          if(machineProfile?.maxPasses&&checked.operation.passes>machineProfile.maxPasses)errors.push(issue("laser.pass-limit","A menetszám meghaladja a gépprofil korlátját.","error",id));
        }
      }
    }
    if(!toolpaths)errors.push(issue("toolpath.missing","A lézeres gyártási validációhoz generált toolpath szükséges."));
    else if(document){
      const checked=validateToolpathResult(toolpaths,{objects:document.objects});
      if(!checked.valid)errors.push(...checked.errors.map(message=>issue("toolpath.invalid",message)));
      else {
        const measured=measureToolpathResult(toolpaths);metrics.toolpath=measured;
        if(machineProfile?.workAreaMm&&measured.bounds&&(measured.bounds.x<0||measured.bounds.y<0||
          measured.bounds.x+measured.bounds.w>machineProfile.workAreaMm.width||
          measured.bounds.y+measured.bounds.h>machineProfile.workAreaMm.height))
          errors.push(issue("toolpath.out-of-bounds","A lézeres útvonal kilóg a gép munkaterületéről."));
        const sourceObjects=new Map(document.objects.map(object=>[object.id,object]));
        const rasterPowerLimit=Math.min(machineProfile?.maxPowerPercent??100,materialProfile?.maxPowerPercent??100);
        for(const raster of toolpaths.rasters||[]){
          const object=sourceObjects.get(raster.objectId);
          if(!object){errors.push(issue("laser.raster-object-missing","A raszter nem létező forrásobjektumra hivatkozik.","error",raster.objectId));continue;}
          const operationRecord=normalizedJob.operations.find(operation=>operation.objectIds.includes(raster.objectId));
          const operation=validateOperation({...object.operation,...(operationRecord?.settings||{})});
          if(!operation.valid){errors.push(...operation.errors.map(message=>issue("laser.raster-operation-invalid",message,"error",raster.objectId)));continue;}
          const speed=Number(raster.speed??operation.operation.speed),power=Number(raster.power??operation.operation.power),passes=Number(raster.passes??operation.operation.passes);
          if(!Number.isFinite(speed)||speed<1||speed>machineProfile.maxSpeedMmPerMin||speed>operation.operation.speed)errors.push(issue("laser.raster-speed-limit","A raszter sebessége meghaladja a művelet vagy a gépprofil korlátját.","error",raster.objectId));
          if(!Number.isFinite(power)||power<0||power>rasterPowerLimit||power>operation.operation.power)errors.push(issue("laser.raster-power-limit","A raszter teljesítménye meghaladja a művelet, a gép vagy az anyagprofil korlátját.","error",raster.objectId));
          if(!Number.isInteger(passes)||passes<1||passes>machineProfile.maxPasses||passes>operation.operation.passes)errors.push(issue("laser.raster-pass-limit","A raszter menetszáma meghaladja a művelet vagy a gépprofil korlátját.","error",raster.objectId));
          const rasterBounds=[raster.x,raster.y,raster.w,raster.h];
          if(!rasterBounds.every(Number.isFinite)||raster.w<=0||raster.h<=0)errors.push(issue("laser.raster-bounds-invalid","A raszter fizikai határai nem véges, pozitív méretek.","error",raster.objectId));
          else if(raster.x<0||raster.y<0||raster.x+raster.w>machineProfile.workAreaMm.width||raster.y+raster.h>machineProfile.workAreaMm.height)
            errors.push(issue("laser.raster-out-of-bounds","A raszter kilóg a gép munkaterületéről.","error",raster.objectId));
          if(!Number.isInteger(raster.width)||!Number.isInteger(raster.height)||raster.width<1||raster.height<1||raster.width*raster.height>40000000)
            errors.push(issue("laser.raster-dimensions","A raszter képmérete érvénytelen vagy túl nagy.","error",raster.objectId));
        }
      }
    }
  } else {
    if(machineProfile?.type!=="3d-printer")errors.push(issue("profile.machine-type","3D nyomtatási feladathoz 3D nyomtatóprofil szükséges."));
    if(materialProfile?.type!=="filament")errors.push(issue("profile.material-type","3D nyomtatáshoz filament anyagprofil szükséges."));
    const asset=payload.asset;
    if(!asset)errors.push(issue("source.asset-missing","A 3D gyártási validációhoz Generic Asset szükséges."));
    else {
      try {
        const assetReport=validateGenericAsset(asset);metrics.asset=assetReport;
        const bounds=mergeBounds(asset.meshes),size=bounds.max.map((value,axis)=>value-bounds.min[axis]);metrics.bounds={...bounds,size};
        if(machineProfile?.buildVolumeMm&&size.some((value,axis)=>value>machineProfile.buildVolumeMm[["x","y","z"][axis]]))
          errors.push(issue("printer.build-volume","A modell mérete meghaladja a nyomtató építési térfogatát."));
        const meshIds=new Set(asset.meshes.map((mesh,index)=>String(mesh.id||`mesh-${index+1}`)));
        for(const operation of normalizedJob.operations)for(const id of operation.objectIds)if(!meshIds.has(id))
          errors.push(issue("source.object-missing",`A(z) ${id} mesh nem található a Generic Assetben.`,"error",id));
        if(machineProfile?.requireClosedSolids!==false)for(const mesh of asset.meshes) {
          try{validateClosedTriangleMesh(mesh);}
          catch(error){errors.push(issue("mesh.not-manifold",error.message,"error",mesh.id||null));}
        }
        if(!materialProfile?.densityGPerCm3)warnings.push(issue("material.density-unknown","Az anyagsűrűség nincs megadva; tömegbecslés nem készíthető.","warning"));
      } catch(error){errors.push(issue("asset.invalid",error.message));}
    }
    if(machineProfile?.layerHeightMm&&payload.layerHeightMm!=null&&
      (payload.layerHeightMm<machineProfile.layerHeightMm.min||payload.layerHeightMm>machineProfile.layerHeightMm.max))
      errors.push(issue("printer.layer-height","A rétegmagasság kívül esik a gépprofil által megadott tartományon."));
    if(payload.asset&&payload.asset.meshes?.length&&machineProfile?.buildVolumeMm)
      warnings.push(issue("printer.placement","A méretellenőrzés a modell befoglaló méretét vizsgálja; a build plate-re helyezést a szeletelőnek kell véglegesítenie.","warning"));
  }
  return {valid:errors.length===0,errors,warnings,metrics,job:normalizedJob};
}
