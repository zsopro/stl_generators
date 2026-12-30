# M08 – 2D/3D Geometry Integration

**Állapot 2026-12-27: M08 implementáció és automatizált böngészős elfogadási réteg elkészült; a fizikai slicer/nyomtatási próba külön kapu.**
**Függőség: M07 Vector Engine automatizált core lezárása; a manuális SVG/lézer elfogadás külön kapu.**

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
| M08.1 integrációs audit | Kész – Vector Document v9, Parametric Scene v1 és Manifold WASM szerződés dokumentálva |
| M08.2 Profile Adapter | Kész – compoundPath, több külső régió, furat és mm-transzformáció |
| M08.3 lyukmegőrző extrudálás | Kész – valós Manifold WASM és független zárt mesh/térfogat-ellenőrzés |
| M08.4 3D Boolean | Kész – Manifold union/subtract/intersect; valós WASM átfedési térfogat-regresszióval |
| M08.5 Parametric Scene adapter | Kész – provenance, kapcsolt profil, forrásmódosítás-figyelés és 3D mesh újragenerálás |
| M08.6 Vector Editor → 3D UI | Kész – verziózott handoff és Parametric 3D Studio extrude/revolve/sweep/loft belépők |
| M08.7 STL/3MF és slicer elfogadás | Kód/CI kész – STL/3MF export és readback; fizikai slicer/nyomtatás még kézi elfogadási kapu |

## 4. Korlátok és döntések

- Nem készül új triangulátor vagy második Boolean motor. A Manifold CrossSection.evenOdd és a meglévő Manifold kernel az irányadó.
- A profil első verziója compoundPath objektumokra korlátozott. Nyitott polyline, szöveg és raszter nem adható át zárt testként.
- Az egyszeri profilátadás mesh snapshotot hoz létre; az élő forráskapcsolatot a meglévő M11 `ProfileMeshBinding` + `ProfileMeshRegenerator` páros biztosítja. Ez két külön felelősség, nem duplikált geometriai motor.
- A kernel injektálható teszteléshez; a valódi WASM böngészős útvonalat külön ellenőrizni kell.
- A lézeres editor fő szerkesztési útvonalai Engine/CommandBus tranzakciókat használnak; a maradék közvetlen dokumentum-hozzáférések nem támogatott publikus szerkesztési API-k.
- Az M08 core automatizált elfogadása a `test:parametric` csomagban és a valós Manifold WASM-et használó M14 Chromium tesztekben történik. A célzott M08 workflow külön CI kaput biztosít.

## 5. Lezárás és külön elfogadási kapuk

- M08 core: célzott `test:parametric` regresszió és sikeres M08 CI.
- Valós Manifold WASM: M14 Playwright Chromium teszt, mock nélkül.
- Forráskapcsolat: VectorEngine revízió, dirty állapot, mesh-regenerálás és stale eredmény elutasítás ellenőrzése.
- A Vector Editor → Parametric 3D Studio átadás, a kapcsolt profil frissítése és a mesh újragenerálása automatizált szoftveres elfogadási feladat.
- Slicerben történő megnyitás, orientáció, támasz, rétegbeállítás és tényleges nyomtatás felhasználói/hardveres elfogadási feladat.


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


## 8. M08 lezárási ellenőrzés – 2026-12-27
- A Vector Document v9 compoundPath profiljai verziózott adapterrel kerülnek a Parametric Scene v1-be; a forrásdokumentum nem olvad össze a 3D jelenettel.
- A Manifold kernel extrudálást, forgatást és 3D Boolean union/subtract/intersect műveleteket végez. Az eredmény mesh zártságát és térfogatát független geometriai validátor ellenőrzi.
- Több külső kontúr és azokhoz rendelt belső furatok megőrzését a M11 valós WASM böngészős teszt ellenőrzi.
- A M08 Boolean elfogadási teszt két 10×10×10 mm-es átfedő dobozon ellenőrzi a 1500 mm³ union, 500 mm³ subtract és 500 mm³ intersect eredményt.
- A Vector Editor → Parametric 3D Studio handoff, a kapcsolt forrásprofil-szerkesztés és a mesh újragenerálás UI-ja elkészült.
- A M09 panelen keresztül STL/3MF export érhető el; a readback-validáció a fájlstruktúrát és a háló topológiáját ellenőrzi.
- A kód és automatizált elfogadás kész; a konkrét nyomtató, anyag és slicer valós próbagyártása felhasználói/hardveres elfogadási feladat, nem állítjuk CI-vel elvégzettnek.


