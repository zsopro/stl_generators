/**
 * Image palette optimizer: deterministic weighted k-means plus Floyd-Steinberg dithering.
 * Palette colors represent actual user filament colors; dithering only simulates optical blends.
 */
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
const dist2 = (a, b) => {
  const dr=a[0]-b[0], dg=a[1]-b[1], db=a[2]-b[2];
  return dr*dr*0.30 + dg*dg*0.59 + db*db*0.11;
};
const readColor = (hex) => {
  const s=String(hex||"").replace("#","");
  return s.length===6 ? [parseInt(s.slice(0,2),16),parseInt(s.slice(2,4),16),parseInt(s.slice(4,6),16)] : [255,255,255];
};
const toHex = c => "#"+c.map(v=>clamp(v).toString(16).padStart(2,"0")).join("").toUpperCase();

export function suggestPalette(rgbGrid, count=4) {
  const k=Math.max(2,Math.min(16,Math.round(count)||4));
  const histogram=new Map();
  for(let i=0;i<rgbGrid.length;i+=3){
    const c=[rgbGrid[i],rgbGrid[i+1],rgbGrid[i+2]];
    const key=c.map(v=>Math.round(v/8)*8).join(",");
    const item=histogram.get(key)||{c:[0,0,0],w:0};
    item.c[0]+=c[0]; item.c[1]+=c[1]; item.c[2]+=c[2]; item.w++;
    histogram.set(key,item);
  }
  const samples=Array.from(histogram.values(),v=>({c:v.c.map(x=>x/v.w),w:v.w}));
  if(!samples.length) return Array.from({length:k},()=>"#FFFFFF");
  const centers=[samples.reduce((best,s)=>s.w>best.w?s:best,samples[0]).c.slice()];
  while(centers.length<k){
    let best=samples[0], bestScore=-1;
    for(const s of samples){
      const nearest=Math.min(...centers.map(c=>dist2(s.c,c)));
      const score=nearest*s.w;
      if(score>bestScore){bestScore=score;best=s;}
    }
    centers.push(best.c.slice());
  }
  for(let pass=0;pass<18;pass++){
    const sums=centers.map(()=>[0,0,0,0]);
    for(const s of samples){
      let bi=0,bd=Infinity;
      for(let j=0;j<centers.length;j++){const d=dist2(s.c,centers[j]);if(d<bd){bd=d;bi=j;}}
      const a=sums[bi]; a[0]+=s.c[0]*s.w; a[1]+=s.c[1]*s.w; a[2]+=s.c[2]*s.w; a[3]+=s.w;
    }
    for(let j=0;j<centers.length;j++) if(sums[j][3]) centers[j]=sums[j].slice(0,3).map(v=>v/sums[j][3]);
  }
  return centers.map(toHex);
}

export function quantizeImage(rgbGrid, cols, rows, paletteHex, useDither=true) {
  const palette=paletteHex.map(readColor);
  const count=palette.length, n=cols*rows;
  const indices=new Uint8Array(n), rgb=new Uint8Array(n*3);
  const work=useDither?new Float32Array(rgbGrid):null;
  const nearest=(r,g,b)=>{
    let best=0,bd=Infinity;
    for(let j=0;j<count;j++){const d=dist2([r,g,b],palette[j]);if(d<bd){bd=d;best=j;}}
    return best;
  };
  for(let y=0;y<rows;y++) for(let x=0;x<cols;x++){
    const p=y*cols+x, q=p*3;
    const r=clamp(work?work[q]:rgbGrid[q]),g=clamp(work?work[q+1]:rgbGrid[q+1]),b=clamp(work?work[q+2]:rgbGrid[q+2]);
    const id=nearest(r,g,b),c=palette[id];
    indices[p]=id; rgb[q]=c[0];rgb[q+1]=c[1];rgb[q+2]=c[2];
    if(work){
      const er=r-c[0],eg=g-c[1],eb=b-c[2];
      const add=(xx,yy,f)=>{if(xx<0||xx>=cols||yy<0||yy>=rows)return;const z=(yy*cols+xx)*3;work[z]+=er*f;work[z+1]+=eg*f;work[z+2]+=eb*f;};
      add(x+1,y,7/16);add(x-1,y+1,3/16);add(x,y+1,5/16);add(x+1,y+1,1/16);
    }
  }
  return {palette:paletteHex.slice(),paletteRgb:palette,indices,rgb};
}

export function nearestPaletteIndex(hex, paletteHex) {
  const target=readColor(hex);
  let best=0,bd=Infinity;
  paletteHex.forEach((item,i)=>{const d=dist2(target,readColor(item));if(d<bd){bd=d;best=i;}});
  return best;
}
