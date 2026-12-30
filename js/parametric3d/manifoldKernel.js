/**
 * Manifold WASM adapter for manufacturing-oriented Boolean operations.
 * Inputs are closed solids in millimeters; output is a derived, world-space triangle mesh.
 * Manifold instances own WASM memory and are explicitly released after extraction.
 */
import { buildPrimitiveGeometry } from "./primitiveGeometry.js";
import { validateClosedTriangleMesh } from "./geometryValidation.js";

let defaultKernelPromise;
function signedArea(contour) {
  let area=0;for(let i=0;i<contour.length;i++){const a=contour[i],b=contour[(i+1)%contour.length];area+=a[0]*b[1]-b[0]*a[1];}
  return area/2;
}
function makeCrossSection(wasm,contours,roles=null) {
  if(typeof wasm.CrossSection!=="function")throw new Error("A Manifold WASM build nem exportál használható CrossSection konstruktort.");
  // Use explicit outer/hole winding when source topology already carries ring roles.
  // The static evenOdd helper can over-triangulate some SVG-derived compound paths.
  const oriented=contours.map((contour,index)=>{
    const role=roles?.[index]||(index===0?"outer":"hole"),area=signedArea(contour);
    if(Math.abs(area)<1e-12)throw new Error("A Manifold profilkontúr területe nulla.");
    const shouldPositive=role==="outer";
    return (area>0)===shouldPositive?contour:contour.slice().reverse();
  });
  return new wasm.CrossSection(oriented);
}
async function loadDefaultModule() {
  const imported = await import("manifold-3d");
  const factory = imported.default || imported;
  return factory();
}
function toManifold(wasm, object) {
  let solid;
  if (object.type === "box") {
    const p=object.parameters;
    solid=wasm.Manifold.cube([p.widthMm,p.depthMm,p.heightMm],true);
  } else if (object.type === "cylinder") {
    const p=object.parameters;
    solid=wasm.Manifold.cylinder(p.heightMm,p.radiusBottomMm,p.radiusTopMm,p.radialSegments,true);
  } else if (object.type === "cone") {
    const p=object.parameters;
    solid=wasm.Manifold.cylinder(p.heightMm,p.radiusMm,0,p.radialSegments,true);
  } else if (object.type === "sphere") {
    const p=object.parameters;
    solid=wasm.Manifold.sphere(p.radiusMm,Math.max(p.widthSegments,p.heightSegments*2));
  } else if (object.type === "mesh") {
    const data=object.meshData;
    const input=new wasm.Mesh({numProp:3,vertProperties:Float32Array.from(data.positions),triVerts:Uint32Array.from(data.indices)});
    solid=new wasm.Manifold(input.merge());
  } else {
    throw new TypeError(`Manifold: unsupported object type ${object.type}.`);
  }
  let current=solid;
  try {
    const [sx,sy,sz]=object.transform.scale;
    const [rx,ry,rz]=object.transform.rotationDeg;
    const [tx,ty,tz]=object.transform.position;
    for (const [method,args] of [["scale",[[sx,sy,sz]]],["rotate",[[rx,ry,rz]]],["translate",[[tx,ty,tz]]]]) {
      const updated=current[method](...args);
      if(updated!==current)current.delete?.();
      current=updated;
    }
    return current;
  } catch(error) {
    current.delete?.();
    throw error;
  }
}
function assertStatus(wasm,solid,label) {
  const status=solid.status?.();
  const ok=wasm.ErrorStatus?.NoError??0;
  if(status!==undefined&&status!==ok&&status!=="NoError")throw new Error(`Manifold ${label}: geometriai kernel hiba (${String(status)}).`);
}
function applyObjectTransform(solid,object) {
  let current=solid;
  try {
    const [sx,sy,sz]=object.transform.scale,[rx,ry,rz]=object.transform.rotationDeg,[tx,ty,tz]=object.transform.position;
    for(const [method,args] of [["scale",[[sx,sy,sz]]],["rotate",[[rx,ry,rz]]],["translate",[[tx,ty,tz]]]]) {
      const updated=current[method](...args);if(updated!==current)current.delete?.();current=updated;
    }
    return current;
  } catch(error) { current.delete?.();throw error; }
}
function extractManifoldMesh(result,operationLabel) {
  // Manifold 4.x may retain degenerate faces when source-face provenance is
  // preserved. Reset the derived solid's face ancestry first, then collapse
  // degenerates and redundant coplanar edges before strict export validation.
  // This is a geometry-kernel cleanup, not a relaxation of mesh validation.
  const owned=[];
  let source=result;
  if(typeof source.asOriginal==="function"){
    const reset=source.asOriginal();
    if(reset!==source){owned.push(reset);source=reset;}
  }
  const cleaned=typeof source.removeDegenerates==="function"?source.removeDegenerates():source;
  if(cleaned!==source)owned.push(cleaned);
  try {
    if(cleaned.isEmpty())throw new Error("A geometriai művelet üres eredményt adott.");
    const residual=typeof cleaned.numDegenerateTris==="function"?cleaned.numDegenerateTris():0;
    if(residual>0)throw new Error(`${operationLabel}: a Manifold ${residual} degenerált háromszöget hagyott a tisztítás után.`);
    const output=cleaned.getMesh(),stride=output.numProp||3,positions=[];
    for(let i=0;i<output.vertProperties.length;i+=stride)positions.push(output.vertProperties[i],output.vertProperties[i+1],output.vertProperties[i+2]);
    const geometry=buildPrimitiveGeometry("mesh",{positions,indices:Array.from(output.triVerts)});
    const verification=validateClosedTriangleMesh(geometry);
    const bounds=cleaned.boundingBox(),volume=cleaned.volume();
    if(!Number.isFinite(volume)||volume<=0)throw new Error(`${operationLabel}: az eredmény térfogata nem érvényes.`);
    if(Math.abs(verification.volumeMm3-volume)>Math.max(1e-5,volume*1e-4))throw new Error(`${operationLabel}: a független térfogat-ellenőrzés eltér a kernel eredményétől.`);
    return {positions:Array.from(geometry.positions),indices:Array.from(geometry.indices),volumeMm3:volume,triangleCount:geometry.triangleCount,
      bounds:{min:[bounds.min[0],bounds.min[1],bounds.min[2]],max:[bounds.max[0],bounds.max[1],bounds.max[2]]}};
  } finally {
    for(const item of new Set(owned))item.delete?.();
  }
}
export function createManifoldKernel({moduleFactory=loadDefaultModule}={}) {
  let wasmPromise;
  async function getWasm() {
    if(!wasmPromise)wasmPromise=Promise.resolve().then(moduleFactory).then(wasm=>{wasm.setup();return wasm;});
    return wasmPromise;
  }
  return {
    async extrudeProfile(profile,{heightMm,center=false,zOffsetMm=0,nDivisions=0,twistDegrees=0,scaleTop=1}={}) {
      const height=Number(heightMm),zOffset=Number(zOffsetMm);
      if(!Number.isFinite(zOffset))throw new TypeError("A Z eltolás véges mm érték legyen.");
      if(!Number.isFinite(height)||height<=0)throw new RangeError("Az extrudálási vastagság pozitív, véges mm érték legyen.");
      if(!Number.isInteger(nDivisions)||nDivisions<0||nDivisions>256)throw new RangeError("Az extrudálási osztások száma 0 és 256 közötti egész legyen.");
      if(!Number.isFinite(twistDegrees)||Math.abs(twistDegrees)>3600)throw new RangeError("A csavarási szög véges és legfeljebb 3600 fok lehet.");
      const scaleValues=Array.isArray(scaleTop)?scaleTop:[scaleTop,scaleTop];
      if(scaleValues.length!==2||!scaleValues.every(value=>Number.isFinite(value)&&value>0&&value<=100))throw new RangeError("A felső méretarány pozitív, legfeljebb 100 lehet.");
      const groups=Array.isArray(profile?.contourGroups)&&profile.contourGroups.length
        ?profile.contourGroups.map(group=>({contours:group?.contours,roles:group?.ringRoles||group?.roles})): [{contours:profile?.contours,roles:profile?.ringRoles}];
      if(!groups.length||groups.some(group=>!Array.isArray(group.contours)||!group.contours.length))throw new TypeError("Az extrudáláshoz legalább egy zárt 2D kontúrcsoport szükséges.");
      for(const group of groups)for(let i=0;i<group.contours.length;i++){
        const ring=group.contours[i];
        if(!Array.isArray(ring)||ring.length<3||!ring.every(point=>Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)))
          throw new TypeError(`Az extrudálási profil kontúrja (${i+1}) hibás vagy nem véges koordinátát tartalmaz.`);
      }
      const wasm=await getWasm();
      if(typeof wasm.CrossSection!=="function")throw new Error("A telepített Manifold build nem exportál CrossSection konstruktort.");
      let crossSection=null,result=null;
      try{
        for(const group of groups){
          const part=makeCrossSection(wasm,group.contours,group.roles);
          if(part.isEmpty?.()||!(part.area?.()>0)){part.delete?.();throw new Error("Az extrudálási profil üres vagy nulla területű.");}
          if(!crossSection)crossSection=part;
          else{
            const merged=crossSection.add(part);
            if(merged!==crossSection)crossSection.delete?.();
            if(merged!==part)part.delete?.();
            crossSection=merged;
          }
        }
        if(!crossSection||crossSection.isEmpty?.()||!(crossSection.area?.()>0))throw new Error("Az egyesített extrudálási profil üres vagy nulla területű.");
        // Manifold 4.x CrossSection booleans can retain near-collinear micro-edges.
        // Such edges may collapse when the resulting mesh is serialized at the
        // manufacturing pipeline's five-decimal millimeter topology precision.
        // Simplify at 10 micrometers in model units: one thousand times the 3MF
        // five-decimal millimeter weld quantum, while remaining below practical
        // laser/print feature resolution. The tighter 1-micrometer pass left
        // residual sliver faces in curved SVG profiles, so use this validated
        // manufacturing-scale tolerance before extracting the closed mesh.
        if(typeof crossSection.simplify==="function"){
          const simplified=crossSection.simplify(1e-2);
          if(simplified!==crossSection)crossSection.delete?.();
          crossSection=simplified;
        }
        if(crossSection.isEmpty?.()||!(crossSection.area?.()>0))throw new Error("A profil tisztítása után üres vagy nulla területű geometria maradt.");
        result=crossSection.extrude(height,nDivisions,twistDegrees,scaleValues,center===true);
        if(zOffset!==0){const shifted=result.translate([0,0,zOffset]);if(shifted!==result)result.delete?.();result=shifted;}
        assertStatus(wasm,result,"extrudálás");
        return {...extractManifoldMesh(result,"Profil extrudálás"),profileAreaMm2:crossSection.area(),heightMm:height};
      }finally{
        result?.delete?.();
        crossSection?.delete?.();
      }
    },
    async revolveProfile(profile,{revolveDegrees=360,quality=96,zOffsetMm=0}={}) {
      if(!Number.isFinite(revolveDegrees)||revolveDegrees===0||Math.abs(revolveDegrees)>360)throw new RangeError("A forgatási szög 0 foknál nagyobb és legfeljebb 360 fok abszolút értékű legyen.");
      if(!Number.isInteger(quality)||quality<8||quality>1024)throw new RangeError("A forgatás felbontása 8 és 1024 közötti egész legyen.");
      if(!Number.isFinite(zOffsetMm))throw new TypeError("A Z eltolás véges mm érték legyen.");
      const groups=Array.isArray(profile?.contourGroups)&&profile.contourGroups.length?profile.contourGroups.map(group=>({contours:group?.contours,roles:group?.ringRoles||group?.roles})):[{contours:profile?.contours,roles:profile?.ringRoles}];
      if(!groups.length||groups.some(group=>!Array.isArray(group.contours)||!group.contours.length))throw new TypeError("A forgatáshoz legalább egy zárt profilcsoport szükséges.");
      for(const group of groups)for(const ring of group.contours){
        if(!Array.isArray(ring)||ring.length<3||!ring.every(point=>Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)))throw new TypeError("A forgatási profil hibás vagy nem véges koordinátát tartalmaz.");
        if(ring.some(point=>point[0]<-1e-8))throw new RangeError("A forgatási profil nem nyúlhat a forgástengely negatív sugarú oldalára.");
      }
      const wasm=await getWasm();if(typeof wasm.CrossSection!=="function")throw new Error("A telepített Manifold build nem exportál CrossSection konstruktort.");
      let section=null,result=null;
      try{
        for(const group of groups){const part=makeCrossSection(wasm,group.contours,group.roles);if(part.isEmpty?.()||!(part.area?.()>0)){part.delete?.();throw new Error("A forgatási profil üres vagy nulla területű.");}
          if(!section)section=part;else{const merged=section.add(part);if(merged!==section)section.delete?.();if(merged!==part)part.delete?.();section=merged;}}
        if(!section||section.isEmpty?.()||!(section.area?.()>0))throw new Error("Az egyesített forgatási profil üres.");
        if(typeof section.simplify==="function"){
          const simplified=section.simplify(1e-3);
          if(simplified!==section)section.delete?.();
          section=simplified;
        }
        if(section.isEmpty?.()||!(section.area?.()>0))throw new Error("A forgatási profil tisztítása után üres geometria maradt.");
        result=section.revolve(quality,revolveDegrees);if(zOffsetMm!==0){const shifted=result.translate([0,0,zOffsetMm]);if(shifted!==result)result.delete?.();result=shifted;}
        assertStatus(wasm,result,"forgatás");
        return {...extractManifoldMesh(result,"Profil forgatás"),profileAreaMm2:section.area(),revolveDegrees,quality};
      }finally{result?.delete?.();section?.delete?.();}
    },
    async booleanOperation(objects,operation) {
      if(!Array.isArray(objects)||objects.length!==2)throw new TypeError("A Boolean művelethez pontosan két objektum szükséges.");
      if(!["union","subtract","intersect"].includes(operation))throw new TypeError(`Ismeretlen Boolean művelet: ${operation}.`);
      const wasm=await getWasm(),solids=[];
      let result=null;
      try {
        for(const object of objects)solids.push(toManifold(wasm,object));
        for(let i=0;i<solids.length;i++)assertStatus(wasm,solids[i],`bemenet ${i+1}`);
        result=operation==="union"?solids[0].add(solids[1]):operation==="subtract"?solids[0].subtract(solids[1]):solids[0].intersect(solids[1]);
        assertStatus(wasm,result,"eredmény");
        if(result.isEmpty())throw new Error("A Boolean művelet üres eredményt adott. Ellenőrizd a két objektum metszését.");
        return extractManifoldMesh(result,"Boolean művelet");
      } finally {
        if(result&&result!==solids[0]&&result!==solids[1])result.delete?.();
        for(const solid of solids)solid.delete?.();
      }
    },
    async edgeTreatment(object,operation,distanceMm) {
      if(!object||object.type!=="box")throw new Error("Az első élkezelési változat csak téglatest összes élére alkalmazható.");
      if(!["fillet","chamfer"].includes(operation))throw new TypeError("Ismeretlen élkezelési művelet.");
      const p=object.parameters,h=[p.widthMm/2,p.depthMm/2,p.heightMm/2],limit=Math.min(...h);
      const distance=Number(distanceMm);
      if(!Number.isFinite(distance)||distance<=0||distance>=limit*0.9)throw new RangeError(`A sugár/letörés mérete 0 és ${(limit*0.9).toFixed(2)} mm között legyen.`);
      const wasm=await getWasm();
      const bounds={min:[-h[0],-h[1],-h[2]],max:[h[0],h[1],h[2]]};
      const edgeLength=Math.max(0.2,Math.min(distance/4,Math.min(...h)/24));
      let solid;
      if(operation==="fillet") {
        solid=wasm.Manifold.levelSet(point=>{
          const q=[Math.abs(point[0])-(h[0]-distance),Math.abs(point[1])-(h[1]-distance),Math.abs(point[2])-(h[2]-distance)];
          const outside=Math.hypot(Math.max(q[0],0),Math.max(q[1],0),Math.max(q[2],0));
          const inside=Math.min(Math.max(q[0],q[1],q[2]),0);
          return -(outside+inside-distance);
        },bounds,edgeLength);
      } else {
        const root2=Math.SQRT2;
        solid=wasm.Manifold.levelSet(point=>{
          const x=Math.abs(point[0]),y=Math.abs(point[1]),z=Math.abs(point[2]);
          const planes=[x-h[0],y-h[1],z-h[2],
            (x+y-h[0]-h[1]+distance*root2)/root2,
            (x+z-h[0]-h[2]+distance*root2)/root2,
            (y+z-h[1]-h[2]+distance*root2)/root2];
          return -Math.max(...planes);
        },bounds,edgeLength);
      }
      let result=null;
      try {
        result=applyObjectTransform(solid,object);assertStatus(wasm,result,operation);
        return extractManifoldMesh(result,operation==="fillet"?"Lekerekítés":"Letörés");
      } finally { result?.delete?.(); }
    }
  };
}
export function getManifoldKernel() {
  if(!defaultKernelPromise)defaultKernelPromise=Promise.resolve().then(()=>createManifoldKernel());
  return defaultKernelPromise;
}
