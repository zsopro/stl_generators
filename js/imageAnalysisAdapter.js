/** M05 → M06 adapter. Copies the prepared RGBA raster; analysis cannot mutate M05 pixels. */
export function createImageAnalysisInput(prepared) {
  if (!prepared || !Number.isInteger(prepared.width) || !Number.isInteger(prepared.height) ||
      !prepared.data || prepared.data.length !== prepared.width * prepared.height * 4) {
    throw new TypeError("Az M05 előkészített képe nem érvényes RGBA raszter.");
  }
  return { width: prepared.width, height: prepared.height,
    data: new Uint8ClampedArray(prepared.data),
    metadata: { ...(prepared.metadata || {}), stage: "M05-prepared" } };
}
