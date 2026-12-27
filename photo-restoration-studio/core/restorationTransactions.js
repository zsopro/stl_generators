/** PHR 2.0-03 transactional quality gate. Candidate data never becomes active before all gates pass. */
const clone=v=>structuredClone(v);
const finite=v=>typeof v==="number"&&Number.isFinite(v);
export const QA_GATE_LEVELS=Object.freeze(["technical","local","environmental","global"]);
export function evaluateTechnicalQA(source,candidate,{tolerance=0}={}){
 const errors=[],warnings=[];
 for(const key of ["width","height","colorSpace","sampleFormat","alpha"])if(source[key]!==candidate[key])errors.push(`A(z) ${key} forrás-kompatibilitása sérült.`);
 if(!candidate.data||candidate.data.length!==source.data?.length)errors.push("A pixelpuffer mérete megváltozott.");
 if(candidate.data&&candidate.data.length===source.data?.length){for(let i=0;i<candidate.data.length;i++){if(!finite(candidate.data[i])){errors.push("Nem véges pixelérték.");break;}if(candidate.sampleFormat==="uint8"&&(candidate.data[i]<0||candidate.data[i]>255)||candidate.sampleFormat==="uint16"&&(candidate.data[i]<0||candidate.data[i]>65535)){errors.push("Pixelérték tartományon kívül.");break;}}}
 if(source.iccHash&&source.iccHash!==candidate.iccHash)errors.push("ICC profilazonosító eltér.");
 if(source.metadataHash&&source.metadataHash!==candidate.metadataHash)warnings.push("A metaadat hash eltér; csak explicit metadata policy mellett engedélyezhető.");
 return {level:"technical",accepted:errors.length===0,errors,warnings,tolerance};
}
export function evaluateMetricGates({baseline={},candidate={},limits={},uncertainty=0,required=["damage","detail","structure"]}={}){
 const metrics={},errors=[],warnings=[];let uncertain=false;
 for(const key of required){const before=baseline[key],after=candidate[key];if(!finite(before)||!finite(after)){errors.push(`Hiányzó vagy érvénytelen ${key} metrika.`);continue;}const delta=after-before,limit=limits[key]??0;metrics[key]={baseline:before,candidate:after,delta,minimumDelta:limit};if(delta<limit){if(Math.abs(delta-limit)<=uncertainty){uncertain=true;warnings.push(`${key}: bizonytalansági tartomány metszi a küszöböt.`);}else errors.push(`${key}: nem teljesült a minőségi küszöb.`);}}
 if(!finite(uncertainty)||uncertainty<0){errors.push("Érvénytelen bizonytalanság.");uncertain=true;}
 return {level:"local-global",accepted:errors.length===0&&!uncertain,uncertain,errors,warnings,metrics};
}
export function evaluateEnvironmentalQA({seam=0,halo=0,ringing=0,toneJump=0,limits={}}={}){
 const values={seam,halo,ringing,toneJump},errors=[];
 for(const [key,value] of Object.entries(values))if(!finite(value)||value<0)errors.push(`Érvénytelen környezeti metrika: ${key}.`);else if(value>(limits[key]??0))errors.push(`${key} küszöb túllépve.`);
 return {level:"environmental",accepted:errors.length===0,errors,metrics:values};
}
export function evaluateRestorationQA({source,candidate,baselineMetrics,candidateMetrics,environment={},uncertainty=0,limits={},protectedRegionsPreserved=true,metadataPolicy="preserve"}={}){
 const technical=evaluateTechnicalQA(source,candidate);
 const localGlobal=evaluateMetricGates({baseline:baselineMetrics,candidate:candidateMetrics,limits,uncertainty});
 const environmental=evaluateEnvironmentalQA(environment);
 const errors=[...technical.errors,...localGlobal.errors,...environmental.errors];
 if(!protectedRegionsPreserved)errors.push("Védett képrégió módosult.");
 if(metadataPolicy==="preserve"&&source?.metadataHash!==candidate?.metadataHash)errors.push("A megőrzendő metaadat megváltozott.");
 const accepted=technical.accepted&&localGlobal.accepted&&environmental.accepted&&protectedRegionsPreserved&&errors.length===0;
 return {accepted,uncertain:localGlobal.uncertain,errors,gates:{technical,localGlobal,environmental},decision:accepted?"accept":localGlobal.uncertain?"hold":"reject"};
}
export class RestorationTransactionManager{
 #versions=new Map();#active="v0";#events=[];#next=1;
 constructor(source,{sourceHash}={}){if(!sourceHash||!/^[a-f0-9]{64}$/i.test(sourceHash))throw new TypeError("Érvényes forrás SHA-256 szükséges.");this.#versions.set("v0",{versionId:"v0",parentId:null,kind:"source",hash:sourceHash,frame:clone(source),createdAt:new Date().toISOString()});this.#record("source-created",{versionId:"v0",sourceHash});}
 get activeVersion(){return this.#active;} get lastGood(){return this.getVersion(this.#active);}
 getVersion(id){const v=this.#versions.get(id);return v?{...v,frame:clone(v.frame)}:null;}
 #record(type,details){this.#events.push(Object.freeze({sequence:this.#events.length+1,type,details:clone(details),at:new Date().toISOString()}));}
 begin({operation,algorithmId,algorithmVersion="unknown",parameters={},inputVersion=this.#active}={}){if(!this.#versions.has(inputVersion))throw new RangeError("Ismeretlen bemeneti verzió.");if(inputVersion!==this.#active)throw new Error("Új jelölt csak az aktív utolsó jó verzióból indítható.");if(!operation||!algorithmId)throw new TypeError("Művelet és algoritmusazonosító kötelező.");const candidateId=`c${this.#next++}`;const tx={candidateId,inputVersion,operation,algorithmId,algorithmVersion,parameters:clone(parameters),status:"running",createdAt:new Date().toISOString()};this.#record("candidate-started",tx);return Object.freeze(tx);}
 commit(tx,{frame,qa,outputHash=null,metrics={}}={}){if(!tx||tx.status!=="running"||tx.inputVersion!==this.#active)throw new Error("Érvénytelen vagy elavult tranzakció.");if(!qa||qa.accepted!==true){this.#record("candidate-rejected",{candidateId:tx.candidateId,qa});return {committed:false,reason:"qa-rejected",activeVersion:this.#active};}const source=this.#versions.get(this.#active).frame;if(frame.width!==source.width||frame.height!==source.height||frame.data?.length!==source.data?.length){this.#record("candidate-rejected",{candidateId:tx.candidateId,reason:"dimension-mismatch"});return {committed:false,reason:"dimension-mismatch",activeVersion:this.#active};}const versionId=`v${this.#next++}`;this.#versions.set(versionId,{versionId,parentId:this.#active,kind:"restoration",frame:clone(frame),outputHash,operation:tx.operation,algorithmId:tx.algorithmId,algorithmVersion:tx.algorithmVersion,parameters:clone(tx.parameters),qa:clone(qa),metrics:clone(metrics),createdAt:new Date().toISOString()});this.#active=versionId;this.#record("candidate-committed",{candidateId:tx.candidateId,versionId,qa,outputHash,metrics});return {committed:true,versionId,activeVersion:this.#active};}
 abort(tx,reason="aborted"){this.#record("candidate-aborted",{candidateId:tx?.candidateId,reason});return {aborted:true,activeVersion:this.#active};}
 rollback(versionId="v0"){if(!this.#versions.has(versionId))throw new RangeError("Rollback célverzió nem található.");const previous=this.#active;this.#active=versionId;this.#record("rollback",{from:previous,to:versionId});return this.getVersion(versionId);}
 history(){return [...this.#versions.values()].map(({frame,...v})=>({...v,active:v.versionId===this.#active}));}
 events(){return this.#events.map(clone);}
 snapshot(){return {schema:"phr-qa-transaction/1",activeVersion:this.#active,next:this.#next,versions:[...this.#versions.entries()].map(([id,v])=>[id,clone(v)]),events:this.events()};}
 static restore(snapshot){if(snapshot?.schema!=="phr-qa-transaction/1"||!Array.isArray(snapshot.versions)||!Array.isArray(snapshot.events))throw new TypeError("Érvénytelen tranzakciós snapshot.");const source=snapshot.versions.find(([id])=>id==="v0")?.[1];if(!source)throw new Error("A snapshot forrásverziója hiányzik.");const manager=new RestorationTransactionManager(source.frame,{sourceHash:source.hash});manager.#versions=new Map(snapshot.versions.map(([id,v])=>[id,clone(v)]));manager.#active=snapshot.activeVersion;manager.#next=snapshot.next;manager.#events=snapshot.events.map(clone);if(!manager.#versions.has(manager.#active))throw new Error("A snapshot aktív verziója hiányzik.");return manager;}
}
