/**
 * M10.6 – reprodukálható előtte/utána portré-részletvesztés és kontrasztmérés.
 * Ez mérőeszköz, nem állítja, hogy a kép esztétikailag vagy anatómiailag jobb.
 */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lum=(d,i)=>.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];
function validateShape(image,label){
 if(!image||!Number.isInteger(image.width)||!Number.isInteger(image.height)||image.width<1||image.height<1||
 !ArrayBuffer.isView(image.data))throw new TypeError("Érvénytelen "+label+" RGBA kép.");
}
function validatePixels(image,label){
 if(image.data.length!==image.width*image.height*4)throw new TypeError("Érvénytelen "+label+" RGBA képpuffer méret.");
}
function gradient(values,w,h,x,y){
 const at=(px,py)=>values[Math.max(0,Math.min(h-1,py))*w+Math.max(0,Math.min(w-1,px))];
 const gx=-at(x-1,y-1)+at(x+1,y-1)-2*at(x-1,y)+2*at(x+1,y)-at(x-1,y+1)+at(x+1,y+1);
 const gy=-at(x-1,y-1)-2*at(x,y-1)-at(x+1,y-1)+at(x-1,y+1)+2*at(x,y+1)+at(x+1,y+1);
 return Math.hypot(gx,gy)/4;
}
export function comparePortraitProcessing(reference,processed,options={}){
 validateShape(reference,"referencia");validateShape(processed,"feldolgozott");
 // Compare declared image dimensions before checking backing-buffer lengths: a stale
 // pixel buffer must not mask the more fundamental reference/processed size mismatch.
 if(reference.width!==processed.width||reference.height!==processed.height)throw new RangeError("Az összehasonlított képek mérete eltér.");
 validatePixels(reference,"referencia");validatePixels(processed,"feldolgozott");
 const {width,height}=reference,n=width*height,mask=options.regionMask;
 if(mask&&mask.length!==n)throw new TypeError("A régiómaszk mérete nem egyezik a képpel.");
 const a=new Float32Array(n),b=new Float32Array(n);
 let count=0,sumA=0,sumB=0,sqA=0,sqB=0,squaredError=0,absoluteError=0,changed=0;
 let edgeA=0,edgeB=0,edgePairs=0,highA=0,highB=0;
 for(let p=0;p<n;p++){
  if(mask&&mask[p]<128)continue;
  const i=p*4;if(reference.data[i+3]<16||processed.data[i+3]<16)continue;
  a[p]=lum(reference.data,i);b[p]=lum(processed.data,i);
  const delta=b[p]-a[p];count++;sumA+=a[p];sumB+=b[p];sqA+=a[p]*a[p];sqB+=b[p]*b[p];
  squaredError+=delta*delta;absoluteError+=Math.abs(delta);if(Math.abs(delta)>.5)changed++;
 }
 if(!count)throw new RangeError("Nincs közös, vizsgálható képpont a megadott régióban.");
 const meanA=sumA/count,meanB=sumB/count;
 const stdA=Math.sqrt(Math.max(0,sqA/count-meanA*meanA)),stdB=Math.sqrt(Math.max(0,sqB/count-meanB*meanB));
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
  const p=y*width+x;if(mask&&mask[p]<128)continue;
  const i=p*4;if(reference.data[i+3]<16||processed.data[i+3]<16)continue;
  edgeA+=gradient(a,width,height,x,y);edgeB+=gradient(b,width,height,x,y);
  highA+=Math.abs(a[p]-(a[p-1]+a[p+1]+a[p-width]+a[p+width])/4);
  highB+=Math.abs(b[p]-(b[p-1]+b[p+1]+b[p-width]+b[p+width])/4);edgePairs++;
 }
 const avgEdgeA=edgePairs?edgeA/edgePairs:0,avgEdgeB=edgePairs?edgeB/edgePairs:0;
 const avgHighA=edgePairs?highA/edgePairs:0,avgHighB=edgePairs?highB/edgePairs:0;
 const ratio=(x,y)=>x<1e-8?(y<1e-8?1:null):y/x;
 return Object.freeze({
  width,height,analyzedPixels:count,changedPixelRatio:changed/count,
  meanAbsoluteLuminanceError:absoluteError/count,rootMeanSquareError:Math.sqrt(squaredError/count),
  reference:{meanLuminance:meanA,standardDeviation:stdA,averageSobelMagnitude:avgEdgeA,highFrequencyResidual:avgHighA},
  processed:{meanLuminance:meanB,standardDeviation:stdB,averageSobelMagnitude:avgEdgeB,highFrequencyResidual:avgHighB},
  retention:{
   contrast:ratio(stdA,stdB),edgeStrength:ratio(avgEdgeA,avgEdgeB),highFrequencyDetail:ratio(avgHighA,avgHighB)
  },
  interpretation:"A retention érték 1 körül változatlan mértéket jelez; 1 alatt csökkenést, 1 felett növekedést. A nagyobb érték nem automatikusan jobb."
 });
}
