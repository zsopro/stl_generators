/**
 * M06 Image Analysis — pure, reusable raster analysis engine.
 * Input is an immutable RGBA pixel buffer. No DOM/canvas dependency.
 */

const clampInt = (value, min, max) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(min, Math.min(max, Math.round(numeric))) : min;
};
const assertImage = (image) => {
  if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) ||
      image.width < 1 || image.height < 1 || !image.data ||
      image.data.length !== image.width * image.height * 4) {
    throw new TypeError("Érvénytelen RGBA képadat: a méretnek és a pixelpuffernek egyeznie kell.");
  }
};

export function calculateLuminance(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function analyzeToneDistribution(image, options = {}) {
  assertImage(image);
  const bins = clampInt(options.bins ?? 256, 2, 1024);
  const histogram = new Uint32Array(bins);
  const rgbMean = [0, 0, 0];
  const rgbMin = [255, 255, 255];
  const rgbMax = [0, 0, 0];
  const data = image.data;
  let pixels = 0, transparentPixels = 0, luminanceSum = 0, luminanceSquared = 0;
  let minLuminance = 255, maxLuminance = 0;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3];
    if (alpha === 0) { transparentPixels++; continue; }
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const y = calculateLuminance(r, g, b);
    histogram[Math.min(bins - 1, Math.floor(y / 256 * bins))]++;
    rgbMean[0] += r; rgbMean[1] += g; rgbMean[2] += b;
    rgbMin[0] = Math.min(rgbMin[0], r); rgbMin[1] = Math.min(rgbMin[1], g); rgbMin[2] = Math.min(rgbMin[2], b);
    rgbMax[0] = Math.max(rgbMax[0], r); rgbMax[1] = Math.max(rgbMax[1], g); rgbMax[2] = Math.max(rgbMax[2], b);
    luminanceSum += y; luminanceSquared += y * y;
    minLuminance = Math.min(minLuminance, y); maxLuminance = Math.max(maxLuminance, y);
    pixels++;
  }
  if (pixels) for (let c = 0; c < 3; c++) rgbMean[c] /= pixels;
  const mean = pixels ? luminanceSum / pixels : 0;
  const variance = pixels ? Math.max(0, luminanceSquared / pixels - mean * mean) : 0;
  return {
    width: image.width, height: image.height, totalPixels: image.width * image.height,
    analyzedPixels: pixels, transparentPixels,
    luminance: { min: pixels ? minLuminance : 0, max: pixels ? maxLuminance : 0, mean, standardDeviation: Math.sqrt(variance), histogram: Array.from(histogram) },
    color: { meanRgb: rgbMean, minRgb: pixels ? rgbMin : [0, 0, 0], maxRgb: rgbMax }
  };
}

export function calculateOtsuThreshold(histogram) {
  if (!histogram || !histogram.length) return 127;
  let total = 0, sum = 0;
  for (let i = 0; i < histogram.length; i++) { total += histogram[i]; sum += i * histogram[i]; }
  if (!total) return 127;
  let backgroundWeight = 0, backgroundSum = 0, bestVariance = -1, threshold = 0;
  for (let i = 0; i < histogram.length; i++) {
    backgroundWeight += histogram[i];
    if (!backgroundWeight) continue;
    const foregroundWeight = total - backgroundWeight;
    if (!foregroundWeight) break;
    backgroundSum += i * histogram[i];
    const meanBackground = backgroundSum / backgroundWeight;
    const meanForeground = (sum - backgroundSum) / foregroundWeight;
    const variance = backgroundWeight * foregroundWeight * (meanBackground - meanForeground) ** 2;
    if (variance > bestVariance) { bestVariance = variance; threshold = i; }
  }
  return threshold;
}

function makeLuminance(image) {
  const count = image.width * image.height;
  const values = new Uint8Array(count);
  const alpha = new Uint8Array(count);
  for (let p = 0, i = 0; p < count; p++, i += 4) {
    values[p] = clampInt(calculateLuminance(image.data[i], image.data[i + 1], image.data[i + 2]), 0, 255);
    alpha[p] = image.data[i + 3];
  }
  return { values, alpha };
}

function traceComponentContour(componentId, labels, width, height, maxPoints, bounds) {
  const edges = [];
  const add = (ax, ay, bx, by) => edges.push({ a: ay * (width + 1) + ax, b: by * (width + 1) + bx, ax, ay, bx, by });
  const at = (x, y) => x >= 0 && y >= 0 && x < width && y < height && labels[y * width + x] === componentId;
  const minX = bounds.x, minY = bounds.y, maxX = minX + bounds.width, maxY = minY + bounds.height;
  for (let y = minY; y < maxY; y++) for (let x = minX; x < maxX; x++) {
    if (!at(x, y)) continue;
    if (!at(x, y - 1)) add(x, y, x + 1, y);
    if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!at(x - 1, y)) add(x, y + 1, x, y);
  }
  const outgoing = new Map();
  edges.forEach((edge, index) => {
    const list = outgoing.get(edge.a) || [];
    list.push(index); outgoing.set(edge.a, list);
  });
  const used = new Uint8Array(edges.length), contours = [];
  let truncated = false;
  for (let start = 0; start < edges.length; start++) {
    if (used[start]) continue;
    const points = [], first = edges[start].a;
    let current = start, guard = 0;
    while (!used[current] && guard++ <= edges.length) {
      const edge = edges[current]; used[current] = 1;
      points.push([edge.ax, edge.ay]);
      if (edge.b === first) break;
      const candidates = outgoing.get(edge.b) || [];
      let next = candidates.find(index => !used[index]);
      if (next === undefined) break;
      current = next;
      if (points.length >= maxPoints) { truncated = true; break; }
    }
    if (points.length >= 3) contours.push(points);
  }
  return { contours, truncated };
}

