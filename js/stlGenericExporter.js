/** Binary STL adapter for Generic Assets. Coordinates are already millimeters. */
function point(mesh,index){
  const i=index*3,p=mesh.positions,m=mesh.transform;
  const x=p[i],y=p[i+1],z=p[i+2];
  return m?[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]:[x,y,z];
}
function normal(a,b,c){
  const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const length=Math.hypot(...n)||1;return n.map(value=>value/length);
}
function safeName(value){return String(value||"asset").normalize("NFKD").replace(/[^a-zA-Z0-9_-]+/g,"_").replace(/^_+|_+$/g,"")||"asset";}
export function exportGenericAssetToSTL(asset,{filename=`${safeName(asset.name)}.stl`}={}){
  const triangleCount=asset.meshes.reduce((sum,mesh)=>sum+mesh.indices.length/3,0);
  if(!Number.isSafeInteger(triangleCount)||triangleCount>0xffffffff)throw new RangeError("STL: túl sok háromszög a bináris formátumhoz.");
  const buffer=new ArrayBuffer(84+triangleCount*50),bytes=new Uint8Array(buffer),view=new DataView(buffer);
  const header=new TextEncoder().encode("stl_generators Generic Asset binary STL; units=mm");
  bytes.set(header.subarray(0,80),0);view.setUint32(80,triangleCount,true);
  let offset=84;
  for(const mesh of asset.meshes)for(let i=0;i<mesh.indices.length;i+=3){
    const a=point(mesh,mesh.indices[i]),b=point(mesh,mesh.indices[i+1]),c=point(mesh,mesh.indices[i+2]),n=normal(a,b,c);
    for(const value of [...n,...a,...b,...c]){view.setFloat32(offset,value,true);offset+=4;}
    view.setUint16(offset,0,true);offset+=2;
  }
  return {blob:new Blob([buffer],{type:"model/stl"}),filename,metadata:{meshCount:asset.meshes.length,triangleCount,coordinateUnit:"mm",binary:true}};
}
