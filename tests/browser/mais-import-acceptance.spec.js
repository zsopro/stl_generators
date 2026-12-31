import { test, expect } from "@playwright/test";
test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem("stlGeneratorsDevSession","active"));});

const asFile=(name,content)=>({name,mimeType:"application/octet-stream",buffer:Buffer.from(content)});
const FACES=[[1,3,4,2],[5,6,8,7],[1,2,6,5],[3,7,8,4],[1,5,7,3],[2,4,8,6]];
const cube=offset=>[0,1].flatMap(z=>[0,1].flatMap(y=>[0,1].map(x=>[offset+x*10,y*10,z*10])));
const obj="mtllib szinek.mtl\n"+["Alap","Fedel"].map((name,k)=>[`o ${name}`,...cube(k*15).map(p=>"v "+p.join(" ")),...(k?[]:["vt 0 0","vt 1 0","vt 1 1","vt 0 1"]),`usemtl ${k?"Mintas":"Piros"}`,...FACES.map(f=>"f "+f.map((i,j)=>`${i+k*8}/${j+1}`).join(" "))].join("\n")).join("\n");
const mtl="newmtl Piros\nKd 1 0 0\nnewmtl Mintas\nKd 1 1 1\nmap_Kd minta.png\n";
function glb(){
  const bin=Buffer.concat([Buffer.from(new Float32Array([0,0,0,1,0,0,0,1,0,0,0,1]).buffer),Buffer.from(new Uint16Array([0,2,1,0,1,3,0,3,2,1,2,3]).buffer)]);
  const json={asset:{version:"2.0"},scene:0,scenes:[{nodes:[0,1]}],nodes:[{name:"Alap",mesh:0},{name:"Eltolt",mesh:0,translation:[3,0,0]}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],buffers:[{byteLength:72}],bufferViews:[{buffer:0,byteLength:48},{buffer:0,byteOffset:48,byteLength:24}],accessors:[{bufferView:0,componentType:5126,count:4,type:"VEC3",min:[0,0,0],max:[1,1,1]},{bufferView:1,componentType:5123,count:12,type:"SCALAR"}]};
  let text=JSON.stringify(json);while(text.length%4)text+=" ";
  const u32=(...values)=>Buffer.from(new Uint32Array(values).buffer);
  return Buffer.concat([u32(0x46546c67,2,28+text.length+72,text.length,0x4e4f534a),Buffer.from(text),u32(72,0x004e4942),bin]);
}
const centerPixel=(page,index)=>page.locator(".mais-card canvas").nth(index).evaluate(canvas=>[...canvas.getContext("2d").getImageData(80,60,1,1).data]);
/** A kiemelés borostyánszínű képpontjainak száma a 3D nézet képernyőképén. */
async function highlightedPixels(page){
  const png=(await page.locator("#preview").screenshot()).toString("base64");
  return page.evaluate(async data=>{
    const bitmap=await createImageBitmap(await (await fetch("data:image/png;base64,"+data)).blob()),canvas=new OffscreenCanvas(bitmap.width,bitmap.height),context=canvas.getContext("2d");
    context.drawImage(bitmap,0,0);const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;let count=0;
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]>130&&pixels[i]-pixels[i+2]>70)count++;
    return count;
  },png);
}

test("OBJ with MTL and texture shows colors and highlights the selection in 3D",async({page})=>{
  await page.goto("/import.html");
  const png=Buffer.from(await page.evaluate(async()=>{const canvas=document.createElement("canvas");canvas.width=canvas.height=4;const c=canvas.getContext("2d");c.fillStyle="#00c800";c.fillRect(0,0,4,4);return canvas.toDataURL("image/png").split(",")[1];}),"base64");
  await page.setInputFiles("#modelFile",[asFile("ket.obj",obj),asFile("szinek.mtl",mtl),asFile("minta.png",png)]);
  await expect(page.locator(".mais-card strong")).toHaveText(["Alap","Fedel"]);
  await expect(page.locator(".mais-warnings")).toHaveCount(0);
  await expect.poll(async()=>(await centerPixel(page,0))[0]).toBeGreaterThan(200);
  await expect.poll(async()=>{const [r,g]=await centerPixel(page,1);return g-r;}).toBeGreaterThan(100);
  await expect(page.locator("#preview canvas")).toBeVisible();
  expect(await highlightedPixels(page)).toBe(0);
  await page.locator(".mais-checkbox").nth(1).check();
  await expect.poll(()=>highlightedPixels(page)).toBeGreaterThan(200);
  await page.locator(".mais-checkbox").nth(1).uncheck();
  await expect.poll(()=>highlightedPixels(page)).toBe(0);
});
test("GLB loads through the main-thread fallback and keeps its nodes",async({page})=>{
  await page.goto("/import.html");
  await page.setInputFiles("#modelFile",asFile("ket.glb",glb()));
  await expect(page.locator(".mais-card strong")).toHaveText(["Alap","Eltolt"]);
});
test("selected parts export to 3MF and import back",async({page})=>{
  await page.goto("/import.html");
  await page.setInputFiles("#modelFile",[asFile("ket.obj",obj),asFile("szinek.mtl",mtl)]);
  await page.locator(".mais-checkbox").nth(0).check();
  const download=page.waitForEvent("download");
  await page.getByRole("button",{name:"Kijelölés exportálása 3MF-be"}).click();
  await page.setInputFiles("#modelFile",await (await download).path().then(async path=>asFile("vissza.3mf",await (await import("node:fs/promises")).readFile(path))));
  await expect(page.locator(".mais-card strong")).toHaveText(["Alap"]);
  await expect(page.locator("#bounds")).toHaveText("10.00 × 10.00 × 10.00 mm");
});
