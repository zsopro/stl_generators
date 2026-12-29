/**
 * Portrait Relief Studio image pipeline.
 * Pure JavaScript: no DOM, network, AI or platform-generator dependencies.
 */
const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(Number(value)) ? Number(value) : min));
const byte = value => Math.round(clamp(value, 0, 255));

export function validateRgba(image) {
  if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) ||
      image.width < 1 || image.height < 1 || !ArrayBuffer.isView(image.data) ||
      image.data.length !== image.width * image.height * 4) {
    throw new TypeError("Érvénytelen RGBA képadat.");
  }
  return image;
}

export function createDefaultEditState() {
  return {
    crop: { x: 0, y: 0, width: 1, height: 1 }, cropAspect: "free",
    rotation: 0, flipX: false, flipY: false,
    brightness: 0, contrast: 100, gamma: 1, localContrast: 0, noiseReduction: 0,
    toneShadows: 0, toneMidtones: 0, toneHighlights: 0,
    depthMm: 8, invertDepth: false,
    depthMapping: "linear", depthGamma: 1, edgePreserve: 0, detailEnhance: 0, spikeSuppression: 0, detailProtection: 0, featureProtectionMap: null, skinSmoothing: 0, manualProtectionMask: null,
    backgroundMask: null, depthCorrections: [], roi: null
  };
}

export function normalizeCrop(crop = {}) {
  const x = clamp(crop.x ?? 0, 0, 0.999);
  const y = clamp(crop.y ?? 0, 0, 0.999);
  const width = clamp(crop.width ?? 1, 0.001, 1 - x);
  const height = clamp(crop.height ?? 1, 0.001, 1 - y);
  return { x, y, width, height };
}

export function cropRgba(image, crop = {}) {
  validateRgba(image);
  const c = normalizeCrop(crop);
  const x0 = Math.floor(c.x * image.width), y0 = Math.floor(c.y * image.height);
  const width = Math.max(1, Math.min(image.width - x0, Math.round(c.width * image.width)));
  const height = Math.max(1, Math.min(image.height - y0, Math.round(c.height * image.height)));
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const start = ((y + y0) * image.width + x0) * 4;
    data.set(image.data.subarray(start, start + width * 4), y * width * 4);
  }
  return { width, height, data };
}

export function transformRgba(image, { rotation = 0, flipX = false, flipY = false } = {}) {
  validateRgba(image);
  const degrees = Number(rotation);
  if (!Number.isFinite(degrees) || Math.abs(degrees / 90 - Math.round(degrees / 90)) > 1e-9) {
    throw new RangeError("A forgatás csak 90 fokos lépésekben támogatott.");
  }
  const angle = ((Math.round(degrees / 90) * 90) % 360 + 360) % 360;
  const width = angle === 90 || angle === 270 ? image.height : image.width;
  const height = angle === 90 || angle === 270 ? image.width : image.height;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    let tx, ty;
    if (angle === 90) { tx = image.height - 1 - y; ty = x; }
    else if (angle === 180) { tx = image.width - 1 - x; ty = image.height - 1 - y; }
    else if (angle === 270) { tx = y; ty = image.width - 1 - x; }
    else { tx = x; ty = y; }
    if (flipX) tx = width - 1 - tx;
    if (flipY) ty = height - 1 - ty;
    const from = (y * image.width + x) * 4, to = (ty * width + tx) * 4;
    data.set(image.data.subarray(from, from + 4), to);
  }
  return { width, height, data };
}

export function calculateHistogram(image, bins = 256) {
  validateRgba(image);
  const count = Math.max(2, Math.min(1024, Math.round(bins)));
  const histogram = new Uint32Array(count);
  let analyzed = 0;
  for (let i = 0; i < image.data.length; i += 4) {
    if (image.data[i + 3] === 0) continue;
    const y = 0.2126 * image.data[i] + 0.7152 * image.data[i + 1] + 0.0722 * image.data[i + 2];
    histogram[Math.min(count - 1, Math.floor(y / 256 * count))]++;
    analyzed++;
  }
  return { bins: Array.from(histogram), analyzed };
}

function boxBlurGray(gray, width, height, radius) {
  if (radius < 1) return gray;
  const horizontal = new Float32Array(gray.length), output = new Float32Array(gray.length);
  for (let y = 0; y < height; y++) {
    let sum = 0, n = 0;
    for (let x = -radius; x < width; x++) {
      const add = x + radius;
      if (add < width) { sum += gray[y * width + add]; n++; }
      const remove = x - radius - 1;
      if (remove >= 0) { sum -= gray[y * width + remove]; n--; }
      if (x >= 0) horizontal[y * width + x] = sum / Math.max(1, n);
    }
  }
  for (let x = 0; x < width; x++) {
    let sum = 0, n = 0;
    for (let y = -radius; y < height; y++) {
      const add = y + radius;
      if (add < height) { sum += horizontal[add * width + x]; n++; }
      const remove = y - radius - 1;
      if (remove >= 0) { sum -= horizontal[remove * width + x]; n--; }
      if (y >= 0) output[y * width + x] = sum / Math.max(1, n);
    }
  }
  return output;
}

