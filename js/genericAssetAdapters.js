/**
 * Framework-independent adapters for imported and standalone Three.js meshes.
 * This module deliberately does not import the generator Studio Core.
 */
import { createGenericAsset, createGenericAssetFromMesh } from "./genericAssetCore.js";

const UNIT_TO_MM = Object.freeze({
  mm: 1, millimeter: 1, millimeters: 1,
  cm: 10, centimeter: 10, centimeters: 10,
  m: 1000, meter: 1000, meters: 1000,
  in: 25.4, inch: 25.4, inches: 25.4,
  ft: 304.8, foot: 304.8, feet: 304.8
});

function resolveMillimeterScale(sourceUnit, overrideUnit) {
  const unit = String(overrideUnit || sourceUnit || "unknown").trim().toLowerCase();
  if (unit === "unknown" || unit === "unspecified" || unit === "") {
    return { unit: "unknown", scale: 1, assumed: true };
  }
  const scale = UNIT_TO_MM[unit];
  if (!Number.isFinite(scale)) throw new Error(`Import adapter: unsupported source unit "${unit}".`);
  return { unit, scale, assumed: false };
}

function normalizeVertexColors(colors) {
  if (colors == null) return null;
  const values = Array.from(colors, Number);
  const max = values.reduce((current, value) => Math.max(current, value), 0);
  // Import adapters commonly expose normalized float colors (0..1), while
  // Generic Asset v1 stores byte channels (0..255).
  return max <= 1 ? values.map(value => value * 255) : values;
}


function transformNormals(normals, matrix) {
  if (!normals || matrix?.length !== 16) return normals;
  const a=matrix[0], b=matrix[4], c=matrix[8];
  const d=matrix[1], e=matrix[5], f=matrix[9];
  const g=matrix[2], h=matrix[6], i=matrix[10];
  const A=e*i-f*h, B=f*g-d*i, C=d*h-e*g;
  const D=c*h-b*i, E=a*i-c*g, F=b*g-a*h;
  const G=b*f-c*e, H=c*d-a*f, I=a*e-b*d;
  const determinant=a*A+b*B+c*C;
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-12) {
    throw new Error("Three.js adapter: cannot transform normals through a singular world matrix.");
  }
  const inverseDeterminant=1/determinant, output=new Float32Array(normals.length);
  for(let offset=0;offset<normals.length;offset+=3){
    let x=(A*normals[offset]+B*normals[offset+1]+C*normals[offset+2])*inverseDeterminant;
    let y=(D*normals[offset]+E*normals[offset+1]+F*normals[offset+2])*inverseDeterminant;
    let z=(G*normals[offset]+H*normals[offset+1]+I*normals[offset+2])*inverseDeterminant;
    const length=Math.hypot(x,y,z)||1;
    output[offset]=x/length;output[offset+1]=y/length;output[offset+2]=z/length;
  }
  return output;
}


function normalizeMaterialColor(material) {
  const item = { ...material };
  const existing = typeof item.color === "string" ? item.color : null;
  if (existing && /^#?[0-9a-f]{6}([0-9a-f]{2})?$/i.test(existing)) {
    item.color = existing.startsWith("#") ? existing : "#" + existing;
    return item;
  }
  const base = item.baseColor;
  if (Array.isArray(base) && [3,4].includes(base.length) && base.every(Number.isFinite)) {
    const channels = base.slice(0,3).map(value => {
      const byte = value <= 1 ? value * 255 : value;
      return Math.max(0, Math.min(255, Math.round(byte)));
    });
    item.color = "#" + channels.map(value => value.toString(16).padStart(2,"0")).join("").toUpperCase();
    if (base.length === 4 && item.opacity == null) item.opacity = Math.max(0, Math.min(1, base[3] <= 1 ? base[3] : base[3] / 255));
  }
  return item;
}

