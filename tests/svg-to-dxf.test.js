import test from "node:test";
import assert from "node:assert/strict";
import {validateDxf,convertVectorAnalysisToDxf} from "../js/conversion/svgToDxf.js";
const analysis={widthMm:25.4,heightMm:12.7,sourceBoundsMm:{minX:0,minY:0,maxX:25.4,maxY:12.7,width:25.4,height:12.7}};
const valid="0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1015\n9\n$INSUNITS\n70\n1\n9\n$HANDSEED\n5\n200\n0\nENDSEC\n0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n1\n0\nLAYER\n100\nAcDbSymbolTableRecord\n100\nAcDbLayerTableRecord\n2\nSVG_DEFAULT\n70\n0\n62\n7\n6\nCONTINUOUS\n0\nENDTAB\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n5\n100\n330\n16\n100\nAcDbEntity\n8\nSVG_DEFAULT\n100\nAcDbPolyline\n90\n4\n70\n1\n10\n0\n20\n0\n10\n1\n20\n0\n10\n1\n20\n0.5\n10\n0\n20\n0.5\n0\nENDSEC\n0\nEOF\n";
test("validates R2000 version, inch units and entity structure",()=>{const r=validateDxf(valid,analysis);assert.equal(r.valid,true);assert.equal(r.dxfUnits,"inch");assert.equal(r.entityCount,1);assert.equal(r.expectedSizeIn.width,1);assert.equal(r.expectedSizeIn.height,.5);});
test("rejects a DXF without EOF with a specific issue",()=>{const r=validateDxf(valid.replace(/0\nEOF\n?$/,""),analysis);assert.equal(r.valid,false);assert.ok(r.issues.some(i=>i.code==="DXF_EOF"));});
test("rejects non-R2000 and non-inch output",()=>{const r=validateDxf(valid.replace("AC1015","AC1009").replace("$INSUNITS\n70\n1","$INSUNITS\n70\n4"),analysis);assert.ok(r.issues.some(i=>i.code==="DXF_VERSION"));assert.ok(r.issues.some(i=>i.code==="DXF_UNITS"));});
test("rejects a polyline whose declared vertex count does not match coordinates",()=>{const r=validateDxf(valid.replace("90\n4","90\n5"),analysis);assert.ok(r.issues.some(i=>i.code==="DXF_POLYLINE_VERTEX_COUNT"));});
test("exports a closed SVG polygon as an R2000 inch polyline and verifies physical geometry bounds",()=>{const source={widthMm:25.4,heightMm:12.7,objectCount:1,warningDetails:[],reviewWarnings:[],objects:[{type:"polygon",closed:true,fill:"none",stroke:"#ff0000",points:[{x:2,y:3},{x:27.4,y:3},{x:27.4,y:15.7},{x:2,y:15.7}]}]};const out=convertVectorAnalysisToDxf(source);assert.match(out.content,/\$INSUNITS/);assert.match(out.content,/AC1015/);assert.match(out.content,/LWPOLYLINE/);assert.equal(out.validation.valid,true);assert.equal(out.validation.physicalSizePreserved,true);assert.ok(Math.abs(out.validation.outputBoundsMm.width-25.4)<.001);assert.ok(Math.abs(out.validation.outputBoundsMm.height-12.7)<.001);});
test("requires explicit consent before filled SVG shapes become HATCH entities",()=>{const source={widthMm:10,heightMm:10,objectCount:1,warningDetails:[],reviewWarnings:[{severity:"review",code:"SVG_FILL_TO_HATCH",element:"rect",message:"Kitöltés DXF HATCH entitássá alakul."}],objects:[{type:"polygon",closed:true,fill:"#000000",stroke:"none",points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]}]};assert.throws(()=>convertVectorAnalysisToDxf(source),e=>e.code==="DXF_REVIEW_REQUIRED");assert.equal(convertVectorAnalysisToDxf(source,{acceptLossy:true}).validation.valid,true);});
test("blocks unsupported vector objects with a concrete diagnostic",()=>{const source={widthMm:10,heightMm:10,objectCount:1,warningDetails:[],reviewWarnings:[],objects:[{type:"unknown-shape"}]};assert.throws(()=>convertVectorAnalysisToDxf(source),e=>e.code==="DXF_PREFLIGHT_FAILED"&&e.issues.some(i=>i.code==="DXF_ENTITY_UNSUPPORTED"));});

