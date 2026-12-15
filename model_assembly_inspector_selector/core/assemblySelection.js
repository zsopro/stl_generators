/** Stateful selection model, independent from any UI framework. */
export class AssemblySelection {
  #assembly; #selected=new Set(); #listeners=new Set();
  constructor(assembly){this.#assembly=assembly;}
  get ids(){return [...this.#selected];}
  get count(){return this.#selected.size;}
  get selected(){return this.#assembly.components.filter(item=>this.#selected.has(item.id));}
  has(id){return this.#selected.has(String(id));}
  subscribe(listener){this.#listeners.add(listener);return()=>this.#listeners.delete(listener);}
  #emit(){const snapshot={ids:this.ids,count:this.count,selected:this.selected};for(const fn of this.#listeners)fn(snapshot);}
  toggle(id){const item=this.#assembly.components.find(x=>x.id===String(id));if(!item||!item.selectable)return false;if(this.#selected.has(item.id))this.#selected.delete(item.id);else this.#selected.add(item.id);this.#emit();return true;}
  selectAll(){this.#selected=new Set(this.#assembly.components.filter(x=>x.selectable).map(x=>x.id));this.#emit();}
  clear(){this.#selected.clear();this.#emit();}
  set(ids){const valid=new Set(this.#assembly.components.filter(x=>x.selectable).map(x=>x.id));this.#selected=new Set([...ids].map(String).filter(id=>valid.has(id)));this.#emit();}
  invert(){const next=this.#assembly.components.filter(x=>x.selectable&&!this.#selected.has(x.id)).map(x=>x.id);this.set(next);}
  snapshot(){return Object.freeze({assemblyId:this.#assembly.id,contractVersion:this.#assembly.contractVersion,componentIds:this.ids});}
}