export function analyzeImage(image, options = {}) {
  assertImage(image);
  const { values, alpha } = makeLuminance(image);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < values.length; i++) if (alpha[i] > 0) histogram[values[i]]++;
  const requestedThreshold = options.threshold ?? "otsu";
  const threshold = requestedThreshold === "otsu" ? calculateOtsuThreshold(histogram) : clampInt(requestedThreshold, 0, 255);
  const invert = Boolean(options.invert);
  const connectivity = options.connectivity === 8 ? 8 : 4;
  const minRegionArea = clampInt(options.minRegionArea ?? 1, 1, values.length);
  const maxContourPoints = clampInt(options.maxContourPoints ?? 20000, 100, 1000000);
  const width = image.width, height = image.height, count = width * height;
  const mask = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const foreground = alpha[i] > 0 && (invert ? values[i] <= threshold : values[i] > threshold);
    mask[i] = foreground ? 1 : 0;
  }

  const labels = new Int32Array(count);
  const queue = new Int32Array(count);
  const components = [];
  let componentId = 0, discardedComponents = 0;
  const neighbors = connectivity === 8
    ? [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]
    : [[0,-1],[-1,0],[1,0],[0,1]];
  for (let seed = 0; seed < count; seed++) {
    if (!mask[seed] || labels[seed]) continue;
    const id = ++componentId;
    let head = 0, tail = 0, minX = width, minY = height, maxX = -1, maxY = -1;
    let sumX = 0, sumY = 0, sumLuminance = 0;
    queue[tail++] = seed; labels[seed] = id;
    while (head < tail) {
      const index = queue[head++], x = index % width, y = Math.floor(index / width);
      minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      sumX += x + 0.5; sumY += y + 0.5; sumLuminance += values[index];
      for (const [dx, dy] of neighbors) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const ni = ny * width + nx;
        if (mask[ni] && !labels[ni]) { labels[ni] = id; queue[tail++] = ni; }
      }
    }
    if (tail < minRegionArea) {
      for (let i = 0; i < tail; i++) labels[queue[i]] = -1;
      discardedComponents++;
      continue;
    }
    components.push({ id, area: tail, bounds: { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
      centroid: { x: sumX / tail, y: sumY / tail }, meanLuminance: sumLuminance / tail });
  }

  for (let i = 0; i < labels.length; i++) if (labels[i] < 0) labels[i] = 0;
  const kept = components;
  const regions = kept.map(region => {
    let perimeter = 0;
    const { x, y, width: rw, height: rh } = region.bounds;
    for (let py = y; py < y + rh; py++) for (let px = x; px < x + rw; px++) {
      if (labels[py * width + px] !== region.id) continue;
      if (py === 0 || labels[(py - 1) * width + px] !== region.id) perimeter++;
      if (px === width - 1 || labels[py * width + px + 1] !== region.id) perimeter++;
      if (py === height - 1 || labels[(py + 1) * width + px] !== region.id) perimeter++;
      if (px === 0 || labels[py * width + px - 1] !== region.id) perimeter++;
    }
    const contourData = traceComponentContour(region.id, labels, width, height, maxContourPoints, region.bounds);
    const contours = contourData.contours;
    return {
      ...region,
      perimeter,
      contours,
      contoursTruncated: contourData.truncated,
      geometry: { bounds: { ...region.bounds }, centroid: { ...region.centroid }, perimeterPixels: perimeter, contours, contoursTruncated: contourData.truncated },
      statistics: { areaPixels: region.area, meanLuminance: region.meanLuminance }
    };
  });
  const keptMask = new Uint8Array(count);
  for (let i = 0; i < count; i++) keptMask[i] = labels[i] ? 1 : 0;
  return {
    version: "m06.2",
    source: { width, height, metadata: { ...(image.metadata || {}) } },
    settings: { threshold, thresholdMode: requestedThreshold === "otsu" ? "otsu" : "fixed", invert, connectivity, minRegionArea },
    tone: analyzeToneDistribution(image),
    segmentation: { mask: keptMask, labels, foregroundPixels: keptMask.reduce((sum, value) => sum + value, 0), regions },
    statistics: { detectedRegions: regions.length, discardedRegions: discardedComponents,
      largestRegionArea: regions.reduce((max, region) => Math.max(max, region.area), 0),
      foregroundRatio: count ? keptMask.reduce((sum, value) => sum + value, 0) / count : 0 }
  };
}