## 9. Aktuális audit és CI – 2026-12-28

- A branch auditált kiinduló HEAD-je: `fe18a18f1b10ada1a42bc7a907ec76aabe84e9d5`.
- A `js/parametric3d/vectorGeometryIntegration.js`, `manifoldKernel.js`, `sceneDocument.js`, `assetAdapter.js`, `profileMeshBinding.js` és `profileMeshRegenerator.js` meglévő implementációit újrahasználjuk; új geometriai/Boolean motort nem vezetünk be.
- Az egyszeri profilátadás mesh snapshotot hoz létre; az élő forráskapcsolatot a meglévő M11 `ProfileMeshBinding` + `ProfileMeshRegenerator` páros biztosítja. Ez két külön felelősség, nem duplikált geometriai motor.
- A `npm run test:parametric` tartalmazza az M08 integrációs, Manifold/Boolean, profilregenerálási, Sketch és Sweep/Loft regressziókat.
- Új célzott workflow: `.github/workflows/m08-geometry-integration.yml`; a workflow első futásának eredményét a GitHub Actions külön igazolja.
- A jelenlegi HEAD M07 és M09 célzott workflow-ja sikeres. Az M14 Chromium browser acceptance az audit idején még futott.
- A slicer- és fizikai nyomtatási próba nem CI-állítás: felhasználói elfogadási kapu marad.

## 10. Szoftveres lezárási feltételek és külön elfogadási kapuk

- M08 core: célzott `test:parametric` regresszió és sikeres M08 CI.
- Valós Manifold WASM: M14 Playwright Chromium teszt, mock nélkül.
- Forráskapcsolat: VectorEngine revízió, dirty állapot, mesh-regenerálás és stale eredmény elutasítás ellenőrzése.
- A Vector Editor → Parametric 3D Studio átadás, a kapcsolt profil frissítése és a mesh újragenerálása automatizált szoftveres elfogadási feladat.
- Slicerben történő megnyitás, orientáció, támasz, rétegbeállítás és tényleges nyomtatás felhasználói/hardveres elfogadási feladat.

## 11. SVG/3MF pontossági regresszió – 2026-12-30
- Az SVG-ből származó compound profiloknál a Manifold CrossSection egyszerűsítési toleranciája jelenleg 1e-2 mm (10 µm). Ez az 5 tizedes mm-es 3MF topológiai összeolvasztási kvantum 1000-szerese, ugyanakkor a tipikus nyomtatási és lézervágási felbontás alatt marad. A tolerancia csak a profil egyszerűsítésére vonatkozik; a kis részletek elvesztését célzott regressziós esetekkel kell figyelni.
- A 2026-12-29-i M14 futásban az extrudált SVG háló 20 degenerált háromszöget tartalmazott a Manifold `removeDegenerates()` hívása után is. A második SVG-import teszt ennek következtében nem hozott létre objektumokat.
- A javítás a `js/parametric3d/manifoldKernel.js` kimeneti útvonalán először `asOriginal()` hívással normalizálja a származtatott Manifold face/provenance állapotát, majd `removeDegenerates()` művelettel újra tisztítja a hálót. A maradék degenerált háromszögszámot a `numDegenerateTris()` külön ellenőrzi.
- A `validateClosedTriangleMesh` szigorú ellenőrzése változatlan: a hibás hálót nem fogadjuk el és nem rejtjük el a validáció lazításával.
- Az M14 Chromium teszt F SVG vector extrusion creates closed multi-material meshes and preserves compound holes a valós WASM útvonalon ellenőrzi a javítást; az elfogadáshoz a teljes M14 workflow zöld futása szükséges. A slicer- és fizikai gyártási próba ettől külön felhasználói elfogadási kapu.
