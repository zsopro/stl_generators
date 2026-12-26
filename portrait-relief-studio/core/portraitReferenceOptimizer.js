/**
 * M10 – referenciaalapú portré-minőség finomhangoló.
 *
 * Determinisztikus, helyben futó képelemzés. Színes és szürkeárnyalatos RGBA
 * bemenetet egyaránt luminancia alapján értékel. Nem végez arcfelismerést,
 * nem ígér valódi 3D rekonstrukciót; konzervatív relief-beállításokat ajánl.
 */
const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(Number(value)) ? Number(value) : min));

function luminance(r, g, b) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function percentile(histogram, total, fraction) {
  const target = Math.max(0, Math.ceil(total * fraction) - 1);
  let cumulative = 0;
  for (let i = 0; i < histogram.length; i++) {
    cumulative += histogram[i];
    if (cumulative > target) return i;
  }
  return 255;
}

/** Korlátozott mintavételű, determinisztikus képanalízis. */
export function analyzePortraitReferenceQuality(image, { maxSamples = 100000 } = {}) {
  if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) ||
      image.width < 1 || image.height < 1 || !ArrayBuffer.isView(image.data) ||
      image.data.length !== image.width * image.height * 4) {
    throw new TypeError("Érvénytelen RGBA portrékép az automatikus minőségbeállításhoz.");
  }
  const pixels = image.width * image.height;
  const stride = Math.max(1, Math.ceil(pixels / clamp(maxSamples, 1024, 1000000)));
  const histogram = new Uint32Array(256);
  let count = 0, sum = 0, sumSquares = 0, chromaSum = 0, chromaCount = 0;
  let edgeSum = 0, edgeCount = 0, residualSum = 0, residualCount = 0;
  for (let p = 0; p < pixels; p += stride) {
    const i = p * 4;
    if (image.data[i + 3] < 16) continue;
    const r = image.data[i], g = image.data[i + 1], b = image.data[i + 2];
    const y = luminance(r, g, b);
    histogram[Math.round(y)]++;
    sum += y; sumSquares += y * y; count++;
    chromaSum += Math.max(r, g, b) - Math.min(r, g, b); chromaCount++;
    const x = p % image.width, row = Math.floor(p / image.width);
    if (x + stride < image.width) {
      const ni = (p + stride) * 4;
      if (image.data[ni + 3] >= 16) {
        const neighbor = luminance(image.data[ni], image.data[ni + 1], image.data[ni + 2]);
        const difference = Math.abs(y - neighbor);
        edgeSum += difference; edgeCount++;
      }
    }
    if (x > 0 && x + 1 < image.width && row > 0 && row + 1 < image.height) {
      const left = (p - 1) * 4, right = (p + 1) * 4, up = (p - image.width) * 4, down = (p + image.width) * 4;
      const neighbors = [left, right, up, down];
      let mean = 0, valid = 0;
      for (const n of neighbors) if (image.data[n + 3] >= 16) {
        mean += luminance(image.data[n], image.data[n + 1], image.data[n + 2]); valid++;
      }
      if (valid) { residualSum += Math.abs(y - mean / valid); residualCount++; }
    }
  }
  if (!count) throw new RangeError("A kép nem tartalmaz feldolgozható, átlátszatlan képpontot.");
  const mean = sum / count;
  const variance = Math.max(0, sumSquares / count - mean * mean);
  const p05 = percentile(histogram, count, 0.05), p50 = percentile(histogram, count, 0.5);
  const p95 = percentile(histogram, count, 0.95);
  const dynamicRange = p95 - p05;
  const averageEdge = edgeCount ? edgeSum / edgeCount : 0;
  const highFrequencyResidual = residualCount ? residualSum / residualCount : 0;
  const averageChroma = chromaCount ? chromaSum / chromaCount : 0;
  return Object.freeze({
    width: image.width, height: image.height, sampledPixels: count, sampleStride: stride,
    meanLuminance: mean, medianLuminance: p50, standardDeviation: Math.sqrt(variance),
    percentile05: p05, percentile50: p50, percentile95: p95, dynamicRange,
    averageEdgeDifference: averageEdge, highFrequencyResidual, averageChroma,
    inputKind: averageChroma < 5 ? "grayscale-or-low-saturation" : "color",
    clippingRatio: (histogram[0] + histogram[255]) / count
  });
}

/**
 * Referencia-minőségű kiinduló beállítások: sima, folytonos domborulat,
 * mérsékelt élkontraszt, alacsony részlet-túlélesítés, kiugró tüskék fékezése.
 */
