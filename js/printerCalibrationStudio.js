/**
 * Printer Calibration Studio UI.
 * Wires the existing calibration model registry into a page: schema-driven
 * parameters (generatorParameterForm), optional WebGL preview and export
 * through the shared Generic Asset export manager.
 */
import { listPrinterCalibrationModels, buildPrinterCalibrationModel } from "./printerCalibrationRegistry.js";
import { mountGeneratorParameterForm } from "./generatorParameterForm.js";
import { createGenericAssetFromMesh } from "./genericAssetCore.js";
import { exportGenericAsset, getExportCapabilities } from "./exportManager.js";

const $ = id => document.getElementById(id);
const EXPORT_FORMATS = ["stl", "3mf", "obj", "ply"];

let THREE = null, scene = null, camera = null, renderer = null, controls = null, modelObject = null, grid = null;
let models = [], activeModel = null, form = null, built = null, busy = false;

function setStatus(message, isError = false) {
  const host = $("calibrationStatus");
  if (!host) return;
  host.textContent = message;
  host.dataset.error = isError ? "true" : "false";
}

function describeBuilt(mesh) {
  const positions = mesh.positions;
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    if (positions[i] < minX) minX = positions[i];
    if (positions[i] > maxX) maxX = positions[i];
    if (positions[i + 1] < minY) minY = positions[i + 1];
    if (positions[i + 1] > maxY) maxY = positions[i + 1];
    if (positions[i + 2] < minZ) minZ = positions[i + 2];
    if (positions[i + 2] > maxZ) maxZ = positions[i + 2];
  }
  const round = value => Math.round(value * 100) / 100;
  return {
    triangleCount: mesh.indices.length / 3,
    vertexCount: positions.length / 3,
    size: [round(maxX - minX), round(maxY - minY), round(maxZ - minZ)],
    center: [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2],
    span: Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1)
  };
}

function renderSummary(mesh, info) {
  const host = $("calibrationSummary");
  if (!host) return;
  const rows = [
    ["Modell", activeModel.label],
    ["Méret (X · Y · Z)", info.size.join(" × ") + " mm"],
    ["Háromszögek", String(info.triangleCount)],
    ["Csúcsok", String(info.vertexCount)],
    ["Mértékegység", mesh.unit]
  ];
  host.replaceChildren(...rows.map(([label, value]) => {
    const row = document.createElement("div");
    row.className = "calib-metric";
    const name = document.createElement("span");
    name.className = "calib-metric-label";
    name.textContent = label;
    const data = document.createElement("strong");
    data.textContent = value;
    row.append(name, data);
    return row;
  }));
}

function showPreview(mesh, info) {
  if (!renderer || !THREE) return;
  if (modelObject) {
    scene.remove(modelObject);
    modelObject.geometry.dispose();
    modelObject.material.dispose();
    modelObject = null;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(mesh.positions), 3));
  geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from(mesh.indices), 1));
  geometry.computeVertexNormals();
  modelObject = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x9fd0ff, metalness: .05, roughness: .72, side: THREE.DoubleSide }));
  modelObject.position.set(-info.center[0], -info.center[1], 0);
  scene.add(modelObject);
  if (grid) grid.scale.setScalar(Math.max(info.span / 100, .2));
  const distance = info.span * 2.4;
  camera.near = Math.max(.01, info.span / 1000);
  camera.far = info.span * 60;
  camera.position.set(distance, -distance, info.span * .9 + distance * .5);
  camera.updateProjectionMatrix();
  controls.target.set(0, 0, info.size[2] / 2);
  controls.update();
}

function rebuild(values) {
  try {
    built = buildPrinterCalibrationModel(activeModel.id, values);
    const info = describeBuilt(built);
    renderSummary(built, info);
    showPreview(built, info);
    for (const id of ["calibrationExport", "calibrationFormat"]) $(id).disabled = false;
    setStatus("A kalibrációs modell elkészült: " + activeModel.label + ". A geometria zárt primitívekből épül; a méretek milliméterben értendők.");
  } catch (error) {
    built = null;
    $("calibrationExport").disabled = true;
    setStatus("A modell nem generálható a megadott paraméterekkel: " + (error.message || String(error)), true);
  }
}

function selectModel(id) {
  activeModel = models.find(model => model.id === id) || models[0];
  $("calibrationModel").value = activeModel.id;
  const description = $("calibrationDescription");
  if (description) description.textContent = activeModel.description;
  form?.destroy?.();
  form = mountGeneratorParameterForm($("calibrationParameters"), {
    schema: activeModel.schema,
    onChange: values => rebuild(values)
  });
  rebuild(form.getValues());
}

async function exportAsset() {
  if (!built || busy) return;
  busy = true;
  const button = $("calibrationExport");
  button.disabled = true;
  try {
    const asset = createGenericAssetFromMesh({ positions: built.positions, indices: built.indices }, {
      id: "printer-calibration-" + activeModel.id,
      name: activeModel.label,
      source: { type: "generated", generator: "printer-calibration-v1" },
      metadata: { ...built.metadata, parameters: built.parameters }
    });
    const formatId = $("calibrationFormat").value;
    const capabilities = getExportCapabilities(asset);
    const result = await exportGenericAsset(asset, formatId);
    const url = URL.createObjectURL(result.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = result.filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    setStatus("Letöltve: " + result.filename + " · " + capabilities.triangleCount + " háromszög. Nyomtatás előtt ellenőrizd a szeletelőben a méreteket.");
  } catch (error) {
    setStatus("Az exportálás nem sikerült: " + (error.message || String(error)), true);
  } finally {
    busy = false;
    button.disabled = !built;
  }
}

async function initViewer() {
  const host = $("calibrationPreview");
  if (!host) return;
  try {
    // The 3D preview depends on a CDN module; the generator must work without it.
    THREE = await import("three");
    const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x101a29);
    camera = new THREE.PerspectiveCamera(42, width / height, .1, 5000);
    camera.up.set(0, 0, 1);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.replaceChildren(renderer.domElement);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = .075;
    scene.add(new THREE.HemisphereLight(0xdceaff, 0x263244, 2));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(1, -2, 3);
    scene.add(key);
    grid = new THREE.GridHelper(100, 10, 0x42536b, 0x26364b);
    grid.rotation.x = Math.PI / 2;
    scene.add(grid);
    new ResizeObserver(() => {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }).observe(host);
    const animate = () => { requestAnimationFrame(animate); controls.update(); renderer.render(scene, camera); };
    animate();
    if (built) showPreview(built, describeBuilt(built));
  } catch (error) {
    renderer = null;
    host.replaceChildren(Object.assign(document.createElement("p"), {
      className: "calib-note",
      textContent: "A 3D előnézet nem érhető el (WebGL vagy CDN hiba): " + (error.message || String(error)) + " A modell generálása és exportja ettől még működik."
    }));
  }
}

export function initializePrinterCalibrationStudio() {
  models = listPrinterCalibrationModels();
  const select = $("calibrationModel");
  select.replaceChildren(...models.map(model => {
    const option = document.createElement("option");
    option.value = model.id;
    option.textContent = model.label;
    return option;
  }));
  const formatSelect = $("calibrationFormat");
  formatSelect.replaceChildren(...EXPORT_FORMATS.map(id => {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = id.toUpperCase();
    return option;
  }));
  select.addEventListener("change", () => selectModel(select.value));
  $("calibrationExport").addEventListener("click", exportAsset);
  selectModel(models[0].id);
  initViewer();
}

if (typeof document !== "undefined" && document.getElementById("calibrationModel")) initializePrinterCalibrationStudio();
