import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";


function crc32(bytes) {
  let crc=0xffffffff;
  for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc&1)?(crc>>>1)^0xedb88320:crc>>>1;}
  return (crc^0xffffffff)>>>0;
}
function storedZip(entries) {
  const encoder=new TextEncoder(),locals=[],centrals=[];let offset=0;
  for(const [name,value] of Object.entries(entries)){
    const nameBytes=encoder.encode(name),data=encoder.encode(value),crc=crc32(data);
    const local=new Uint8Array(30+nameBytes.length+data.length),lv=new DataView(local.buffer);
    lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(8,0,true);lv.setUint32(14,crc,true);
    lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,nameBytes.length,true);
    local.set(nameBytes,30);local.set(data,30+nameBytes.length);locals.push(local);
    const central=new Uint8Array(46+nameBytes.length),cv=new DataView(central.buffer);
    cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint32(16,crc,true);
    cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,nameBytes.length,true);cv.setUint32(42,offset,true);
    central.set(nameBytes,46);centrals.push(central);offset+=local.length;
  }
  const centralSize=centrals.reduce((sum,item)=>sum+item.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);
  ev.setUint32(0,0x06054b50,true);ev.setUint16(8,centrals.length,true);ev.setUint16(10,centrals.length,true);
  ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);
  return Buffer.concat([...locals,...centrals,end].map(item=>Buffer.from(item)));
}
function mixedMaterial3mf() {
  const rels='<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  const model='<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1"><base name="Blue" displaycolor="#0000FF"/></basematerials><object id="2" type="model" pid="1" pindex="0"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="0"/><vertex x="0" y="0" z="10"/></vertices><triangles><triangle v1="0" v2="1" v3="2" pid="1" p1="0"/><triangle v1="0" v2="3" v3="1"/></triangles></mesh></object></resources><build><item objectid="2"/></build></model>';
  return storedZip({"_rels/.rels":rels,"3D/3dmodel.model":model});
}

function tetrahedronStl() {
  const triangles = [
    [[0,0,0],[10,0,0],[0,10,0]],
    [[0,0,0],[0,0,10],[10,0,0]],
    [[0,0,0],[0,10,0],[0,0,10]],
    [[10,0,0],[0,0,10],[0,10,0]]
  ];
  const buffer = new ArrayBuffer(84 + triangles.length * 50);
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  new TextEncoder().encode("Model splitting browser fixture").forEach((v,i)=>bytes[i]=v);
  view.setUint32(80, triangles.length, true);
  let offset = 84;
  for (const tri of triangles) {
    for (const value of [0,0,0,...tri.flat()]) { view.setFloat32(offset,value,true); offset+=4; }
    view.setUint16(offset,0,true); offset+=2;
  }
  return buffer;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("stlGeneratorsDevSession", "active"));
});

test("model splitting workspace imports a mesh and produces editable color regions", async ({ page }) => {
  await page.goto("/model-splitting-studio.html?mode=color");
  await expect(page.getByRole("heading",{name:"Modellbontó és összeállító"})).toBeVisible();
  await expect(page.locator(".ms-import-icon")).toBeVisible();
  await expect(page.locator('[data-mode="color"]')).toHaveClass(/active/);
  const workerStarted=page.waitForEvent("worker");
  await page.locator("#modelFile").setInputFiles({
    name:"tetrahedron.stl",mimeType:"model/stl",buffer:Buffer.from(tetrahedronStl())
  });
  await workerStarted;
  await expect(page.locator("#status")).toContainText("Import sikeres",{timeout:30000});
  await expect(page.locator("#suggest")).toBeEnabled();
  await page.locator("#suggest").click();
  await expect(page.locator("#regions .ms-region").first()).toBeVisible();
  await expect(page.locator("#exportAllStl")).toBeEnabled();
  await page.locator("#regions .ms-region button").first().click();
  await expect(page.locator("#makeRegion")).toBeEnabled();
});

test("one workspace exposes geometry and color modes without duplicate menu entries", async ({ page }) => {
  await page.goto("/model-splitting-studio.html?mode=geometry");
  await expect(page.locator('[data-mode="geometry"]')).toHaveClass(/active/);
  await page.locator('[data-mode="color"]').click();
  await expect(page.locator('[data-mode="color"]')).toHaveClass(/active/);
  await expect(page.locator("#status")).toContainText("színalapú");
  await expect(page.locator("[data-mode]")).toHaveCount(2);
  await expect(page.locator("header .platform-brand")).toBeVisible();
  await page.setViewportSize({width:360,height:800});
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});

