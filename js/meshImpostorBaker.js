export function createImpostorViewDirections(views=8){
 if(!Number.isInteger(views)||views<4||views>32)throw new RangeError("Impostor views must be an integer in [4, 32].");
 const goldenAngle=Math.PI*(3-Math.sqrt(5));
 return Object.freeze(Array.from({length:views},(_,index)=>{
  const z=1-2*(index+.5)/views,radius=Math.sqrt(Math.max(0,1-z*z)),azimuth=index*goldenAngle;
  const direction=Object.freeze([Math.cos(azimuth)*radius,Math.sin(azimuth)*radius,z]);
  return Object.freeze({index,azimuth,elevation:Math.asin(z),direction});
 }));
}
/** Capture a transparent multi-view sprite atlas from an existing Three.js Object3D.
 * This is an offline preview asset; runtime view selection and billboard replacement are separate.
 */
export async function captureMeshImpostorAtlas(renderer,object3D,{resolution=256,views=8,columns=4,backgroundAlpha=0}={}){
 if(!renderer?.isWebGLRenderer||!object3D?.isObject3D)throw new TypeError("A WebGLRenderer and Object3D are required.");
 if(!Number.isInteger(resolution)||resolution<32||resolution>2048)throw new RangeError("Resolution must be in [32, 2048].");
 if(!Number.isInteger(columns)||columns<1||columns>views)throw new RangeError("Columns must be between 1 and views.");
 if(!Number.isFinite(backgroundAlpha)||backgroundAlpha<0||backgroundAlpha>1)throw new RangeError("backgroundAlpha must be in [0,1].");
 const THREE=await import("three");
 const directions=createImpostorViewDirections(views),rows=Math.ceil(views/columns);
 const scene=new THREE.Scene();scene.background=null;
 const root=object3D.clone(true);scene.add(root);
 scene.add(new THREE.HemisphereLight(0xffffff,0x334155,2));
 const key=new THREE.DirectionalLight(0xffffff,2);key.position.set(2,-3,4);scene.add(key);
 const bounds=new THREE.Box3().setFromObject(root);if(bounds.isEmpty())throw new Error("Cannot capture an empty model.");
 const sphere=bounds.getBoundingSphere(new THREE.Sphere()),radius=Math.max(sphere.radius,1e-4);
 const camera=new THREE.OrthographicCamera(-radius*1.12,radius*1.12,radius*1.12,-radius*1.12,.001,radius*8);
 const target=new THREE.WebGLRenderTarget(resolution,resolution,{format:THREE.RGBAFormat,type:THREE.UnsignedByteType,depthBuffer:true});
 const pixels=new Uint8Array(resolution*resolution*4);
 const canvas=typeof OffscreenCanvas!=="undefined"?new OffscreenCanvas(columns*resolution,rows*resolution):document.createElement("canvas");
 canvas.width=columns*resolution;canvas.height=rows*resolution;
 const context=canvas.getContext("2d");if(!context)throw new Error("2D canvas is unavailable.");
 const image=context.createImageData(resolution,resolution);
 const previousTarget=renderer.getRenderTarget(),previousColor=renderer.getClearColor(new THREE.Color()),previousAlpha=renderer.getClearAlpha(),previousAutoClear=renderer.autoClear;
 try{
  renderer.autoClear=true;renderer.setClearColor(0x000000,backgroundAlpha);
  for(const view of directions){
   const direction=new THREE.Vector3(...view.direction).normalize();
   camera.position.copy(sphere.center).addScaledVector(direction,radius*4);
   camera.up.set(Math.abs(direction.z)>.92?0:0,Math.abs(direction.z)>.92?1:0,Math.abs(direction.z)>.92?0:1);camera.lookAt(sphere.center);camera.updateProjectionMatrix();
   renderer.setRenderTarget(target);renderer.clear(true,true,true);renderer.render(scene,camera);
   renderer.readRenderTargetPixels(target,0,0,resolution,resolution,pixels);
   for(let y=0;y<resolution;y++)for(let x=0;x<resolution;x++){
    const source=((resolution-1-y)*resolution+x)*4,dest=(y*resolution+x)*4;
    image.data[dest]=pixels[source];image.data[dest+1]=pixels[source+1];image.data[dest+2]=pixels[source+2];image.data[dest+3]=pixels[source+3];
   }
   context.putImageData(image,(view.index%columns)*resolution,Math.floor(view.index/columns)*resolution);
  }
  const blob=canvas.convertToBlob?await canvas.convertToBlob({type:"image/png"}):await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("Impostor PNG encoding failed.")),"image/png"));
  return Object.freeze({blob,width:canvas.width,height:canvas.height,frameWidth:resolution,frameHeight:resolution,views,columns,rows,directions,report:Object.freeze({status:"complete",views,resolution,columns,rows,transparentBackground:backgroundAlpha===0,sourceBounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},limitations:["The baker creates the multi-view sprite atlas; runtime billboard selection must be provided by the consuming viewer.","Lighting/material appearance depends on the supplied Object3D materials and the capture lights.","No depth impostor or normal impostor channel is generated."]})});
 }finally{
  renderer.setRenderTarget(previousTarget);renderer.setClearColor(previousColor,previousAlpha);renderer.autoClear=previousAutoClear;target.dispose();
  root.traverse(node=>{if(node.geometry!==undefined){}});
 }
}
