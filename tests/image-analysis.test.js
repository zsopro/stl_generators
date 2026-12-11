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
  assert.equal(result.version, "m06.5");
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


test("local adaptive threshold uses neighborhood luminance and records its settings", () => {
  const source = image(3, 1, [[100,100,100],[120,120,120],[140,140,140]]);
  const result = analyzeImage(source, { thresholdMode: "local", localWindowSize: 3, localBias: -1 });
  assert.equal(result.version, "m06.5");
  assert.equal(result.settings.thresholdMode, "local");
  assert.equal(result.settings.localWindowSize, 3);
  assert.equal(result.statistics.detectedRegions, 1);
  assert.equal(result.segmentation.foregroundPixels, 2);
});

test("color mode groups adjacent similar colors and retains mean RGB per region", () => {
  const source = image(4, 1, [[255,0,0],[250,2,0],[0,0,255],[2,0,250]]);
  const result = analyzeImage(source, { colorMode: "color", colorDistance: 10 });
  assert.equal(result.settings.colorMode, "color");
  assert.equal(result.statistics.detectedRegions, 2);
  assert.deepEqual(result.segmentation.regions[0].statistics.meanRgb, [252.5,1,0]);
  assert.deepEqual(result.segmentation.regions[1].statistics.meanRgb, [1,0,252.5]);
});

test("color grouping respects the selected connectivity", () => {
  const source = image(2, 2, [[255,0,0],[0,0,0],[0,0,0],[255,0,0]]);
  source.data[7] = 0; source.data[11] = 0;
  const four = analyzeImage(source, { colorMode: "color", colorDistance: 0, connectivity: 4 });
  const eight = analyzeImage(source, { colorMode: "color", colorDistance: 0, connectivity: 8 });
  assert.equal(four.statistics.detectedRegions, 2);
  assert.equal(eight.statistics.detectedRegions, 1);
});


test("topology identifies a closed outer contour and an enclosed hole", () => {
  const pixels = [];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    const foreground = x === 0 || y === 0 || x === 4 || y === 4;
    pixels.push(foreground ? [0,0,0] : [255,255,255]);
  }
  const result = analyzeImage(image(5, 5, pixels), { threshold: 127, invert: true, connectivity: 4 });
  const region = result.segmentation.regions[0];
  assert.equal(result.version, "m06.5");
  assert.equal(region.contours.length, 2);
  assert.equal(region.perimeter, region.geometry.rings.reduce((sum, ring) => sum + ring.perimeter, 0));
  assert.equal(region.topology.outerContourCount, 1);
  assert.equal(region.topology.holeCount, 1);
  assert.equal(region.topology.eulerCharacteristic, 0);
  assert.equal(region.topology.allContoursClosed, true);
  assert.equal(region.topology.unparentedHoleCount, 0);
  assert.equal(region.topology.isValid, true);
  const hole = region.geometry.rings.find(ring => ring.role === "hole");
  assert.ok(hole);
  assert.equal(hole.parentRingId, 1);
  assert.equal(hole.orientation, "counterclockwise");
  assert.equal(region.geometry.rings.find(ring => ring.role === "outer").orientation, "clockwise");
});

test("8-connected diagonal pixels remain separate outer boundary loops", () => {
  const source = image(2, 2, [[0,0,0],[255,255,255],[255,255,255],[0,0,0]]);
  const result = analyzeImage(source, { threshold: 127, invert: true, connectivity: 8 });
  const region = result.segmentation.regions[0];
  assert.equal(region.area, 2);
  assert.equal(region.topology.outerContourCount, 2);
  assert.equal(region.topology.holeCount, 0);
  assert.equal(region.topology.eulerCharacteristic, 1);
  assert.equal(region.contours.length, 2);
});

test("closed contour simplification reduces points without reversing winding", () => {
  const pixels = Array.from({ length: 25 }, () => [0,0,0]);
  const result = analyzeImage(image(5, 5, pixels), {
    threshold: 127, invert: true, contourSimplifyTolerance: 1.5
  });
  const ring = result.segmentation.regions[0].geometry.rings[0];
  assert.ok(ring.simplifiedPoints.length < ring.points.length);
  assert.equal(Math.sign(ring.signedArea), Math.sign(
    ring.simplifiedPoints.reduce((area, point, index, points) => {
      const next = points[(index + 1) % points.length];
      return area + point[0] * next[1] - next[0] * point[1];
    }, 0)
  ));
  assert.equal(ring.simplifiedPoints.length, 4);
  assert.equal(Math.abs(ring.signedArea), Math.abs(ring.simplifiedPoints.reduce((area, point, index, points) => {
    const next = points[(index + 1) % points.length];
    return area + point[0] * next[1] - next[0] * point[1];
  }, 0) / 2));
});


test("contour point limit never exposes an incomplete ring as closed geometry", () => {
  const pixels = Array.from({ length: 30 * 30 }, () => [0,0,0]);
  const result = analyzeImage(image(30, 30, pixels), {
    threshold: 127, invert: true, maxContourPoints: 100
  });
  const region = result.segmentation.regions[0];
  assert.equal(region.contoursTruncated, true);
  assert.equal(region.topology.allContoursClosed, false);
  assert.equal(region.topology.isValid, false);
  assert.equal(region.geometry.rings.length, 0);
});