function copyOptionalMeshAttributes(mesh) {
  return {
    normals: mesh.normals || null,
    uvs: mesh.uvs || null,
    uv2: mesh.uv2 || null,
    vertexColors: normalizeVertexColors(mesh.vertexColors)
  };
}

export function createAssetFromImportedMesh(mesh, options = {}) {
  if (!mesh || !mesh.positions || !mesh.indices) {
    throw new TypeError("Import adapter: a positions/indices mesh is required.");
  }
  const unit = resolveMillimeterScale(mesh.unit, options.unitOverride);
  const positions = unit.scale === 1
    ? mesh.positions
    : Float32Array.from(mesh.positions, value => Number(value) * unit.scale);
  const importWarnings = Array.isArray(mesh.importWarnings) ? [...mesh.importWarnings] : [];
  if (unit.assumed) importWarnings.push("A forrás mértékegysége ismeretlen; a koordinátaértékeket mm-ként kezeltük. Gyártás előtt ellenőrizd a modell méretét.");
  if (unit.scale !== 1) importWarnings.push(`A forrás koordinátái ${unit.unit} egységből milliméterre lettek konvertálva (${unit.scale}×).`);
  const materials=Array.isArray(mesh.materials)?mesh.materials.map(normalizeMaterialColor):[];
  const rawTriangleMaterials=mesh.triangleMaterials==null?null:Array.from(mesh.triangleMaterials,Number);
  const triangleCount=mesh.indices.length/3;
  const validTriangleMaterials=rawTriangleMaterials&&rawTriangleMaterials.length===triangleCount&&rawTriangleMaterials.every(index=>Number.isInteger(index)&&index>=0&&index<materials.length)?rawTriangleMaterials:null;
  if(rawTriangleMaterials&&!validTriangleMaterials)importWarnings.push("A háromszög-anyagindex csatorna hiányos vagy érvénytelen volt; az alapértelmezett anyag-hozzárendelést használtuk.");
  return createGenericAssetFromMesh({
    id: options.meshId || "imported-mesh",
    name: options.meshName || mesh.sourceName || "Imported mesh",
    positions,
    indices: mesh.indices,
    ...copyOptionalMeshAttributes(mesh),
    materials,
    // Discard synthetic, truncated or out-of-range importer channels; Generic Asset requires a valid material for every referenced triangle.
    triangleMaterials: validTriangleMaterials,
    metadata: {
      format: mesh.format || "unknown",
      sourceName: mesh.sourceName || "",
      partial: mesh.partial === true,
      importWarnings,
      sourceUnit: unit.unit,
      unitScaleToMm: unit.scale,
      unitAssumed: unit.assumed,
      assemblyParts: Array.isArray(mesh.assemblyParts) ? mesh.assemblyParts : [],
      coordinateSystem: mesh.coordinateSystem || "unknown",
      upAxis: mesh.upAxis || "unknown",
      handedness: mesh.handedness || "unknown",
      textures: Array.isArray(mesh.textures) ? mesh.textures.map(texture => ({ ...texture })) : []
    }
  }, {
    id: options.id,
    name: options.name || mesh.sourceName || "Imported 3D asset",
    source: { type: "import", format: mesh.format || "unknown", sourceName: mesh.sourceName || "" },
    unit: "mm",
    metadata: { adapter: "imported-mesh-v1", originalUnit: unit.unit, unitScaleToMm: unit.scale, unitAssumed: unit.assumed, partial: mesh.partial === true, importWarnings: [...importWarnings] }
  });
}

/**
 * Adapter for standalone Three.js generators (for example the keychain studio).
 * World-space coordinates are baked into the resulting asset so no Three.js
 * runtime objects leak into the generic contract.
 */
