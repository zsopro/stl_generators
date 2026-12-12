import { buildStudioMesh, validateStudioModelData } from "../js/studioCore.js";
import { createGenericAsset, validateGenericAsset } from "../js/genericAssetCore.js";
import { createAssetFromStudioModel, createAssetFromImportedMesh, createAssetFromThreeObject } from "../js/studioAssetAdapters.js";
import { GENERATOR_REGISTRY, registerGeneratorDefinition, unregisterGeneratorDefinition, getGeneratorDefinition, listGeneratorDefinitions } from "../js/generatorRegistry.js";
import { UndoManager } from "../js/undoManager.js";
import { inspectStudioMesh, validateBinarySTLBlob } from "../js/exportDiagnostics.js";
import { repairMeshConservatively } from "../js/meshRepair.js";
import { import3DModel } from "../js/meshImport.js";
import { createDocument,normalizeDocument } from "../js/vector/document.js";
import { addObject,bounds } from "../js/vector/objectModel.js";
import { addLayer,updateLayer,removeLayer,reorderLayer,moveObjectsToLayer,canEditObject } from "../js/vector/layerManager.js";
import { SnapshotHistory } from "../js/vector/history.js";
import { resizeObjectToBounds,translateObject } from "../js/vector/transforms.js";
import { parseProject,serializeProject } from "../js/vector/projectIO.js";
import { resolveSelection } from "../js/vector/selection.js";
import {normalizeOperation,validateOperation,estimateOperation,buildOperationPlan} from "../js/vector/operationModel.js";
import {generateToolpaths} from "../js/vector/toolpathGenerator.js";
import {processRasterImage} from "../js/vector/rasterImage.js";

const results = document.getElementById("results");
const summary = document.getElementById("summary");
const runButton = document.getElementById("runTests");

function makeModel({ mode = "lithophane", frameEnabled = false, twoSided = false } = {}) {
  const cols = 8, rows = 8, count = cols * rows;
  const frontZ = new Float32Array(count);
  const backZ = new Float32Array(count);
  const lumGrid = new Float32Array(count).fill(0.5);
  const mask = new Uint8Array(count).fill(1);
  const thicknessGrid = new Float32Array(count).fill(2);
  const rgbGrid = new Uint8Array(count * 3).fill(180);
  for (let i = 0; i < count; i++) {
    frontZ[i] = mode === "lithophane" ? 1 + (i % cols) / cols : 2 + (i % cols) / cols;
    backZ[i] = mode === "emboss" && twoSided ? -2 - (i % cols) / cols : 0;
  }
  return {
    mode, shapeId: "circle", cols, rows, widthMm: 40, heightMm: 40,
    artWidthMm: 32, artHeightMm: 32, frontZ, backZ, lumGrid, mask, thicknessGrid, rgbGrid,
    frameEnabled, frameOuterDiameterMm: 40, frameInnerDiameterMm: 32,
    frameInnerCornerRadiusPct: 20, frameEdgeBowPct: 0, twoSided, mirrorBack: true,
    baseThicknessMm: 2, reliefDepthMm: 2, minLithoMm: 0.8, maxLithoMm: 3.2
  };
}

function assert(condition, message) { if (!condition) throw new Error(message); }

function makeStoredZip(entries) {
  const encoder = new TextEncoder();
  const crc = bytes => { let value = 0xffffffff; for (const byte of bytes) { value ^= byte; for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0); } return (value ^ 0xffffffff) >>> 0; };
  const locals = [], centrals = []; let offset = 0;
  for (const [name, content] of entries) {
    const nameBytes = encoder.encode(name), data = encoder.encode(content), checksum = crc(data);
    const local = new Uint8Array(30 + nameBytes.length + data.length), lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint32(14, checksum, true);
    lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true); local.set(nameBytes, 30); local.set(data, 30 + nameBytes.length);
    locals.push(local);
    const central = new Uint8Array(46 + nameBytes.length), cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint32(16, checksum, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true); cv.setUint32(42, offset, true); central.set(nameBytes, 46);
    centrals.push(central); offset += local.length;
  }
  const centralSize = centrals.reduce((sum, item) => sum + item.length, 0);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, offset, true);
  return new Blob([...locals, ...centrals, end], { type: "application/vnd.ms-package.3dmanufacturing-3dmodel" });
}


function checkMesh(model, checkManifold = false) {
  const mesh = buildStudioMesh(model);
  assert(mesh.vertexCount > 0, "A háló nem tartalmaz csúcsokat.");
  assert(mesh.triangleCount > 0, "A háló nem tartalmaz háromszögeket.");
  assert(mesh.indices.length % 3 === 0, "A háromszögindexek száma nem osztható hárommal.");
  assert(mesh.bounds.size.every(Number.isFinite), "A befoglaló méret nem véges.");
  let degenerate = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const ia = mesh.indices[i] * 3, ib = mesh.indices[i + 1] * 3, ic = mesh.indices[i + 2] * 3;
    const ax = mesh.positions[ia], ay = mesh.positions[ia + 1], az = mesh.positions[ia + 2];
    const ux = mesh.positions[ib] - ax, uy = mesh.positions[ib + 1] - ay, uz = mesh.positions[ib + 2] - az;
    const vx = mesh.positions[ic] - ax, vy = mesh.positions[ic + 1] - ay, vz = mesh.positions[ic + 2] - az;
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * cx + cy * cy + cz * cz <= 1e-16) degenerate++;
  }
  assert(degenerate === 0, `Degenerált háromszögek száma: ${degenerate}.`);
  if (checkManifold) {
    const edges = new Map();
    for (let i = 0; i < mesh.indices.length; i += 3) {
      const tri = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
      for (let e = 0; e < 3; e++) {
        const from = tri[e], to = tri[(e + 1) % 3];
        const key = from < to ? `${from}:${to}` : `${to}:${from}`;
        const entry = edges.get(key) || { count: 0, direction: 0 };
        entry.count++; entry.direction += from < to ? 1 : -1; edges.set(key, entry);
      }
    }
    let invalid = 0;
    for (const edge of edges.values()) if (edge.count !== 2 || edge.direction !== 0) invalid++;
    assert(invalid === 0, `Nyitott vagy inkonzisztens hálóélek száma: ${invalid}.`);
  }
  return mesh;
}

