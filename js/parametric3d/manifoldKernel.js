/**
 * Manifold WASM adapter for manufacturing-oriented Boolean operations.
 * Inputs are closed solids in millimeters; output is a derived, world-space triangle mesh.
 * Manifold instances own WASM memory and are explicitly released after extraction.
 */
import { buildPrimitiveGeometry } from "./primitiveGeometry.js";

let defaultKernelPromise;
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
export function createManifoldKernel({moduleFactory=loadDefaultModule}={}) {
  let wasmPromise;
  async function getWasm() {
    if(!wasmPromise)wasmPromise=Promise.resolve().then(moduleFactory).then(wasm=>{wasm.setup();return wasm;});
    return wasmPromise;
  }
  return {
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
        const output=result.getMesh(),stride=output.numProp||3,positions=[];
        for(let i=0;i<output.vertProperties.length;i+=stride)positions.push(output.vertProperties[i],output.vertProperties[i+1],output.vertProperties[i+2]);
        const indices=Array.from(output.triVerts);
        const geometry=buildPrimitiveGeometry("mesh",{positions,indices});
        const bounds=result.boundingBox(),volume=result.volume();
        if(!Number.isFinite(volume)||volume<=0)throw new Error("A Boolean eredmény térfogata nem érvényes.");
        return {positions:Array.from(geometry.positions),indices:Array.from(geometry.indices),volumeMm3:volume,
          triangleCount:geometry.triangleCount,bounds:{min:[bounds.min[0],bounds.min[1],bounds.min[2]],max:[bounds.max[0],bounds.max[1],bounds.max[2]]}};
      } finally {
        if(result&&result!==solids[0]&&result!==solids[1])result.delete?.();
        for(const solid of solids)solid.delete?.();
      }
    }
  };
}
export function getManifoldKernel() {
  if(!defaultKernelPromise)defaultKernelPromise=Promise.resolve().then(()=>createManifoldKernel());
  return defaultKernelPromise;
}
