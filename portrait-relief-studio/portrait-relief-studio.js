import { calculateLuminance } from "../js/imageAnalysis.js";

const fileInput=document.getElementById("portraitFile");
const sourceCanvas=document.getElementById("sourceCanvas");
const depthCanvas=document.getElementById("depthCanvas");
const sourceCtx=sourceCanvas.getContext("2d",{willReadFrequently:true});
const depthCtx=depthCanvas.getContext("2d",{willReadFrequently:true});
const statusEl=document.getElementById("processingStatus");
const downloadButton=document.getElementById("downloadDepth");
const sourcePlaceholder=document.getElementById("sourcePlaceholder");
const depthPlaceholder=document.getElementById("depthPlaceholder");
const controls={
  brightness:document.getElementById("brightness"),
  contrast:document.getElementById("contrast"),
  depth:document.getElementById("depth"),
  invert:document.getElementById("invert")
};
let sourceBitmap=null;
let sourceObjectUrl=null;
let lastDepthImage=null;

function setStatus(message){statusEl.textContent=message;}
function updateLabels(){
  document.getElementById("brightnessValue").textContent=String(controls.brightness.value);
  document.getElementById("contrastValue").textContent=controls.contrast.value+"%";
  document.getElementById("depthValue").textContent=controls.depth.value+" mm";
}
function fitSize(width,height,maxSide=1600){
  const scale=Math.min(1,maxSide/Math.max(width,height));
  return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};
}
function renderDepth(){
  if(!sourceBitmap)return;
  const size=fitSize(sourceBitmap.width,sourceBitmap.height);
  sourceCanvas.width=depthCanvas.width=size.width;
  sourceCanvas.height=depthCanvas.height=size.height;
  sourceCtx.clearRect(0,0,size.width,size.height);
  sourceCtx.drawImage(sourceBitmap,0,0,size.width,size.height);
  const input=sourceCtx.getImageData(0,0,size.width,size.height);
  const output=depthCtx.createImageData(size.width,size.height);
  const brightness=Number(controls.brightness.value);
  const contrast=Number(controls.contrast.value)/100;
  const maxDepth=Number(controls.depth.value);
  const invert=controls.invert.checked;
  const pixels=input.data,target=output.data;
  const histogram=new Uint32Array(256);
  for(let i=0;i<pixels.length;i+=4){
    const lum=calculateLuminance(pixels[i],pixels[i+1],pixels[i+2]);
    const adjusted=Math.max(0,Math.min(255,(lum-127.5)*contrast+127.5+brightness));
    const tone=Math.round(adjusted);
    histogram[tone]++;
    const normalized=tone/255;
    const mapped=Math.round((invert?1-normalized:normalized)*255);
    target[i]=target[i+1]=target[i+2]=mapped;
    target[i+3]=pixels[i+3];
  }
  depthCtx.putImageData(output,0,0);
  lastDepthImage=output;
  downloadButton.disabled=false;
  sourceCanvas.style.display=depthCanvas.style.display="block";
  sourcePlaceholder.hidden=depthPlaceholder.hidden=true;
  const nonTransparent=pixels.length/4;
  let occupied=0;
  for(const count of histogram)occupied+=count>0?1:0;
  setStatus(`Elkészült: ${size.width} × ${size.height} px · ${nonTransparent.toLocaleString("hu-HU")} pixel · ${occupied} tónusszint.`);
  updateLabels();
}
fileInput.addEventListener("change",async()=>{
  const file=fileInput.files?.[0];
  if(!file)return;
  if(!/^image\/(png|jpeg|webp)$/.test(file.type)){setStatus("Nem támogatott képformátum. PNG, JPG vagy WebP fájlt válassz.");return;}
  if(sourceObjectUrl)URL.revokeObjectURL(sourceObjectUrl);
  sourceObjectUrl=URL.createObjectURL(file);
  try{
    const bitmap=await createImageBitmap(file);
    sourceBitmap=bitmap;
    document.getElementById("portraitFileName").textContent=file.name;
    renderDepth();
  }catch(error){sourceBitmap=null;downloadButton.disabled=true;setStatus("A képfájl nem olvasható: "+(error?.message||"ismeretlen hiba"));}
});
Object.values(controls).forEach(control=>control.addEventListener("input",renderDepth));
document.getElementById("resetSettings").addEventListener("click",()=>{
  controls.brightness.value="0";controls.contrast.value="100";controls.depth.value="8";controls.invert.checked=false;renderDepth();
});
downloadButton.addEventListener("click",()=>{
  if(!lastDepthImage)return;
  depthCanvas.toBlob(blob=>{
    if(!blob){setStatus("A PNG export nem sikerült.");return;}
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="portrait-depth-map.png";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
    setStatus("A mélységtérkép PNG exportja elkészült.");
  },"image/png");
});
window.addEventListener("beforeunload",()=>{if(sourceObjectUrl)URL.revokeObjectURL(sourceObjectUrl);sourceBitmap?.close?.();});
updateLabels();
