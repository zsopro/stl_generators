/**
 * Portré Relief Studio – M3 fejlett mélységleképező motor.
 * A közös luminancia-, maszk- és RGBA-validációs alapot a portraitImageEngine.js biztosítja.
 * Determinisztikus JavaScript; nincs AI-, DOM- vagy hálózati függőség.
 */
import { validateRgba, buildDepthMap } from "./portraitImageEngine.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(Number(value)) ? Number(value) : min));
const byte = value => Math.round(clamp(value, 0, 255));

function grayscale(image) {
  const values = new Float32Array(image.width * image.height);
  for (let p = 0, i = 0; p < values.length; p++, i += 4) {
    values[p] = 0.2126 * image.data[i] + 0.7152 * image.data[i + 1] + 0.0722 * image.data[i + 2];
  }
  return values;
}

function histogramEqualization(values) {
  const histogram = new Uint32Array(256);
  for (const value of values) histogram[byte(value)]++;
  const cdf = new Uint32Array(256);
  let cumulative = 0, first = -1;
  for (let i = 0; i < 256; i++) {
    cumulative += histogram[i];
    cdf[i] = cumulative;
    if (first < 0 && histogram[i]) first = cumulative;
  }
  const total = values.length, denominator = Math.max(1, total - Math.max(0, first));
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) lut[i] = byte((cdf[i] - Math.max(0, first)) / denominator * 255);
  return Float32Array.from(values, value => lut[byte(value)]);
}

function mapTone(values, mode, gamma, strength) {
  if (mode === "equalized") return histogramEqualization(values);
  const output = new Float32Array(values.length);
  const exponent = clamp(gamma, 0.25, 4);
  const amount = clamp(strength, 0, 100) / 100;
  for (let i = 0; i < values.length; i++) {
    const n = clamp(values[i] / 255, 0, 1);
    let mapped = n;
    if (mode === "gamma") mapped = Math.pow(n, exponent);
    else if (mode === "sqrt") mapped = Math.sqrt(n);
    else if (mode === "log") mapped = Math.log1p(9 * n) / Math.log(10);
    else if (mode === "sigmoid") {
      const steepness = 4 + amount * 10;
      const low = 1 / (1 + Math.exp(steepness / 2));
      const high = 1 / (1 + Math.exp(-steepness / 2));
      mapped = (1 / (1 + Math.exp(-steepness * (n - 0.5))) - low) / (high - low);
    }
    output[i] = byte((n * (1 - amount) + mapped * amount) * 255);
  }
  return output;
}

/** Kicsi, lokális bilateral szűrő: a tónusugrásokon kevésbé kever át. */
function edgeAwareSmooth(values, width, height, amount, radius = 2, featureProtection = null, protectionStrength = 0) {
  const strength = clamp(amount, 0, 100) / 100;
  if (!strength) return values;
  const output = new Float32Array(values.length);
  const spatialSigma = Math.max(1, radius * 0.8);
  const rangeSigma = 8 + (1 - strength) * 52;
  const spatial = [];
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    spatial.push({ dx, dy, weight: Math.exp(-(dx * dx + dy * dy) / (2 * spatialSigma * spatialSigma)) });
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x, center = values[index];
    let sum = 0, weights = 0;
    for (const item of spatial) {
      const nx = x + item.dx, ny = y + item.dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const neighbor = values[ny * width + nx], difference = neighbor - center;
      const rangeWeight = Math.exp(-(difference * difference) / (2 * rangeSigma * rangeSigma));
      const weight = item.weight * rangeWeight;
      sum += neighbor * weight; weights += weight;
    }
    const filtered = weights ? sum / weights : center;
    const protection = featureProtection?.[index] ?? 0;
    const localStrength = strength * (1 - protection / 255 * clamp(protectionStrength, 0, 100) / 100);
    output[index] = center * (1 - localStrength) + filtered * localStrength;
  }
  return output;
}

function enhanceDetails(values, width, height, amount, radius = 2) {
  const strength = clamp(amount, 0, 100) / 100;
  if (!strength) return values;
  const blurred = new Float32Array(values.length);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let sum = 0, count = 0;
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      sum += values[ny * width + nx]; count++;
    }
    blurred[y * width + x] = sum / Math.max(1, count);
  }
  const output = new Float32Array(values.length);
  for (let i = 0; i < values.length; i++) output[i] = clamp(values[i] + (values[i] - blurred[i]) * strength * 1.5, 0, 255);
  return output;
}

