import test from "node:test";
import assert from "node:assert/strict";
import {createDocument,addObject} from "../js/vector/document.js";
import {serializeVectorDocumentToSvg} from "../js/vector/svgDocument.js";
import {exportSvg} from "../js/vector/renderer.js";

function fixture(){
  const doc=createDocument();doc.width=100;doc.height=80;
  addObject(doc,{type:"rect",x:1,y:2,w:10,h:20});
  addObject(doc,{type:"text",x:2,y:3,w:20,h:8,text:"A & B <C>",fontSize:6});
  addObject(doc,{type:"compoundPath",x:10,y:10,w:20,h:20,rings:[
    {id:"o",role:"outer",points:[{x:10,y:10},{x:30,y:10},{x:30,y:30},{x:10,y:30}]},
    {id:"h",role:"hole",parentRingId:"o",points:[{x:15,y:15},{x:15,y:20},{x:20,y:20},{x:20,y:15}]}
  ]});
  return doc;
}
test("pure SVG document export preserves dimensions, editable geometry and XML escaping",()=>{
  const svg=serializeVectorDocumentToSvg(fixture());
  assert.ok(svg.includes('width="100mm" height="80mm" viewBox="0 0 100 80"'));
  assert.ok(svg.includes("<rect"));
  assert.ok(svg.includes("A &amp; B &lt;C&gt;"));
  assert.ok(svg.includes('fill-rule="evenodd"'));
  assert.equal((svg.match(/<path/g)||[]).length,1);
});
test("legacy renderer export delegates to pure serializer and works without DOM globals",()=>{
  assert.equal(exportSvg(fixture()),serializeVectorDocumentToSvg(fixture()));
});
test("SVG document export rejects invalid document dimensions",()=>{
  const doc=fixture();doc.width=0;
  assert.throws(()=>serializeVectorDocumentToSvg(doc),/Vector Document/);
});
