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

function buildLocalThresholdMap(values, alpha, width, height, windowSize, bias) {
  const stride = width + 1;
  const integral = new Float64Array((width + 1) * (height + 1));
  const counts = new Uint32Array((width + 1) * (height + 1));
  for (let y = 1; y <= height; y++) {
    let rowSum = 0, rowCount = 0;
    for (let x = 1; x <= width; x++) {
      const p = (y - 1) * width + x - 1;
      if (alpha[p] > 0) { rowSum += values[p]; rowCount++; }
      const i = y * stride + x;
      integral[i] = integral[i - stride] + rowSum;
      counts[i] = counts[i - stride] + rowCount;
    }
  }
  const radius = Math.floor(windowSize / 2), thresholds = new Uint8Array(width * height);
  let sumThreshold = 0, valid = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const x0 = Math.max(0, x - radius), y0 = Math.max(0, y - radius);
    const x1 = Math.min(width, x + radius + 1), y1 = Math.min(height, y + radius + 1);
    const a = y0 * stride + x0, b = y0 * stride + x1;
    const d = y1 * stride + x0, e = y1 * stride + x1;
    const n = counts[e] - counts[b] - counts[d] + counts[a];
    const total = integral[e] - integral[b] - integral[d] + integral[a];
    const threshold = clampInt((n ? total / n : 127) + bias, 0, 255);
    const p = y * width + x; thresholds[p] = threshold;
    if (alpha[p] > 0) { sumThreshold += threshold; valid++; }
  }
  return { thresholds, meanThreshold: valid ? sumThreshold / valid : 127 };
}

function signedPolygonArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area / 2;
}

function pointInPolygon(point, polygon) {
  const [px, py] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
    const crosses = (yi > py) !== (yj > py) &&
      px < ((xj - xi) * (py - yi)) / ((yj - yi) || Number.EPSILON) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

function simplifyOpenPath(points, tolerance) {
  if (points.length <= 2 || tolerance <= 0) return points.map(point => [...point]);
  const keep = new Uint8Array(points.length);
  keep[0] = 1; keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]], toleranceSquared = tolerance * tolerance;
  while (stack.length) {
    const [first, last] = stack.pop();
    const a = points[first], b = points[last], dx = b[0] - a[0], dy = b[1] - a[1];
    const lengthSquared = dx * dx + dy * dy;
    let maxDistance = toleranceSquared, maxIndex = -1;
    for (let i = first + 1; i < last; i++) {
      const p = points[i];
      const t = lengthSquared ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared)) : 0;
      const ex = p[0] - (a[0] + t * dx), ey = p[1] - (a[1] + t * dy);
      const distance = ex * ex + ey * ey;
      if (distance > maxDistance) { maxDistance = distance; maxIndex = i; }
    }
    if (maxIndex >= 0) {
      keep[maxIndex] = 1;
      stack.push([first, maxIndex], [maxIndex, last]);
    }
  }
  return points.filter((_, index) => keep[index]).map(point => [...point]);
}

function hasSelfIntersection(points) {
  const count = points.length;
  if (count > 2048) return true;
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const onSegment = (a, b, p) =>
    p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) &&
    p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]);
  const intersects = (a, b, c, d) => {
    const abC = cross(a, b, c), abD = cross(a, b, d);
    const cdA = cross(c, d, a), cdB = cross(c, d, b);
    if (((abC > 0 && abD < 0) || (abC < 0 && abD > 0)) &&
        ((cdA > 0 && cdB < 0) || (cdA < 0 && cdB > 0))) return true;
    return (abC === 0 && onSegment(a, b, c)) || (abD === 0 && onSegment(a, b, d)) ||
      (cdA === 0 && onSegment(c, d, a)) || (cdB === 0 && onSegment(c, d, b));
  };
  for (let i = 0; i < count; i++) {
    const a = points[i], b = points[(i + 1) % count];
    for (let j = i + 2; j < count; j++) {
      if (i === 0 && j === count - 1) continue;
      const c = points[j], d = points[(j + 1) % count];
      if (intersects(a, b, c, d)) return true;
    }
  }
  return false;
}

function simplifyClosedRing(points, tolerance) {
  if (points.length <= 4 || tolerance <= 0) return points.map(point => [...point]);
  let farthest = 1, maxDistance = -1;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[0][0], dy = points[i][1] - points[0][1];
    const distance = dx * dx + dy * dy;
    if (distance > maxDistance) { maxDistance = distance; farthest = i; }
  }
  const firstArc = points.slice(0, farthest + 1);
  const secondArc = points.slice(farthest).concat([points[0]]);
  const simplified = simplifyOpenPath(firstArc, tolerance)
    .slice(0, -1)
    .concat(simplifyOpenPath(secondArc, tolerance).slice(0, -1));
  if (simplified.length < 3 || Math.sign(signedPolygonArea(simplified)) !== Math.sign(signedPolygonArea(points)) || hasSelfIntersection(simplified)) {
    return points.map(point => [...point]);
  }
  return simplified;
}

