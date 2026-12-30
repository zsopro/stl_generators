import test from "node:test";
import assert from "node:assert/strict";
import {convertVectorObjectsToCompoundProfiles} from "../js/vector/vectorToCompoundProfile.js";
import {createVectorEngine} from "../js/vector/engine.js";
const doc=objects=>({version:9,name:"M10",width:100,height:100,objects});
test("M10 converts rectangle, rounded rectangle and ellipse into valid closed profiles",()=>{
 const result=convertVectorObjectsToCompoundProfiles(doc([
  {id:"r",type:"rect",x:1,y:2,w:10,h:8},
  {id:"rr",type:"roundedRect",x:20,y:2,w:10,h:8,cornerRadius:2},
  {id:"e",type:"ellipse",x:40,y:2,w:12,h:8}
 ]));
 assert.equal(result.document.objects.length,3);
 assert.deepEqual(result.document.objects.map(o=>o.rings[0].points.length),[4,36,64]);
});
test("M10 preserves existing compoundPath holes and source IDs",()=>{
 const source={id:"donut",type:"compoundPath",rings:[
  {id:"outer",role:"outer",parentRingId:null,points:[{x:0,y:0},{x:20,y:0},{x:20,y:20},{x:0,y:20}]},
  {id:"hole",role:"hole",parentRingId:"outer",points:[{x:5,y:5},{x:5,y:10},{x:10,y:10},{x:10,y:5}]}
 ]};
 const result=convertVectorObjectsToCompoundProfiles(doc([source]));
 assert.equal(result.document.objects[0].rings.length,2);
 assert.deepEqual(result.sourceObjectIds,["donut"]);
});
test("M10 converts closed polygon and rejects open paths and invalid selections",()=>{
 const result=convertVectorObjectsToCompoundProfiles(doc([{id:"p",type:"polygon",closed:true,points:[{x:0,y:0},{x:10,y:0},{x:5,y:10}]}]));
 assert.equal(result.document.objects[0].rings[0].points.length,3);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([{id:"line",type:"polyline",closed:false,points:[{x:0,y:0},{x:1,y:1}]}])),/zárt/);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([])),/nincs kijelölt/);
});
test("M10 flattens closed Bezier profiles within configured tolerance",()=>{
 const result=convertVectorObjectsToCompoundProfiles(doc([{id:"b",type:"bezier",closed:true,points:[
  {x:0,y:0,out:{x:0,y:10}},{x:10,y:10,in:{x:10,y:0}},{x:10,y:0}
 ]}]),{curveTolerance:.5});
 assert.ok(result.document.objects[0].rings[0].points.length>=4);
 assert.ok(result.document.objects[0].rings[0].points.length<100,"curveTolerance must bound adaptive subdivision instead of falling back to maximum recursion depth");
});


test("M10 preserves source document and geometry while converting only the requested selection",()=>{
 const source=doc([
  {id:"keep",type:"rect",x:0,y:0,w:4,h:4,layerId:"layer-a"},
  {id:"convert",type:"rect",x:10,y:20,w:8,h:6,rotation:30,layerId:"layer-b"}
 ]);
 source.layers=[{id:"layer-a",name:"A"}]; source.activeLayerId="layer-a";
 const before=JSON.stringify(source);
 const result=convertVectorObjectsToCompoundProfiles(source,{objectIds:["convert"]});
 assert.equal(JSON.stringify(source),before);
 assert.deepEqual(result.sourceObjectIds,["convert"]);
 assert.equal(result.document.objects.length,1);
 assert.equal(result.document.objects[0].id,"convert");
 assert.equal(result.document.objects[0].type,"compoundPath");
 assert.equal(result.document.objects[0].rings[0].points.length,4);
 assert.equal(result.document.objects[0].layerId,"layer-b");
 assert.equal(result.document.objects[0].sourceType,"rect");
 assert.deepEqual(result.document.layers,source.layers);
 assert.equal(result.document.name,source.name);
});

test("M10 rejects duplicate and missing selection IDs and unsupported/open objects",()=>{
 const source=doc([{id:"a",type:"rect",x:0,y:0,w:4,h:4}]);
 assert.deepEqual(convertVectorObjectsToCompoundProfiles(source,{objectIds:["a","a"]}).sourceObjectIds,["a"]);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(source,{objectIds:["missing"]}),/nem található/);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([{id:"x",type:"image"}])),/nem támogatott/);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([{id:"x",type:"polyline",closed:false,points:[{x:0,y:0},{x:1,y:1},{x:2,y:0}]}])),/zárt/);
});

test("M10 validates degenerate geometry and numeric configuration boundaries",()=>{
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([{id:"zero",type:"rect",x:0,y:0,w:0,h:4}])),/pozitív/);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([{id:"bad",type:"polygon",closed:true,points:[{x:0,y:0},{x:10,y:10},{x:20,y:20}]}])),/nem érvényes/);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([{id:"nan",type:"polygon",closed:true,points:[{x:0,y:0},{x:10,y:0},{x:0,y:10}]}]),{ellipseSegments:8}),/12–512/);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([{id:"nan",type:"polygon",closed:true,points:[{x:0,y:0},{x:10,y:0},{x:0,y:10}]}]),{curveTolerance:0}),/tolerancia/);
});

test("M10 rejects invalid Bezier handles and keeps configured flattening deterministic",()=>{
 const curve={id:"curve",type:"bezier",closed:true,points:[
  {x:0,y:0,out:{x:0,y:-3}},
  {x:10,y:0,in:{x:10,y:-3}},
  {x:10,y:10},
  {x:0,y:10}
 ]};
 const first=convertVectorObjectsToCompoundProfiles(doc([curve]),{curveTolerance:.1});
 const second=convertVectorObjectsToCompoundProfiles(doc([curve]),{curveTolerance:.1});
 assert.deepEqual(first.document,second.document);
 assert.ok(first.document.objects[0].rings[0].points.length>=4);
 assert.throws(()=>convertVectorObjectsToCompoundProfiles(doc([{...curve,points:[{x:0,y:0,out:{x:Infinity,y:1}},...curve.points.slice(1)]}])),/véges/);
});


test("M10 conversion is available through VectorEngine and participates in undo/redo",()=>{
 const engine=createVectorEngine();
 const layerId=engine.getDocument().activeLayerId;
 const created=engine.createObject({name:"Engine profile",type:"rect",x:4,y:6,w:12,h:8,rotation:0,layerId,visible:true});
 const result=engine.convertToCompoundProfiles([created.id]);
 assert.deepEqual(result.convertedObjectIds,[created.id]);
 assert.equal(engine.getDocument().objects[0].type,"compoundPath");
 assert.equal(engine.getDocument().objects[0].x,4);
 assert.equal(engine.getDocument().objects[0].y,6);
 assert.equal(engine.validate().valid,true);
 assert.equal(engine.undo(),true);
 assert.equal(engine.getDocument().objects[0].type,"rect");
 assert.equal(engine.redo(),true);
 assert.equal(engine.getDocument().objects[0].type,"compoundPath");
 assert.equal(engine.validate().valid,true);
});

test("M10 VectorEngine conversion rejects locked objects without mutating history",()=>{
 const engine=createVectorEngine();
 const layerId=engine.getDocument().activeLayerId;
 engine.updateLayer(layerId,{locked:true});
 const created=engine.createObject({type:"rect",x:0,y:0,w:8,h:8,rotation:0,layerId,visible:true});
 const before=JSON.stringify(engine.getDocument());
 assert.throws(()=>engine.convertToCompoundProfiles([created.id]),/zárolt/);
 assert.equal(JSON.stringify(engine.getDocument()),before);
});