export function prepareImage(image, settings = {}) {
  validateRgba(image);
  const brightness = clamp(settings.brightness ?? 0, -100, 100);
  const contrast = clamp(settings.contrast ?? 100, 0, 300) / 100;
  const gamma = clamp(settings.gamma ?? 1, 0.1, 3);
  const localAmount = clamp(settings.localContrast ?? 0, 0, 200) / 100;
  const noiseAmount = clamp(settings.noiseReduction ?? 0, 0, 100) / 100;
  const shadowCurve = clamp(settings.toneShadows ?? 0, -100, 100) / 100;
  const midCurve = clamp(settings.toneMidtones ?? 0, -100, 100) / 100;
  const highlightCurve = clamp(settings.toneHighlights ?? 0, -100, 100) / 100;
  const gray = new Float32Array(image.width * image.height);
  for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
    gray[p] = 0.2126 * image.data[i] + 0.7152 * image.data[i + 1] + 0.0722 * image.data[i + 2];
  }
  const blurRadius = Math.max(1, Math.round(Math.min(image.width, image.height) / 80));
  const localBlur = localAmount ? boxBlurGray(gray, image.width, image.height, blurRadius) : gray;
  const denoiseBlur = noiseAmount ? boxBlurGray(gray, image.width, image.height, Math.max(1, Math.min(4, Math.round(1 + noiseAmount * 3)))) : gray;
  const data = new Uint8ClampedArray(image.data.length);
  for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
    const denoised = gray[p] * (1 - noiseAmount) + denoiseBlur[p] * noiseAmount;
    let value = (denoised - 127.5) * contrast + 127.5 + brightness;
    if (localAmount) value += (denoised - localBlur[p]) * localAmount;
    const normalized = clamp(value, 0, 255) / 255;
    value = 255 * Math.pow(normalized, 1 / gamma);
    value += shadowCurve * 52 * (1-normalized) * (1-normalized);
    value += midCurve * 42 * 4 * normalized * (1-normalized);
    value += highlightCurve * 52 * normalized * normalized;
    value = clamp(value,0,255);
    const delta = value - gray[p];
    data[i] = byte(image.data[i] + delta);
    data[i + 1] = byte(image.data[i + 1] + delta);
    data[i + 2] = byte(image.data[i + 2] + delta);
    data[i + 3] = image.data[i + 3];
  }
  return { width: image.width, height: image.height, data };
}

export function buildDepthMap(image, settings = {}) {
  validateRgba(image);
  const depthMm = clamp(settings.depthMm ?? 8, 0.1, 100);
  const invert = Boolean(settings.invertDepth);
  const mask = settings.backgroundMask;
  if (mask && mask.length !== image.width * image.height) throw new TypeError("A háttérmaszk mérete nem egyezik a képpel.");
  const depth = new Uint8ClampedArray(image.width * image.height);
  const pixels = new Uint8ClampedArray(image.width * image.height * 4);
  for (let p = 0, i = 0; p < depth.length; p++, i += 4) {
    const lum = 0.2126 * image.data[i] + 0.7152 * image.data[i + 1] + 0.0722 * image.data[i + 2];
    const normalized = (invert ? 255 - lum : lum) / 255;
    const background = mask?.[p] >= 128;
    const mm = background ? 0 : normalized * depthMm;
    depth[p] = byte(mm / depthMm * 255);
    pixels[i] = pixels[i + 1] = pixels[i + 2] = depth[p];
    pixels[i + 3] = image.data[i + 3];
  }
  return { width: image.width, height: image.height, depth, imageData: { width: image.width, height: image.height, data: pixels }, depthMm };
}

export function paintDepth(depthMap, { x, y, radius = 12, value = 128, strength = 1 } = {}) {
  if (!depthMap || !depthMap.depth || !Number.isInteger(depthMap.width) || depthMap.depth.length !== depthMap.width * depthMap.height) {
    throw new TypeError("Érvénytelen mélységtérkép.");
  }
  const cx = Math.round(x), cy = Math.round(y), r = Math.max(1, Math.round(radius));
  const minX = Math.max(0, cx - r), maxX = Math.min(depthMap.width - 1, cx + r);
  const minY = Math.max(0, cy - r), maxY = Math.min(depthMap.height - 1, cy + r);
  const amount = clamp(strength, 0, 1), target = byte(value);
  for (let py = minY; py <= maxY; py++) for (let px = minX; px <= maxX; px++) {
    const distance = Math.hypot(px - cx, py - cy);
    if (distance > r) continue;
    const blend = amount * (1 - distance / (r + 1));
    const index = py * depthMap.width + px;
    depthMap.depth[index] = byte(depthMap.depth[index] * (1 - blend) + target * blend);
    const offset = index * 4;
    const v = depthMap.depth[index];
    depthMap.imageData.data[offset] = depthMap.imageData.data[offset + 1] = depthMap.imageData.data[offset + 2] = v;
  }
  return depthMap;
}

export function paintMask(mask, width, height, { x, y, radius = 16, value = 255 } = {}) {
  if (!(mask instanceof Uint8Array) || mask.length !== width * height) throw new TypeError("Érvénytelen háttérmaszk.");
  const cx = Math.round(x), cy = Math.round(y), r = Math.max(1, Math.round(radius));
  for (let py = Math.max(0, cy - r); py <= Math.min(height - 1, cy + r); py++) {
    for (let px = Math.max(0, cx - r); px <= Math.min(width - 1, cx + r); px++) {
      if (Math.hypot(px - cx, py - cy) <= r) mask[py * width + px] = byte(value);
    }
  }
  return mask;
}

export function imageDataFromDepth(depthMap, alphaSource) {
  const data = new Uint8ClampedArray(depthMap.depth.length * 4);
  for (let p = 0; p < depthMap.depth.length; p++) {
    const v = depthMap.depth[p], i = p * 4;
    data[i] = data[i + 1] = data[i + 2] = v;
    data[i + 3] = alphaSource?.data?.[i + 3] ?? 255;
  }
  return { width: depthMap.width, height: depthMap.height, data };
}
