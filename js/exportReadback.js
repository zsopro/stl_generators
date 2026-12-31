/**
 * Közös visszaolvasásos exportellenőrzés minden támogatott 3D-formátumhoz.
 * Az elkészült fájlt újra beolvassa, és háromszögenként összeveti a forrással.
 * Geometriai eltérésnél ExportReadbackError készül, ezért hibás fájl nem kerül letöltésre;
 * színeltérésnél csak figyelmeztetés.
 */
import { exportGenericAsset } from "./exportManager.js";
import { normalizeHexColor } from "./hexColor.js";
import { readStaticGltf } from "./gltfReader.js";
import { MESH_IMPORT_LIMITS } from "./importedMesh.js";
import { millimetersPerUnit } from "./lengthUnits.js";
import { importAny3DModel } from "./meshImportAdapters.js";
import { meshPoint } from "./meshTransforms.js";

/** E fölött a visszaolvasás túllépné az importkorlátot (STL-nél háromszögenként három csúcs). */
export const READBACK_MAX_TRIANGLES = Math.floor(MESH_IMPORT_LIMITS.maxVertices / 3);

export class ExportReadbackError extends Error {
  constructor(message, report) { super(message); this.name = "ExportReadbackError"; this.report = report; }
}

async function readExported(blob, format) {
  if (format === "gltf" || format === "glb") return readStaticGltf(blob);
  return (await importAny3DModel(new File([blob], "readback." + format))).mesh;
}

async function readMtlColors(companionFiles) {
  const colors = new Map();
  for (const file of companionFiles.filter(item => /\.mtl$/i.test(item.filename))) {
    let name = null;
    for (const line of (await file.blob.text()).split(/\r?\n/)) {
      const [tag, ...values] = line.trim().split(/\s+/);
      if (tag === "newmtl") name = values.join(" ");
      else if (tag === "Kd" && name) colors.set(name, "#" + values.slice(0, 3).map(v => Math.round(Number(v) * 255).toString(16).padStart(2, "0")).join("").toUpperCase());
    }
  }
  return colors;
}

/** A forrás várt színe háromszögenként; null, ahol a formátum nem tárolja vagy a forrás nem adja meg. */
function sourceTriangleColor(mesh, triangle, format) {
  if (!mesh.materials?.length || (format === "3mf" && mesh.vertexColors)) return null;
  return normalizeHexColor(mesh.materials[mesh.triangleMaterials?.[triangle] ?? 0]?.color);
}

function compareGeometry(meshes, exported, scale) {
  let largest = 0, deviation = 0, cursor = 0;
  for (const mesh of meshes) for (let i = 0; i < mesh.indices.length; i++, cursor++) {
    const source = meshPoint(mesh, mesh.indices[i]), at = exported.indices[cursor] * 3;
    for (let axis = 0; axis < 3; axis++) {
      largest = Math.max(largest, Math.abs(source[axis]));
      deviation = Math.max(deviation, Math.abs(source[axis] - exported.positions[at + axis] * scale));
    }
  }
  // A szöveges formátumok öt-hat tizedest, a binárisak float32 pontosságot tárolnak.
  return { deviation, tolerance: Math.max(2e-5, largest * 5e-7) };
}

function compareVertexColors(meshes, exported) {
  if (!meshes.every(mesh => mesh.vertexColors) || !exported.vertexColors) return null;
  const channels = exported.vertexColors.length / exported.vertexCount;
  let vertex = 0, mismatched = 0;
  for (const mesh of meshes) {
    const count = mesh.positions.length / 3, width = mesh.vertexColors.length / count;
    for (let i = 0; i < count; i++, vertex++) {
      if ([0, 1, 2].some(c => Math.abs(mesh.vertexColors[i * width + c] - exported.vertexColors[vertex * channels + c] * 255) > 1)) mismatched++;
    }
  }
  return mismatched;
}

/**
 * @param {{blob: Blob, companionFiles?: Array}} result az exportáló eredménye
 * @param {string} format formátumazonosító
 * @param {Array} meshes a forráshálók mm-ben, opcionális transzformációval
 */
export async function verifyExportReadback(result, format, meshes, { compareColors = true } = {}) {
  const triangleCount = meshes.reduce((sum, mesh) => sum + mesh.indices.length / 3, 0);
  const report = { status: "pass", format, triangleCount, maxDeviationMm: null, checks: [], warnings: [] };
  const add = (name, status, detail) => {
    report.checks.push({ name, status, detail });
    if (status === "fail") throw new ExportReadbackError(`${format.toUpperCase()} visszaolvasási hiba – ${name}: ${detail}`, Object.assign(report, { status: "fail" }));
    if (status === "warn") { report.status = "warn"; report.warnings.push(`Visszaolvasás – ${name}: ${detail}`); }
  };
  if (triangleCount > READBACK_MAX_TRIANGLES || result.blob.size > MESH_IMPORT_LIMITS.maxFileBytes) {
    report.status = "skipped";
    report.warnings.push("A fájl túl nagy a böngészős visszaolvasáshoz; a tartalma nem lett ellenőrizve.");
    return report;
  }
  let exported;
  try { exported = await readExported(result.blob, format); }
  catch (error) { add("Fájl beolvasása", "fail", error.message || String(error)); }
  add("Fájl beolvasása", "pass", `${result.blob.size} bájt`);
  add("Háromszögek száma", exported.triangleCount === triangleCount ? "pass" : "fail", `forrás ${triangleCount}, fájl ${exported.triangleCount}`);
  const { deviation, tolerance } = compareGeometry(meshes, exported, millimetersPerUnit(exported.unit) ?? 1);
  report.maxDeviationMm = deviation;
  add("Csúcsok helye és körüljárása", deviation <= tolerance ? "pass" : "fail", `legnagyobb eltérés ${deviation.toPrecision(3)} mm, megengedett ${tolerance.toPrecision(3)} mm`);

  if (!compareColors || format === "stl") return report;
  if (format === "ply") {
    const mismatched = compareVertexColors(meshes, exported);
    if (mismatched !== null) add("Csúcsszínek", mismatched ? "warn" : "pass", `${mismatched} eltérő csúcs`);
    return report;
  }
  const mtl = format === "obj" ? await readMtlColors(result.companionFiles || []) : null;
  let compared = 0, mismatched = 0, triangle = 0;
  for (const mesh of meshes) for (let i = 0; i < mesh.indices.length / 3; i++, triangle++) {
    const expected = sourceTriangleColor(mesh, i, format);
    if (!expected) continue;
    const material = exported.materials[exported.triangleMaterials?.[triangle]];
    compared++;
    if ((mtl ? mtl.get(material?.name) : normalizeHexColor(material?.color)) !== expected) mismatched++;
  }
  if (compared) add("Anyagszínek", mismatched ? "warn" : "pass", `${mismatched} eltérő háromszög a ${compared} színezettből`);
  return report;
}

/** Exportálás és kötelező visszaolvasás egy lépésben; letöltést adó felületek ezt hívják. */
export async function exportVerifiedAsset(asset, formatId, options = {}) {
  const result = await exportGenericAsset(asset, formatId, options);
  const readback = await verifyExportReadback(result, result.format, asset.meshes);
  return { ...result, readback, warnings: [...(result.warnings || []), ...readback.warnings] };
}
