/** Közös, nem exportálható háromszög-kiemelés a 3D nézetekhez (kijelölés, javítási eltérés). */
export function createTriangleOverlay(THREE,positions,{color=0x8b5cf6,opacity=.48,name="triangle-overlay",renderOrder=0}={}) {
  if(!positions?.length)return null;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.BufferAttribute(positions instanceof Float32Array?positions:Float32Array.from(positions),3));
  const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const overlay=new THREE.Mesh(geometry,material);
  overlay.name=name;overlay.renderOrder=renderOrder;overlay.userData.nonExportable=true;
  return overlay;
}
/** Eltávolít és felszabadít egy overlayt vagy overlay-csoportot. */
export function disposeOverlay(object) {
  if(!object)return null;
  object.parent?.remove(object);
  object.traverse(node=>{node.geometry?.dispose();for(const material of [node.material].flat())material?.dispose();});
  return null;
}