const tests = [
  { name: "3MF import – tárolt ZIP, egységátváltás és mesh", run: async () => {
    const rels = '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Target="/3D/3dmodel.model" Id="rel0"/></Relationships>';
    const model = '<?xml version="1.0"?><model unit="centimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><colorgroup id="5"><color color="#FF0000FF"/></colorgroup><object id="1" type="model"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2" pid="5" p1="0"/></triangles></mesh></object></resources><build><item objectid="1"/></build></model>';
    const blob = makeStoredZip([["_rels/.rels", rels], ["3D/3dmodel.model", model]]);
    const result = await import3DModel(new File([blob], "sample.3mf"));
    assert(result.mesh.vertexCount === 3 && result.mesh.triangleCount === 1, "A 3MF mesh elemszáma hibás.");
    assert(result.mesh.bounds.size[0] === 10 && result.mesh.unit === "millimeter", "A 3MF mértékegység-átváltása hibás.");
    assert(result.mesh.materials.length === 1 && result.mesh.triangleMaterials[0] === 0, "A 3MF színcsoport vagy háromszög-hozzárendelés elveszett.");
  } },

  { name: "STL import – bináris háromszög", run: async () => {
    const buffer = new ArrayBuffer(134), view = new DataView(buffer);
    view.setUint32(80, 1, true);
    const points = [[0,0,0],[1,0,0],[0,1,0]]; let offset = 96;
    for (const point of points) for (const value of point) { view.setFloat32(offset, value, true); offset += 4; }
    const file = new File([buffer], "triangle.stl");
    const result = await import3DModel(file);
    assert(result.mesh.vertexCount === 3 && result.mesh.triangleCount === 1, "A bináris STL háló elemszáma hibás.");
    assert(result.mesh.format === "stl" && result.warnings.length === 1, "Az STL formátum- vagy mértékegység-metaadata hiányzik.");
  } },
  { name: "STL import – ASCII háromszög", run: async () => {
    const ascii = `solid test
 facet normal 0 0 1
 outer loop
 vertex 0 0 0
 vertex 1 0 0
 vertex 0 1 0
 endloop
 endfacet
endsolid test`;
    const result = await import3DModel(new File([ascii], "triangle-ascii.stl"));
    assert(result.mesh.triangleCount === 1 && result.mesh.positions[3] === 1, "Az ASCII STL feldolgozása hibás.");
  } },
  { name: "STL import – csonka fájl elutasítása", run: async () => {
    let rejected = false; try { await import3DModel(new File([new Uint8Array(100)], "broken.stl")); } catch { rejected = true; }
    assert(rejected, "A csonka STL fájlt nem utasította el.");
  } },

  { name: "STL részleges helyreállítás – csonka bináris fájl", run: async () => {
    const buffer=new ArrayBuffer(84+50+12),view=new DataView(buffer);view.setUint32(80,2,true);
    const pts=[[0,0,0],[1,0,0],[0,1,0]];let o=96;for(const p of pts)for(const v of p){view.setFloat32(o,v,true);o+=4;}
    const result=await import3DModel(new File([buffer],"partial.stl"),{tolerant:true});
    assert(result.mesh.triangleCount===1&&result.mesh.partial===true,"A csonka STL-ből nem állt helyre az elérhető teljes háromszög.");
    assert(result.warnings.some(w=>w.includes("Csonka bináris STL")),"A részleges helyreállítás figyelmeztetése hiányzik.");
  } },
  { name: "3MF részleges helyreállítás – hibás modell XML", run: async () => {
    const rels='<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Target="/3D/3dmodel.model" Id="rel0"/></Relationships>';
    const broken='<model unit="millimeter"><resources><object id="1"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="0"/><vertex';
    const blob=makeStoredZip([["_rels/.rels",rels],["3D/3dmodel.model",broken]]);
    const result=await import3DModel(new File([blob],"partial.3mf"),{tolerant:true});
    assert(result.mesh.triangleCount===1&&result.mesh.partial===true,"A hibás XML-ből nem sikerült a teljes háromszöget kinyerni.");
    assert(result.warnings.some(w=>w.includes("Részleges 3MF-helyreállítás")),"A részleges 3MF figyelmeztetés hiányzik.");
  } },
  { name: "Toleráns ASCII STL – hibás háromszög kihagyása, szigorú mód elutasítja", run: async () => {
    const ascii = "solid test\
facet normal 0 0 1\
vertex 0 0 0\
vertex NaN 0 0\
vertex 0 1 0\
endfacet\
facet normal 0 0 1\
vertex 0 0 0\
vertex 1 0 0\
vertex 0 1 0\
endfacet\
endsolid";
    const result = await import3DModel(new File([ascii], "invalid-ascii.stl"), { tolerant: true });
    assert(result.mesh.triangleCount === 1 && result.mesh.partial, "A hibás ASCII STL-háromszög nem maradt ki.");
    let rejected = false; try { await import3DModel(new File([ascii], "invalid-ascii.stl")); } catch { rejected = true; }
    assert(rejected, "A szigorú ASCII STL-import nem utasította el a hibás koordinátát.");
  } },
  { name: "Toleráns bináris STL – nem véges háromszög kihagyása", run: async () => {
    const buffer = new ArrayBuffer(84 + 100), view = new DataView(buffer); view.setUint32(80, 2, true);
    const triangles = [[[0,0,0],[1,0,0],[0,1,0]], [[0,0,0],[NaN,0,0],[0,1,0]]];
    for (let face = 0; face < triangles.length; face++) {
      let offset = 84 + face * 50 + 12;
      for (const point of triangles[face]) for (const value of point) { view.setFloat32(offset, value, true); offset += 4; }
    }
    const result = await import3DModel(new File([buffer], "invalid-binary.stl"), { tolerant: true });
    assert(result.mesh.triangleCount === 1 && result.mesh.partial, "A hibás bináris STL-háromszög nem maradt ki.");
    let rejected = false; try { await import3DModel(new File([buffer], "invalid-binary.stl")); } catch { rejected = true; }
    assert(rejected, "A szigorú bináris STL-import nem utasította el a hibás koordinátát.");
  } },
  { name: "Toleráns 3MF – hibás csúcs és index remappelése", run: async () => {
    const rels = '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Target="/3D/3dmodel.model" Id="rel0"/></Relationships>';
    const model = '<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="NaN" y="0" z="0"/><vertex x="1" y="0" z="0"/><vertex x="0" y="1" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/><triangle v1="0" v2="2" v3="3"/><triangle v1="0" v2="2" v3="9"/></triangles></mesh></object></resources><build><item objectid="1"/></build></model>';
    const blob = makeStoredZip([["_rels/.rels", rels], ["3D/3dmodel.model", model]]);
    const result = await import3DModel(new File([blob], "invalid-elements.3mf"), { tolerant: true });
    assert(result.mesh.triangleCount === 1 && result.mesh.vertexCount === 3 && result.mesh.partial, "A 3MF részleges beolvasása vagy csúcs-remappelése hibás.");
    assert(result.mesh.indices.every(index => index < 3), "A 3MF remappelt indexe érvénytelen.");
    let rejected = false; try { await import3DModel(new File([blob], "invalid-elements.3mf")); } catch { rejected = true; }
    assert(rejected, "A szigorú 3MF-import nem utasította el a hibás elemeket.");
  } },
  { name: "Diagnosztika – hálóhibák felismerése", run: () => { const mesh={positions:new Float32Array([0,0,0,1,0,0,0,1,0,2,2,2]),indices:new Uint32Array([0,1,2,0,1,2]),vertexCount:4,triangleCount:2}; const checks=inspectStudioMesh(mesh); assert(checks.some(x=>x.name==="Duplikált háromszögek"&&x.status==="warn"),"A duplikált háromszöget nem jelezte."); assert(checks.some(x=>x.name==="Fel nem használt csúcsok"&&x.status==="warn"),"A nem használt csúcsot nem jelezte."); } },
  { name: "STL bináris visszaolvasás – helyes fájl és csonka fájl", run: async () => { const buffer=new ArrayBuffer(134),view=new DataView(buffer); view.setUint32(80,1,true); const pts=[[0,0,0],[1,0,0],[0,1,0]]; let o=96; for(const p of pts)for(const v of p){view.setFloat32(o,v,true);o+=4;} const result=await validateBinarySTLBlob(new Blob([buffer])); assert(result.triangleCount===1&&result.byteLength===134,"A helyes STL visszaolvasása hibás."); let rejected=false;try{await validateBinarySTLBlob(new Blob([buffer.slice(0,100)]));}catch{rejected=true;}assert(rejected,"A csonka STL-t nem utasította el.");} },
  { name: "Opcionális javítás – csak biztonságos elemek eltávolítása", run: () => { const mesh={positions:new Float32Array([0,0,0,1,0,0,0,1,0,2,2,2]),indices:new Uint32Array([0,1,2,0,1,2,0,0,1]),vertexCount:4,triangleCount:3}; const fixed=repairMeshConservatively(mesh); assert(fixed.mesh.triangleCount===1,"A duplikált/degenerált háromszögek eltávolítása hibás."); assert(fixed.mesh.vertexCount===3,"A nem használt csúcs nem tűnt el."); assert(mesh.triangleCount===3,"A javítás módosította az eredeti hálót."); } },
  { name: "Generator Registry – dinamikus regisztráció és törlés", run: () => {
    const id = "regression-probe";
    const registered = registerGeneratorDefinition({ id, labelKey: "test.probe", capabilities: ["mesh", "stl"] });
    assert(registered.id === id && getGeneratorDefinition(id)?.capabilities.includes("stl") && GENERATOR_REGISTRY[id]?.id === id, "A generátor regisztrálása hibás.");
    assert(listGeneratorDefinitions().some(item => item.id === id), "A regisztrált generátor nem szerepel a listában.");
    assert(unregisterGeneratorDefinition(id) && !getGeneratorDefinition(id), "A tesztgenerátor eltávolítása hibás.");
  } },
  { name: "Litofán modul – vastagság leképezése és inverz mód", run: () => {
    const generator = getGeneratorDefinition("lithophane");
    assert(typeof generator?.buildHeightData === "function" && typeof generator?.renderInspector === "function", "A Litofán modul nincs teljesen regisztrálva.");
    const normal = generator.buildHeightData({ lumGrid: new Float32Array([0, 0.5, 1]), minThicknessMm: 1, maxThicknessMm: 3 });
    assert(normal.frontZ[0] === 3 && normal.frontZ[1] === 2 && normal.frontZ[2] === 1, "A Litofán normál vastagságleképezése hibás.");
    assert(normal.backZ.every(value => value === 0) && normal.twoSided === false, "A Litofán hátoldali alapállapota hibás.");
    const inverted = generator.buildHeightData({ lumGrid: new Float32Array([0, 0.5, 1]), minThicknessMm: 1, maxThicknessMm: 3, invertRelief: true });
    assert(inverted.frontZ[0] === 1 && inverted.frontZ[2] === 3, "A Litofán inverz vastagságleképezése hibás.");
  } },
  { name: "Dombormű modul – kétoldalas tükrözött és egyoldalas magasság", run: () => {
    const generator = getGeneratorDefinition("emboss");
    assert(typeof generator?.buildHeightData === "function" && typeof generator?.renderInspector === "function", "A Dombormű modul nincs teljesen regisztrálva.");
    const lumGrid = new Float32Array([0, 0.25, 0.5, 1]);
    const both = generator.buildHeightData({ lumGrid, cols: 2, rows: 2, baseThicknessMm: 2, reliefDepthMm: 4, twoSided: true, mirrorBack: true });
    assert(both.frontZ[0] === 5 && both.frontZ[3] === 1, "A Dombormű elülső magassága hibás.");
    assert(both.backZ[0] === -4 && both.backZ[3] === -3, "A Dombormű tükrözött hátoldali magassága hibás.");
    assert(both.thicknessGrid[0] === 9 && both.twoSided === true, "A Dombormű kétoldalas teljes vastagsága hibás.");
    const one = generator.buildHeightData({ lumGrid, cols: 2, rows: 2, baseThicknessMm: 2, reliefDepthMm: 4, twoSided: false });
    assert(one.backZ.every(value => value === 0) && one.twoSided === false, "Az egyoldalas Dombormű hátoldala nem nulla.");
    assert(one.thicknessGrid[0] === 5, "Az egyoldalas Dombormű vastagsága hibás.");
  } },
  { name: "Generic Asset – több mesh és bounds", run: () => {
    const asset = createGenericAsset({
      id: "regression-multi-mesh",
      meshes: [
        { positions: [0,0,0, 1,0,0, 0,1,0], indices: [0,1,2] },
        { positions: [2,0,0, 3,0,0, 2,1,0], indices: [0,1,2] }
      ]
    });
    const report = validateGenericAsset(asset);
    assert(report.valid && report.meshCount === 2 && report.vertexCount === 6 && report.triangleCount === 2, "A generikus asset összesítése hibás.");
    assert(asset.meshes[0].bounds.size[0] === 1 && asset.unit === "mm", "A mesh befoglaló mérete vagy egysége hibás.");
  } },
  { name: "Generic Asset – hibás index elutasítása", run: () => {
    let rejected = false;
    try { createGenericAsset({ id: "bad-index", meshes: [{ positions: [0,0,0, 1,0,0, 0,1,0], indices: [0,1,3] }] }); } catch { rejected = true; }
    assert(rejected, "A generikus asset elfogadott egy tartományon kívüli indexet.");
  } },
  { name: "Generic Asset – hibás háromszög-anyag hivatkozás elutasítása", run: () => {
    let rejected = false;
    try { createGenericAsset({ id: "bad-material", meshes: [{ positions: [0,0,0, 1,0,0, 0,1,0], indices: [0,1,2], materials: [], triangleMaterials: [0] }] }); } catch { rejected = true; }
    assert(rejected, "A generikus asset elfogadott egy nem létező anyaghivatkozást.");
  } },
  { name: "Studio adapter – Litofán/Dombormű modell generikus assetté alakítása", run: () => {
    const asset = createAssetFromStudioModel(makeModel({ mode: "lithophane" }), { id: "legacy-litho" });
    const report = validateGenericAsset(asset);
    assert(report.valid && report.meshCount === 1 && asset.source.generatorId === "lithophane", "A régi Studio modell adaptere hibás.");
  } },
  { name: "Three.js adapter – Object3D mesh és világkoordináta", run: () => {
    const values = [0,0,0, 1,0,0, 0,1,0];
    const mesh = {
      isMesh: true, name: "probe",
      matrixWorld: { elements: [1,0,0,0, 0,1,0,0, 0,0,1,0, 5,2,1,1] },
      geometry: {
        getAttribute: name => name === "position" ? {
          count: 3,
          getX: i => values[i * 3],
          getY: i => values[i * 3 + 1],
          getZ: i => values[i * 3 + 2]
        } : null,
        getIndex: () => null
      },
      material: { name: "Red", color: { getHexString: () => "ff0000" } }
    };
    mesh.traverse = callback => callback(mesh);
    mesh.updateMatrixWorld = () => {};
    const asset = createAssetFromThreeObject(mesh, { id: "three-probe", generatorId: "keychain" });
    assert(asset.meshes.length === 1 && asset.meshes[0].positions[0] === 5, "A Three.js transzformáció nem került át a generikus assetbe.");
    assert(asset.meshes[0].materials[0].color === "#ff0000" && asset.source.generatorId === "keychain", "A Three.js anyag vagy forrásmetaadat elveszett.");
  } },
  { name: "Import adapter – importált mesh generikus assetté alakítása", run: () => {
    const asset = createAssetFromImportedMesh({
      positions: new Float32Array([0,0,0, 1,0,0, 0,1,0]),
      indices: new Uint32Array([0,1,2]),
      vertexCount: 3, triangleCount: 1, format: "stl", unit: "unknown", sourceName: "sample.stl"
    });
    assert(validateGenericAsset(asset).triangleCount === 1 && asset.source.format === "stl", "Az import adapter nem őrizte meg a forrás-metaadatot.");
  } },
  { name: "Studio Core – érvényes modelladat-szerződés", run: () => validateStudioModelData(makeModel()) },
  { name: "Litofán – keret nélküli geometria", run: () => checkMesh(makeModel({ mode: "lithophane" })) },
  { name: "Litofán – keretes, zárt geometria", run: () => checkMesh(makeModel({ mode: "lithophane", frameEnabled: true }), true) },
  { name: "Dombormű – egyoldalas geometria", run: () => checkMesh(makeModel({ mode: "emboss" })) },
  { name: "Dombormű – kétoldalas, keretes geometria", run: () => checkMesh(makeModel({ mode: "emboss", frameEnabled: true, twoSided: true })) },
  { name: "Hibás rácsméret – elutasítás", run: () => {
    const model = makeModel(); model.frontZ = new Float32Array(2);
    let rejected = false; try { validateStudioModelData(model); } catch { rejected = true; }
    assert(rejected, "A hibás rácsméretet a Core nem utasította el.");
  } },
  { name: "Szerkesztési előzmények – 20 lépés, visszavonás, újra és új ág", run: () => {
    const app = { state: { value: 0 }, sourceImg: null, isUserImage: false };
    const history = new UndoManager(app, 20);
    history.reset();
    for (let value = 1; value <= 22; value++) {
      app.state.value = value;
      history.record("Tesztmódosítás");
    }
    assert(history.undoStack.length === 20, "Az előzmény nem korlátozódik 20 lépésre.");
    assert(history.undo() && app.state.value === 21, "A visszavonás nem állította vissza az előző állapotot.");
    assert(history.redo() && app.state.value === 22, "Az újra művelet nem állította vissza a módosított állapotot.");
    history.undo();
    app.state.value = 99;
    history.record("Új szerkesztési ág");
    assert(history.redoStack.length === 0, "Új módosítás után nem törlődött az újra ág.");
  } },

  { name: "Lézer objektummodell – objektumazonosító és geometriai határolókeret", run: () => {
    const d=createDocument(),o=addObject(d,{type:"bezier",points:[{x:10,y:10,in:{x:6,y:8},out:{x:14,y:12}},{x:30,y:20}]});
    const box=bounds(o);
    assert(o.id==="v1"&&o.layerId===d.activeLayerId,"Az objektumazonosító vagy réteg-hozzárendelés hibás.");
    assert(box.x===6&&box.y===8&&box.w===24&&box.h===12,"Az objektum határolókerete hibás.");
  } },
  { name: "Lézer dokumentum – réteg nélküli régi projekt migrációja", run: () => {
    const legacy=normalizeDocument({version:3,name:"Régi projekt",width:120,height:80,objects:[{id:"v1",type:"bezier",points:[{x:10,y:10,in:{x:5,y:10},out:{x:15,y:10},mode:"smooth"},{x:40,y:20}],visible:true}]});
    assert(legacy.version===9&&legacy.layers.length===1,"A régi projekt nem kapott alapértelmezett réteget.");
    assert(legacy.objects[0].layerId===legacy.layers[0].id,"A régi objektum nem került az alapértelmezett rétegbe.");
    assert(legacy.objects[0].points[0].in.x===5&&legacy.objects[0].points[0].mode==="smooth","A migráció elvesztette a Bézier-fogantyút vagy csomópontmódot.");
  } },
  { name: "Lézer rétegkezelés – létrehozás, sorrend, láthatóság, zárolás és törlés", run: () => {
    const d=createDocument(),first=d.layers[0],firstObject=addObject(d,{type:"rect",x:1,y:2,w:10,h:8}),second=addLayer(d,{name:"Gravírozás",color:"#ff8800"}),object=addObject(d,{type:"ellipse",x:3,y:4,w:8,h:6});
    assert(firstObject.layerId===first.id&&object.layerId===second.id,"Az objektum nem az aktív rétegre került.");
    assert(d.layers.length===2&&d.activeLayerId===second.id,"Az új réteg nem jött létre vagy nem lett aktív.");
    assert(reorderLayer(d,first.id,"up")&&d.layers.at(-1).id===first.id,"A rétegsorrend nem módosítható.");
    updateLayer(d,second.id,{visible:false});assert(!canEditObject(d,object),"A rejtett réteg objektuma szerkeszthető maradt.");
    updateLayer(d,second.id,{visible:true,locked:true});assert(!canEditObject(d,object),"A zárolt réteg objektuma szerkeszthető maradt.");
    updateLayer(d,second.id,{locked:false});assert(moveObjectsToLayer(d,[firstObject.id],second.id)===1&&firstObject.layerId===second.id,"Az objektum áthelyezése nem sikerült.");
    const removed=removeLayer(d,second.id);assert(removed.ok&&d.layers.length===1,"A réteg törlése hibás.");
    assert(firstObject.layerId===first.id&&object.layerId===first.id,"A törölt réteg objektumai nem kerültek át a megmaradó rétegbe.");
    assert(!removeLayer(d,first.id).ok,"Az utolsó réteg törölhető volt.");
  } },
  { name: "Lézer Bézier – méretezés megőrzi a fogantyúkat és csomópontmódot", run: () => {
    const d=createDocument(),o=addObject(d,{type:"bezier",x:10,y:10,w:30,h:20,points:[
      {x:10,y:10,in:{x:6,y:12},out:{x:16,y:8},mode:"symmetric"},
      {x:40,y:30,in:{x:35,y:27},out:{x:44,y:33},mode:"smooth"}
    ]});
    const originalMode=o.points[0].mode;resizeObjectToBounds(o,{x:20,y:30,w:76,h:50});
    assert(o.points[0].in&&o.points[0].out,"A Bézier-méretezés elvesztette a fogantyúkat.");
    assert(o.points[0].mode===originalMode,"A Bézier-méretezés elvesztette a csomópontmódot.");
    assert(o.points[0].in.x===20&&o.points[0].out.x===40,"A fogantyúk nem a pontokkal együtt méreteződtek.");
    translateObject(o,5,-5);assert(o.points[0].in.x===25&&o.points[0].in.y===33,"A Bézier-eltolás nem mozgatta a fogantyúkat.");
  } },
  { name: "Lézer projekt – rétegek és objektumok mentése, visszatöltése", run: () => {
    const d=createDocument(),layer=addLayer(d,{name:"Vágás"});addObject(d,{type:"bezier",points:[{x:1,y:2,out:{x:3,y:4},mode:"smooth"},{x:8,y:9}]});
    const loaded=parseProject(serializeProject(d));
    assert(loaded.layers.length===2&&loaded.objects[0].layerId===layer.id,"A projekt mentése vagy réteg-hozzárendelése hibás.");
    assert(loaded.objects[0].points[0].out.x===3&&loaded.objects[0].points[0].mode==="smooth","A projektfájl elvesztette a Bézier-adatokat.");
  } },

  { name: "Lézer művelet – alapértékek és határérték-ellenőrzés", run: () => {
    const d=createDocument(),o=addObject(d,{type:"rect",x:0,y:0,w:20,h:10});
    assert(o.operation.mode==="line"&&o.operation.speed===1000&&o.operation.passes===1,"Az alapértelmezett művelet hibás.");
    const invalid=validateOperation({mode:"cut",speed:0,power:130,passes:1.5,frequency:0,lineInterval:0});
    assert(!invalid.valid&&invalid.errors.length>=4,"A hibás lézerparamétereket nem utasította el.");
    const valid=validateOperation({mode:"fill",speed:1200,power:35,passes:3,frequency:20000,lineInterval:.12,airAssist:true,direction:"horizontal"});
    assert(valid.valid&&valid.operation.passes===3&&valid.operation.airAssist,"Az érvényes lézerparaméterek ellenőrzése hibás.");
  } },
  { name: "Lézer műveleti terv – többlépéses vágás és kitöltési sorok", run: () => {
    const d=createDocument(),cut=addObject(d,{type:"rect",x:0,y:0,w:20,h:10,operation:{mode:"cut",speed:600,power:70,passes:3}}),fill=addObject(d,{type:"rect",x:30,y:0,w:10,h:5,operation:{mode:"fill",speed:1000,power:25,passes:1,lineInterval:.5}});
    const plan=buildOperationPlan(d.objects);
    assert(plan.length===4,"A műveleti terv nem bontotta külön menetekre a többlépéses vágást.");
    assert(plan.filter(item=>item.objectId===cut.id).length===3&&plan.find(item=>item.objectId===cut.id&&item.pass===3),"A vágás menetsorrendje hibás.");
    assert(plan.find(item=>item.objectId===fill.id).fillLines===10,"A kitöltési sorok becslése hibás.");
    assert(plan.every(item=>item.estimatedSeconds>=0&&item.pathMm>=0),"A műveleti idő- vagy útbecslés érvénytelen.");
  } },
  { name: "Lézer projekt – műveleti paraméterek mentése és migrációja", run: () => {
    const d=createDocument(),o=addObject(d,{type:"rect",w:12,h:8,operation:{mode:"cut",speed:500,power:65,passes:4,airAssist:true}});
    const loaded=parseProject(serializeProject(d));
    assert(loaded.version===6&&loaded.objects[0].operation.mode==="cut","A projekt nem őrizte meg a művelettípust.");
    assert(loaded.objects[0].operation.passes===4&&loaded.objects[0].operation.airAssist,"A projekt elvesztette a vágási paramétereket.");
    const old=normalizeDocument({version:4,objects:[{id:"v1",type:"rect",w:5,h:5}]});
    assert(old.objects[0].operation.mode==="line"&&old.objects[0].operation.passes===1,"A régi projekt nem kapott biztonságos alapértelmezett műveletet.");
  } },

  { name: "Lézer útvonalak – zárt kontúr és kitöltési raszter", run: async () => {
    const rect={id:"cut1",type:"rect",x:0,y:0,w:20,h:10,closed:true,visible:true,operation:{mode:"cut",speed:1000,power:40,passes:1}};
    const fill={id:"fill1",type:"polygon",x:0,y:0,w:20,h:10,closed:true,visible:true,points:[{x:0,y:0},{x:20,y:0},{x:20,y:10},{x:0,y:10}],operation:{mode:"fill",speed:1000,power:30,passes:1,lineInterval:1}};
    const result=await generateToolpaths([rect,fill]);
    assert(result.paths.some(p=>p.objectId==="cut1"&&p.closed&&p.points.length===4),"A vágási kontúr útvonala hibás.");
    assert(result.paths.filter(p=>p.objectId==="fill1").length===10,"A kitöltés nem generált tíz rasztersort.");
    assert(result.warnings.length===0,"A vektoros útvonalterv váratlan figyelmeztetést adott.");
  } },
  { name: "Lézer útvonalak – képraszter sorok és több menet", run: async () => {
    const image={id:"img1",type:"image",x:5,y:7,w:30,h:20,rasterWidth:4,rasterHeight:3,imageData:"data:image/png;base64,AA==",visible:true,operation:{mode:"image",speed:1000,power:25,passes:2,lineInterval:.1}};
    const result=await generateToolpaths([image]);
    assert(result.rasters.length===1&&result.rasters[0].width===4,"A raszterforrás metaadata hiányzik.");
    assert(result.paths.length===6&&result.paths[0].pass===1&&result.paths[3].pass===2,"A képraszter nem bontódott sorokra és menetekre.");
  } },

  { name: "Lézer szöveg – raszteres gravírozási útvonal előállítása", run: async () => {
    const textObject={id:"txt1",type:"text",x:2,y:3,w:24,h:12,text:"TESZT",fontSize:8,fontFamily:"Arial",visible:true,operation:{mode:"line",speed:900,power:25,passes:1,lineInterval:.1}};
    const result=await generateToolpaths([textObject]);
    assert(result.rasters.length===1&&result.rasters[0].sourceType==="text","A szöveg nem alakult raszteres gravírozási forrássá.");
    assert(result.paths.length>0&&result.warnings.length===0,"A szöveg raszterútvonalai nem készültek el.");
  } },
  { name: "Raszterfeldolgozás – szürkeárnyalat és dithering PNG előnézet", run: async () => {
    const canvas=document.createElement("canvas");canvas.width=2;canvas.height=2;
    const ctx=canvas.getContext("2d"),pixels=ctx.createImageData(2,2);
    const values=[0,80,170,255];for(let i=0;i<4;i++){pixels.data[i*4]=pixels.data[i*4+1]=pixels.data[i*4+2]=values[i];pixels.data[i*4+3]=255;}
    ctx.putImageData(pixels,0,0);
    const processed=await processRasterImage(canvas.toDataURL("image/png"),{dither:"floyd-steinberg",threshold:128,maxSide:64});
    assert(processed.width===2&&processed.height===2,"A feldolgozott kép mérete hibás.");
    assert(processed.grayscale&&processed.dataUrl.startsWith("data:image/png;base64,"),"A szürkeárnyalatos PNG előnézet nem készült el.");
  } },
  { name: "Lézer kijelölés – zárolt réteg objektuma nem jelölhető ki", run: () => {
    const d=createDocument(),o=addObject(d,{type:"rect"});updateLayer(d,o.layerId,{locked:true});
    const result=resolveSelection(d,o.id,[],false);
    assert(result.blocked&&result.ids.length===0,"A zárolt réteg objektuma kijelölhető maradt.");
  } },
  { name: "Lézer előzmények – visszavonás és újra dokumentumállapottal", run: () => {
    const d=createDocument(),history=new SnapshotHistory(10);history.record(d);d.name="Módosított";
    const previous=history.undo(d);assert(previous.name==="Új vektorterv","A visszavonás nem állította vissza a dokumentumot.");
    const next=history.redo(previous);assert(next.name==="Módosított","Az újra nem állította vissza a dokumentumot.");
  } }
];


