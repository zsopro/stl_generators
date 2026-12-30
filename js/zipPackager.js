/** Minimal ZIP store packager (no compression); suitable for small companion export files. */
const encoder=new TextEncoder();
const table=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t;})();
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
function u16(n){return[n&255,(n>>>8)&255];}function u32(n){return[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];}
export async function packageFilesAsZip(files,{filename="export.zip"}={}){
  if(!Array.isArray(files)||!files.length)throw new TypeError("ZIP: legalább egy fájl szükséges.");
  const local=[],central=[];let offset=0;
  for(const file of files){
    const name=encoder.encode(String(file.filename||file.name||"file.bin"));
    if(!name.length||name.length>65535||String(file.filename||file.name||"").split("/").includes(".."))throw new Error("ZIP: érvénytelen fájlnév.");
    const blob=file.blob instanceof Blob?file.blob:new Blob([file.content??""]);
    const data=new Uint8Array(await blob.arrayBuffer()),crc=crc32(data);
    const lh=new Uint8Array([80,75,3,4,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),0,0,...name]);
    local.push(lh,data);
    central.push(new Uint8Array([80,75,1,2,20,0,20,0,0,0,0,0,0,0,0,0,...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),0,0,0,0,0,0,0,0,...u32(0),...u32(offset),...name]));
    offset+=lh.length+data.length;
  }
  const centralSize=central.reduce((sum,item)=>sum+item.length,0);
  const end=new Uint8Array([80,75,5,6,0,0,0,0,...u16(files.length),...u16(files.length),...u32(centralSize),...u32(offset),0,0]);
  return {blob:new Blob([...local,...central,end],{type:"application/zip"}),filename};
}