/** Izolált mélységtüskék visszafogása; a szélesebb éleket és kontúrokat megőrzi. */
function suppressIsolatedOutliers(values, width, height, amount, featureProtection = null, protectionStrength = 0) {
  const strength = clamp(amount, 0, 100) / 100;
  if (!strength || width < 3 || height < 3) return values;
  const output = new Float32Array(values);
  const threshold = 26;
  const neighbors = new Array(8);
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const index = y * width + x;
    if ((featureProtection?.[index] ?? 0) >= 96 && protectionStrength > 0) continue;
    let n = 0, min = 255, max = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const value = values[(y + dy) * width + x + dx];
      neighbors[n++] = value; min = Math.min(min, value); max = Math.max(max, value);
    }
    const sorted = neighbors.slice().sort((a,b)=>a-b);
    const median = (sorted[3] + sorted[4]) / 2;
    const deviation = Math.abs(values[index] - median);
    if (deviation > threshold && max - min < 58) {
      const correction = Math.min(1, (deviation - threshold) / 48) * strength;
      output[index] = values[index] * (1 - correction) + median * correction;
    }
  }
  return output;
}

function rgbaFromGray(source, values) {
  const data = new Uint8ClampedArray(source.data.length);
  for (let p = 0; p < values.length; p++) {
    const i = p * 4, value = byte(values[p]);
    data[i] = data[i + 1] = data[i + 2] = value;
    data[i + 3] = source.data[i + 3];
  }
  return { width: source.width, height: source.height, data };
}

/**
 * M3 mélységtérkép több leképezéssel, élmegőrző simítással és részletkiemeléssel.
 * A mapping: linear | gamma | sigmoid | sqrt | log | equalized.
 */
export function buildAdvancedDepthMap(image, settings = {}) {
  validateRgba(image);
  const width = image.width, height = image.height;
  const mask = settings.backgroundMask;
  if (mask && mask.length !== width * height) throw new TypeError("A háttérmaszk mérete nem egyezik a képpel.");
  const featureProtection = settings.featureProtectionMap;
  if (featureProtection && featureProtection.length !== width * height) throw new TypeError("A részletvédő térkép mérete nem egyezik a képpel.");
  const protectionStrength = settings.detailProtection ?? 0;
  let values = grayscale(image);
  values = edgeAwareSmooth(values, width, height, settings.edgePreserve ?? 0, 2, featureProtection, protectionStrength);
  values = enhanceDetails(values, width, height, settings.detailEnhance ?? 0, 2);
  values = mapTone(values, settings.depthMapping || "linear", settings.depthGamma ?? 1, settings.mappingStrength ?? 100);
  values = suppressIsolatedOutliers(values, width, height, settings.spikeSuppression ?? 0, featureProtection, protectionStrength);
  const mapped = rgbaFromGray(image, values);
  return buildDepthMap(mapped, {
    depthMm: settings.depthMm,
    invertDepth: settings.invertDepth,
    backgroundMask: mask
  });
}

/** Mérési tényeket ad vissza; nem minősít és nem számít QAE-pontszámot. */
export function analyzeDepthMapQuality(depthMap, options = {}) {
  if (!depthMap || !Number.isInteger(depthMap.width) || !Number.isInteger(depthMap.height) ||
      !ArrayBuffer.isView(depthMap.depth) || depthMap.depth.length !== depthMap.width * depthMap.height) {
    throw new TypeError("Érvénytelen mélységtérkép-minőségi bemenet.");
  }
  const mask = options.backgroundMask;
  if (mask && mask.length !== depthMap.depth.length) throw new TypeError("A háttérmaszk mérete nem egyezik a mélységtérképpel.");
  const histogram = new Uint32Array(256);
  let count = 0, sum = 0, sumSquares = 0, min = 255, max = 0, masked = 0, clipped = 0;
  for (let i = 0; i < depthMap.depth.length; i++) {
    if (mask?.[i] >= 128) { masked++; continue; }
    const value = depthMap.depth[i];
    histogram[value]++; count++; sum += value; sumSquares += value * value;
    if (value < min) min = value;
    if (value > max) max = value;
    if (value === 0 || value === 255) clipped++;
  }
  const mean = count ? sum / count : 0;
  const variance = count ? Math.max(0, sumSquares / count - mean * mean) : 0;
  let occupiedBins = 0;
  for (const bin of histogram) if (bin) occupiedBins++;
  return {
    analyzedPixels: count,
    maskedPixels: masked,
    maskCoverage: depthMap.depth.length ? masked / depthMap.depth.length : 0,
    min: count ? min : null,
    max: count ? max : null,
    range: count ? max - min : 0,
    mean,
    standardDeviation: Math.sqrt(variance),
    occupiedBins,
    histogramCoverage: occupiedBins / 256,
    clippedPixelRatio: count ? clipped / count : 0,
    uniformity: count ? 1 - Math.min(1, Math.sqrt(variance) / 127.5) : null,
    status: count ? "measured" : "no-unmasked-pixels"
  };
}
