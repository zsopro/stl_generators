import test from "node:test";
import assert from "node:assert/strict";
import {analyzeSvgForDxf,convertSvgToDxf,validateDxf} from "../js/conversion/svgToDxf.js";
const rect='<svg xmlns="http://www.w3.org/2000/svg" width="25.4mm" height="12.7mm" viewBox="0 0 25.4 12.7"><rect id="r1" x="1" y="2" width="10" height="5" fill="#ff0000"/></svg>';
test("SVG analysis preserves physical mm dimensions and identifies geometry",()=>{const a=analyzeSvgForDxf(rect);assert.equal(a.widthMm,25.4);assert.equal(a.heightMm,12.7);assert.equal(a.objectCount,1);assert.equal(a.ids[0].id,"r1");});
test("DXF export writes R2000 and inch units",()=>{const out=convertSvgToDxf(rect);assert.match(out.content,/AC1015/);assert.match(out.content,/\$INSUNITS/);assert.equal(out.validation.valid,true);assert.equal(out.validation.dxfUnits,"inch");assert.ok(Math.abs(out.validation.expectedSizeIn.width-1)<1e-8);});
test("unsupported raster image blocks export with actionable reason",()=>{const svg='<svg xmlns="http://www.w3.org/2000/svg" width="10mm" height="10mm" viewBox="0 0 10 10"><image href="data:image/png;base64,AAAA" width="10" height="10"/></svg>';assert.throws(()=>convertSvgToDxf(svg),e=>e.code==="DXF_PREFLIGHT_FAILED"&&e.issues.some(i=>i.code==="SVG_IMAGE_UNSUPPORTED"&&i.action));});
test("empty SVG fails with a specific error",()=>{assert.throws(()=>convertSvgToDxf('<svg xmlns="http://www.w3.org/2000/svg" width="10mm" height="10mm"/>'),e=>e.code==="DXF_PREFLIGHT_FAILED"&&e.issues.some(i=>i.code==="SVG_EMPTY_GEOMETRY"));});
test("DXF validation rejects missing EOF",()=>{const out=convertSvgToDxf(rect);const invalid=out.content.replace(/0\nEOF\n?$/,"");assert.equal(validateDxf(invalid,out.analysis).valid,false);});
