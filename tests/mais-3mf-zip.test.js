import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { readThreeMFZipEntries } from "../js/threeMFValidator.js";

const table=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);t[n]=c>>>0;}return t;})();
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
function concat(parts){const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let o=0;for(const p of parts){out.set(p,o);o+=p.length;}return out;}
function u16(v){const b=new Uint8Array(2);new DataView(b.buffer).setUint16(0,v,true);return b;}
function u32(v){const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,v>>>0,true);return b;}
function zip(name,text,{deflate=false,descriptor=false,badCrc=false}={}){
 const encoder=new TextEncoder(),nameBytes=encoder.encode(name),data=encoder.encode(text);
 const compressed=deflate?new Uint8Array(deflateRawSync(data)):data,crc=crc32(data),flags=0x0800|(descriptor?8:0),method=deflate?8:0;
 const local=concat([u32(0x04034b50),u16(20),u16(flags),u16(method),u16(0),u16(0),u32(descriptor?0:(badCrc?crc^1:crc)),u32(descriptor?0:compressed.length),u32(descriptor?0:data.length),u16(nameBytes.length),u16(0),nameBytes,compressed]);
 const descriptorBytes=descriptor?concat([u32(0x08074b50),u32(crc),u32(compressed.length),u32(data.length)]):new Uint8Array();
 const centralOffset=local.length+descriptorBytes.length,central=concat([u32(0x02014b50),u16(20),u16(20),u16(flags),u16(method),u16(0),u16(0),u32(badCrc?crc^1:crc),u32(compressed.length),u32(data.length),u16(nameBytes.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(0),nameBytes]);
 const eocd=concat([u32(0x06054b50),u16(0),u16(0),u16(1),u16(1),u32(central.length),u32(centralOffset),u16(0)]);
 return concat([local,descriptorBytes,central,eocd]);
}
test("3MF ZIP reader accepts stored entries and verifies CRC",async()=>{
 const entries=await readThreeMFZipEntries(zip("3D/3dmodel.model","model"));
 assert.equal(new TextDecoder().decode(entries.get("3D/3dmodel.model")),"model");
});
test("3MF ZIP reader accepts DEFLATE entries with data descriptors",async()=>{
 const entries=await readThreeMFZipEntries(zip("3D/3dmodel.model","compressed model",{deflate:true,descriptor:true}));
 assert.equal(new TextDecoder().decode(entries.get("3D/3dmodel.model")),"compressed model");
});
test("3MF ZIP reader rejects CRC mismatch and truncation",async()=>{
 await assert.rejects(()=>readThreeMFZipEntries(zip("part.txt","bad",{badCrc:true})),/CRC/);
 const bytes=zip("part.txt","truncated");
 await assert.rejects(()=>readThreeMFZipEntries(bytes.slice(0,-8)),/központi könyvtár|ZIP/);
});
