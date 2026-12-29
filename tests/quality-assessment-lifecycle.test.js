import test from "node:test";
import assert from "node:assert/strict";
import { createAssessmentResult } from "../quality_assessment_engine/core/assessmentResult.js";
import { createAssessmentInterpretation, createAssessmentInterpreter } from "../quality_assessment_engine/core/assessmentInterpretation.js";
import { createAssessmentFeedback, createAssessmentFeedbackStore } from "../quality_assessment_engine/core/assessmentFeedback.js";
import { buildAssessmentDashboardModel, renderAssessmentDashboard } from "../quality_assessment_engine/ui/assessmentDashboardModel.js";
import { createAssessmentMonitor } from "../quality_assessment_engine/core/assessmentMonitor.js";
import { createAssessmentAdapterRegistry } from "../quality_assessment_engine/core/assessmentAdapterRegistry.js";
import { createDefaultAssessmentAdapterRegistry } from "../quality_assessment_engine/core/builtInAssessmentAdapters.js";
import { createAssessmentProfileRegistry } from "../quality_assessment_engine/core/assessmentProfileRegistry.js";
import { createQualityAssessmentApi } from "../quality_assessment_engine/api/qualityAssessmentApi.js";

const assessment=()=>createAssessmentResult({
 domain:"geometry.mesh",profileId:"mesh.v1",assessmentId:"assessment-1",status:"warning",
 findings:[{id:"mesh.open",category:"topology",severity:"high",count:2,message:"Open edges."}],
 coverage:{complete:true,performed:["topology"]}
});

test("S6 interpretation requires evidence references and labels inference uncertainty",()=>{
 const a=assessment();
 const valid=createAssessmentInterpretation({
  provider:"test-provider",model:"test-model",summary:"Two open edges were found.",
  claims:[{type:"fact",text:"The mesh has two open edges.",evidenceFindingIds:["mesh.open"]},
   {type:"inference",text:"The shell may be incomplete.",evidenceFindingIds:["mesh.open"],confidence:.7,uncertainty:"The cause is not established."}]
 },a);
 assert.equal(valid.assessmentId,a.assessmentId);
 assert.ok(Object.isFrozen(valid.claims));
 assert.throws(()=>createAssessmentInterpretation({
  provider:"x",model:"y",summary:"Unsupported claim.",
  claims:[{type:"fact",text:"No evidence.",evidenceFindingIds:["missing"]}]
 },a),/ismeretlen findingra/);
 assert.throws(()=>createAssessmentInterpretation({
  provider:"x",model:"y",summary:"Guess.",
  claims:[{type:"inference",text:"Guess.",evidenceFindingIds:["mesh.open"]}]
 },a),/bizonytalansági/);
});

test("S7 feedback records explicit decisions and injected persistence",async()=>{
 const record=createAssessmentFeedback({assessmentId:"a1",suggestionId:"fix-1",sourceFindingIds:["mesh.open"],decision:"accepted"});
 let stored=null;
 const store=createAssessmentFeedbackStore({append:async value=>{stored=value;return "saved";}});
 assert.equal(await store.record(record),"saved");
 assert.equal(stored.decision,"accepted");
 assert.throws(()=>createAssessmentFeedback({assessmentId:"a1",suggestionId:"fix-1",decision:"auto-applied"}),/döntése/);
});

test("S10 dashboard distinguishes status, findings, coverage and uncalculated score",()=>{
 const model=buildAssessmentDashboardModel(assessment());
 assert.equal(model.findingCounts.high,1);
 assert.equal(model.score,null);
 assert.equal(model.scoreStatus,"not-calculated");
 assert.equal(model.coverage.complete,true);
});

test("S10 dashboard exposes only a validated calculated score with complete coverage",()=>{
 const calibrated=createAssessmentResult({
  domain:"geometry.mesh",profileId:"mesh.calibrated",status:"pass",score:87,
  scoreStatus:"calculated",scoring:{baseScore:100,penalty:13},
  coverage:{complete:true,performed:["topology"]}
 });
 const model=buildAssessmentDashboardModel(calibrated);
 assert.equal(model.score,87);
 assert.equal(model.scoreStatus,"calculated");
 const incomplete=createAssessmentResult({
  domain:"geometry.mesh",profileId:"mesh.calibrated",status:"incomplete",score:87,
  scoreStatus:"calculated",scoring:{baseScore:100,penalty:13},
  coverage:{complete:false,performed:["topology"],skipped:["wall-thickness"]}
 });
 const guarded=buildAssessmentDashboardModel(incomplete);
 assert.equal(guarded.score,null);
 assert.equal(guarded.scoreStatus,"not-calculated");
});

