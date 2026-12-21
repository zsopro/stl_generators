# M14 – Böngészős és gyártási elfogadási tesztek

## Automatizált ellenőrzés
- `npm test`: teljes Node regressziós csomag, beleértve M11–M13 motorokat.
- `npm run validate:exports`: független exportált fájlvalidáció.
- `npm run test:browser`: Chromium Playwright teszt.
- A böngészős core acceptance valós `manifold-3d@3.5.5` WASM modult tölt be, és végigjárja a VectorEngine → profil → Manifold mesh → élő forráskapcsolat → Sketch → Sweep/Loft → Generic Asset folyamatot.
- A Parametric 3D Studio E2E teszt a tényleges oldalon ellenőrzi a WebGL viewportot, primitív létrehozását, duplikálását, undo/redo működését, törlését, kényszerezett Sketch létrehozását, Sweep/Loft műveleteket és STL export letöltését.
- Az M09 E2E tesztek a Lézer Studio `Gyártás · M09` gyorselérését, a több gép-/anyagprofil kezelését, preflightot, toolpath JSON és SVG exportot, valamint a Parametrikus 3D Studio profilmentését, preflightját és STL/3MF exportját ellenőrzik.

## Gyártási kapu
A Node regresszió külön futtatja a manufacturing pipeline teszteket és az exportált STL/3MF/OBJ/PLY/GLTF/GLB fixture validációt. A mesh zártságát, élmanifold állapotát és pozitív térfogatát a geometriai validátor ellenőrzi. A GLTF/GLB fixture validáció nem jelenti azt, hogy ezekhez a formátumokhoz már aktív, felhasználói exportadapter tartozik; a jelenlegi 3D Studio export UI ténylegesen támogatott formátumai közé az STL, 3MF, OBJ és PLY tartozik.

## Kézi elfogadási lista
1. Nyisd meg a Parametric 3D Studio oldalt támogatott asztali Chrome/Edge böngészőben.
2. Hozz létre egy téglatestet, módosítsd a méretét, duplikáld, majd próbáld ki az undo/redo műveleteket.
3. Nyiss meg egy Vector Editor projektet, jelölj ki zárt profilt, add át a Parametric 3D Studiónak, és extrudáld.
4. Módosítsd a 2D forrásprofilt, ellenőrizd az elavult mesh állapotot, majd generáld újra.
5. Készíts Sketch vázlatot, adj hozzá vízszintes, függőleges, távolság- és rögzített kényszereket; ellenőrizz egy ellentmondó kényszert is.
6. Készíts két vagy több loft állomást, majd külön sweep műveletet egy 3D útvonal mentén.
7. Exportálj STL és 3MF formátumban; nyisd meg a fájlokat a célalkalmazásban (pl. Bambu Studio), ellenőrizd a méreteket, a lyukakat és a rétegezést.
8. Próbálj hibás/önmetsző/nyitott profilt átadni; a rendszernek érthető hibával kell megállnia, nem szabad hibás fájlt exportálnia.
9. Ismételd meg a munkafolyamatot mobil nézetben; ellenőrizd a panelkezelést és a viewport használhatóságát.

## Elfogadási határ
A CI zöld eredménye igazolja az automatizált tesztkörnyezetet. A célgépen végzett Bambu Studio/slicer próba, valós nyomtatás, böngésző-GPU kompatibilitás és a fenti teljes kézi felhasználói teszt csak a felhasználó által elvégzett próbával igazolható; ezek nem állíthatók automatikusan sikeresnek.


## Legutóbbi automatizált eredmény (2026-12-20)

- M14 Chromium Playwright: 8/8 teszt sikeres.
- M09 lézeres böngészős elfogadás: panel gyorselérés, két gépprofil, profilmentés, preflight, toolpath JSON és SVG letöltés sikeres.
- M09 3D böngészős elfogadás: Parametric Scene → Generic Asset, profilmentés, preflight, STL és 3MF letöltés sikeres.
- M09 Node szerződés-/profil-/geometria tesztek: 23/23 sikeres; M09 modul szintaxisellenőrzés sikeres.
- Ez nem igazolja a cél-szeletelővel végzett vagy fizikai nyomtatási eredményt; ezek a kézi elfogadási lista szerint maradnak nyitva.