function traceComponentContour(componentId, labels, width, height, maxPoints, bounds, simplifyTolerance = 0.75) {
  const edges = [];
  const add = (ax, ay, bx, by, direction) => edges.push({
    a: ay * (width + 1) + ax, b: by * (width + 1) + bx,
    ax, ay, bx, by, direction
  });
  const at = (x, y) => x >= 0 && y >= 0 && x < width && y < height && labels[y * width + x] === componentId;
  const minX = bounds.x, minY = bounds.y, maxX = minX + bounds.width, maxY = minY + bounds.height;
  for (let y = minY; y < maxY; y++) for (let x = minX; x < maxX; x++) {
    if (!at(x, y)) continue;
    if (!at(x, y - 1)) add(x, y, x + 1, y, 0);
    if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1, 1);
    if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1, 2);
    if (!at(x - 1, y)) add(x, y + 1, x, y, 3);
  }
  const outgoing = new Map();
  edges.forEach((edge, index) => {
    const list = outgoing.get(edge.a) || [];
    list.push(index); outgoing.set(edge.a, list);
  });
  const used = new Uint8Array(edges.length), contours = [], rings = [];
  let truncated = false, totalPoints = 0;
  const turnPriority = [1, 0, 3, 2];
  for (let start = 0; start < edges.length; start++) {
    if (used[start]) continue;
    const points = [], firstVertex = edges[start].a;
    let current = start, guard = 0, closed = false;
    while (!used[current] && guard++ <= edges.length) {
      const edge = edges[current]; used[current] = 1;
      points.push([edge.ax, edge.ay]);
      if (edge.b === firstVertex) { closed = true; break; }
      const candidates = outgoing.get(edge.b) || [];
      let next = -1;
      for (const turn of turnPriority) {
        next = candidates.find(index => !used[index] && (edges[index].direction - edge.direction + 4) % 4 === turn);
        if (next >= 0) break;
      }
      if (next < 0) break;
      current = next;
      if (totalPoints + points.length >= maxPoints) { truncated = true; break; }
    }
    if (truncated) break;
    if (!closed) { truncated = true; continue; }
    if (points.length < 3) continue;
    totalPoints += points.length;
    const area = signedPolygonArea(points);
    const simplifiedPoints = simplifyClosedRing(points, simplifyTolerance);
    contours.push(points);
    rings.push({
      id: rings.length + 1,
      points,
      simplifiedPoints,
      signedArea: area,
      area: Math.abs(area),
      perimeter: points.reduce((sum, point, index) => {
        const next = points[(index + 1) % points.length];
        return sum + Math.hypot(next[0] - point[0], next[1] - point[1]);
      }, 0),
      orientation: area >= 0 ? "clockwise" : "counterclockwise",
      role: area >= 0 ? "outer" : "hole",
      parentRingId: null
    });
  }
  const outerRings = rings.filter(ring => ring.role === "outer");
  for (const ring of rings) {
    if (ring.role !== "hole") continue;
    const centroid = ring.points.reduce((sum, point) => [sum[0] + point[0] / ring.points.length, sum[1] + point[1] / ring.points.length], [0, 0]);
    const parents = outerRings.filter(parent => parent.area > ring.area && pointInPolygon(centroid, parent.points))
      .sort((a, b) => a.area - b.area);
    ring.parentRingId = parents[0]?.id ?? null;
  }
  return {
    contours, rings, truncated,
    topology: {
      outerContourCount: outerRings.length,
      holeCount: rings.filter(ring => ring.role === "hole").length,
      unparentedHoleCount: rings.filter(ring => ring.role === "hole" && ring.parentRingId === null).length,
      eulerCharacteristic: 1 - rings.filter(ring => ring.role === "hole").length,
      allContoursClosed: !truncated && rings.length > 0,
      isValid: !truncated && rings.length > 0 && rings.every(ring => ring.role !== "hole" || ring.parentRingId !== null)
    }
  };
}

