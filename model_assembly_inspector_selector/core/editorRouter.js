import { buildSelectedMesh } from "./reassembly.js";
/** Editor hand-off registry. Editors opt in by registering an adapter. */
export class AssemblyEditorRouter {
  #adapters=new Map();
  register(id,adapter){if(!id||!adapter||typeof adapter.open!=="function")throw new TypeError("Editor adapter needs an id and open(payload) method.");if(this.#adapters.has(id))throw new Error("Editor adapter already registered: "+id);this.#adapters.set(id,adapter);return()=>this.#adapters.delete(id);}
  list(){return [...this.#adapters].map(([id,adapter])=>({id,label:adapter.label||id,accepts:adapter.accepts||[]}));}
  async open(id,payload){const adapter=this.#adapters.get(id);if(!adapter)throw new Error("Unknown editor adapter: "+id);const components=payload?.components||[];if(!components.length)throw new Error("No selected assembly components to transfer.");if(adapter.accepts?.length){const unsupported=components.filter(item=>!adapter.accepts.includes(item.kind));if(unsupported.length)throw new Error("The target editor cannot accept: "+unsupported.map(x=>x.id).join(", "));}return adapter.open(Object.freeze({...payload,components:Object.freeze([...components])}));}
}


/** Default bridge to the existing Mesh Repair workspace. */
export function createDefaultAssemblyEditorRouter({eventTarget=globalThis.window}={}){
 const router=new AssemblyEditorRouter();
 router.register("mesh-repair",{
  label:"Háló javító",
  accepts:["mesh"],
  open(payload){
   if(!eventTarget?.dispatchEvent||typeof CustomEvent!=="function")throw new Error("The Mesh Repair workspace event bridge is unavailable.");
   const mesh=buildSelectedMesh(payload.assembly,payload.components);
   const detail={mesh,assemblyId:payload.assembly.id,contractVersion:payload.assembly.contractVersion,
    componentIds:payload.components.map(item=>item.id),sourceName:payload.assembly.name};
   eventTarget.dispatchEvent(new CustomEvent("stl-generators:open-mesh-repair",{detail}));
   return {editorId:"mesh-repair",componentCount:detail.componentIds.length,triangleCount:mesh.triangleCount};
  }
 });
 return router;
}
