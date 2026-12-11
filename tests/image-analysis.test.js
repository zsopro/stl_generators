import test from "node:test";
import assert from "node:assert/strict";
import { analyzeImage, analyzeToneDistribution, calculateOtsuThreshold } from "../js/imageAnalysis.js";

function image(width, height, pixels) {
  const data = new Uint8ClampedArray(width * height * 4);
  pixels.forEach((pixel, index) => data.set([...pixel, 255], index * 4));
  return { width, height, data };
}

test("tone analysis reports histogram, transparency and RGB statistics", () => {
  const source = image(2, 1, [[0,0,0],[255,255,255]]);
  source.data[7] = 0;
  const result = analyzeToneDistribution(source);
  assert.equal(result.analyzedPixels, 1);
  assert.equal(result.transparentPixels, 1);
  assert.equal(result.luminance.min, 0);
  assert.deepEqual(result.color.meanRgb, [0,0,0]);
  assert.equal(result.luminance.histogram.length, 256);
});

test("Otsu threshold separates a two-tone histogram", () => {
  const histogram = new Uint32Array(256);
  histogram[10] = 20; histogram[240] = 20;
  assert.ok(calculateOtsuThreshold(histogram) >= 10);
  assert.ok(calculateOtsuThreshold(histogram) < 240);
});

test("segmentation detects connected components and returns contours", () => {
  const source = image(4, 3, [
    [255,255,255],[0,0,0],[0,0,0],[255,255,255],
    [255,255,255],[0,0,0],[255,255,255],[255,255,255],
    [255,255,255],[255,255,255],[255,255,255],[0,0,0]
  ]);
  source.metadata = { stage: "M05-prepared", sourceWidth: 400, sourceHeight: 300, rasterScale: 0.6 };
  const result = analyzeImage(source, { threshold: 127, invert: true, minRegionArea: 1 });
  assert.equal(result.statistics.detectedRegions, 2);
  assert.equal(result.segmentation.foregroundPixels, 4);
  assert.equal(result.segmentation.regions[0].area, 3);
  assert.ok(result.segmentation.regions[0].contours[0].length >= 4);
  assert.equal(result.segmentation.regions[0].perimeter, 8);
  assert.deepEqual(result.segmentation.regions[0].geometry.bounds, result.segmentation.regions[0].bounds);
  assert.equal(result.segmentation.regions[0].statistics.areaPixels, 3);
  assert.equal(result.segmentation.regions[0].contoursTruncated, false);
  assert.equal(result.source.metadata.sourceWidth, 400);
  assert.equal(result.version, "m06.2");
  assert.equal(result.segmentation.regions[0].geometry.contours, result.segmentation.regions[0].contours);
});

test("noise filtering discards small regions without changing the source", () => {
  const source = image(3, 1, [[0,0,0],[255,255,255],[0,0,0]]);
  const before = Array.from(source.data);
  const result = analyzeImage(source, { threshold: 127, invert: true, minRegionArea: 2 });
  assert.equal(result.statistics.detectedRegions, 0);
  assert.equal(result.statistics.discardedRegions, 2);
  assert.deepEqual(Array.from(source.data), before);
});

test("8-connectivity joins diagonal pixels while 4-connectivity keeps them separate", () => {
  const source = image(2, 2, [[0,0,0],[255,255,255],[255,255,255],[0,0,0]]);
  const four = analyzeImage(source, { threshold: 127, invert: true, connectivity: 4 });
  const eight = analyzeImage(source, { threshold: 127, invert: true, connectivity: 8 });
  assert.equal(four.statistics.detectedRegions, 2);
  assert.equal(eight.statistics.detectedRegions, 1);
});

test("invalid image buffers are rejected", () => {
  assert.throws(() => analyzeImage({ width: 2, height: 2, data: new Uint8Array(4) }), /RGBA/);
});
