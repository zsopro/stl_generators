# M08 – 2D/3D Geometry Integration

**Állapot: első implementációs réteg és adaptertesztek elkészültek; teljes M08 még NINCS lezárva.**
**Függőség: M07 Vector Engine lezárása és elfogadása.**

## 1. Cél és adatmodell

A Vector Document v9 compoundPath geometriáját a meglévő Parametric Scene v1 mesh-objektumává alakítjuk. A 2D és 3D dokumentum külön marad; a két oldal között verziózott adapter dolgozik. A 2D geometriát a Vector Engine, a 3D Boolean és extrudálást a meglévő Manifold WASM kernel kezeli.

- 2D profil: XY sík, mm.
- 3D jelenet: XYZ koordináták, Z felfelé.
- Lyukak: compoundPath ring role/parent kapcsolatból even-odd CrossSection.
- 3D mesh: a Parametric Scene meglévő mesh objektumtípusa.
- Validálás: meglévő `validateCompoundPath`, Manifold státusz/térfogat-ellenőrzés, `validateClosedTriangleMesh`, Generic Asset és Parametric Scene validátor.

## 2. Elkészült kód

- `js/parametric3d/vectorGeometryIntegration.js`
  - `createVectorProfile`: Vector Document v9 vagy VectorEngine bemenet, compoundPath kiválasztás, topológiai ellenőrzés, mm-es transzformáció, ring/provenance megőrzés.
  - `extrudeVectorProfileToScene`: profil extrudálása és mesh hozzáadása Parametric Scene v1-hez.
  - `addParametricBooleanResult`: két jelenetobjektum Boolean eredményének új, származtatott mesh-objektumként történő hozzáadása; a forrásjelenetet nem módosítja.
- `js/parametric3d/manifoldKernel.js`
  - `extrudeProfile`: a meglévő WASM kernel CrossSection.evenOdd/extrude API-ját használja.
  - A WASM CrossSection és Manifold objektumok explicit felszabadítása.
  - A kimeneti mesh független zárt-háló és térfogat-ellenőrzése.
- `tests/m08-vector-geometry-integration.test.js`
  - lyuk és provenance megőrzése;
  - önmetsző profil elutasítása;
  - extrudálás és WASM objektum-életciklus;
  - Parametric Scene / Generic Asset adapter;
  - Boolean eredmény és forrásjelenet változatlansága.

## 3. M08 feladatállapot

| Szakasz | Állapot |
|---|---|
| M08.1 integrációs audit | Részleges – adatmodellek és meglévő kernel feltérképezve |
| M08.2 Profile Adapter | Első implementáció kész; több-szigetes/összetett fixture bővítendő |
| M08.3 lyukmegőrző extrudálás | Adapter és kernel implementálva; valós WASM böngészős teszt hátra |
| M08.4 3D Boolean | meglévő Manifold kernelre kötve; érintkező/koplanáris valós kernelteszt hátra |
| M08.5 Parametric Scene adapter | implementálva; paraméterből újragenerálás és szerkesztői provenance UI hátra |
| M08.6 Vector Editor → 3D UI | hátra |
| M08.7 STL/3MF és slicer elfogadás | adapterútvonal rendelkezésre áll, független export- és slicer-elfogadás hátra |

## 4. Korlátok és döntések

- Nem készül új triangulátor vagy második Boolean motor. A Manifold CrossSection.evenOdd és a meglévő Manifold kernel az irányadó.
- A profil első verziója compoundPath objektumokra korlátozott. Nyitott polyline, szöveg és raszter nem adható át zárt testként.
- Az eredmény mesh snapshot a Parametric Scene-ben; a provenance metadata megőrzi a forrásazonosítókat és a vastagságot. A teljes paraméteres újragenerálás későbbi M08 feladat.
- A kernel injektálható teszteléshez; a valódi WASM böngészős útvonalat külön ellenőrizni kell.
- A lézeres editor dokumentum-életciklusa már a VectorEngine façade-on keresztül fut; a pointeres transzformációk a VectorEngine interaction adaptert használják. A node-, layer-, csoport- és műveletmódosítások teljes tranzakciós átállítása, valamint a böngészős elfogadás még hátravan.
- M07 teljes lezárása továbbra is kiadási előfeltétel; az M08 kód jelenleg integrációs fejlesztési ágon van, nem jelent M07 lezárást.

## 5. Következő lépések

1. M07 Engine API és editor tranzakciók teljes integrációja.
2. Valódi Manifold WASM CrossSection extrude és Boolean browser tesztek.
3. Több külső sziget, több lyuk, beágyazott kontúrok és degenerált esetek.
4. Vector Editorből 3D előnézet átadás és visszajelzési UI.
5. STL/3MF export és független mesh/slicer validáció.


## 6. Valós WASM böngészős smoke teszt – 2026-12-19

- `tests/browser/manifold-wasm-smoke.html` és `.js` közvetlenül a rögzített `manifold-3d@3.5.5` böngészős WASM buildet tölti be import mapen keresztül.
- A projekt tényleges `createManifoldKernel()` adapterét használja, mock nélkül.
- Ellenőrzi a lyukas profil extrudálását (10×10 mm külső kontúr, 4×4 mm belső lyuk, 2 mm magas test; várt térfogat 168 mm³), Z-eltolást, csavarást/felső skálázást és a nulla vastagság elutasítását.
- Futtatás: repository rootból HTTP szerver, majd `/tests/browser/manifold-wasm-smoke.html`. Ez browser acceptance harness; CI-ben még nem automatikusan futtatott teszt, és nem helyettesíti a teljes Studio E2E-t vagy a slicer/nyomtatási elfogadást.


## 7. Valós Manifold WASM CI elfogadás – 2026-12-21

- A korábbi különálló manifold-wasm-smoke.html teszt bekerült a Playwright M14 böngészős csomagba.
- A CI valós böngészőben tölti be a rögzített manifold-3d@3.5.5 WASM modult és a projekt tényleges createManifoldKernel() adapterét; mock nincs.
- Ellenőrzés: 10×10 mm külső kontúr, 4×4 mm belső lyuk, 2 mm extrudálás, 168 mm³ elvárt térfogat 0.02 mm³ toleranciával; háromszögindexek, Z-offset, twist/scale és nulla vastagság elutasítása.
- A teszt a legközelebbi M14 workflow futásban kap elfogadási státuszt; csak sikeres workflow után tekinthető CI-vel igazoltnak. Ez nem helyettesíti a felhasználói 3D Studio, slicer és fizikai nyomtatási próbát.
