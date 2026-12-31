/** Közös AutoCAD Color Index (ACI) leképezés mindkét DXF-irányhoz. */
const BASE=[[255,0,0],[255,255,0],[0,255,0],[0,255,255],[0,0,255],[255,0,255],[255,255,255],[128,128,128],[192,192,192]];
const GREYS=[51,80,105,130,190,255];
const VALUES=[255,165,127,76,38];
const hex=rgb=>"#"+rgb.map(v=>Math.round(v).toString(16).padStart(2,"0")).join("");

/** Az R2000 rétegszínhez legközelebbi alap ACI index (1–9); nem hex forrásnál 7. */
export function nearestAci(color){
 const raw=String(color??"").replace("#",""),full=raw.length===3||raw.length===4?raw.slice(0,3).split("").map(x=>x+x).join(""):raw;
 if(!/^[\da-f]{6}(?:[\da-f]{2})?$/i.test(full))return 7;
 const rgb=[0,2,4].map(i=>parseInt(full.slice(i,i+2),16));
 let index=7,best=Infinity;
 BASE.forEach((p,i)=>{const d=rgb.reduce((sum,v,k)=>sum+(v-p[k])**2,0);if(d<best){best=d;index=i+1;}});
 return index;
}

/** ACI index → SVG hex szín. A 7-es (háttérfüggő fehér/fekete) világos háttéren fekete. */
export function aciToHex(value){
 const index=Math.abs(Math.trunc(Number(value)));
 if(!(index>=1&&index<=255)||index===7)return "#000000";
 if(index<10)return hex(BASE[index-1]);
 if(index>=250)return hex(Array(3).fill(GREYS[index-250]));
 const hue=Math.floor((index-10)/10)*15/60,max=VALUES[Math.floor(index%10/2)],min=index%2?max/2:0;
 const channel=offset=>{const k=(offset+hue)%6;return min+(max-min)*Math.max(0,Math.min(1,Math.abs(k-3)-1));};
 return hex([channel(0),channel(4),channel(2)]);
}

/** 420-as csoportkód (24 bites true color) → SVG hex szín. */
export const trueColorToHex=value=>"#"+(Number(value)&0xffffff).toString(16).padStart(6,"0");
