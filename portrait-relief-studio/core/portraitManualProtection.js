/**
 * M10.4 – kézi arcrészlet-védelem és lokális korrekciós ecset.
 * A maszk 0..255 értékű védelmi súlyt tárol; a művelet visszafordítható delta-listát ad.
 */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(Number(v))?Number(v):a));

export function createPortraitProtectionMask(width,height,initial=0) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>100000000)
    throw new RangeError("Érvénytelen védelmi maszk méret.");
  const mask=new Uint8Array(width*height); mask.fill(Math.round(clamp(initial,0,255))); return mask;
}

export function paintPortraitProtectionStroke(mask,width,height,points,options={}) {
  if(!(mask instanceof Uint8Array)||!Number.isInteger(width)||!Number.isInteger(height)||mask.length!==width*height)
    throw new TypeError("A védelmi maszk mérete vagy típusa érvénytelen.");
  if(!Array.isArray(points)||!points.length||points.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.y)))
    throw new TypeError("Az ecsetvonás legalább egy érvényes képpont-koordinátát igényel.");
  const radius=clamp(options.radius??12,1,512), strength=clamp(options.strength??1,0,1);
  const hardness=clamp(options.hardness??.65,0,1), mode=options.mode==="erase"?"erase":"protect";
  const target=mode==="protect"?255:0, changed=new Map();
  const stamp=(cx,cy)=>{
    const x0=Math.max(0,Math.floor(cx-radius)),x1=Math.min(width-1,Math.ceil(cx+radius));
    const y0=Math.max(0,Math.floor(cy-radius)),y1=Math.min(height-1,Math.ceil(cy+radius));
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) {
      const d=Math.hypot(x-cx,y-cy); if(d>radius) continue;
      const t=1-d/radius, falloff=hardness+(1-hardness)*t;
      // Erasing is intentionally coverage-based: a full-strength erase clears
      // the complete protected footprint, while protect strokes retain soft falloff.
      const amount=strength*(mode==="erase"?1:falloff), index=y*width+x, before=mask[index];
      const after=Math.round(before+(target-before)*amount);
      if(after!==before) {if(!changed.has(index)) changed.set(index,before);mask[index]=after;}
    }
  };
  if(points.length===1) stamp(points[0].x,points[0].y);
  else for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],distance=Math.hypot(b.x-a.x,b.y-a.y);
    const steps=Math.max(1,Math.ceil(distance/Math.max(1,radius*.35)));
    for(let s=0;s<=steps;s++){const t=s/steps;stamp(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t);}
  }
  return {mask,delta:Array.from(changed,([index,before])=>({index,before,after:mask[index]})),changedPixels:changed.size,mode};
}

export function restorePortraitProtectionStroke(mask,delta,direction="undo") {
  if(!(mask instanceof Uint8Array)||!Array.isArray(delta)) throw new TypeError("Érvénytelen ecsetelőzmény.");
  for(const entry of delta) {
    if(!Number.isInteger(entry?.index)||entry.index<0||entry.index>=mask.length||
       !Number.isInteger(entry.before)||!Number.isInteger(entry.after)) throw new TypeError("Hibás ecset-delta elem.");
    mask[entry.index]=direction==="redo"?entry.after:entry.before;
  }
  return mask;
}
