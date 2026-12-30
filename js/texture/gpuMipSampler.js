import {inspectWebGLCapabilities} from "../meshWorkingSetBenchmark.js";
/** WebGL2 sampler for mipBleedAudit.js: uses the driver's own generateMipmap and bilinear filtering.
 * Each audit sample is drawn as one point into an RGBA8 target and read back. */
const VS=`#version 300 es
in vec2 aUv;uniform ivec2 uTarget;flat out vec2 vUv;
void main(){vUv=aUv;ivec2 p=ivec2(gl_VertexID%uTarget.x,gl_VertexID/uTarget.x);
gl_Position=vec4((vec2(p)+.5)/vec2(uTarget)*2.-1.,0.,1.);gl_PointSize=1.;}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2D;flat in vec2 vUv;uniform sampler2D uMap;uniform float uLevel;out vec4 color;
void main(){color=textureLod(uMap,vUv,uLevel);}`;
const SOFTWARE=/swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i;
export function describeGpu(gl){
 const info=gl.getExtension("WEBGL_debug_renderer_info");
 const renderer=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||""),vendor=String(gl.getParameter(info?info.UNMASKED_VENDOR_WEBGL:gl.VENDOR)||"");
 const software=SOFTWARE.test(renderer),identified=Boolean(info)&&Boolean(renderer)&&!/^webkit webgl$|^mozilla$/i.test(renderer);
 return Object.freeze({renderer,vendor,software,hardwareVerified:identified&&!software,capabilities:inspectWebGLCapabilities({getContext:()=>gl})});
}
export function createGpuMipSampler({size,planes,levels},{canvas=document.createElement("canvas")}={}){
 const gl=canvas.getContext("webgl2",{antialias:false,powerPreference:"high-performance"});
 if(!gl)throw new Error("WebGL2 nem érhető el ezen az eszközön.");
 const device=describeGpu(gl),dispose=()=>gl.getExtension("WEBGL_lose_context")?.loseContext();
 try{
  if(size>gl.getParameter(gl.MAX_TEXTURE_SIZE))throw new Error("A lightmap nagyobb a GPU maximális textúraméreténél.");
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){
   const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error("GPU audit shader: "+gl.getShaderInfoLog(shader));
   gl.attachShader(program,shader);
  }
  gl.bindAttribLocation(program,0,"aUv");gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error("GPU audit program: "+gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.disable(gl.DITHER);gl.disable(gl.BLEND);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  const clampAll=()=>{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);};
  const textures=planes.map(plane=>{
   const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,plane);gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,levels);clampAll();return texture;
  });
  const buffer=gl.createBuffer(),target=gl.createTexture(),framebuffer=gl.createFramebuffer();let uploaded=null,width=0,height=0;
  const upload=coords=>{
   const count=coords.length/2;width=Math.min(2048,count);height=Math.ceil(count/width);
   if(height>gl.getParameter(gl.MAX_TEXTURE_SIZE))throw new Error("Túl sok GPU auditminta.");
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,coords,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
   gl.bindTexture(gl.TEXTURE_2D,target);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);clampAll();
   gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error("A GPU audit céltextúrája hiányos.");
   gl.viewport(0,0,width,height);gl.uniform2i(gl.getUniformLocation(program,"uTarget"),width,height);uploaded=coords;
  };
  return{kind:"webgl2",device,sample(planeIndex,level,coords){
   if(uploaded!==coords)upload(coords);
   gl.bindTexture(gl.TEXTURE_2D,textures[planeIndex]);gl.uniform1f(gl.getUniformLocation(program,"uLevel"),level);
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.POINTS,0,coords.length/2);
   const out=new Uint8Array(width*height*4);gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,out);
   const error=gl.getError();if(error!==gl.NO_ERROR||gl.isContextLost())throw new Error("GPU audit hiba: "+(gl.isContextLost()?"elveszett WebGL-kontextus":"0x"+error.toString(16)));
   return out.subarray(0,coords.length*2);
  },dispose};
 }catch(error){dispose();throw error;}
}
