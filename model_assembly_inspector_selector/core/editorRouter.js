/** Editor hand-off registry. Editors opt in by registering an adapter. */
export class AssemblyEditorRouter {
  #adapters=new Map();
  register(id,adapter){if(!id||!adapter||typeof adapter.open!=="function")throw new TypeError("Editor adapter needs an id and open(payload) method.");if(this.#adapters.has(id))throw new Error("Editor adapter already registered: "+id);this.#adapters.set(id,adapter);return()=>this.#adapters.delete(id);}
  list(){return [...this.#adapters].map(([id,adapter])=>({id,label:adapter.label||id,accepts:adapter.accepts||[]}));}
  async open(id,payload){const adapter=this.#adapters.get(id);if(!adapter)throw new Error("Unknown editor adapter: "+id);const components=payload?.components||[];if(!components.length)throw new Error("No selected assembly components to transfer.");if(adapter.accepts?.length){const unsupported=components.filter(item=>!adapter.accepts.includes(item.kind));if(unsupported.length)throw new Error("The target editor cannot accept: "+unsupported.map(x=>x.id).join(", "));}return adapter.open(Object.freeze({...payload,components:Object.freeze([...components])}));}
}
