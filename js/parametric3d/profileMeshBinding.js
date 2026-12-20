/**
 * M11 – Live link between VectorEngine source revisions and a derived scene mesh.
 * The VectorEngine remains the single owner of editable 2D geometry.
 */
export class ProfileMeshBinding {
  constructor({engine,regenerator,sceneController,meshId="profile-derived-mesh",autoRegenerate=false,onStatus=()=>{}}={}) {
    if(!engine||typeof engine.subscribe!=="function"||typeof engine.getDocument!=="function")throw new TypeError("M11: a subscribable VectorEngine is required.");
    if(!regenerator||typeof regenerator.updateSourceDocument!=="function")throw new TypeError("M11: a ProfileMeshRegenerator is required.");
    if(!sceneController||typeof sceneController.syncDerivedProfileMesh!=="function")throw new TypeError("M11: a compatible ParametricSceneController is required.");
    this.engine=engine;this.regenerator=regenerator;this.sceneController=sceneController;
    this.meshId=meshId;this.autoRegenerate=autoRegenerate;this.onStatus=onStatus;
    this.pending=Promise.resolve();this.disposed=false;
    const source=engine.getDocument().objects.find(item=>item.id===regenerator.getState().sourceObjectId);
    if(!source)throw new Error("M11: the source profile is missing from the VectorEngine document.");
    this.unsubscribe=engine.subscribe(event=>this.handleRevision(event));
  }
  handleRevision(event) {
    if(this.disposed)return;
    const exists=event.document.objects.some(item=>item.id===this.regenerator.getState().sourceObjectId);
    if(!exists){this.regenerator.markSourceMissing();this.onStatus({status:"orphaned",event});return;}
    try{
      this.regenerator.updateSourceDocument(event.document);
      this.onStatus({status:"dirty",event,state:this.regenerator.getState()});
      if(this.autoRegenerate)this.pending=this.pending.then(()=>this.regenerate()).catch(error=>{this.onStatus({status:"error",error});});
    }catch(error){this.onStatus({status:"error",error,event});}
  }
  async regenerate() {
    if(this.disposed)throw new Error("M11: binding is disposed.");
    const result=await this.regenerator.regenerate();
    if(result.applied&&!result.stale){
      const state=this.regenerator.getState();
      if(this.sceneController.getState().scene.objects.some(item=>item.id===this.meshId))
        this.sceneController.syncDerivedProfileMesh(this.regenerator,{id:this.meshId});
      else this.sceneController.insertDerivedProfileMesh(this.regenerator,{id:this.meshId});
      this.onStatus({status:"clean",state});
    }
    return result;
  }
  async flush(){await this.pending;return this.regenerator.getState();}
  dispose(){if(this.disposed)return;this.disposed=true;this.unsubscribe?.();this.unsubscribe=null;}
}
