import test from "node:test";
import assert from "node:assert/strict";
import {validateDxf} from "../js/conversion/svgToDxf.js";
const analysis={widthMm:25.4,heightMm:12.7};
const valid="0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1015\n9\n$INSUNITS\n70\n1\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nLWPOLYLINE\n100\nAcDbEntity\n100\nAcDbPolyline\n90\n4\n70\n1\n10\n0\n20\n0\n0\nENDSEC\n0\nEOF\n";
test("validates R2000 version, inch units, entity count and physical size",()=>{const r=validateDxf(valid,analysis);assert.equal(r.valid,true);assert.equal(r.dxfUnits,"inch");assert.equal(r.entityCount,1);assert.equal(r.expectedSizeIn.width,1);assert.equal(r.expectedSizeIn.height,.5);});
test("rejects a DXF without EOF with a specific issue",()=>{const r=validateDxf(valid.replace(/0\nEOF\n?$/,""),analysis);assert.equal(r.valid,false);assert.ok(r.issues.some(i=>i.code==="DXF_EOF"));});
test("rejects non-R2000 and non-inch output",()=>{const r=validateDxf(valid.replace("AC1015","AC1009").replace("70\n1\n0\nENDSEC","70\n4\n0\nENDSEC"),analysis);assert.ok(r.issues.some(i=>i.code==="DXF_VERSION"));assert.ok(r.issues.some(i=>i.code==="DXF_UNITS"));});
