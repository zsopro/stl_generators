import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { buildPrimitiveGeometry } from "./primitiveGeometry.js";

/** Dedicated adapter for the parametrical editor. Keeps source document data outside Three.js. */
export class ParametricViewportAdapter {
  constructor(container, { onSelect = () => {}, onTransformPreview = () => {}, onTransformStart = () => {}, onTransformCommit = () => {} } = {}) {
    this.container=container; this.callbacks={onSelect,onTransformPreview,onTransformStart,onTransformCommit};
    this.objects=new Map(); this.selectedId=null; this.dragStart=null; this.disposed=false; this.activeTool="select";
    const width=Math.max(1,container.clientWidth),height=Math.max(1,container.clientHeight);
    this.scene=new THREE.Scene(); this.scene.background=new THREE.Color(0x101520);
    this.camera=new THREE.PerspectiveCamera(42,width/height,.1,5000);
    this.camera.up.set(0,0,1); this.camera.position.set(145,-175,125);
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2)); this.renderer.setSize(width,height);
    this.renderer.shadowMap.enabled=true; this.renderer.domElement.style.touchAction="none"; this.renderer.domElement.setAttribute("aria-label","Interaktív 3D munkaterület");
    container.querySelector("#viewportLoading")?.remove();
    container.prepend(this.renderer.domElement);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement); this.controls.enableDamping=true; this.controls.dampingFactor=.075; this.controls.target.set(0,0,8); this.controls.screenSpacePanning=true; this.controls.touches.ONE=THREE.TOUCH.ROTATE; this.controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;
    this.scene.add(new THREE.HemisphereLight(0xdce7ff,0x263044,1.35));
    const key=new THREE.DirectionalLight(0xffffff,2.1);key.position.set(90,-110,150);key.castShadow=true;this.scene.add(key);
    const fill=new THREE.DirectionalLight(0x9ab8ff,.65);fill.position.set(-90,80,40);this.scene.add(fill);
    const grid=new THREE.GridHelper(200,40,0x46516a,0x293347);grid.rotation.x=Math.PI/2;grid.position.z=-.12;this.scene.add(grid);
    this.world=new THREE.Group();this.scene.add(this.world);
    this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();
    this.transform=new TransformControls(this.camera,this.renderer.domElement);this.transform.setSpace("world");this.scene.add(this.transform.getHelper());
    this.transform.addEventListener("dragging-changed",event=>{this.controls.enabled=!event.value;});
    this.transform.addEventListener("mouseDown",()=>{const object=this.selectedId&&this.objects.get(this.selectedId);if(object){this.dragStart=this.readTransform(object);this.callbacks.onTransformStart(this.selectedId);}});
    this.transform.addEventListener("objectChange",()=>{const object=this.transform.object;if(object){object.updateMatrix();this.callbacks.onTransformPreview(object.userData.parametricId,this.readTransform(object));}});
    this.transform.addEventListener("mouseUp",()=>{if(this.selectedId&&this.dragStart){const object=this.objects.get(this.selectedId);this.callbacks.onTransformCommit(this.selectedId,this.dragStart,this.readTransform(object));this.dragStart=null;}});
    this.transform.setMode("translate");
    this.pointerDown=null;
    this.renderer.domElement.addEventListener("pointerdown",event=>{this.pointerDown={x:event.clientX,y:event.clientY};});
    this.renderer.domElement.addEventListener("pointerup",event=>this.handlePointerUp(event));
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);
    this.animate();
  }
  readTransform(object){return {position:object.position.toArray(),rotationDeg:[object.rotation.x,object.rotation.y,object.rotation.z].map(v=>v*180/Math.PI),scale:object.scale.toArray()};}
  syncScene(scene){
    const live=new Set(scene.objects.map(item=>item.id));
    for(const [id,mesh] of this.objects){if(!live.has(id)){this.world.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();this.objects.delete(id);}}
    for(const item of scene.objects){
      let mesh=this.objects.get(item.id);const geometryKey=item.type==="mesh"?`${item.id}:${item.metadata?.sourceRevision??item.metadata?.geometryRevision??"mesh"}:${item.meshData.positions.length}:${item.meshData.indices.length}`:JSON.stringify([item.type,item.parameters]);
      if(!mesh||mesh.userData.geometryKey!==geometryKey){
        if(mesh){this.world.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}
        const raw=item.type==="mesh"?buildPrimitiveGeometry("mesh",item.meshData):buildPrimitiveGeometry(item.type,item.parameters),geometry=new THREE.BufferGeometry();
        geometry.setAttribute("position",new THREE.BufferAttribute(new Float32Array(raw.positions),3));geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(raw.indices),1));geometry.computeVertexNormals();
        const material=new THREE.MeshStandardMaterial({color:0xb7c94a,roughness:.48,metalness:.08});mesh=new THREE.Mesh(geometry,material);mesh.userData.parametricId=item.id;mesh.userData.geometryKey=geometryKey;mesh.castShadow=true;mesh.receiveShadow=true;this.world.add(mesh);this.objects.set(item.id,mesh);
      }
      mesh.name=item.name;mesh.position.fromArray(item.transform.position);mesh.rotation.set(...item.transform.rotationDeg.map(v=>v*Math.PI/180));mesh.scale.fromArray(item.transform.scale);mesh.visible=item.visible;mesh.userData.locked=item.locked;
      mesh.material.color.set(item.color||"#B7C94A");
    }
    this.select(scene.objects.some(item=>item.id===this.selectedId)?this.selectedId:null);
  }
  select(selection){const ids=Array.isArray(selection)?selection:(selection?[selection]:[]);this.selectedId=ids.length===1?ids[0]:null;const object=this.selectedId&&this.objects.get(this.selectedId);if(object&&!object.userData.locked)this.transform.attach(object);else this.transform.detach();const selected=new Set(ids);for(const [key,mesh] of this.objects){mesh.material.emissive.set(selected.has(key)?0x28350a:0x000000);mesh.material.emissiveIntensity=selected.has(key)?.55:0;} }
  setTool(tool){if(["translate","rotate","scale"].includes(tool))this.transform.setMode(tool);else this.transform.detach();}
  handlePointerUp(event){
    if(!this.pointerDown||Math.hypot(event.clientX-this.pointerDown.x,event.clientY-this.pointerDown.y)>5){this.pointerDown=null;return;}
    this.pointerDown=null;const rect=this.renderer.domElement.getBoundingClientRect();this.pointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);
    const hits=this.raycaster.intersectObjects([...this.objects.values()].filter(item=>item.visible),false);const id=hits[0]?.object.userData.parametricId||null;this.callbacks.onSelect(id,event.shiftKey);
  }
  focus(id){const object=id&&this.objects.get(id);if(!object)return;const box=new THREE.Box3().setFromObject(object),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),distance=Math.max(size.length()*2.6,45);this.controls.target.copy(center);this.camera.position.copy(center).add(new THREE.Vector3(distance*.85,-distance,distance*.75));this.controls.update();}
  home(){this.controls.target.set(0,0,8);this.camera.position.set(145,-175,125);this.controls.update();}
  top(){this.controls.target.set(0,0,0);this.camera.position.set(0,0,240);this.camera.up.set(0,1,0);this.camera.lookAt(0,0,0);this.controls.update();this.camera.up.set(0,0,1);}
  resize(){if(this.disposed)return;const w=Math.max(1,this.container.clientWidth),h=Math.max(1,this.container.clientHeight);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h);}
  animate(){if(this.disposed)return;this.frame=requestAnimationFrame(()=>this.animate());this.controls.update();this.renderer.render(this.scene,this.camera);}
  dispose(){this.disposed=true;cancelAnimationFrame(this.frame);this.resizeObserver?.disconnect();this.controls.dispose();const transformHelper=this.transform.getHelper?.();this.transform.disconnect?.();transformHelper?.traverse?.(child=>{child.geometry?.dispose?.();if(Array.isArray(child.material))child.material.forEach(material=>material.dispose?.());else child.material?.dispose?.();});if(transformHelper)this.scene.remove(transformHelper);for(const mesh of this.objects.values()){mesh.geometry.dispose();mesh.material.dispose();}this.renderer.dispose();this.container.replaceChildren();}
}
