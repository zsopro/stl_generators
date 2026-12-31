import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync, crc32 } from "node:zlib";
import { importAny3DModel, detectMeshImportFormatFromFile } from "../js/meshImportAdapters.js";
import { createAssetFromImportedMesh } from "../js/genericAssetAdapters.js";
import { exportVerifiedAsset } from "../js/exportReadback.js";
import { convertFilesBatch } from "../js/conversion/batchConversion.js";
import { packageFilesAsZip } from "../js/zipPackager.js";
import { parseXmlTree } from "../js/xmlScanner.js";
import { inspectAssembly } from "../model_assembly_inspector_selector/core/assemblyInspector.js";

const file = (content, name = "part.amf") => new File([content], name);
const vertex = (x, y, z, extra = "") => `<vertex><coordinates><x>${x}</x><y>${y}</y><z>${z}</z></coordinates>${extra}</vertex>`;
const tri = (a, b, c, extra = "") => `<triangle>${extra}<v1>${a}</v1><v2>${b}</v2><v3>${c}</v3></triangle>`;
const rgb = (r, g, b) => `<color><r>${r}</r><g>${g}</g><b>${b}</b></color>`;
const points = vertex(0,0,0) + vertex(1,0,0) + vertex(0,1,0) + vertex(0,0,1);
const faces = tri(0,2,1) + tri(0,1,3) + tri(1,2,3) + tri(0,3,2);
const object = (id, { verts = points, volumes = `<volume>${faces}</volume>`, extra = "" } = {}) =>
  `<object id="${id}">${extra}<mesh><vertices>${verts}</vertices>${volumes}</mesh></object>`;
const amf = (body, attrs = 'unit="millimeter"') => `<?xml version="1.0" encoding="UTF-8"?>\n<!-- a > b -->\n<amf ${attrs} version="1.1">${body}</amf>`;
const load = async (body, attrs, options) => (await importAny3DModel(file(amf(body, attrs)), options)).mesh;
const near = (actual, expected) => { assert.equal(actual.length, expected.length); actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 1e-5, `${[...actual]} != ${expected}`)); };

test("AMF units are converted to millimeters", async () => {
  for (const [unit, size] of [["inch", 25.4], ["feet", 304.8], ["meter", 1000], ["micron", .001], ["millimeter", 1]]) {
    const mesh = await load(object(1), `unit="${unit}"`);
    assert.equal(mesh.unit, "millimeter"); near(mesh.bounds.size, [size, size, size]);
  }
  near((await load(object(1), "")).bounds.size, [1, 1, 1]);
  await assert.rejects(() => load(object(1), 'unit="parsec"'), /mértékegység/);
});

test("AMF color precedence is triangle, vertex, volume, object, material", async () => {
  const verts = [0,1,2].map((_, i) => vertex(i === 1 ? 1 : 0, i === 2 ? 1 : 0, 0, rgb(0, 1, 0))).join("") + vertex(0,0,1);
  const mesh = await load(`<material id="7"><metadata type="name">Red &amp; hard</metadata>${rgb(1,0,0)}</material>` +
    object(1, { verts, volumes: `<volume materialid="7">${tri(0,2,1, rgb(0,0,1))}${tri(0,2,1)}${tri(0,1,3)}</volume><volume materialid="7">${rgb(1,1,0)}${tri(1,2,3)}</volume>` }) +
    object(2, { extra: rgb(0,1,1), volumes: `<volume>${faces}</volume>` }));
  const colors = Array.from(mesh.triangleMaterials, i => mesh.materials[i].color);
  assert.deepEqual(colors.slice(0, 5), ["#0000FF", "#00FF00", "#FF0000", "#FFFF00", "#00FFFF"]);
  assert.equal(mesh.materials[mesh.triangleMaterials[2]].name, "Red & hard");
});

test("AMF constellations nest, rotate in degrees and place each referenced object once per instance", async () => {
  const mesh = await load(object(1) +
    `<constellation id="2"><instance objectid="1"><deltax>10</deltax><rz>90</rz></instance><instance objectid="1"/></constellation>` +
    `<constellation id="3"><instance objectid="2"><deltaz>5</deltaz></instance></constellation>`, 'unit="inch"');
  assert.equal(mesh.triangleCount, 8);
  // (1,0,0) hüvelyk: 90° a Z körül -> (0,1,0), majd eltolás (10,0,5).
  const first = mesh.assemblyParts.find(part => part.kind === "mesh"), index = [...first.geometry.positions].findIndex((v, i) => i % 3 === 0 && v > 20) / 3;
  near([...mesh.positions.slice(index * 3, index * 3 + 3)], [254, 25.4, 127]);
  assert.deepEqual(mesh.assemblyParts.map(part => part.kind), ["group", "group", "mesh", "mesh"]);
  near(first.transform.worldMatrix.slice(12, 15), [254, 0, 127]);
});

test("PrusaSlicer dialect uses radians, scale and mirror, and keeps outward winding", async () => {
  const mesh = await load(`<metadata type="slic3rpe_amf_version">2</metadata>` + object(1) +
    `<constellation id="2"><instance objectid="1"><rz>${Math.PI / 2}</rz><scalex>3</scalex><mirrory>-1</mirrory></instance></constellation>`);
  near(mesh.bounds.min, [0, 0, 0]); near(mesh.bounds.max, [1, 3, 1]);
  const p = mesh.positions, at = i => p.slice(i * 3, i * 3 + 3); let volume = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) { const [a, b, c] = [0,1,2].map(k => at(mesh.indices[i + k]));
    volume += (a[0]*(b[1]*c[2]-b[2]*c[1]) + a[1]*(b[2]*c[0]-b[0]*c[2]) + a[2]*(b[0]*c[1]-b[1]*c[0])) / 6; }
  assert.ok(Math.abs(volume - .5) < 1e-5, "volume " + volume);
});

