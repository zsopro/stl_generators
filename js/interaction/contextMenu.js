/** Accessible reusable context menu. Call open() from desktop contextmenu or a mobile action button. */
export class ContextMenu{
 constructor({className="studio-context-menu",onClose=()=>{}}={}){
  this.className=className;this.onClose=onClose;this.root=null;this.outsideHandler=e=>{if(this.root&&!this.root.contains(e.target))this.close();};this.keyHandler=e=>{if(e.key==="Escape")this.close();};
 }
 open({x,y,items=[],label="Objektumműveletek"}={}){
  this.close();const root=document.createElement("div");root.className=this.className;root.setAttribute("role","menu");root.setAttribute("aria-label",label);
  for(const item of items){if(item.separator){const hr=document.createElement("div");hr.className=this.className+"__separator";hr.setAttribute("role","separator");root.append(hr);continue;}
   const button=document.createElement("button");button.type="button";button.className=this.className+"__item";button.setAttribute("role","menuitem");button.textContent=item.label;button.disabled=!!item.disabled;button.addEventListener("click",()=>{this.close();item.action?.();});root.append(button);
  }
  document.body.append(root);const rect=root.getBoundingClientRect(),pad=8;
  root.style.position="fixed";root.style.left=Math.max(pad,Math.min(x,innerWidth-rect.width-pad))+"px";root.style.top=Math.max(pad,Math.min(y,innerHeight-rect.height-pad))+"px";this.root=root;
  document.addEventListener("pointerdown",this.outsideHandler,true);document.addEventListener("keydown",this.keyHandler,true);root.querySelector("button:not(:disabled)")?.focus();return root;
 }
 close(){if(!this.root)return;this.root.remove();this.root=null;document.removeEventListener("pointerdown",this.outsideHandler,true);document.removeEventListener("keydown",this.keyHandler,true);this.onClose();}
}