test("3MF import accepts mixed explicit and default face materials", async ({ page }) => {
  await page.goto("/model-splitting-studio.html");
  await page.locator("#modelFile").setInputFiles({
    name:"mixed-materials.3mf",mimeType:"model/3mf",buffer:mixedMaterial3mf()
  });
  await expect(page.locator("#status")).toContainText("Import sikeres",{timeout:30000});
  await expect(page.locator("#modelInfo")).toContainText("mixed-materials.3mf");
  await expect(page.locator("#status")).toContainText("Import sikeres");
  await expect(page.locator("#status")).toContainText("1 használt anyag/szín");
  await expect(page.locator("#viewer canvas")).toBeAttached();
});

function twoColorCube3mf() {
  const rels='<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';
  const ring=[[0,0],[10,0],[10,10],[0,10]],v=[0,5,10].flatMap(z=>ring.map(([x,y])=>[x,y,z]));
  const t=[[0,2,1,0],[0,3,2,0],[8,9,10,1],[8,10,11,1]];
  for(const [base,color] of [[0,0],[4,1]])for(let i=0;i<4;i++){const n=(i+1)%4;t.push([base+i,base+n,base+4+n,color],[base+i,base+4+n,base+4+i,color]);}
  const model='<?xml version="1.0"?><model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1"><base name="Red" displaycolor="#FF0000"/><base name="Blue" displaycolor="#0000FF"/></basematerials><object id="2" type="model" pid="1" pindex="0"><mesh><vertices>'+v.map(([x,y,z])=>`<vertex x="${x}" y="${y}" z="${z}"/>`).join("")+'</vertices><triangles>'+t.map(([a,b,c,m])=>`<triangle v1="${a}" v2="${b}" v3="${c}" pid="1" p1="${m}"/>`).join("")+'</triangles></mesh></object></resources><build><item objectid="2"/></build></model>';
  return storedZip({"_rels/.rels":rels,"3D/3dmodel.model":model});
}

test("connected two-color shell exports as closed color solids", async ({ page }) => {
  await page.goto("/model-splitting-studio.html?mode=color");
  await page.locator("#modelFile").setInputFiles({name:"two-color.3mf",mimeType:"model/3mf",buffer:twoColorCube3mf()});
  await expect(page.locator("#status")).toContainText("Import sikeres",{timeout:30000});
  await page.locator("#suggest").click();
  await expect(page.locator("#regions .ms-region")).toHaveCount(2);
  const downloads=[];page.on("download",item=>downloads.push(item.suggestedFilename()));
  await page.locator("#exportAllStl").click();
  await expect(page.locator("#status")).toContainText("átmenő belső felülettel");
  await expect.poll(()=>downloads.length).toBe(2);
  await page.locator("#partitionStrategy").selectOption("inlay");
  await page.locator("#explode").fill("50");
  await expect(page.locator("#status")).toContainText("2 zárt alkatrész");
  await expect(page.locator("#status")).toContainText("mélységű betétként");
});

test("assembled multi-color 3MF is validated on read-back and keeps the parts in one build item", async ({ page }) => {
  await page.goto("/model-splitting-studio.html?mode=color");
  await page.locator("#modelFile").setInputFiles({name:"two-color.3mf",mimeType:"model/3mf",buffer:twoColorCube3mf()});
  await expect(page.locator("#status")).toContainText("Import sikeres",{timeout:30000});
  await page.locator("#suggest").click();
  await expect(page.locator("#regions .ms-region")).toHaveCount(2);
  const download=page.waitForEvent("download");
  await page.locator("#exportAssembly3mf").click();
  const file=await download;
  expect(file.suggestedFilename()).toBe("two-color_osszeillesztett.3mf");
  await expect(page.locator("#status")).toContainText("visszaolvasott csomag ellenőrizve");
  await expect(page.locator("#status")).toContainText("2 komponens");
  const raw=(await fs.readFile(await file.path())).toString("latin1");
  expect(raw).toContain("<component objectid=");
  expect((raw.match(/<item objectid=/g)||[]).length).toBe(1);
});