function classifyTest(name) {
  if (/^Lézer|^Raszterfeldolgozás/.test(name)) {
    if (/útvonal|raszter|gravírozás|kitöltés|műveleti terv|Raszterfeldolgozás/.test(name)) return { category: "Lézer – útvonal és raszter", module: "js/vector/toolpathGenerator.js, js/vector/rasterImage.js", description: "Lézeres vágási/gravírozási útvonalak, raszterfeldolgozás vagy műveleti sorrend ellenőrzése." };
    if (/projekt|dokumentum|réteg|előzmények|kijelölés|Bézier|objektummodell/.test(name)) return { category: "Lézer – dokumentum és szerkesztés", module: "js/vector/document.js, js/vector/layerManager.js, js/vector/projectIO.js", description: "A lézeres dokumentum, objektumok, rétegek, szerkesztési műveletek és mentés ellenőrzése." };
    return { category: "Lézer – paraméterek", module: "js/vector/operationModel.js", description: "A lézeres műveleti paraméterek és határértékek ellenőrzése." };
  }
  if (/^Litofán|^Dombormű|^Studio Core|^Generic Asset|^Studio adapter|^Three\.js adapter|^Import adapter|^Generator Registry|^Szerkesztési előzmények|^Hibás rácsméret/.test(name)) return { category: "3D generálás és Studio Core", module: "js/studioCore.js, js/generatorRegistry.js, js/genericAssetCore.js", description: "A generátorok, geometria, generikus objektumadatok és Studio-adapterek ellenőrzése." };
  return { category: "3D import, háló és javítás", module: "js/meshImport.js, js/exportDiagnostics.js, js/meshRepair.js", description: "STL/3MF beolvasás, sérült fájlok kezelése, hálódiagnosztika és biztonságos javítás ellenőrzése." };
}
const testGroups = [...new Set(tests.map(test => classifyTest(test.name).category))];
tests.forEach(test => Object.assign(test, classifyTest(test.name)));
let lastRunReport = null;
const filter = document.getElementById("testFilter");
const exportButton = document.getElementById("exportReport");
const reportNote = document.getElementById("reportNote");
if (filter) {
  for (const category of testGroups) {
    const option = document.createElement("option"); option.value = category; option.textContent = category; filter.append(option);
  }
  filter.addEventListener("change", () => {
    for (const item of results.children) item.hidden = filter.value !== "all" && item.dataset.category !== filter.value;
  });
}
if (exportButton) exportButton.addEventListener("click", () => {
  if (!lastRunReport) return;
  const blob = new Blob([JSON.stringify(lastRunReport, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = `stl-generators-test-report-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  anchor.click(); URL.revokeObjectURL(url);
});

async function run() {
  runButton.disabled = true; results.replaceChildren();
  if (filter) filter.disabled = true;
  if (exportButton) exportButton.disabled = true;
  let passed = 0, failed = 0;
  const startedAt = performance.now();
  const totalNode = document.getElementById("totalCount");
  const passedNode = document.getElementById("passedCount");
  const failedNode = document.getElementById("failedCount");
  const durationNode = document.getElementById("duration");
  const stateNode = document.getElementById("runState");
  if (totalNode) totalNode.textContent = String(tests.length);
  if (passedNode) passedNode.textContent = "0";
  if (failedNode) failedNode.textContent = "0";
  if (durationNode) durationNode.textContent = "Fut…";
  if (stateNode) stateNode.textContent = "Folyamatban";
  summary.textContent = "Tesztelés folyamatban…";
  const reportItems = [];
  const selectedTests = filter && filter.value !== "all" ? tests.filter(test => test.category === filter.value) : tests;
  if (totalNode) totalNode.textContent = String(selectedTests.length);
  for (const test of selectedTests) {
    const item = document.createElement("li"); item.className = "running"; item.dataset.category = test.category;
    const heading = document.createElement("strong"); heading.textContent = `FUT: ${test.name}`;
    const details = document.createElement("small"); details.className = "tc-test-meta"; details.textContent = `${test.category} · ${test.module}`;
    const description = document.createElement("p"); description.className = "tc-test-description"; description.textContent = test.description;
    const message = document.createElement("p"); message.className = "tc-test-message"; message.textContent = "Ellenőrzés folyamatban…";
    item.append(heading, details, description, message); results.append(item);
    await new Promise(resolve => requestAnimationFrame(resolve));
    let result = "success", errorMessage = "";
    try { await test.run(); passed++; item.className = "pass"; heading.textContent = `SIKERES – ${test.name}`; message.textContent = "Az ellenőrzés elvárt eredményt adott."; }
    catch (error) { failed++; result = "failure"; errorMessage = error?.stack || error?.message || String(error); item.className = "fail"; heading.textContent = `HIBA – ${test.name}`; message.textContent = `Hiba részletei: ${errorMessage}`; }
    reportItems.push({ name: test.name, category: test.category, module: test.module, description: test.description, status: result, error: errorMessage });
    if (passedNode) passedNode.textContent = String(passed);
    if (failedNode) failedNode.textContent = String(failed);
  }
  const elapsed = Math.round(performance.now() - startedAt);
  summary.textContent = `Befejezve: ${passed} sikeres, ${failed} sikertelen / ${selectedTests.length} teszt.`;
  lastRunReport = { product: "STL Generators", reportType: "browser-regression", createdAt: new Date().toISOString(), durationMs: elapsed, environment: { userAgent: navigator.userAgent, language: navigator.language, platform: navigator.platform || "unknown", viewport: { width: window.innerWidth, height: window.innerHeight, devicePixelRatio: window.devicePixelRatio || 1 }, screen: { width: screen.width, height: screen.height }, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }, totals: { total: selectedTests.length, passed, failed }, tests: reportItems };
  if (exportButton) exportButton.disabled = false;
  if (reportNote) reportNote.textContent = `A jelentés ${selectedTests.length} ellenőrzés eredményét tartalmazza.`;
  if (durationNode) durationNode.textContent = elapsed < 1000 ? `${elapsed} ms` : `${(elapsed / 1000).toFixed(2)} s`;
  if (stateNode) stateNode.textContent = failed ? "Hibával zárult" : "Sikeresen befejezve";
  if (filter) filter.disabled = false;
  runButton.disabled = false;
}

runButton.addEventListener("click", run);