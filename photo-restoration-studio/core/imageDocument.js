/** PHR 2.0-01 shared image document model.
 * Source pixels are copied on ingress and exposed only through defensive copies.
 * Pixel buffers are interleaved; supported spaces are sRGB, linear-sRGB, CMYK,
 * Lab (D50), and YCbCr. No implicit color conversion is performed.
 */
export const IMAGE_DOCUMENT_SCHEMA = "2.0.0";
export const COLOR_SPACES = Object.freeze(["srgb","linear-srgb","cmyk","lab-d50","ycbcr"]);
export const SAMPLE_FORMATS = Object.freeze(["uint8","uint16","float32"]);
const isObject = v => v && typeof v === "object" && !Array.isArray(v);
const copy = v => structuredClone(v);
const channelCount = space => space === "cmyk" ? 4 : 3;
const typed = (format, data) => format === "uint8" ? data instanceof Uint8Array || data instanceof Uint8ClampedArray : format === "uint16" ? data instanceof Uint16Array : data instanceof Float32Array;
function validatePixels({width,height,data,colorSpace="srgb",sampleFormat="uint8",alpha=false}) {
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1) throw new TypeError("A képméret pozitív egész szám legyen.");
  if(!COLOR_SPACES.includes(colorSpace)) throw new TypeError("Nem támogatott színtér.");
  if(!SAMPLE_FORMATS.includes(sampleFormat)||!typed(sampleFormat,data)) throw new TypeError("A pixelpuffer típusa nem egyezik a bitmélységgel.");
  const channels=channelCount(colorSpace)+(alpha?1:0);
  if(data.length!==width*height*channels) throw new RangeError("A pixelpuffer mérete nem egyezik a képmérettel és csatornaszámmal.");
  if(sampleFormat==="float32") for(let i=0;i<data.length;i++) if(!Number.isFinite(data[i])) throw new TypeError("A lebegőpontos képadat NaN vagy végtelen értéket tartalmaz.");
  return {width,height,channels};
}
function clonePixels(frame) {
  const C=frame.data.constructor;
  return {width:frame.width,height:frame.height,data:new C(frame.data),colorSpace:frame.colorSpace,sampleFormat:frame.sampleFormat,alpha:frame.alpha};
}
export function createImageFrame(input,{frameId="frame-0",timestamp=null}={}) {
  const frame={...input,colorSpace:input.colorSpace||"srgb",sampleFormat:input.sampleFormat||"uint8",alpha:Boolean(input.alpha)};
  validatePixels(frame);
  return Object.freeze({...clonePixels(frame),frameId:String(frameId),timestamp});
}
export function createImageRegion({regionId, x,y,width,height,kind="selection",confidence=null}={}) {
  if(!regionId||![x,y,width,height].every(Number.isFinite)||x<0||y<0||width<=0||height<=0) throw new TypeError("Érvénytelen képrégió.");
  if(confidence!==null&&(!Number.isFinite(confidence)||confidence<0||confidence>1)) throw new RangeError("A régió bizonyossága 0 és 1 közé essen.");
  return Object.freeze({regionId:String(regionId),x,y,width,height,kind:String(kind),confidence});
}
export function createMask({maskId,width,height,data,kind="protection",source="user"}={}) {
  if(!maskId||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||!(data instanceof Uint8Array||data instanceof Uint8ClampedArray)||data.length!==width*height) throw new TypeError("Érvénytelen maszk.");
  return Object.freeze({maskId:String(maskId),width,height,data:new Uint8Array(data),kind,source});
}
export function createLayer({layerId,frameId,kind="raster",visible=true,opacity=1,blendMode="normal",metadata={}}={}) {
  if(!layerId||!frameId||!Number.isFinite(opacity)||opacity<0||opacity>1) throw new TypeError("Érvénytelen réteg.");
  return Object.freeze({layerId:String(layerId),frameId:String(frameId),kind,visible:Boolean(visible),opacity,blendMode,metadata:copy(metadata)});
}
export function createTransform({transformId, matrix=[1,0,0,1,0,0],kind="affine"}={}) {
  if(!transformId||!Array.isArray(matrix)||matrix.length!==6||!matrix.every(Number.isFinite)) throw new TypeError("Érvénytelen 2D affin transzformáció.");
  const [a,b,c,d,e,f]=matrix,det=a*d-b*c;
  if(Math.abs(det)<1e-12) throw new RangeError("A transzformáció nem invertálható.");
  return Object.freeze({transformId:String(transformId),kind,matrix:[...matrix]});
}
export function createImageDocument({documentId,sourceName="",mimeType="application/octet-stream",frames,metadata={},iccProfile=null,provenance=[]}={}) {
  if(!documentId||!Array.isArray(frames)||!frames.length) throw new TypeError("Dokumentumazonosító és legalább egy képkocka szükséges.");
  const safeFrames=frames.map((f,i)=>createImageFrame(f,{frameId:f.frameId||`frame-${i}`,timestamp:f.timestamp??null}));
  const dimensions=safeFrames[0];
  if(safeFrames.some(f=>f.width!==dimensions.width||f.height!==dimensions.height)) throw new RangeError("Egy dokumentum képkockáinak azonos vászonméretűnek kell lenniük.");
  return Object.freeze({schemaVersion:IMAGE_DOCUMENT_SCHEMA,documentId:String(documentId),source:{name:String(sourceName),mimeType:String(mimeType),readOnly:true},width:dimensions.width,height:dimensions.height,frames:safeFrames,metadata:copy(metadata),iccProfile:iccProfile?new Uint8Array(iccProfile):null,provenance:copy(provenance),createdAt:new Date().toISOString()});
}
export function readFrame(document,frameId,{copyData=true}={}) {
  const frame=document?.frames?.find(f=>f.frameId===frameId);
  if(!frame) throw new RangeError("A képkocka nem található.");
  return copyData?clonePixels(frame):Object.freeze({width:frame.width,height:frame.height,colorSpace:frame.colorSpace,sampleFormat:frame.sampleFormat,alpha:frame.alpha,frameId:frame.frameId,timestamp:frame.timestamp});
}
export function normalizeMetadata(metadata={}) {
  const source=copy(metadata);
  const orientation=Number(source.orientation??1);
  if(!Number.isInteger(orientation)||orientation<1||orientation>8) throw new RangeError("Érvénytelen EXIF orientáció.");
  return {...source,orientation,exif:source.exif??null,xmp:source.xmp??null,iptc:source.iptc??null};
}
export function rgbToXyz(r,g,b) {
  const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
  r=lin(r);g=lin(g);b=lin(b);
  return [r*.4124564+g*.3575761+b*.1804375,r*.2126729+g*.7151522+b*.072175,b*.0193339+g*.119192+b*.9503041];
}
export function xyzToLab(x,y,z) {
  const f=v=>v>216/24389?Math.cbrt(v):(841/108)*v+4/29;
  const fx=f(x/.95047),fy=f(y),fz=f(z/1.08883);
  return [116*fy-16,500*(fx-fy),200*(fy-fz)];
}
export function rgbToLab(r,g,b){return xyzToLab(...rgbToXyz(r,g,b));}
export function labToXyz(L,a,b) {
  const fy=(L+16)/116,fx=fy+a/500,fz=fy-b/200;
  const f=v=>v**3>216/24389?v**3:(116*v-16)/(24389/27);
  return [f(fx)*.95047,f(fy),f(fz)*1.08883];
}
export function xyzToRgb(x,y,z) {
  let r=x*3.2404542-y*1.5371385-z*.4985314,g=-x*.969266+y*1.8760108+z*.041556,b=x*.0556434-y*.2040259+z*1.0572252;
  const enc=v=>255*(v<=.0031308?12.92*v:1.055*Math.max(0,v)**(1/2.4)-.055);
  return [enc(r),enc(g),enc(b)].map(v=>Math.max(0,Math.min(255,v)));
}
export function labToRgb(L,a,b){return xyzToRgb(...labToXyz(L,a,b));}
export function rgbToYCbCr(r,g,b){return [.299*r+.587*g+.114*b,128-.168736*r-.331264*g+.5*b,128+.5*r-.418688*g-.081312*b];}
export function yCbCrToRgb(y,cb,cr){return [y+1.402*(cr-128),y-.344136*(cb-128)-.714136*(cr-128),y+1.772*(cb-128)].map(v=>Math.max(0,Math.min(255,v)));}
export function rgbToCmyk(r,g,b){const k=1-Math.max(r,g,b)/255;if(k>=1)return [0,0,0,1];return [(1-r/255-k)/(1-k),(1-g/255-k)/(1-k),(1-b/255-k)/(1-k),k];}
export function cmykToRgb(c,m,y,k){return [255*(1-c)*(1-k),255*(1-m)*(1-k),255*(1-y)*(1-k)];}
export class ImageVersionGraph {
  #nodes=new Map(); #head=null;
  constructor(sourceFrame,{sourceHash}) {
    if(!sourceHash||!/^[a-f0-9]{64}$/i.test(sourceHash)) throw new TypeError("A forrás SHA-256 hash kötelező.");
    const frame=createImageFrame(sourceFrame,{frameId:"source"});
    this.#nodes.set("v0",Object.freeze({versionId:"v0",parentId:null,kind:"source",sourceHash:sourceHash.toLowerCase(),frame,createdAt:new Date().toISOString(),operation:null}));
    this.#head="v0";
  }
  get head(){return this.#nodes.get(this.#head).versionId;}
  get lastGood(){return this.#nodes.get(this.#head);}
  getVersion(id){const v=this.#nodes.get(id);return v?{...v,frame:clonePixels(v.frame)}:null;}
  commit(frame,{operation,parameters={},qa={accepted:true},provenance={}}={}) {
    if(!operation||typeof operation!=="string") throw new TypeError("A verzióművelet neve kötelező.");
    if(qa.accepted!==true) return {committed:false,reason:"qa-rejected",head:this.#head};
    const current=this.#nodes.get(this.#head),candidate=createImageFrame(frame,{frameId:`frame-${this.#nodes.size}`});
    if(candidate.width!==current.frame.width||candidate.height!==current.frame.height) return {committed:false,reason:"canvas-mismatch",head:this.#head};
    const versionId=`v${this.#nodes.size}`;
    this.#nodes.set(versionId,Object.freeze({versionId,parentId:this.#head,kind:"candidate",frame:candidate,operation,parameters:copy(parameters),qa:copy(qa),provenance:copy(provenance),createdAt:new Date().toISOString()}));
    this.#head=versionId; return {committed:true,versionId,head:this.#head};
  }
  rollback(versionId){if(!this.#nodes.has(versionId))throw new RangeError("A visszaállítási verzió nem található.");this.#head=versionId;return this.getVersion(versionId);}
  history(){return [...this.#nodes.values()].map(({frame,...node})=>({...node,active:node.versionId===this.#head}));}
}
