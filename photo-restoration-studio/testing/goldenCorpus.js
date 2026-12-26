/** Deterministic synthetic photo-like fixtures. No third-party or personal photos are bundled. */
export function createGoldenFixture({width=96,height=72,seed=17,damage="scratch"}={}) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<16||height<16||width*height>16_000_000) throw new RangeError("Invalid fixture dimensions");
  let state=seed>>>0; const random=()=>{state=(1664525*state+1013904223)>>>0;return state/4294967296;};
  const clean=new Uint8ClampedArray(width*height*4), damaged=new Uint8ClampedArray(width*height*4), mask=new Uint8Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4;const grain=(random()-.5)*8;const vignette=1-.22*Math.hypot((x-width/2)/(width/2),(y-height/2)/(height/2));const checker=((Math.floor(x/9)+Math.floor(y/9))%2)*9;const v=Math.max(0,Math.min(255,Math.round((70+110*x/width+checker+grain)*vignette)));clean[i]=v;clean[i+1]=Math.min(255,v+4);clean[i+2]=Math.max(0,v-5);clean[i+3]=255;}
  damaged.set(clean);
  const mark=(x,y)=>{if(x<0||y<0||x>=width||y>=height)return;mask[y*width+x]=255;const i=(y*width+x)*4;damaged[i]=damaged[i+1]=damaged[i+2]=damage==="dark"?18:245;};
  if(damage==="scratch"||damage==="dark"){for(let t=0;t<Math.min(width,height)-8;t++){const x=Math.floor(width*.2+t*.55),y=Math.floor(height*.25+t*.32);for(let w=-1;w<=1;w++)mark(x+w,y);}}
  else if(damage==="dust"){for(const [x,y] of [[12,13],[width-18,19],[width/2,height/2]])for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)mark(x+dx,y+dy);}
  else if(damage==="crease"){for(let x=Math.floor(width*.25);x<width*.72;x++)for(let w=-1;w<=1;w++)mark(x,Math.floor(height*.65)+w);}
  else throw new TypeError("Unsupported damage class");
  return {clean:{width,height,data:clean},damaged:{width,height,data:damaged},damageMask:{width,height,data:mask},metadata:{synthetic:true,seed,damage,width,height,license:"Generated in code; no external image assets"}};
}
export function scoreRestoration(clean,damaged,restored,mask){
  for(const im of [damaged,restored,mask])if(im.width!==clean.width||im.height!==clean.height)throw new RangeError("Image dimensions must match");
  let damageBefore=0,damageAfter=0,cleanDrift=0,damageN=0,cleanN=0;
  for(let p=0;p<clean.width*clean.height;p++){const i=p*4;let eb=0,ea=0,ec=0;for(let c=0;c<3;c++){eb+=Math.abs(damaged.data[i+c]-clean.data[i+c]);ea+=Math.abs(restored.data[i+c]-clean.data[i+c]);ec+=Math.abs(restored.data[i+c]-clean.data[i+c]);}if(mask.data[p]){damageBefore+=eb/3;damageAfter+=ea/3;damageN++;}else{cleanDrift+=ec/3;cleanN++;}}
  const before=damageN?damageBefore/damageN:0,after=damageN?damageAfter/damageN:0;
  return {damageMaeBefore:before,damageMaeAfter:after,damageImprovement:before-after,cleanRegionMae:cleanN?cleanDrift/cleanN:0,damagePixels:damageN,cleanPixels:cleanN};
}
