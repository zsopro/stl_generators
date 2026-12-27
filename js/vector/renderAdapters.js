/**
 * M07.4 – renderer-independent adapter contract plus Canvas 2D and Three.js
 * renderers. Geometry remains in Vector Document coordinates (millimeters).
 * Image resolution is injected; this module never fetches external resources.
 */
const REQUIRED_ADAPTER_METHODS = ["render", "clear", "dispose"];

export function validateVectorRenderAdapter(adapter) {
  const missing = REQUIRED_ADAPTER_METHODS.filter(name => typeof adapter?.[name] !== "function");
  if (missing.length) throw new TypeError("Vector render adapter is missing: " + missing.join(", "));
  return adapter;
}

export function renderVectorDocument(adapter, document, target, options = {}) {
  validateVectorRenderAdapter(adapter);
  if (!document || !Array.isArray(document.objects)) throw new TypeError("A Vector Document with an objects array is required.");
  return adapter.render(document, target, options);
}

const isFinitePoint = point => Number.isFinite(point?.x) && Number.isFinite(point?.y);
function objectPoints(object) {
  if (Array.isArray(object.points)) return object.points.filter(isFinitePoint);
  const x = Number(object.x) || 0, y = Number(object.y) || 0;
  const w = Number(object.w) || 0, h = Number(object.h) || 0;
  if (object.type === "line") return [{x,y},{x:x+w,y:y+h}];
  if (object.type === "ellipse") {
    return Array.from({length:64},(_,i)=>{
      const angle=i*Math.PI*2/64;
      return {x:x+w/2+Math.cos(angle)*Math.abs(w/2),y:y+h/2+Math.sin(angle)*Math.abs(h/2)};
    });
  }
  if (["rect","roundedRect"].includes(object.type)) return [{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
  return [];
}
function drawPath2D(context, points, closed = false) {
  if (!points?.length) return false;
  context.moveTo(points[0].x, points[0].y);
  for (let i=0;i<points.length-(closed?0:1);i++) {
    const a=points[i],b=points[(i+1)%points.length];
    if (a.out || b.in) {
      const c1=a.out||a,c2=b.in||b;
      context.bezierCurveTo(c1.x,c1.y,c2.x,c2.y,b.x,b.y);
    } else context.lineTo(b.x,b.y);
  }
  if (closed) context.closePath();
  return true;
}
function layerVisible(document, object) {
  if (!object.layerId) return true;
  const layer=document.layers?.find(item=>item.id===object.layerId);
  return !layer || layer.visible !== false;
}
function canvasStyle(context, object, opacity = 1) {
  context.globalAlpha=opacity*(Number.isFinite(object.opacity)?object.opacity:1);
  context.lineWidth=Math.max(0,Number(object.strokeWidth)||0.5);
  context.lineCap=object.strokeLinecap||"round";
  context.lineJoin=object.strokeLinejoin||"round";
}
function paintCanvasPath(context, object, {fill=true,stroke=true}={}) {
  const fillColor=object.fill??"none",strokeColor=object.stroke??"none";
  if(fill&&fillColor!=="none"&&(object.fillOpacity??1)>0){
    context.globalAlpha=(object.opacity??1)*(object.fillOpacity??1);
    context.fillStyle=fillColor;context.fill("evenodd");
  }
  if(stroke&&strokeColor!=="none"&&(object.strokeOpacity??1)>0){
    context.globalAlpha=(object.opacity??1)*(object.strokeOpacity??1);
    context.strokeStyle=strokeColor;context.stroke();
  }
}
export function createCanvas2DRenderAdapter({imageResolver=null}={}) {
  const adapter={
    kind:"canvas-2d",version:1,
    render(document,canvas,{scale=1,offsetX=0,offsetY=0,clear=true}={}) {
      const context=typeof canvas?.getContext==="function"?canvas.getContext("2d"):canvas;
      if(!context)throw new TypeError("Canvas 2D context is required.");
      if(!Number.isFinite(scale)||scale<=0||!Number.isFinite(offsetX)||!Number.isFinite(offsetY))throw new TypeError("Canvas viewport transform must be finite and scale must be positive.");
      if(clear&&typeof context.clearRect==="function")context.clearRect(0,0,canvas.width||0,canvas.height||0);
      context.save();context.translate(offsetX,offsetY);context.scale(scale,scale);
      let rendered=0;const warnings=[];
      try{
        for(const object of document.objects){
          if(!layerVisible(document,object)||object.visible===false)continue;
          context.save();
          try{
            const cx=(Number(object.x)||0)+(Number(object.w)||0)/2,cy=(Number(object.y)||0)+(Number(object.h)||0)/2;
            if(object.rotation){context.translate(cx,cy);context.rotate(object.rotation*Math.PI/180);context.translate(-cx,-cy);}
            canvasStyle(context,object);
            if(object.type==="image"){
              const image=imageResolver?.(object);
              if(image)context.drawImage(image,object.x,object.y,object.w,object.h);
              else warnings.push({objectId:object.id,code:"image.unresolved"});
              rendered++;continue;
            }
            if(object.type==="text"){
              const size=Math.max(0.1,Number(object.fontSize)||16);
              context.font=`${object.fontStyle||"normal"} ${object.fontWeight||"normal"} ${size}px ${object.fontFamily||"Arial"}`;
              context.textAlign=object.textAnchor==="middle"?"center":object.textAnchor==="end"?"right":"left";
              context.textBaseline=object.dominantBaseline==="middle"?"middle":"alphabetic";
              if(object.fill&&object.fill!=="none"){context.globalAlpha=(object.opacity??1)*(object.fillOpacity??1);context.fillStyle=object.fill;context.fillText(object.text||"",object.x,object.y+size);}
              if(object.stroke&&object.stroke!=="none"){context.globalAlpha=(object.opacity??1)*(object.strokeOpacity??1);context.strokeStyle=object.stroke;context.strokeText(object.text||"",object.x,object.y+size);}
              rendered++;continue;
            }
            if(object.type==="compoundPath"){
              context.beginPath();
              for(const ring of object.rings||[])drawPath2D(context,ring.points,true);
              paintCanvasPath(context,object);rendered++;continue;
            }
            if(object.type==="roundedRect"&&typeof context.roundRect==="function"){
              const radius=Math.max(0,Math.min(Number(object.cornerRadius)||4,Math.abs(object.w)/2,Math.abs(object.h)/2));
              context.beginPath();context.roundRect(object.x,object.y,object.w,object.h,radius);
            }else{
              const points=objectPoints(object),closed=object.closed===true||["rect","roundedRect","ellipse","polygon","star"].includes(object.type);
              if(points.length<2){warnings.push({objectId:object.id,code:"geometry.unsupported"});continue;}
              context.beginPath();drawPath2D(context,points,closed);
            }
            paintCanvasPath(context,object,{fill:object.type!=="line"&&!["polyline","freehand","bezier"].includes(object.type)||object.closed,stroke:true});
            rendered++;
          }finally{context.restore();}
        }
      }finally{context.restore();}
      return {adapter:adapter.kind,rendered,warnings};
    },
    clear(target){
      const context=typeof target?.getContext==="function"?target.getContext("2d"):target;
      if(!context)throw new TypeError("Canvas 2D context is required.");
      context.clearRect(0,0,target.width||0,target.height||0);
    },
    dispose(){return true;}
  };
  return Object.freeze(validateVectorRenderAdapter(adapter));
}

function threePoints(THREE, points, z) {
  return points.map(point=>new THREE.Vector3(point.x,point.y,z));
}
function appendThreePath(path, points, closed) {
  if (!points?.length) return false;
  path.moveTo(points[0].x,points[0].y);
  for(let i=0;i<points.length-(closed?0:1);i++){
    const a=points[i],b=points[(i+1)%points.length];
    if(a.out||b.in){const c1=a.out||a,c2=b.in||b;path.bezierCurveTo(c1.x,c1.y,c2.x,c2.y,b.x,b.y);}
    else path.lineTo(b.x,b.y);
  }
  if(closed)path.closePath?.();
  return true;
}
function disposeThreeObject(group) {
  for(const child of [...(group.children||[])]){
    child.geometry?.dispose?.();
    const materials=Array.isArray(child.material)?child.material:[child.material];
    for(const material of materials)material?.dispose?.();
    group.remove?.(child);
  }
}
export function createThreeVectorRenderAdapter(THREE) {
  const required=["Group","Shape","Path","ShapeGeometry","BufferGeometry","Vector3","MeshBasicMaterial","LineBasicMaterial","Mesh","Line","LineLoop"];
  const missing=required.filter(name=>typeof THREE?.[name]!=="function");
  if(missing.length)throw new TypeError("Three.js vector renderer requires: "+missing.join(", "));
  const targets=new WeakMap();
  function addLine(group,points,object,z) {
    if(points.length<2)return;
    const geometry=new THREE.BufferGeometry().setFromPoints(threePoints(THREE,points,z));
    const material=new THREE.LineBasicMaterial({color:object.stroke&&object.stroke!=="none"?object.stroke:"#222222",transparent:(object.opacity??1)<1,opacity:object.opacity??1});
    const line=object.closed?new THREE.LineLoop(geometry,material):new THREE.Line(geometry,material);
    if(object.rotation)line.rotation.z=object.rotation*Math.PI/180;
    group.add(line);
  }
  function addFilledShape(group,points,holes,object,z) {
    if(points.length<3||object.fill==="none"||(object.fillOpacity??1)<=0)return;
    const shape=new THREE.Shape();appendThreePath(shape,points,true);
    for(const hole of holes||[]){const path=new THREE.Path();appendThreePath(path,hole,true);shape.holes.push(path);}
    const geometry=new THREE.ShapeGeometry(shape);
    const material=new THREE.MeshBasicMaterial({color:object.fill||"#B8C0CC",side:THREE.DoubleSide,transparent:(object.opacity??1)*(object.fillOpacity??1)<1,opacity:(object.opacity??1)*(object.fillOpacity??1)});
    const mesh=new THREE.Mesh(geometry,material);mesh.position.z=z;
    if(object.rotation)mesh.rotation.z=object.rotation*Math.PI/180;
    group.add(mesh);
  }
  const adapter={
    kind:"three-vector",version:1,
    render(document,target,{z=0}={}) {
      if(!target||typeof target.add!=="function"||typeof target.remove!=="function")throw new TypeError("A Three.js Scene or Group target is required.");
      if(!Number.isFinite(z))throw new TypeError("Three.js vector render depth must be finite.");
      adapter.clear(target);
      const group=new THREE.Group(),warnings=[];let rendered=0;
      for(const object of document.objects){
        if(!layerVisible(document,object)||object.visible===false)continue;
        if(object.type==="text"||object.type==="image"){warnings.push({objectId:object.id,code:"object.requires-2d-renderer"});continue;}
        if(object.type==="compoundPath"){
          const rings=object.rings||[],outers=rings.filter(r=>r.role==="outer");
          for(const outer of outers){
            const holes=rings.filter(r=>r.role==="hole"&&r.parentRingId===outer.id).map(r=>r.points||[]);
            addFilledShape(group,outer.points||[],holes,object,z);
            if(object.stroke&&object.stroke!=="none"){addLine(group,outer.points||[],{...object,closed:true},z);for(const hole of holes)addLine(group,hole,{...object,closed:true},z);}
          }
          rendered++;continue;
        }
        const points=objectPoints(object),closed=object.closed===true||["rect","roundedRect","ellipse","polygon","star"].includes(object.type);
        if(points.length<2){warnings.push({objectId:object.id,code:"geometry.unsupported"});continue;}
        if(closed)addFilledShape(group,points,[],object,z);
        if(object.stroke!=="none"||!closed)addLine(group,points,{...object,closed},z);
        rendered++;
      }
      target.add(group);targets.set(target,group);
      return {adapter:adapter.kind,group,rendered,warnings};
    },
    clear(target) {
      const group=targets.get(target);
      if(!group)return false;
      target.remove(group);disposeThreeObject(group);targets.delete(target);return true;
    },
    dispose(target){return adapter.clear(target);}
  };
  return Object.freeze(validateVectorRenderAdapter(adapter));
}
