/**
 * M10.3 – klasszikus, determinisztikus portré-arcjelölt és landmark becslő.
 *
 * Nem neurális modell és nem biometrikus azonosító. Bőrszín-alapú komponens-
 * keresést, geometriai szűrést és lokális sötét kontrasztpontokat használ.
 * A landmarkok becslések; alacsony konfidencia esetén nem ad vissza arcot.
 */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const luminance = (r,g,b) => .2126*r + .7152*g + .0722*b;

export function detectPortraitFacialLandmarks(image, options = {}) {
  if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) ||
      image.width < 24 || image.height < 24 || !ArrayBuffer.isView(image.data) ||
      image.data.length !== image.width * image.height * 4) {
    throw new TypeError("Érvénytelen vagy túl kicsi RGBA kép az arcjelölt-elemzéshez.");
  }
  const {width,height,data}=image, total=width*height;
  const maxPixels = Number.isFinite(options.maxPixels) ? clamp(Math.floor(options.maxPixels), 4096, 2000000) : 500000;
  const scale = Math.max(1, Math.ceil(Math.sqrt(total/maxPixels)));
  const sw=Math.ceil(width/scale), sh=Math.ceil(height/scale), n=sw*sh;
  const skin=new Uint8Array(n), visited=new Uint8Array(n);
  for(let y=0;y<sh;y++) for(let x=0;x<sw;x++) {
    const sx=Math.min(width-1,x*scale), sy=Math.min(height-1,y*scale), i=(sy*width+sx)*4;
    const r=data[i],g=data[i+1],b=data[i+2], a=data[i+3];
    // Broad YCbCr skin gate; deliberately followed by shape and feature checks.
    const cb=128-.168736*r-.331264*g+.5*b;
    const cr=128+.5*r-.418688*g-.081312*b;
    skin[y*sw+x]=a>=32 && r>45 && g>20 && b>10 && cr>=132 && cr<=180 && cb>=70 && cb<=135 && r>=g*.88 ? 1:0;
  }
  const queue=new Int32Array(n), candidates=[];
  for(let seed=0;seed<n;seed++) {
    if(!skin[seed]||visited[seed]) continue;
    let head=0,tail=0,minX=sw,minY=sh,maxX=0,maxY=0,area=0,sumX=0,sumY=0;
    queue[tail++]=seed; visited[seed]=1;
    while(head<tail) {
      const p=queue[head++],x=p%sw,y=Math.floor(p/sw); area++;sumX+=x;sumY+=y;
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      const neighbors=[x>0?p-1:-1,x+1<sw?p+1:-1,y>0?p-sw:-1,y+1<sh?p+sw:-1];
      for(const q of neighbors) if(q>=0&&skin[q]&&!visited[q]) {visited[q]=1;queue[tail++]=q;}
    }
    const bw=maxX-minX+1,bh=maxY-minY+1,boxArea=bw*bh,aspect=bw/bh;
    const areaRatio=area/n, fill=area/boxArea;
    if(areaRatio<.012 || bw<8 || bh<10 || aspect<.48 || aspect>1.18 || fill<.30) continue;
    // Reject broad skin-colored background regions and implausible silhouettes.
    const shapeScore=clamp(1-Math.abs(aspect-.78)/.55,0,1);
    const fillScore=clamp((fill-.30)/.42,0,1);
    const sizeScore=clamp(areaRatio/.12,0,1);
    const cx=sumX/area, cy=sumY/area;
    const box={x:minX*scale,y:minY*scale,width:Math.min(width,(maxX+1)*scale)-minX*scale,height:Math.min(height,(maxY+1)*scale)-minY*scale};
    const feature=measureFacialContrast(data,width,height,box);
    const confidence=clamp(.20*shapeScore+.20*fillScore+.15*sizeScore+.45*feature.score,0,1);
    if(confidence < (options.minimumConfidence ?? .48)) continue;
    const fx=box.x, fy=box.y, fw=box.width, fh=box.height;
    candidates.push({
      bounds:box, confidence:Number(confidence.toFixed(3)),
      landmarks:{
        leftEye:{x:fx+fw*.32,y:fy+fh*.39,confidence:feature.eyePair},
        rightEye:{x:fx+fw*.68,y:fy+fh*.39,confidence:feature.eyePair},
        nose:{x:fx+fw*.50,y:fy+fh*.57,confidence:feature.midline},
        mouth:{x:fx+fw*.50,y:fy+fh*.76,confidence:feature.mouth}
      },
      method:"skin-component+symmetry+contrast-heuristic",
      warnings:["A landmarkok geometriai becslések, nem tanított arcpont-detektor eredményei."]
    });
  }
  candidates.sort((a,b)=>b.confidence-a.confidence);
  return {width,height,scale,candidates:candidates.slice(0,8),diagnostics:{
    skinCandidatePixels:skin.reduce((s,v)=>s+v,0),components:candidates.length,
    method:"classical-cv-heuristic",modelUsed:false
  }};
}

function measureFacialContrast(data,width,height,box) {
  const x0=Math.max(1,Math.floor(box.x)), y0=Math.max(1,Math.floor(box.y));
  const x1=Math.min(width-2,Math.ceil(box.x+box.width)), y1=Math.min(height-2,Math.ceil(box.y+box.height));
  const fw=Math.max(1,x1-x0), fh=Math.max(1,y1-y0);
  const dark=(nx,ny)=> {
    const x=Math.round(x0+nx*fw),y=Math.round(y0+ny*fh),i=(y*width+x)*4;
    return data[i+3]>=32 && luminance(data[i],data[i+1],data[i+2])<105;
  };
  const region=(cx,cy,rx,ry)=> {
    let count=0,total=0;
    for(let y=Math.max(y0,Math.floor(y0+cy*fh-ry*fh));y<Math.min(y1,Math.ceil(y0+cy*fh+ry*fh));y++)
      for(let x=Math.max(x0,Math.floor(x0+cx*fw-rx*fw));x<Math.min(x1,Math.ceil(x0+cx*fw+rx*fw));x++) {
        total++;const i=(y*width+x)*4;
        if(data[i+3]>=32&&luminance(data[i],data[i+1],data[i+2])<105) count++;
      }
    return total?count/total:0;
  };
  const le=region(.32,.39,.11,.07), re=region(.68,.39,.11,.07);
  const eyePair=clamp(Math.min(le,re)*12,0,1);
  const mid=region(.50,.57,.09,.13), midline=clamp(mid*8,0,1);
  const mouth=clamp(region(.50,.76,.17,.055)*10,0,1);
  return {eyePair,midline,mouth,score:clamp(.55*eyePair+.20*midline+.25*mouth,0,1)};
}
