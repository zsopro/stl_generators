import {crc32} from "../zipPackager.js";
/** Dependency-free RGBA8 PNG encoder (uncompressed deflate blocks); works in Node, workers and browsers. */
const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
function chunk(type,data){
 const body=new Uint8Array(4+data.length);for(let i=0;i<4;i++)body[i]=type.charCodeAt(i);body.set(data,4);
 const out=new Uint8Array(body.length+8);out.set(be(data.length));out.set(body,4);out.set(be(crc32(body)),4+body.length);return out;
}
export function encodeRgbaPng(width,height,rgba){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||rgba?.length!==width*height*4)throw new TypeError("PNG: érvénytelen RGBA képméret.");
 const stride=width*4+1,raw=new Uint8Array(stride*height);
 for(let y=0;y<height;y++)raw.set(rgba.subarray(y*width*4,(y+1)*width*4),y*stride+1);
 const blocks=Math.ceil(raw.length/65535),z=new Uint8Array(2+raw.length+blocks*5+4);z.set([0x78,1]);let at=2,a=1,b=0;
 for(let i=0;i<raw.length;i+=65535){const part=raw.subarray(i,i+65535),n=part.length;z.set([i+n>=raw.length?1:0,n&255,n>>>8,~n&255,(~n>>>8)&255],at);z.set(part,at+5);at+=5+n;}
 for(const v of raw){a=(a+v)%65521;b=(b+a)%65521;}z.set(be(((b<<16)|a)>>>0),at);
 const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk("IHDR",new Uint8Array([...be(width),...be(height),8,6,0,0,0])),chunk("IDAT",z),chunk("IEND",new Uint8Array())];
 const out=new Uint8Array(parts.reduce((s,p)=>s+p.length,0));let o=0;for(const p of parts){out.set(p,o);o+=p.length;}return out;
}
