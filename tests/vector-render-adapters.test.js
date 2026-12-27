import test from "node:test";
import assert from "node:assert/strict";
import {createCanvas2DRenderAdapter,createThreeVectorRenderAdapter,renderVectorDocument,validateVectorRenderAdapter} from "../js/vector/renderAdapters.js";

function canvasContext(){
 const calls=[];
 const ctx={calls,globalAlpha:1,save(){calls.push(["save"]);},restore(){calls.push(["restore"]);},
  translate(...v){calls.push(["translate",...v]);},scale(...v){calls.push(["scale",...v]);},rotate(...v){calls.push(["rotate",...v]);},
  clearRect(...v){calls.push(["clearRect",...v]);},beginPath(){calls.push(["beginPath"]);},moveTo(...v){calls.push(["moveTo",...v]);},
  lineTo(...v){calls.push(["lineTo",...v]);},bezierCurveTo(...v){calls.push(["bezierCurveTo",...v]);},closePath(){calls.push(["closePath"]);},
  fill(...v){calls.push(["fill",...v]);},stroke(){calls.push(["stroke"]);},fillText(...v){calls.push(["fillText",...v]);},
  strokeText(...v){calls.push(["strokeText",...v]);},drawImage(...v){calls.push(["drawImage",...v]);}};
 return ctx;
}
test("render adapter contract rejects incomplete adapters",()=>{
 assert.throws(()=>validateVectorRenderAdapter({render(){}}),/clear, dispose/);
});
test("Canvas adapter renders paths, Bezier handles, compound holes and visible layers",()=>{
 const ctx=canvasContext(),canvas={width:200,height:100,getContext:()=>ctx};
 const document={layers:[{id:"hidden",visible:false}],objects:[
  {id:"rect",type:"rect",x:1,y:2,w:10,h:8,fill:"#f00",stroke:"#000"},
  {id:"curve",type:"bezier",points:[{x:0,y:0,out:{x:1,y:2}},{x:5,y:5,in:{x:4,y:3}}],fill:"none",stroke:"#00f"},
  {id:"donut",type:"compoundPath",fill:"#0f0",stroke:"none",rings:[{id:"o",role:"outer",points:[{x:0,y:0},{x:10,y:0},{x:10,y:10}]},{id:"h",role:"hole",parentRingId:"o",points:[{x:2,y:2},{x:3,y:2},{x:3,y:3}]}]},
  {id:"hidden",type:"rect",layerId:"hidden",x:0,y:0,w:1,h:1}
 ]};
 const adapter=createCanvas2DRenderAdapter();
 const result=renderVectorDocument(adapter,document,canvas,{scale:2,offsetX:4,offsetY:5});
 assert.equal(result.rendered,3);assert.ok(ctx.calls.some(call=>call[0]==="bezierCurveTo"));
 assert.ok(ctx.calls.some(call=>call[0]==="fill"&&call[1]==="evenodd"));
 assert.ok(ctx.calls.some(call=>call[0]==="scale"&&call[1]===2));
 assert.equal(adapter.clear(canvas),undefined);
 assert.equal(adapter.dispose(),true);
});
function mockThree(){
 class Group{constructor(){this.children=[];}add(x){this.children.push(x);}remove(x){this.children=this.children.filter(y=>y!==x);}}
 class Vector3{constructor(x,y,z){Object.assign(this,{x,y,z});}}
 class Path{constructor(){this.commands=[];this.holes=[];}moveTo(...v){this.commands.push(["M",...v]);}lineTo(...v){this.commands.push(["L",...v]);}bezierCurveTo(...v){this.commands.push(["C",...v]);}closePath(){this.commands.push(["Z"]);}}
 class Shape extends Path{}
 class BufferGeometry{setFromPoints(points){this.points=points;return this;}dispose(){this.disposed=true;}}
 class ShapeGeometry extends BufferGeometry{constructor(shape){super();this.shape=shape;}}
 class Material{constructor(options){this.options=options;}dispose(){this.disposed=true;}}
 class Mesh{constructor(geometry,material){Object.assign(this,{geometry,material,position:{z:0},rotation:{z:0}});}}
 class Line extends Mesh{} class LineLoop extends Mesh{}
 return {Group,Vector3,Path,Shape,BufferGeometry,ShapeGeometry,MeshBasicMaterial:Material,LineBasicMaterial:Material,Mesh,Line,LineLoop,DoubleSide:2};
}
test("Three.js adapter builds editable filled geometry with holes and releases previous render groups",()=>{
 const THREE=mockThree(),adapter=createThreeVectorRenderAdapter(THREE),scene=new THREE.Group();
 const document={objects:[
  {id:"donut",type:"compoundPath",fill:"#f00",stroke:"#000",rings:[{id:"outer",role:"outer",points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]},{id:"hole",role:"hole",parentRingId:"outer",points:[{x:2,y:2},{x:4,y:2},{x:4,y:4}]}]},
  {id:"line",type:"line",x:0,y:0,w:5,h:5,fill:"none",stroke:"#00f"}
 ]};
 const first=adapter.render(document,scene,{z:3});
 assert.equal(first.rendered,2);assert.ok(first.group.children.some(child=>child.geometry.shape?.holes.length===1));
 assert.equal(scene.children.length,1);
 adapter.render({objects:[]},scene);
 assert.equal(scene.children.length,1);
 assert.equal(first.group.children.length,0);
 adapter.dispose(scene);assert.equal(scene.children.length,0);
});