## Legfrissebb elfogadási futás – 2026-12-21

Vizsgált commit: `7df7d2182d60ed6cfacbd3a88e7a684cbe8aa09e` (`feature/multicolor-3mf`).

- M14 valós Chromium/Playwright elfogadás: **11/11 teszt sikeres**.
- A 11. teszt a Parametric 3D Studio 390×844 mobil viewportját ellenőrzi: a vászon látható és használható, az Alakzatok és Inspector panelek megnyithatók/bezárhatók, az alakzat hozzáadható, nincs vízszintes dokumentum-túlcsordulás, és nem keletkezik böngészőoldali JavaScript-hiba.
- A korábbi 10 teszt továbbra is lefedi az M11–M14 Manifold WASM core folyamatot, a Parametric 3D Studio szerkesztését és STL exportját, az M10 profilkonverziót, az M08 relief 3MF exportot, az M13 Sweep/Loft műveleteket, az M11 élő profilkapcsolatot, az M09 lézeres és 3D gyártás-előkészítést, valamint az M07 SVG importot.
- A 3D generator regression workflow sikeres: Parametric regresszió, teljes `npm test`, független exportfájl-validáció és a kijelölt JavaScript modulok szintaxisellenőrzése.
- Ugyanezen a commiton az M09 Manufacturing Pipeline, M06 image analysis, M07 Vector Engine, Laser Vector Editor és Platform UI workflow-k is sikeresek.

**A CI által igazolt határ:** a mobil teszt Chromium 390×844 viewportot emulál; ez nem fizikai Android-eszközös érintéses elfogadás. A Bambu Studio vagy más külső szeletelőprogram próbaszeletelése, a célgépen történő fájlmegnyitás és a fizikai nyomtatás továbbra is külső, kézi elfogadási kapu. A CI ezeket nem tudja hitelesen helyettesíteni.

## Új M11–M12 felületi elfogadási esetek – 2026-12-21

A böngészős elfogadási csomaghoz két új UI-folyamat került hozzá:
- M12: interaktív Sketch megnyitása, négy pont felvétele, pontok kijelölése, vízszintes kényszer felvétele, solver futtatása és Manifold WASM 3D extrudálás.
- M11: kapcsolt forrásprofil megnyitása a közös Sketch szerkesztőben, egy kontúrpont módosítása, solver futtatása, majd a meglévő 3D jelenetobjektum újragenerálása.

**Ellenőrzési státusz:** a tesztek és a felületkód bekerült a feature/multicolor-3mf ágba. Ehhez a legutóbbi módosításcsomaghoz a GitHub Actions futási eredménye nem volt lekérdezhető, ezért a két új eset sikeres futását még nem állítjuk. A korábbi 11/11-es M14 eredmény a korábban vizsgált commitra vonatkozik, nem erre az új kódra.
## M13 vizuális műveleti felület – új elfogadási eset

A böngészős teszt most már nem prompt-ablakokkal végzi a Sweep és Loft műveleteket: az M13 párbeszédablakban útvonalpontokat rajzol, majd loftállomásokat és azok méretarányát állítja. A teszt mindkét esetben megvárja a létrejött jelenetobjektumot, és figyeli a böngészőoldali JavaScript-hibákat.

A M11, M12 és M13 új felületi tesztjei a legfrissebb fejlesztési commit részei. Ezek futási eredménye a következő M14 CI-ellenőrzésből állapítható meg; a korábbi 11/11 eredmény nem vonatkozik rájuk.

## 2026-12-21 – M07 SVG editor acceptance bővítés

A Chromium browser acceptance suite most a \`tests/browser/svg-editor-acceptance.spec.js\` teszteket is futtatja a \`npm run test:browser\` parancs részeként. A lefedett esetek: CSS kaszkád és szöveg round-trip, helyi \`use/symbol\` referencia, beágyazott kép, viewBox igazítás, tényleges editor UI import/Undo/Redo/mentés/export.

A kézi felhasználói elfogadás külön dokumentuma: \`M07 SVG Editor User Acceptance.md\`. A kézi teszt és a valós gyártási próbák eredményeit külön kell rögzíteni; CI zöld státuszból nem következik fizikai gyártási elfogadás.