export function createAssetFromThreeObject(root, options = {}) {
  if (!root || typeof root.traverse !== "function") {
    throw new TypeError("Three.js adapter: an Object3D root is required.");
  }
  root.updateMatrixWorld?.(true);
  const meshes = [];
  root.traverse(object => {
    if (!object?.isMesh || !object.geometry?.getAttribute) return;
    const geometry = object.geometry;
    const position = geometry.getAttribute("position");
    if (!position || position.count < 3) return;
    const matrix = object.matrixWorld?.elements;
    const positions = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      if (matrix?.length === 16) {
        positions[i * 3] = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
        positions[i * 3 + 1] = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
        positions[i * 3 + 2] = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14];
      } else {
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
      }
    }
    const sourceIndex = geometry.getIndex?.();
    const indices = sourceIndex
      ? Uint32Array.from(sourceIndex.array)
      : Uint32Array.from({ length: position.count }, (_, index) => index);
    if (!indices.length || indices.length % 3 !== 0) {
      throw new Error("Three.js adapter: mesh index count must contain complete triangles.");
    }
    const materialList = Array.isArray(object.material) ? object.material : [object.material];
    const materials = materialList.map(material => {
      const color = material?.color?.getHexString?.();
      return {
        name: material?.name || "Material",
        color: color ? "#" + color : "#B8C0CC",
        opacity: Number.isFinite(material?.opacity) ? material.opacity : 1,
        transparent: material?.transparent === true
      };
    });
    const triangleMaterials = new Uint32Array(indices.length / 3);
    const groups = Array.isArray(geometry.groups) ? geometry.groups : [];
    if (groups.length && materialList.length > 1) {
      for (const group of groups) {
        const firstTriangle = Math.max(0, Math.floor(group.start / 3));
        const lastTriangle = Math.min(triangleMaterials.length, Math.ceil((group.start + group.count) / 3));
        const materialIndex = Math.max(0, Math.min(materials.length - 1, Number(group.materialIndex) || 0));
        for (let triangle = firstTriangle; triangle < lastTriangle; triangle++) triangleMaterials[triangle] = materialIndex;
      }
    }
    const colorAttribute = geometry.getAttribute("color");
    const vertexColors = colorAttribute
      ? normalizeVertexColors(Array.from({ length: colorAttribute.count }, (_, index) => [
          colorAttribute.getX(index), colorAttribute.getY(index), colorAttribute.getZ(index),
          colorAttribute.itemSize > 3 ? colorAttribute.getW(index) : null
        ]).flat().filter(value => value !== null))
      : null;
    const uvAttribute = geometry.getAttribute("uv");
    const uv2Attribute = geometry.getAttribute("uv1");
    const uvs = uvAttribute
      ? Float32Array.from(Array.from({ length: uvAttribute.count }, (_, index) => [uvAttribute.getX(index), uvAttribute.getY(index)]).flat())
      : null;
    const uv2 = uv2Attribute
      ? Float32Array.from(Array.from({ length: uv2Attribute.count }, (_, index) => [uv2Attribute.getX(index), uv2Attribute.getY(index)]).flat())
      : null;
    const normalAttribute = geometry.getAttribute("normal");
    const normals = normalAttribute
      ? transformNormals(Float32Array.from(Array.from({ length: normalAttribute.count }, (_, index) => [
          normalAttribute.getX(index), normalAttribute.getY(index), normalAttribute.getZ(index)
        ]).flat()), matrix)
      : null;
    meshes.push({
      id: object.name || `three-mesh-${meshes.length + 1}`,
      name: object.name || `Three.js mesh ${meshes.length + 1}`,
      positions,
      indices,
      normals,
      uvs,
      uv2,
      vertexColors,
      materials,
      triangleMaterials: materials.length ? triangleMaterials : null,
      metadata: { source: "three-object3d", groups: groups.map(group => ({ ...group })) }
    });
  });
  if (!meshes.length) throw new Error("Three.js adapter: the object contains no exportable mesh.");
  return createGenericAsset({
    id: options.id,
    name: options.name || root.name || "Three.js generated asset",
    source: { type: "generator", generatorId: options.generatorId || "threejs" },
    unit: "mm",
    meshes,
    metadata: { adapter: "three-object3d-v1" }
  });
}