test("slicer helper volumes are skipped with a warning", async () => {
  const mesh = await load(object(1, { volumes: `<volume>${faces}</volume><volume><metadata type="slic3r.volume_type">SupportEnforcer</metadata>${faces}</volume><volume type="support">${faces}</volume>` }));
  assert.equal(mesh.triangleCount, 4); assert.equal(mesh.partial, false); assert.match(mesh.importWarnings.join(), /2 szeletelő-segédtérfogat/);
});

test("compressed AMF is recognized by content for stored and deflated ZIP", async () => {
  const xml = amf(object(1)), stored = await packageFilesAsZip([{ filename: "part.amf", content: xml }]);
  const zipped = file(stored.blob, "wrong.stl");
  assert.equal(await detectMeshImportFormatFromFile(zipped), "amf");
  assert.equal((await importAny3DModel(zipped)).mesh.triangleCount, 4);
  const data = deflateRawSync(Buffer.from(xml)), name = Buffer.from("part.amf"), size = Buffer.byteLength(xml), crc = crc32(xml);
  const fields = b => { b.writeUInt16LE(8, 0); b.writeUInt32LE(crc, 6); b.writeUInt32LE(data.length, 10); b.writeUInt32LE(size, 14); b.writeUInt16LE(name.length, 18); return b; };
  const local = Buffer.concat([Buffer.from([0x50,0x4b,3,4,20,0,0,0]), fields(Buffer.alloc(22)), name, data]);
  const central = Buffer.concat([Buffer.from([0x50,0x4b,1,2,20,0,20,0,0,0]), fields(Buffer.alloc(36)), name]);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(central.length, 12); end.writeUInt32LE(local.length, 16);
  assert.equal((await importAny3DModel(file(Buffer.concat([local, central, end])))).mesh.triangleCount, 4);
});

test("strict AMF import rejects damaged input; tolerant import recovers complete triangles", async () => {
  const bad = object(1, { volumes: `<volume>${faces}${tri(0,1,99)}</volume>` });
  await assert.rejects(() => load(bad), /háromszögindex/);
  const recovered = await load(bad, undefined, { tolerant: true });
  assert.equal(recovered.triangleCount, 4); assert.equal(recovered.partial, true);
  const text = amf(object(1)), cut = file(text.slice(0, text.lastIndexOf("<triangle>") + 14));
  await assert.rejects(() => importAny3DModel(cut), /Hibás XML/);
  const partial = (await importAny3DModel(cut, { tolerant: true })).mesh;
  assert.equal(partial.triangleCount, 3); assert.equal(partial.partial, true);
  await assert.rejects(() => load(object(1, { verts: vertex("", 0, 0) + points })), /csúcskoordináta/);
  await assert.rejects(() => load(object(1) + object(1)), /ismétlődő azonosító/);
});

test("cyclic and dangling constellations and excessive sizes are rejected", async () => {
  const cycle = `<constellation id="2"><instance objectid="3"/></constellation><constellation id="3"><instance objectid="2"/></constellation>`;
  await assert.rejects(() => load(object(1) .replace('id="1"', 'id="9"') + cycle.replace('objectid="3"', 'objectid="9"/><instance objectid="3"')), /körkörös|háromszöghálót/);
  await assert.rejects(() => load(cycle), /körkörös/);
  await assert.rejects(() => load(object(1) + `<constellation id="2"><instance objectid="5"/></constellation>`), /ismeretlen objektum/);
  await assert.rejects(() => load(object(1), undefined, { limits: { maxTriangles: 3 } }), /korlát/);
});

test("AMF survives import -> export -> readback in every directly available format", async () => {
  const mesh = await load(`<material id="1">${rgb(1,0,0)}</material><material id="2">${rgb(0,0,1)}</material>` +
    object(1, { volumes: `<volume materialid="1">${faces}</volume><volume materialid="2">${faces}</volume>` }) +
    `<constellation id="4"><instance objectid="1"><deltax>4</deltax><rx>30</rx></instance></constellation>`, 'unit="inch"');
  const asset = createAssetFromImportedMesh(mesh);
  for (const format of ["stl", "3mf", "obj", "ply"]) assert.equal((await exportVerifiedAsset(asset, format)).readback.status, "pass", format);
  const batch = await convertFilesBatch([file(amf(object(1)))], "3mf");
  assert.equal(batch.successful, 1); assert.equal(batch.results[0].readback.status, "pass");
});

test("assembly inspector keeps AMF parts and transforms", async () => {
  const { assembly, adapterStatus } = await inspectAssembly(file(amf(object(1) + object(2))));
  assert.equal(adapterStatus, "native-scene-assembly"); assert.equal(assembly.components.length, 2);
});

test("XML scanner handles quoted brackets, CDATA and entities but rejects broken nesting", () => {
  const tree = parseXmlTree(`<a x="1 > 0"><!-- <b> --><b:c>&lt;&#65;<![CDATA[<raw>]]></b:c></a>`);
  assert.equal(tree.documentElement.getAttribute("x"), "1 > 0");
  assert.equal(tree.getElementsByTagName("c")[0].textContent, "<A<raw>");
  assert.throws(() => parseXmlTree("<a><b></a></b>"), /záróelem/);
  assert.throws(() => parseXmlTree("<a>"), /hiányzó/);
});