export function analyzeImage(image, options = {}) {
  assertImage(image);
  const { values, alpha } = makeLuminance(image);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < values.length; i++) if (alpha[i] > 0) histogram[values[i]]++;
  const requestedThreshold = options.threshold ?? "otsu";
  const thresholdMode = options.thresholdMode || (requestedThreshold === "otsu" ? "otsu" : "fixed");
  const invert = Boolean(options.invert);
  const connectivity = options.connectivity === 8 ? 8 : 4;
  const minRegionArea = clampInt(options.minRegionArea ?? 1, 1, values.length);
  const maxContourPoints = clampInt(options.maxContourPoints ?? 20000, 100, 1000000);
  const contourSimplifyTolerance = Number.isFinite(Number(options.contourSimplifyTolerance)) ? Math.max(0, Number(options.contourSimplifyTolerance)) : 0.75;
  const width = image.width, height = image.height, count = width * height;
  const localWindowSize = clampInt(options.localWindowSize ?? 31, 3, 501) | 1;
  const localBias = Number.isFinite(Number(options.localBias)) ? Number(options.localBias) : 0;
  const colorMode = options.colorMode === "color";
  const colorDistance = clampInt(options.colorDistance ?? 36, 0, 442);
  let threshold, localThresholds = null;
  if (thresholdMode === "local") {
    const local = buildLocalThresholdMap(values, alpha, width, height, localWindowSize, localBias);
    localThresholds = local.thresholds; threshold = Math.round(local.meanThreshold);
  } else {
    threshold = requestedThreshold === "otsu" || thresholdMode === "otsu"
      ? calculateOtsuThreshold(histogram) : clampInt(requestedThreshold, 0, 255);
  }
  const mask = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const pixelThreshold = localThresholds ? localThresholds[i] : threshold;
    const foreground = alpha[i] > 0 && (colorMode || (invert ? values[i] <= pixelThreshold : values[i] > pixelThreshold));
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
    let sumX = 0, sumY = 0, sumLuminance = 0, sumR = 0, sumG = 0, sumB = 0;
    queue[tail++] = seed; labels[seed] = id;
    while (head < tail) {
      const index = queue[head++], x = index % width, y = Math.floor(index / width);
      minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      sumX += x + 0.5; sumY += y + 0.5; sumLuminance += values[index];
      const colorIndex = index * 4; sumR += image.data[colorIndex]; sumG += image.data[colorIndex + 1]; sumB += image.data[colorIndex + 2];
      for (const [dx, dy] of neighbors) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const ni = ny * width + nx;
        if (mask[ni] && !labels[ni]) {
          if (colorMode) {
            const a = index * 4, b = ni * 4;
            const dr = image.data[a] - image.data[b], dg = image.data[a + 1] - image.data[b + 1], db = image.data[a + 2] - image.data[b + 2];
            if (Math.sqrt(dr * dr + dg * dg + db * db) > colorDistance) continue;
          }
          labels[ni] = id; queue[tail++] = ni;
        }
      }
    }
    if (tail < minRegionArea) {
      for (let i = 0; i < tail; i++) labels[queue[i]] = -1;
      discardedComponents++;
      continue;
    }
    components.push({ id, area: tail, bounds: { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
      centroid: { x: sumX / tail, y: sumY / tail }, meanLuminance: sumLuminance / tail,
      meanRgb: [sumR / tail, sumG / tail, sumB / tail] });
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
    const contourData = traceComponentContour(region.id, labels, width, height, maxContourPoints, region.bounds, contourSimplifyTolerance);
    const contours = contourData.contours;
    return {
      ...region,
      perimeter,
      contours,
      contoursTruncated: contourData.truncated,
      topology: contourData.topology,
      holes: contourData.rings.filter(ring => ring.role === "hole"),
      geometry: { bounds: { ...region.bounds }, centroid: { ...region.centroid }, perimeterPixels: perimeter, contours, rings: contourData.rings, simplifiedContours: contourData.rings.map(ring => ring.simplifiedPoints), topology: contourData.topology, contoursTruncated: contourData.truncated },
      statistics: { areaPixels: region.area, meanLuminance: region.meanLuminance, meanRgb: region.meanRgb }
    };
  });
  const keptMask = new Uint8Array(count);
  for (let i = 0; i < count; i++) keptMask[i] = labels[i] ? 1 : 0;
  return {
    version: "m06.5",
    source: { width, height, metadata: { ...(image.metadata || {}) } },
    settings: { threshold, thresholdMode, localWindowSize, localBias, contourSimplifyTolerance, colorMode: colorMode ? "color" : "luminance", colorDistance, invert, connectivity, minRegionArea },
    tone: analyzeToneDistribution(image),
    segmentation: { mask: keptMask, labels, foregroundPixels: keptMask.reduce((sum, value) => sum + value, 0), regions },
    statistics: { detectedRegions: regions.length, discardedRegions: discardedComponents,
      largestRegionArea: regions.reduce((max, region) => Math.max(max, region.area), 0),
      foregroundRatio: count ? keptMask.reduce((sum, value) => sum + value, 0) / count : 0 }
  };
}
