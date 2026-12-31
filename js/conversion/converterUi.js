/** Az SVG → DXF és a DXF → SVG oldal közös felületi építőelemei. */
const MIB=1024*1024;
const SEVERITY_CLASS={blocking:"error",review:"review",success:"success"};
const MAX_LISTED_ELEMENTS=5;

export function createStatus(element){
 return(message,type="")=>{element.textContent=message;element.className=("sdx-status "+type).trim();};
}

/** Azonos hibák összevonása, hogy sok objektumnál is áttekinthető maradjon a jelentés. */
export function groupIssues(items){
 const groups=new Map();
 for(const item of items){
  const key=JSON.stringify([item.severity,item.code,item.message,item.action]);
  const group=groups.get(key)||{...item,count:0,elements:new Set()};
  group.count++;group.elements.add(item.element||"");groups.set(key,group);
 }
 return[...groups.values()].map(group=>{
  const elements=[...group.elements].filter(Boolean),hidden=elements.length-MAX_LISTED_ELEMENTS;
  return{...group,elements,element:elements.slice(0,MAX_LISTED_ELEMENTS).join(", ")+(hidden>0?" … (+"+hidden+")":"")};
 });
}

export function renderReport(list,items,{emptyMessage="Nem találtunk konverziót blokkoló hibát.",fallbackElement="SVG"}={}){
 const node=(tag,text,className="")=>{const element=document.createElement(tag);element.textContent=text;if(className)element.className=className;return element;};
 if(!items.length){list.replaceChildren(node("li",emptyMessage,"success"));return;}
 list.replaceChildren(...groupIssues(items).map(issue=>{
  const li=node("li","",SEVERITY_CLASS[issue.severity]||"");
  li.append(node("b",(issue.code||"Figyelmeztetés")+" · "+(issue.element||fallbackElement)+(issue.count>1?" · "+issue.count+" db":"")),node("span",issue.message),node("div","Teendő: "+(issue.action||"Ellenőrizd az érintett elemet."),"sdx-note"));
  return li;
 }));
}

/** SVG-előnézet egy vagy több tárolóban, egyetlen kezelt objektum-URL-lel. */
export function createSvgPreview(hosts,alt){
 let url=null;
 const clear=()=>{if(url)URL.revokeObjectURL(url);url=null;for(const host of hosts)host.replaceChildren();};
 window.addEventListener("pagehide",event=>{if(!event.persisted)clear();});
 return{clear,show(svg){
  clear();url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));
  for(const host of hosts){
   const image=document.createElement("img");image.alt=alt;
   image.addEventListener("error",()=>{const note=document.createElement("span");note.className="sdx-muted";note.textContent="Az előnézet nem jeleníthető meg.";image.replaceWith(note);});
   image.src=url;host.append(image);
  }
 }};
}

/**
 * Fájlválasztó gomb + rejtett input. Ugyanaz a fájl javítás után újra kiválasztható,
 * és egy lassan beolvasott korábbi fájl nem írhatja felül a később választottat.
 */
export function bindFilePicker({button,input,maxMiB,accepts,rejectMessage,read=file=>file.text(),onSelect,onLoad,onError}){
 let selection=0;
 button.addEventListener("click",()=>{input.value="";input.click();});
 input.addEventListener("change",async()=>{
  const file=input.files?.[0];if(!file)return;
  const current=++selection;onSelect(file);
  if(!accepts(file)){onError(new TypeError(rejectMessage));return;}
  if(file.size>maxMiB*MIB){onError(new RangeError("A fájl meghaladja a "+maxMiB+" MiB méretkorlátot. Csökkentsd a méretét, majd próbáld újra."));return;}
  try{
   const text=await read(file);if(current!==selection)return;
   if(!text.trim())throw new Error("A fájl üres.");
   onLoad(text,file);
  }catch(error){if(current===selection)onError(new Error("A fájl nem olvasható: "+(error?.message||String(error))));}
 });
}

/** Két képkocka várakozás: a „folyamatban” állapot kirajzolódik a szinkron feldolgozás előtt. */
export const nextPaint=()=>new Promise(resolve=>{
 if(document.visibilityState==="hidden"){resolve();return;}
 requestAnimationFrame(()=>requestAnimationFrame(resolve));
});
export const replaceExtension=(name,from,to)=>(name.replace(from,"")||"rajz")+to;
