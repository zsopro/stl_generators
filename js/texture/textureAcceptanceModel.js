import {createGenericAsset} from "../genericAssetCore.js";
import {encodeRgbaPng} from "../image/pngEncoder.js";
import {applyBaseColorTexture,createBaseColorTexture} from "./materialTexture.js";
/** Closed 40×30×20 mm box with one flat colour per side and an asymmetric "F" on each.
 * A swapped side reveals wrong UV assignment; a mirrored/upside-down F reveals a flipped U/V axis. */
export const ACCEPTANCE_FACES=Object.freeze([
 ["felső (+Z)","piros","#D62828",[4,5,6,7]],["alsó (−Z)","fehér","#F2F2F2",[1,0,3,2]],["elöl (−Y)","kék","#1D4ED8",[0,1,5,4]],
 ["hátul (+Y)","zöld","#15803D",[2,3,7,6]],["jobb (+X)","sárga","#FACC15",[1,2,6,5]],["bal (−X)","lila","#7E22CE",[3,0,4,7]]
].map(([side,colorName,color,corners])=>Object.freeze({side,colorName,color,corners})));
/** Six sides plus the black letter: the slicer must be set to at least this many colours. */
export const ACCEPTANCE_COLOR_COUNT=ACCEPTANCE_FACES.length+1;
// Bambu Studio háromszögenként egy színt vesz fel. A 24×24-es rács vonalai a kép színhatáraira esnek,
// így nincs két színt fedő háromszög. Egység: a cella 1/32 része.
const UNIT=32,INSET=4,GRID=UNIT-2*INSET,STROKE=3,LEFT=8,TOP=7;
const F=["11111","10000","11110","10000","10000","10000"];
export function createTextureAcceptanceAsset({cell=128}={}){
 if(!Number.isInteger(cell)||cell<32||cell>1024||cell%UNIT)throw new RangeError("cell must be a multiple of 32 in [32, 1024].");
 const width=cell*3,height=cell*2,rgba=new Uint8Array(width*height*4),corner=[[0,0,0],[40,0,0],[40,30,0],[0,30,0],[0,0,20],[40,0,20],[40,30,20],[0,30,20]];
 const positions=[],uvs=[],indices=[];
 ACCEPTANCE_FACES.forEach((face,index)=>{
  const column=index%3,row=Math.floor(index/3),rgb=[1,3,5].map(i=>parseInt(face.color.slice(i,i+2),16));
  for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
   const gx=Math.floor((x*UNIT/cell-LEFT)/STROKE),gy=Math.floor((y*UNIT/cell-TOP)/STROKE),ink=F[gy]?.[gx]==="1",at=((row*cell+y)*width+column*cell+x)*4;
   rgba.set(ink?[20,20,20,255]:[...rgb,255],at);
  }
  const base=positions.length/3;const [p,q,,r]=face.corners.map(id=>corner[id]);
  for(let j=0;j<=GRID;j++)for(let i=0;i<=GRID;i++){
   for(let k=0;k<3;k++)positions.push(p[k]+(q[k]-p[k])*i/GRID+(r[k]-p[k])*j/GRID);
   uvs.push((column+(INSET+i)/UNIT)/3,(1-row+(INSET+j)/UNIT)/2);
   if(i<GRID&&j<GRID){const a=base+j*(GRID+1)+i,b=a+1,d=a+GRID+1,c=d+1;indices.push(a,b,c,a,c,d);}
  }
 });
 const asset=createGenericAsset({id:"texture-acceptance",name:"textura_teszt",source:{type:"acceptance-fixture"},meshes:[{name:"textura_teszt",positions,indices,uvs}]});
 return applyBaseColorTexture(asset,createBaseColorTexture(encodeRgbaPng(width,height,rgba),"textura_teszt"));
}