test("S11 monitor aggregates bounded events without external telemetry",()=>{
 const monitor=createAssessmentMonitor({maxEvents:2});
 monitor.record(assessment());
 monitor.record(createAssessmentResult({domain:"image.raster",profileId:"image.v1",status:"pass",metrics:{durationMs:20}}));
 monitor.record(createAssessmentResult({domain:"geometry.mesh",profileId:"mesh.v1",status:"blocked"}));
 const snapshot=monitor.snapshot();
 assert.equal(snapshot.eventCount,2);
 assert.equal(snapshot.byStatus.blocked,1);
 assert.equal(snapshot.meanDurationMs,20);
 monitor.clear();
 assert.equal(monitor.snapshot().eventCount,0);
});

test("S12 adapter registry versions extensions and enforces domain contracts",async()=>{
 const registry=createAssessmentAdapterRegistry();
 registry.register({id:"mesh.adapter",version:1,domain:"geometry.mesh",run:async()=>assessment()});
 assert.equal(registry.get("mesh.adapter").version,1);
 assert.equal((await registry.run("mesh.adapter",{})).domain,"geometry.mesh");
 const detachedRun=registry.run;
 assert.equal((await detachedRun("mesh.adapter",{})).domain,"geometry.mesh");
 assert.throws(()=>registry.register({id:"mesh.adapter",version:1,domain:"geometry.mesh",run:()=>assessment()}),/már regisztrálva/);
 registry.register({id:"bad.adapter",version:1,domain:"image.raster",run:async()=>assessment()});
 await assert.rejects(registry.run("bad.adapter",{}),/domainje/);
});

test("S6 interpreter calls only an explicitly injected provider and validates its response",async()=>{
 const a=assessment();
 const interpreter=createAssessmentInterpreter({provider:{id:"mock-ai",async interpret(input){
  assert.equal(input.assessmentId,a.assessmentId);
  return {model:"mock-v1",summary:"One finding was detected.",claims:[
   {type:"fact",text:"The mesh has two open edges.",evidenceFindingIds:["mesh.open"]}
  ]};
 }}});
 const result=await interpreter.interpret(a);
 assert.equal(result.provider,"mock-ai");
 assert.equal(result.model,"mock-v1");
 assert.throws(()=>createAssessmentInterpreter(),/explicit provider/);
});

test("S10 renders a generic dashboard using text nodes and explicit coverage labels",()=>{
 class FakeElement {
  constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.textContent="";this.className="";}
  append(...nodes){this.children.push(...nodes);}
  setAttribute(key,value){this.attributes[key]=value;}
 }
 const document={createElement:tag=>new FakeElement(tag)};
 const container={ownerDocument:document,children:[],replaceChildren(...nodes){this.children=nodes;}};
 const model=renderAssessmentDashboard(container,assessment());
 assert.equal(container.children.length,1);
 assert.equal(container.children[0].attributes["aria-label"],"Quality Assessment");
 assert.equal(model.findingCounts.high,1);
 assert.equal(container.children[0].children.some(node=>node.className==="qae-assessment-findings"),true);
});

test("S9/S12 public API runs registered M06 adapters and records monitoring",async()=>{
 const profiles=createAssessmentProfileRegistry();
 profiles.register({id:"image.profile",version:1,domain:"image.raster",label:"Image profile",parameters:{}});
 const adapters=createDefaultAssessmentAdapterRegistry();
 const monitor=createAssessmentMonitor();
 const api=createQualityAssessmentApi({profileRegistry:profiles,adapterRegistry:adapters,monitor});
 const result=await api.assess({
  domain:"image.raster",profileId:"image.profile",
  adapters:[{id:"m06.image-quality",input:{image:{width:1,height:1,data:new Uint8ClampedArray([80,80,80,255])},options:{thresholds:{minWidthPx:1}}}}]
 });
 assert.equal(result.domain,"image.raster");
 assert.equal(result.status,"pass");
 assert.equal(monitor.snapshot().eventCount,1);
 assert.ok(adapters.list().some(item=>item.id==="m09.manufacturing-readiness"));
});
