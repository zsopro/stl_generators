/**
 * Függőségmentes, minimális glTF 2.0 / GLB olvasó az exportok visszaellenőrzéséhez.
 * Beágyazott pufferrel, háromszög-primitívekkel és statikus jelenettel dolgozik.
 * A felhasználói import továbbra is a Three.js GLTFLoadert használja.
 */
import { bytesToHexColor, linearToSrgbByte } from "./hexColor.js";
import { makeMesh } from "./importedMesh.js";
import { IDENTITY_MATRIX4, multiplyMatrix4, transformPoint } from "./meshTransforms.js";

const COMPONENTS = { 5120: ["getInt8", 1], 5121: ["getUint8", 1], 5122: ["getInt16", 2], 5123: ["getUint16", 2], 5125: ["getUint32", 4], 5126: ["getFloat32", 4] };
const WIDTHS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function parseContainer(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 12 || view.getUint32(0, true) !== 0x46546c67) return { json: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)), binary: null };
  if (view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== bytes.length) throw new Error("A GLB fejléce vagy hossza hibás.");
  let json = null, binary = null, offset = 12;
  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset, true), type = view.getUint32(offset + 4, true), end = offset + 8 + length;
    if (end > bytes.length) throw new Error("A GLB adattömbje csonka.");
    const chunk = bytes.subarray(offset + 8, end);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(chunk));
    else if (type === 0x004e4942) binary = chunk;
    offset = end;
  }
  if (!json) throw new Error("A GLB-ből hiányzik a JSON-adattömb.");
  return { json, binary };
}
function decodeDataUri(uri) {
  const match = /^data:[^,]*;base64,(.*)$/s.exec(uri || "");
  if (!match) throw new Error("Csak beágyazott glTF-puffer ellenőrizhető.");
  return Uint8Array.from(atob(match[1]), char => char.charCodeAt(0));
}
function nodeMatrix(node) {
  if (node.matrix) return node.matrix;
  const [x, y, z, w] = node.rotation || [0,0,0,1], [sx, sy, sz] = node.scale || [1,1,1], [tx, ty, tz] = node.translation || [0,0,0];
  return [(1-2*(y*y+z*z))*sx, 2*(x*y+z*w)*sx, 2*(x*z-y*w)*sx, 0, 2*(x*y-z*w)*sy, (1-2*(x*x+z*z))*sy, 2*(y*z+x*w)*sy, 0,
    2*(x*z+y*w)*sz, 2*(y*z-x*w)*sz, (1-2*(x*x+y*y))*sz, 0, tx, ty, tz, 1];
}

export async function readStaticGltf(blob) {
  const { json, binary } = parseContainer(new Uint8Array(await blob.arrayBuffer()));
  if (!String(json.asset?.version || "").startsWith("2.")) throw new Error("Csak glTF 2.0 ellenőrizhető.");
  const buffers = (json.buffers || []).map((buffer, index) => {
    const data = buffer.uri ? decodeDataUri(buffer.uri) : index === 0 ? binary : null;
    if (!data || data.length < buffer.byteLength) throw new Error("A glTF puffere hiányzik vagy csonka.");
    return data;
  });
  const readAccessor = index => {
    const accessor = json.accessors?.[index], bufferView = json.bufferViews?.[accessor?.bufferView];
    const component = COMPONENTS[accessor?.componentType], width = WIDTHS[accessor?.type];
    if (!accessor || !bufferView || !component || !width || accessor.sparse) throw new Error("A glTF nem ellenőrizhető accessort tartalmaz.");
    const [method, size] = component, stride = bufferView.byteStride || size * width, data = buffers[bufferView.buffer];
    const start = (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);
    if (accessor.count && start + (accessor.count - 1) * stride + size * width > data.length) throw new Error("A glTF accessor túlnyúlik a pufferen.");
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength), values = new Array(accessor.count * width);
    for (let i = 0; i < accessor.count; i++) for (let k = 0; k < width; k++) values[i * width + k] = view[method](start + i * stride + k * size, true);
    return values;
  };
  const materials = (json.materials || []).map((material, index) => ({ id: String(index), name: material.name || "",
    color: bytesToHexColor((material.pbrMetallicRoughness?.baseColorFactor || [1,1,1,1]).slice(0, 3).map(linearToSrgbByte)) }));
  const defaultMaterial = materials.push({ id: "default", name: "Default", color: "#FFFFFF" }) - 1;
  const positions = [], indices = [], triangleMaterials = [];
  const walk = (nodeIndex, parentMatrix, depth) => {
    const node = json.nodes?.[nodeIndex];
    if (!node || depth > 128) throw new Error("A glTF csomóponthierarchiája hibás.");
    const matrix = multiplyMatrix4(parentMatrix, nodeMatrix(node));
    for (const primitive of json.meshes?.[node.mesh]?.primitives || []) {
      if ((primitive.mode ?? 4) !== 4) continue;
      const points = readAccessor(primitive.attributes.POSITION), base = positions.length / 3;
      for (let i = 0; i < points.length; i += 3) positions.push(...transformPoint([points[i], points[i+1], points[i+2]], matrix));
      const local = primitive.indices === undefined ? Array.from({ length: points.length / 3 }, (_, i) => i) : readAccessor(primitive.indices);
      for (const index of local) indices.push(base + index);
      for (let i = 0; i < local.length; i += 3) triangleMaterials.push(primitive.material ?? defaultMaterial);
    }
    for (const child of node.children || []) walk(child, matrix, depth + 1);
  };
  for (const root of json.scenes?.[json.scene ?? 0]?.nodes || []) walk(root, IDENTITY_MATRIX4, 0);
  return makeMesh(positions, indices, { format: "gltf", unit: "meter", materials, triangleMaterials });
}
