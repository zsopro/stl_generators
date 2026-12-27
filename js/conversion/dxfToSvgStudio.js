import {convertDxfToSvg} from "./dxfToSvg.js";
const fileInput=document.getElementById("dxfFile"),convertButton=document.getElementById("convertDxf"),downloadButton=document.getElementById("downloadSvg");
const status=document.getElementById("dxfStatus"),warnings=document.getElementById("dxfWarnings"),preview=document.getElementById("dxfPreview");
let source="",result=null,previewUrl=null;
function setStatus(message){status.textContent=message;}
function clearPreview(){if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;preview.replaceChildren();}
fileInput.addEventListener("change",()=>{
 source="";result=null;convertButton.disabled=!fileInput.files?.[0];downloadButton.disabled=true;warnings.textContent="";clearPreview();
 const file=fileInput.files?.[0];if(!file){setStatus("Válassz ki egy ASCII DXF fájlt.");return;}
 if(file.size>10*1024*1024){convertButton.disabled=true;setStatus("A fájl meghaladja a 10 MiB méretkorlátot.");return;}
 if(!/\.dxf$/i.test(file.name)){convertButton.disabled=true;setStatus("Csak .dxf kiterjesztésű fájl fogadható el.");return;}
 setStatus(file.name+" – "+file.size+" byte, készen áll a konvertálásra.");
});
convertButton.addEventListener("click",async()=>{
 const file=fileInput.files?.[0];if(!file)return;
 convertButton.disabled=true;downloadButton.disabled=true;setStatus("DXF feldolgozása…");warnings.textContent="";
 try{
  source=await file.text();result=convertDxfToSvg(source,{title:file.name});
  const blob=new Blob([result.svg],{type:"image/svg+xml"});previewUrl=URL.createObjectURL(blob);
  const image=document.createElement("img");image.alt="DXF-ből konvertált SVG előnézet";image.src=previewUrl;preview.replaceChildren(image);
  setStatus("Sikeres konverzió: "+result.entityCount+" entitás, "+result.layerCount+" réteg. Egység: "+result.units+". Méret: "+result.boundsMm.width.toFixed(2)+" × "+result.boundsMm.height.toFixed(2)+" mm.");
  warnings.textContent=result.warnings.length?result.warnings.map(item=>item.message).join("\n"):"Nincs ismert importfigyelmeztetés.";
  downloadButton.disabled=false;
 }catch(error){result=null;clearPreview();setStatus("A konverzió nem sikerült: "+(error?.message||String(error)));}
 finally{convertButton.disabled=false;}
});
downloadButton.addEventListener("click",()=>{
 if(!result)return;const blob=new Blob([result.svg],{type:"image/svg+xml;charset=utf-8"}),url=URL.createObjectURL(blob),anchor=document.createElement("a");
 anchor.href=url;anchor.download=(fileInput.files?.[0]?.name||"drawing").replace(/\.dxf$/i,"")+".svg";anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
