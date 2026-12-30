import test from "node:test";
import assert from "node:assert/strict";
import {createDocument,addObject} from "../js/vector/document.js";
import {serializeProject,parseProject} from "../js/vector/projectIO.js";
import {serializeVectorDocumentToSvg} from "../js/vector/svgDocument.js";
import {hasFillArea,objectFillPaint,normalizePattern} from "../js/vector/paint.js";
import {roundedRectBezierPoints,flattenCubicBezier,signedArea} from "../js/vector/geometry.js";

const flatten=points=>points.flatMap((a,i)=>{const b=points[(i+1)%points.length];return a.out||b.in?flattenCubicBezier(a,a.out||a,b.in||b,b,{tolerance:.001}).slice(0,-1):[{x:a.x,y:a.y}];});
const pattern=()=>({attributes:{width:"4",height:"4",patternUnits:"userSpaceOnUse",patternContentUnits:"userSpaceOnUse"},children:[{tag:"g",attributes:{},children:[{tag:"rect",attributes:{width:"2",height:"2",fill:"#ff0000"},children:[]}]}]});
const curve=closed=>({type:"bezier",closed,fill:"#bbf7d0",stroke:"#166534",points:[{x:0,y:0,out:{x:5,y:-5}},{x:10,y:0,in:{x:8,y:-5}},{x:5,y:10}]});

test("rounded rectangle keeps all four corners symmetric",()=>{
  const points=roundedRectBezierPoints(10,20,40,30,4,6);
  assert.equal(points.length,8);
  for(const p of points)assert.ok(points.some(q=>Math.abs(q.x-(60-p.x))<1e-9&&Math.abs(q.y-(70-p.y))<1e-9));
  assert.ok(Math.abs(Math.abs(signedArea(flatten(points)))-(40*30-(4-Math.PI)*4*6))<.1);
});
test("fully rounded rectangle has no duplicate nodes",()=>{
  const points=roundedRectBezierPoints(0,0,10,10,5);
  assert.equal(points.length,4);
  assert.ok(Math.abs(Math.abs(signedArea(flatten(points)))-Math.PI*25)<.1);
});
test("closed curves are filled, open curves and lines are not",()=>{
  assert.equal(objectFillPaint(curve(true)),"#bbf7d0");
  assert.equal(objectFillPaint(curve(false)),"none");
  assert.equal(hasFillArea({type:"line",closed:true}),false);
  const doc=createDocument();addObject(doc,curve(true));
  assert.ok(serializeVectorDocumentToSvg(doc).includes('fill="#bbf7d0"'));
});
test("pattern fill survives project save and reload",()=>{
  const doc=createDocument();addObject(doc,{type:"rect",w:10,h:10,fill:"#000000",fillPattern:pattern()});
  const restored=parseProject(serializeProject(doc));
  assert.deepEqual(restored.objects[0].fillPattern,pattern());
  assert.ok(serializeVectorDocumentToSvg(restored).includes('fill="url(#pattern-v1)"'));
});
test("pattern normalization drops unsupported nodes, attributes and references",()=>{
  const value=pattern();
  value.children.push({tag:"script",attributes:{}},{tag:"rect",attributes:{onclick:"x()",fill:"url(https://example.invalid/a)",width:"1"}});
  const result=normalizePattern(value);
  assert.equal(result.children.length,2);
  assert.deepEqual(result.children[1].attributes,{width:"1"});
  assert.equal(normalizePattern({attributes:{},children:[]}),null);
});
