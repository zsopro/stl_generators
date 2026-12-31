import { convertDxfToSvg } from "./dxfToSvg.js";
import { decodeDxfBytes } from "./dxfText.js";
import { bindFilePicker,createStatus,createSvgPreview,nextPaint,renderReport,replaceExtension } from "./converterUi.js";
import { downloadBlob } from "../core/downloadBlob.js";
const $=id=>document.getElementById(id);
const status=createStatus($("dxfStatus")),preview=createSvgPreview([$("dxfPreview")],"DXF-ből konvertált SVG előnézet");
let source="",fileName="",result=null,revision=0;
const report=items=>renderReport($("dxfWarnings"),items,{emptyMessage:"Nincs ismert importfigyelmeztetés.",fallbackElement:"DXF"});
function updateDownload(){$("downloadSvg").disabled=!result||(result.warnings.length>0&&!$("acceptDxfLoss").checked);}
function clearResult(){revision++;result=null;preview.clear();$("dxfWarnings").replaceChildren();$("dxfConsentWrap").hidden=true;$("acceptDxfLoss").checked=false;updateDownload();}
bindFilePicker({
 button:$("openDxf"),input:$("dxfFile"),maxMiB:10,
 accepts:file=>/\.dxf$/i.test(file.name),rejectMessage:"Csak .dxf kiterjesztésű fájl fogadható el.",
 read:async file=>decodeDxfBytes(await file.arrayBuffer()),
 onSelect(file){clearResult();source="";fileName=file.name;$("dxfFileName").textContent=file.name;$("convertDxf").disabled=true;status("Fájl beolvasása…");},
 onLoad(text,file){source=text;$("convertDxf").disabled=false;status("A fájl betöltődött ("+Math.max(1,Math.round(file.size/1024)).toLocaleString("hu-HU")+" KiB), készen áll a konvertálásra.");},
 onError(error){status(error.message,"error");}
});
$("convertDxf").addEventListener("click",async()=>{
 clearResult();const current=revision;$("convertDxf").disabled=true;status("DXF feldolgozása…");await nextPaint();if(current!==revision)return;
 try{
  result=convertDxfToSvg(source,{title:fileName});preview.show(result.svg);
  const lossy=result.warnings.length>0;
  report(result.warnings.map(item=>({severity:"review",code:item.code,element:item.entity,message:item.message,action:"Ellenőrizd a forrásrajzban, és csak akkor töltsd le az SVG-t, ha az eltérés elfogadható."})));
  $("dxfConsentWrap").hidden=!lossy;updateDownload();
  status("Sikeres konverzió: "+result.entityCount+" entitás, "+result.layerCount+" réteg. Méret: "+result.boundsMm.width.toFixed(2)+" × "+result.boundsMm.height.toFixed(2)+" mm."+(lossy?" A letöltéshez hagyd jóvá a jelentésben felsorolt eltéréseket.":""),lossy?"":"success");
 }catch(error){
  clearResult();const message=error?.message||String(error);
  report([{severity:"blocking",code:error?.name||"DXF_IMPORT_ERROR",element:"DXF",message,action:"Ellenőrizd a DXF szerkezetét és mértékegységét ($INSUNITS), vagy mentsd újra ASCII DXF formátumban."}]);
  status("A konverzió nem sikerült: "+message,"error");
 }finally{$("convertDxf").disabled=false;}
});
$("acceptDxfLoss").addEventListener("change",updateDownload);
$("downloadSvg").addEventListener("click",()=>{if(result)downloadBlob(new Blob([result.svg],{type:"image/svg+xml;charset=utf-8"}),replaceExtension(fileName,/\.dxf$/i,".svg"));});
