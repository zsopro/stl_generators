import test from "node:test";
import assert from "node:assert/strict";
import {convertVectorAnalysisToDxf} from "../js/conversion/svgToDxf.js";
import {convertDxfToSvg} from "../js/conversion/dxfToSvg.js";
import {aciToHex,nearestAci} from "../js/conversion/dxfColors.js";
import {decodeDxfBytes,decodeDxfText,encodeDxfText} from "../js/conversion/dxfText.js";
import {groupIssues} from "../js/conversion/converterUi.js";
import {downloadBlob} from "../js/core/downloadBlob.js";

const analysis=objects=>({widthMm:100,heightMm:100,objectCount:objects.length,warningDetails:[],reviewWarnings:[],objects});
const line=(stroke,y=0)=>({type:"polyline",fill:"none",stroke,points:[{x:0,y},{x:50,y}]});
const drawing=(entities,{blocks=[],layers=[]}={})=>["0","SECTION","2","HEADER","9","$INSUNITS","70","4","0","ENDSEC",
 "0","SECTION","2","TABLES","0","TABLE","2","LAYER",...layers.flatMap(([name,color])=>["0","LAYER","2",name,"62",color]),"0","ENDTAB","0","ENDSEC",
 "0","SECTION","2","BLOCKS",...blocks,"0","ENDSEC","0","SECTION","2","ENTITIES",...entities,"0","ENDSEC","0","EOF"].join("\n");
const near=(actual,expected)=>{for(const [key,value] of Object.entries(expected))assert.ok(Math.abs(actual[key]-value)<.01,key+": "+actual[key]+" ≠ "+value);};

