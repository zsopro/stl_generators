import test from "node:test";
import assert from "node:assert/strict";
import {createVariants} from "../photo-restoration-studio/variants/planner.js";

function damagedFixture(){
  const width=48,height=32,data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,v=90+Math.round(x*1.1+y*.7);
    data[i]=v;data[i+1]=v;data[i+2]=v;data[i+3]=255;
  }
  // A synthetic narrow dark scratch on a smooth photographic-like background.
  for(let y=3;y<29;y++){const i=(y*width+23)*4;data[i]=12;data[i+1]=12;data[i+2]=12;}
  return {width,height,data};
}
test("A/B/C variants run distinct bounded repair strategies and preserve canvas/alpha",()=>{
  const source=damagedFixture(),before=new Uint8ClampedArray(source.data);
  const variants=createVariants(source,{repair:true,detail:true});
  assert.deepEqual(variants.map(v=>v.id),["A","B","C"]);
  assert.deepEqual(source.data,before,"source buffer must remain unchanged");
  for(const v of variants){
    assert.equal(v.image.width,source.width);assert.equal(v.image.height,source.height);
    for(let i=3;i<source.data.length;i+=4)assert.equal(v.image.data[i],source.data[i],"alpha must remain unchanged");
    assert.ok(v.repair.candidatePixels>0,"synthetic scratch must be detected");
    assert.ok(v.metrics.changedPixels>0,"variant must produce visible pixel changes");
  }
  assert.notDeepEqual(variants[0].image.data,variants[1].image.data);
  assert.notDeepEqual(variants[1].image.data,variants[2].image.data);
});
test("repair-off mode never claims that damage was reconstructed",()=>{
  const variants=createVariants(damagedFixture(),{repair:false,detail:false});
  assert.ok(variants.every(v=>v.repair.repairedPixels===0));
  assert.ok(variants.every(v=>v.repair.reason==="no-candidates"||v.repair.reason==="repair-disabled"));
});
