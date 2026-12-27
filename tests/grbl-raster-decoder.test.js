import test from "node:test";
import assert from "node:assert/strict";
import {decodeGrblRasterPayloads} from "../js/manufacturing/postprocessors/grblRasterDecoder.js";
test("GRBL raster decoder preserves validated in-memory grayscale and RGBA pixels",async()=>{
 const pixels=new Uint8Array([0,128,255,64]);
 const result=await decodeGrblRasterPayloads({paths:[],rasters:[{width:2,height:2,pixels}]});
 assert.equal(result.rasters[0].pixels,pixels);
 const rgba=new Uint8ClampedArray(16);
 const resultRgba=await decodeGrblRasterPayloads({paths:[],rasters:[{width:2,height:2,data:rgba}]});
 assert.equal(resultRgba.rasters[0].pixels,rgba);
});
test("GRBL raster decoder rejects oversized, mismatched and external image payloads",async()=>{
 await assert.rejects(decodeGrblRasterPayloads({rasters:[{width:100,height:100,pixels:new Uint8Array(4)}]}),/pixel buffer length/);
 await assert.rejects(decodeGrblRasterPayloads({rasters:[{width:1000,height:1000,pixels:new Uint8Array(4)}]},{maxPixels:100}),/pixel budget/);
 await assert.rejects(decodeGrblRasterPayloads({rasters:[{width:1,height:1,dataUrl:"https://example.invalid/image.png"}]}),/embedded PNG/);
});
