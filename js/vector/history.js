export class SnapshotHistory{
  constructor(limit=80){this.limit=Math.max(1,limit);this.past=[];this.future=[];}
  record(document){this.past.push(JSON.stringify(document));if(this.past.length>this.limit)this.past.shift();this.future=[];}
  undo(current){if(!this.past.length)return null;this.future.push(JSON.stringify(current));return JSON.parse(this.past.pop());}
  redo(current){if(!this.future.length)return null;this.past.push(JSON.stringify(current));return JSON.parse(this.future.pop());}
  clear(){this.past=[];this.future=[];}
  get canUndo(){return this.past.length>0;}
  get canRedo(){return this.future.length>0;}
}
