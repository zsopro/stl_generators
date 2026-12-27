import test from "node:test";
import assert from "node:assert/strict";
import {convertDxfToSvg} from "../js/conversion/dxfToSvg.js";

const dxf=[
"0","SECTION","2","HEADER","9","$INSUNITS","70","4","0","ENDSEC",
"0","SECTION","2","TABLES","0","TABLE","2","LAYER","70","2",
"0","LAYER","2","0","70","0","62","7",
"0","LAYER","2","CUT","70","0","62","1","0","ENDTAB","0","ENDSEC",
"0","SECTION","2","BLOCKS",
"0","BLOCK","2","MARK","10","0","20","0",
"0","LINE","8","0","10","0","20","0","11","2","21","2",
"0","ENDBLK","0","ENDSEC",
"0","SECTION","2","ENTITIES",
"0","LINE","5","10","8","CUT","10","0","20","0","11","20","21","10",
"0","LWPOLYLINE","5","11","8","CUT","70","1","10","0","20","0","42","1","10","10","20","0","10","10","20","10",
"0","SPLINE","5","12","8","CUT","70","8","71","3","72","8","73","4","74","0",
"40","0","40","0","40","0","40","0","40","1","40","1","40","1","40","1",
"10","0","20","0","10","2","20","4","10","4","20","4","10","6","20","0",
"0","HATCH","5","13","8","CUT","70","1","2","SOLID","91","1","92","3","72","0","73","1","93","4",
"10","0","20","0","10","5","20","0","10","5","20","5","10","0","20","5","97","0",
"0","TEXT","5","14","8","CUT","10","2","20","3","40","2.5","1","Laser",
"0","INSERT","5","15","8","CUT","2","MARK","10","10","20","10","41","1","42","1","50","0",
"0","ENDSEC","0","EOF"
].join("\n");

test("DXF R2000 entities become editable SVG paths and text",()=>{
 const result=convertDxfToSvg(dxf);
 assert.equal(result.sourceUnits,4);
 assert.equal(result.units,"mm");
 assert.equal(result.entityCount,6);
 assert.match(result.svg,/<path[^>]+data-dxf-layer="CUT"/);
 assert.match(result.svg,/<text[^>]*>Laser<\/text>/);
 assert.match(result.svg,/data-dxf-hatch="solid"/);
 assert.match(result.svg,/data-dxf-block="MARK"/);
 assert.match(result.svg,/A[\d.]+ [\d.]+ 0/);
 assert.ok(result.warnings.some(w=>w.code==="DXF_ENTITY_UNSUPPORTED")===false);
});

test("rejects malformed pair streams and missing EOF",()=>{
 assert.throws(()=>convertDxfToSvg("0\nSECTION\n2"),/páratlan/);
 assert.throws(()=>convertDxfToSvg("0\nSECTION\n2\nENTITIES"),/EOF/);
});

test("rejects unsupported drawing units rather than guessing",()=>{
 const source=dxf.replace("70\n4","70\n999");
 assert.throws(()=>convertDxfToSvg(source),/nem támogatott/);
});

test("reports unsupported hatch edge boundaries instead of silently dropping them",()=>{
 const source=dxf.replace("92\n3\n72\n0\n73\n1\n93\n4\n10\n0\n20\n0\n10\n5\n20\n0\n10\n5\n20\n5\n10\n0\n20\n5\n97\n0","92\n1\n72\n1\n93\n0\n97\n0");
 const result=convertDxfToSvg(source);
 assert.ok(result.warnings.some(w=>w.code==="DXF_HATCH_EDGE_UNSUPPORTED"));
});

test("does not guess missing or unitless DXF drawing units",()=>{
 const unitless=dxf.replace("$INSUNITS\n70\n4","$INSUNITS\n70\n0");
 assert.throws(()=>convertDxfToSvg(unitless),/nem támogatott/);
 const missing=dxf.replace("9\\n$INSUNITS\\n70\\n4\\n","");
 assert.throws(()=>convertDxfToSvg(missing),/nem támogatott/);
});