test("maps RGB source color to a DXF R2000 ACI layer and preserves lineweight",()=>{const source={widthMm:10,heightMm:10,objectCount:1,warningDetails:[],reviewWarnings:[],objects:[{type:"polygon",closed:true,fill:"none",stroke:"#12abef",strokeWidth:.75,points:[{x:0,y:0},{x:10,y:0},{x:10,y:10}]}]};const out=convertVectorAnalysisToDxf(source);assert.match(out.content,/SVG_12ABEF\n70\n0\n62\n4/);assert.match(out.content,/370\n75/);assert.match(out.content,/70\n1/);});
test("exports text with explicit R2000 text subclass and horizontal alignment",()=>{const source={widthMm:20,heightMm:20,objectCount:1,warningDetails:[],reviewWarnings:[],objects:[{type:"text",x:2,y:3,fontSize:4,text:"CAD",textAnchor:"middle",fill:"#000000"}]};const out=convertVectorAnalysisToDxf(source);assert.match(out.content,/AcDbText/);assert.match(out.content,/72\n1/);assert.match(out.content,/AcDbText[\s\S]*?1\nCAD/);assert.equal(out.validation.valid,true);});

test("rejects duplicated entity handles",()=>{const r=validateDxf(valid.replace("5\n100\n330\n16","5\n100\n330\n16").replace("0\nENDSEC\n0\nEOF","0\nLWPOLYLINE\n5\n100\n330\n16\n100\nAcDbEntity\n8\nSVG_DEFAULT\n100\nAcDbPolyline\n90\n2\n70\n0\n10\n0\n20\n0\n10\n1\n20\n1\n0\nENDSEC\n0\nEOF"),analysis);assert.ok(r.issues.some(i=>i.code==="DXF_DUPLICATE_HANDLE"));});

test("rejects entity references to undefined layers",()=>{const r=validateDxf(valid.replace("8\nSVG_DEFAULT","8\nMISSING_LAYER"),analysis);assert.ok(r.issues.some(i=>i.code==="DXF_ENTITY_LAYER"));});
test("rejects missing R2000 handseed",()=>{const r=validateDxf(valid.replace("9\n$HANDSEED\n5\n200\n",""),analysis);assert.ok(r.issues.some(i=>i.code==="DXF_HANDSEED"));});

test("closes an open SVG subpath when its filled contour is explicitly accepted as an outline",()=>{const source={widthMm:10,heightMm:10,objectCount:1,warningDetails:[],reviewWarnings:[],objects:[{type:"polyline",closed:false,fill:"#336699",stroke:"none",points:[{x:1,y:1},{x:9,y:1},{x:5,y:9}]}]};const out=convertVectorAnalysisToDxf(source,{acceptLossy:true});assert.match(out.content,/70\n1/);assert.equal(out.validation.valid,true);});

test("exports filled vector geometry as a real R2000 SOLID HATCH with a boundary",()=>{
 const source={widthMm:10,heightMm:10,objectCount:1,warningDetails:[],reviewWarnings:[],objects:[{type:"polygon",closed:true,fill:"#336699",stroke:"#000000",strokeWidth:.2,points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]}]};
 const out=convertVectorAnalysisToDxf(source);
 assert.match(out.content,/0\nHATCH\n/);assert.match(out.content,/2\nSOLID\n/);assert.match(out.content,/92\n3\n/);
 assert.equal(out.validation.valid,true);assert.equal(out.validation.physicalSizePreserved,true);
});
test("exports cubic Bézier segments as real degree-three SPLINE entities",()=>{
 const source={widthMm:10,heightMm:10,objectCount:1,warningDetails:[],reviewWarnings:[],objects:[{type:"bezier",closed:false,fill:"none",stroke:"#000000",points:[{x:0,y:0,out:{x:0,y:10}},{x:10,y:0,in:{x:10,y:10}}]}]};
 const out=convertVectorAnalysisToDxf(source);
 assert.match(out.content,/0\nSPLINE\n/);assert.match(out.content,/71\n3\n/);assert.match(out.content,/72\n8\n/);
 assert.equal(out.validation.valid,true);assert.equal(out.validation.physicalSizePreserved,true);
});

test("blocks pattern-filled SVG objects instead of exporting a misleading solid HATCH",()=>{
 const source={widthMm:10,heightMm:10,objectCount:1,
  warningDetails:[{code:"SVG_PATTERN_UNSUPPORTED",element:"polygon",message:"SVG pattern kitöltés nem őrizhető meg DXF-ben."}],
  reviewWarnings:[],
  objects:[{type:"polygon",closed:true,fill:"#000000",fillPattern:{attributes:{width:".25",height:".25"},children:[]},points:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]}]};
 assert.throws(()=>convertVectorAnalysisToDxf(source),error=>error.code==="DXF_PREFLIGHT_FAILED"&&error.issues.some(issue=>issue.code==="SVG_PATTERN_UNSUPPORTED"));
});
