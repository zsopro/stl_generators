/**
 * AI 3D Studio request boundary.
 *
 * This module deliberately does not call a model provider or charge tokens.
 * Provider selection, authentication, quota enforcement and billing belong to
 * a trusted backend. The browser only validates and describes a generation job.
 */
export const AI3D_MODES = Object.freeze({
  IMAGE_TO_3D: "image-to-3d",
  IMAGE_PROMPT_TO_3D: "image-prompt-to-3d",
  MULTI_IMAGE_PROMPT_TO_3D: "multi-image-prompt-to-3d",
  TEXT_TO_3D: "text-to-3d"
});

export const AI3D_PLANS = Object.freeze({
  FREE: Object.freeze({ id: "free", monthlyImageTo3DIncluded: 3, tokenRequiredModes: [AI3D_MODES.IMAGE_PROMPT_TO_3D, AI3D_MODES.MULTI_IMAGE_PROMPT_TO_3D, AI3D_MODES.TEXT_TO_3D] })
});

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateAi3DImage(file) {
  if (!(file instanceof Blob) || !ACCEPTED_IMAGE_TYPES.has(file.type)) {
    throw new TypeError("Tölts fel JPG, PNG vagy WebP képet.");
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    throw new RangeError("A kép mérete legfeljebb 12 MB lehet.");
  }
  return { mimeType: file.type, sizeBytes: file.size, name: typeof file.name === "string" ? file.name : "reference-image" };
}

export function getAi3DMode({ imageCount = 0, prompt = "" } = {}) {
  const hasPrompt = String(prompt).trim().length > 0;
  if (imageCount > 1) return AI3D_MODES.MULTI_IMAGE_PROMPT_TO_3D;
  if (imageCount === 1 && hasPrompt) return AI3D_MODES.IMAGE_PROMPT_TO_3D;
  if (imageCount === 1) return AI3D_MODES.IMAGE_TO_3D;
  if (hasPrompt) return AI3D_MODES.TEXT_TO_3D;
  throw new TypeError("Adj meg legalább egy képet vagy szöveges leírást.");
}

export function createAi3DRequest({ images = [], prompt = "", output = "glb", userPlan = "free" } = {}) {
  if (!Array.isArray(images) || images.length > 4) throw new RangeError("Legfeljebb 4 referencia-kép adható meg.");
  const normalizedPrompt = String(prompt).trim();
  const mode = getAi3DMode({ imageCount: images.length, prompt: normalizedPrompt });
  if (mode === AI3D_MODES.IMAGE_PROMPT_TO_3D && !normalizedPrompt) {
    throw new TypeError("A szöveges módosításhoz adj meg utasítást.");
  }
  const imageMetadata = images.map(validateAi3DImage);
  const tokenRequired = AI3D_PLANS.FREE.tokenRequiredModes.includes(mode) || userPlan !== "free";
  return Object.freeze({
    schemaVersion: 1,
    mode,
    prompt: normalizedPrompt,
    images: imageMetadata,
    output: output === "glb" ? "glb" : "glb",
    units: "mm",
    tokenRequired,
    entitlement: tokenRequired ? "tokens" : "free-monthly-image-to-3d",
    printabilityPassRequested: true,
    preserveReferenceIdentity: Boolean(images.length && normalizedPrompt),
    generatedUnseenPartsAreEstimates: true
  });
}

/**
 * No provider is wired yet. Fail explicitly rather than showing a fake result
 * or consuming a local/client-side token balance.
 */
export async function submitAi3DRequest() {
  throw new Error("Az AI 3D szolgáltató backendje még nincs csatlakoztatva. Generálás és tokenlevonás nem történt.");
}