export function recommendPortraitReferenceSettings(image, options = {}) {
  const analysis = analyzePortraitReferenceQuality(image, options);
  const range = analysis.dynamicRange;
  const brightness = clamp((122 - analysis.medianLuminance) * 0.22, -12, 12);
  const contrast = clamp(100 + (150 - range) * 0.12, 88, 116);
  const median01 = clamp(analysis.medianLuminance / 255, 0.08, 0.92);
  const gamma = clamp(Math.log(0.48) / Math.log(median01), 0.82, 1.18);
  const noiseReduction = clamp((analysis.highFrequencyResidual - 3.5) * 4.2, 8, 48);
  const localContrast = clamp(30 - analysis.averageEdgeDifference * 0.35, 10, 28);
  const toneShadows = analysis.percentile05 < 24 ? 9 : 3;
  const toneHighlights = analysis.percentile95 > 235 ? -10 : -4;
  const depthGamma = clamp(0.94 + (range < 110 ? -0.05 : range > 210 ? 0.04 : 0), 0.86, 1.04);
  const edgePreserve = clamp(68 + analysis.highFrequencyResidual * 1.2, 68, 82);
  const detailEnhance = clamp(5 + analysis.averageEdgeDifference * 0.12, 5, 11);
  const spikeSuppression = clamp(72 + analysis.highFrequencyResidual * 1.5, 72, 90);
  const warnings = [];
  if (analysis.dynamicRange < 75) warnings.push("A forráskép tónustartománya szűk; az automatikus beállítás csak óvatosan növeli a kontrasztot.");
  if (analysis.clippingRatio > 0.08) warnings.push("A kép jelentős része nagyon sötét vagy kiégett; részletvesztés maradhat.");
  if (analysis.highFrequencyResidual > 18) warnings.push("Erős nagyfrekvenciás zaj vagy textúra látható; ellenőrizd az arc finom részleteit az előnézeten.");
  return Object.freeze({
    profileId: "portrait-relief.reference-quality.v1",
    profileName: "Referencia-minőségű portré",
    analysis,
    settings: Object.freeze({
      brightness: Math.round(brightness),
      contrast: Math.round(contrast),
      gamma: Number(gamma.toFixed(2)),
      localContrast: Math.round(localContrast),
      noiseReduction: Math.round(noiseReduction),
      toneShadows, toneMidtones: 0, toneHighlights,
      depthMm: 8,
      depthMapping: "sigmoid",
      depthGamma: Number(depthGamma.toFixed(2)),
      edgePreserve: Math.round(edgePreserve),
      detailEnhance: Math.round(detailEnhance),
      spikeSuppression: Math.round(spikeSuppression),
      invertDepth: false
    }),
    warnings,
    guarantees: {
      deterministic: true,
      supportsColorAndGrayscale: true,
      faceLandmarksDetected: false,
      true3dReconstruction: false
    }
  });
}


/**
 * Képi részletvédő térkép Sobel-gradiensből.
 * Nem arcfelismerés: szem-, száj-, haj- és ruhaszélekhez hasonló éleket véd,
 * de nem állítja, hogy anatómiai arcpontokat azonosított.
 */
export function buildPortraitFeatureProtectionMap(image, { threshold = 10, strength = 1 } = {}) {
  if (!image || !Number.isInteger(image.width) || !Number.isInteger(image.height) ||
      image.width < 1 || image.height < 1 || !ArrayBuffer.isView(image.data) ||
      image.data.length !== image.width * image.height * 4) {
    throw new TypeError("Érvénytelen RGBA kép a részletvédő térképhez.");
  }
  const { width, height } = image;
  const output = new Uint8Array(width * height);
  if (width < 3 || height < 3) return output;
  const minGradient = clamp(threshold, 0, 100);
  const gain = clamp(strength, 0, 3);
  const gray = new Float32Array(width * height);
  for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
    gray[p] = image.data[i + 3] < 16 ? 0 : luminance(image.data[i], image.data[i + 1], image.data[i + 2]);
  }
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const p = y * width + x;
    if (image.data[p * 4 + 3] < 16) continue;
    const a=gray[p-width-1],b=gray[p-width],c=gray[p-width+1];
    const d=gray[p-1],e=gray[p+1];
    const g=gray[p+width-1],h=gray[p+width],i=gray[p+width+1];
    const gx=(-a+c)-2*d+2*e-g+i;
    const gy=(-a-2*b-c)+(g+2*h+i);
    // Sobel alone is zero at the centre of a perfectly symmetric one-pixel
    // dark/light ridge. Add centre-vs-neighbour contrast so the feature itself,
    // not only its two boundary rows, receives protection.
    const neighbourhoodMean=(a+b+c+d+e+g+h+i)/8;
    const centreContrast=Math.abs(gray[p]-neighbourhoodMean);
    const magnitude=Math.max(Math.hypot(gx,gy)/4,centreContrast);
    const normalized=clamp((magnitude-minGradient)/42,0,1);
    output[p]=Math.round(255*Math.pow(normalized,0.72)*Math.min(1,gain));
  }
  return output;
}
