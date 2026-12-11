/**
 * Contract bridge for the future 3D Studio adapter.
 * The 3D editor supplies world/screen conversion and native object transforms;
 * this shared interaction core deliberately has no Three.js dependency.
 */
export function create3DInteractionAdapter(implementation){
 const required=["hitTest","screenToWorld","getTransform","setTransform","getSelection","setSelection","commit","cancel"];
 const missing=required.filter(key=>typeof implementation?.[key]!=="function");
 if(missing.length)throw new TypeError("3D interaction adapter is missing: "+missing.join(", "));
 return Object.freeze({...implementation,coordinateSpace:implementation.coordinateSpace||"3d-world"});
}
