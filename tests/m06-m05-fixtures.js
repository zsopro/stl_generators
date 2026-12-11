export function makeM05RingFixture(size=64) {
  const data=new Uint8ClampedArray(size*size*4),cx=(size-1)/2,cy=(size-1)/2;
  const outer=size*0.42,inner=size*0.16;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=x-cx,dy=y-cy,d=Math.hypot(dx,dy),i=(y*size+x)*4;
    if(d>outer)continue;
    const value=d<inner?245:28;
    data[i]=data[i+1]=data[i+2]=value;data[i+3]=255;
  }
  return {width:size,height:size,data,metadata:{
    stage:"M05-prepared",shapeId:"circle",sourceWidth:1920,sourceHeight:1920,
    rasterScale:size/1920,innerMarginPx:0,zoomPct:100,offsetXPct:0,offsetYPct:0,flipHorizontal:false
  }};
}

export function makeM05ColorFixture(size=48) {
  const data=new Uint8ClampedArray(size*size*4),cx=(size-1)/2,cy=(size-1)/2,radius=size*0.44;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=x-cx,dy=y-cy;if(Math.hypot(dx,dy)>radius)continue;
    const i=(y*size+x)*4;
    if(x<size/2){data[i]=220;data[i+1]=70;data[i+2]=45;}
    else{data[i]=35;data[i+1]=95;data[i+2]=210;}
    data[i+3]=255;
  }
  return {width:size,height:size,data,metadata:{
    stage:"M05-prepared",shapeId:"circle",sourceWidth:1200,sourceHeight:900,
    rasterScale:size/1200,zoomPct:112,offsetXPct:-4,offsetYPct:2,flipHorizontal:true
  }};
}