test("more than 224 source colors keep unique layer and entity handles",()=>{
 const out=convertVectorAnalysisToDxf(analysis(Array.from({length:300},(_,i)=>line("#"+(0x100000+i*999).toString(16),i%90))));
 assert.equal(out.validation.valid,true);assert.equal(out.validation.entityCount,300);
});
test("very large geometry is measured without exhausting the call stack",()=>{
 const points=Array.from({length:200000},(_,i)=>({x:i%100,y:(i*7)%100}));
 const out=convertVectorAnalysisToDxf(analysis([{type:"polyline",fill:"none",stroke:"#000000",points}]));
 assert.equal(out.validation.outputBoundsMm.width.toFixed(2),"99.00");
});
test("repeated export of the same drawing is byte-identical",()=>{
 const source=analysis([line("#ff0000")]);
 assert.equal(convertVectorAnalysisToDxf(source).content,convertVectorAnalysisToDxf(source).content);
});
test("circle and arc extents include the curve, not only its end points",()=>{
 near(convertDxfToSvg(drawing(["0","CIRCLE","8","0","10","20","20","20","40","15"])).boundsMm,{minX:5,maxX:35,minY:-35,maxY:-5});
 near(convertDxfToSvg(drawing(["0","ARC","8","0","10","0","20","0","40","10","50","0","51","180"])).boundsMm,{minX:-10,maxX:10,minY:-10,maxY:0});
});
test("imported outlines are stroked with their layer color and are not filled",()=>{
 const {svg}=convertDxfToSvg(drawing(["0","LINE","8","CUT","10","0","20","0","11","5","21","5","0","LINE","8","CUT","62","5","370","50","10","0","20","0","11","5","21","0"],{layers:[["CUT","1"]]}));
 assert.match(svg,/<g id="layer-CUT"[^>]+fill="none" stroke="#ff0000"/);
 assert.match(svg,/stroke="#0000ff" stroke-width="0.5"/);
});
test("imported text stays upright at its insertion point and honors its alignment point",()=>{
 const {svg}=convertDxfToSvg(drawing(["0","TEXT","8","0","10","0","20","0","11","20","21","30","72","1","40","5","1","\\U+0150r"]));
 assert.match(svg,/x="20" y="-30"[^>]+text-anchor="middle"/);assert.doesNotMatch(svg,/scale\(1,-1\)/);assert.match(svg,/>Őr</);
});
test("block base point, scale and rotation contribute to placement and extents",()=>{
 const blocks=["0","BLOCK","2","B","10","1","20","1","0","LINE","8","0","10","1","20","1","11","3","21","1","0","ENDBLK"];
 const {boundsMm,svg}=convertDxfToSvg(drawing(["0","INSERT","8","CUT","2","B","10","10","20","10","41","2","42","2","50","90"],{blocks,layers:[["CUT","3"]]}));
 near(boundsMm,{minX:10,maxX:10,minY:-14,maxY:-10});assert.match(svg,/stroke="#00ff00"/);
});
test("hatch seed points are not mistaken for boundary vertices",()=>{
 const hatch=["0","HATCH","8","0","10","0","20","0","30","0","70","1","91","1","92","3","72","0","73","1","93","3","10","0","20","0","10","5","20","0","10","5","20","5","97","0","75","0","76","1","98","1","10","90","20","90"];
 near(convertDxfToSvg(drawing(hatch)).boundsMm,{minX:0,maxX:5,minY:-5,maxY:0});
});
test("every skipped entity is reported and an unconvertible drawing fails with its reason",()=>{
 const ellipse=["0","ELLIPSE","5","A","8","0","10","1"];
 const {warnings}=convertDxfToSvg(drawing([...ellipse,"0","LINE","8","0","10","0","20","0","11","1","21","1"]));
 assert.deepEqual(warnings.map(w=>w.code),["DXF_ENTITY_UNSUPPORTED"]);
 assert.throws(()=>convertDxfToSvg(drawing(ellipse)),/ELLIPSE/);
});
test("SVG → DXF → SVG keeps physical size, color, line weight and accented text",()=>{
 const source=analysis([{type:"polygon",closed:true,fill:"none",stroke:"#ff0000",strokeWidth:.75,points:[{x:10,y:20},{x:60,y:20},{x:60,y:50},{x:10,y:50}]},
  {type:"text",x:20,y:25,fontSize:4,text:"Tűrőkép",textAnchor:"start",fill:"#000000"}]);
 const {content}=convertVectorAnalysisToDxf(source);
 assert.doesNotMatch(content,/[^\x00-\x7f]/);
 const back=convertDxfToSvg(content);
 near(back.boundsMm,{width:50,height:30});assert.match(back.svg,/>Tűrőkép</);assert.match(back.svg,/stroke="#ff0000"/);assert.match(back.svg,/stroke-width="0.75"/);assert.deepEqual(back.warnings,[]);
});
test("DXF text and file decoding covers escapes, legacy code pages and binary files",()=>{
 assert.equal(encodeDxfText("Ő\r\nA"),"\\U+0150 A");assert.equal(decodeDxfText("\\U+0150 A"),"Ő A");
 const legacy=Buffer.concat([Buffer.from("9\r\n$DWGCODEPAGE\r\n  3\r\nANSI_1250\r\n1\r\n"),Buffer.from([0xf5,0xfb])]);
 assert.match(decodeDxfBytes(legacy),/őű$/);
 assert.throws(()=>decodeDxfBytes(Buffer.from("AutoCAD Binary DXF\r\n\x1a\0")),/Bináris/);
});
test("ACI palette is consistent in both directions",()=>{
 for(const index of [1,2,3,4,5,6,8,9])assert.equal(nearestAci(aciToHex(index)),index);
 assert.equal(aciToHex(10),"#ff0000");assert.equal(aciToHex(30),"#ff8000");assert.equal(aciToHex(170),"#0000ff");assert.equal(aciToHex(7),"#000000");assert.equal(nearestAci("#f00"),1);
});
test("identical issues are grouped with a count and a bounded element list",()=>{
 const issues=Array.from({length:8},(_,i)=>({severity:"review",code:"X",message:"m",action:"a",element:"e"+i}));
 const [group,...rest]=groupIssues(issues);
 assert.equal(rest.length,0);assert.equal(group.count,8);assert.equal(group.element,"e0, e1, e2, e3, e4 … (+3)");
});
test("shared download attaches the anchor to the document before clicking",()=>{
 let attached=false,clickedWhileAttached=false;
 const anchor={click(){clickedWhileAttached=attached;},remove(){attached=false;}};
 const documentImpl={createElement:()=>anchor,body:{appendChild(){attached=true;}}},urlImpl={createObjectURL:()=>"blob:x",revokeObjectURL(){}};
 downloadBlob(new Blob(["x"]),"a.dxf",{documentImpl,urlImpl,revokeAfterMs:0});
 assert.equal(clickedWhileAttached,true);assert.equal(anchor.download,"a.dxf");
 assert.throws(()=>downloadBlob("x"),TypeError);
});
