# 3D eszközplatform – fájltérkép és érintettségi jelölések

**Állapot:** kezdeti térkép; a tényleges import-/hívásgráf további auditot igényel.  
**Célág:** `feature/multicolor-3mf`

## Jelölések

- **[ÚJ]** újonnan létrehozott dokumentáció vagy modul.
- **[MÓDOSÍTOTT]** a jelen program miatt módosított meglévő fájl.
- **[ÚJRAHASZNÁLANDÓ]** meglévő, releváns komponens; újraírás helyett bővítendő.
- **[AUDIT]** kapcsolatát, minőségét és tesztlefedettségét ellenőrizni kell.
- **[KÉSŐBBI]** előkészített, de most nem implementált funkció.

## Navigáció és katalógus

| Fájl | Jelölés | Feladat |
|---|---|---|
| `data/toolDirectory.json` | [MÓDOSÍTOTT] | Fő kategóriák és eszközbejegyzések; új 3D optimalizálás, konverterek, textúraeszközök és origami menüpont. |
| `js/toolDirectory.js` | [MÓDOSÍTOTT] | Katalógus-alapú menü és angol feliratok. |
| `js/workshopNavigation.js` | [MÓDOSÍTOTT] | Műhely fő kategóriáinak ikon- és navigációs megjelenítése. |
| `category.html` | [AUDIT] | Kategóriaoldal; ellenőrizendő az új kategóriák megjelenítése. |
| `tool.html` | [AUDIT] | Tervezett eszközök előnézete; a státuszok és leírások ellenőrzendők. |

## Meglévő generátorok

| Fájl / könyvtár | Jelölés | Feladat |
|---|---|---|
| `keychain.html`, `js/keychain.js`, `css/keychain.css` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | Kulcstartó és névtábla; textelhelyezés, furatok, Z-paraméterek, undo és teljesítmény ellenőrzése. |
| `studio.html`, `js/generators/emboss/*`, `js/embossMeshBuilder.js` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | Dombormű generálás és inspector. |
| `js/generators/lithophane/*` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | Litofán generálás és inspector. |
| `portrait-relief-studio/*` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | Portré dombormű, kép-/mélységfeldolgozás, mesh és minőségértékelés. |
| `parametric-3d-studio/*` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | Parametrikus szerkesztő és geometriai alapok. |
| `js/generatorRegistry.js` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | Generátor-regiszter; új generátorok egységes szerződése. |

## Import, geometria, javítás és export

| Fájl | Jelölés | Feladat |
|---|---|---|
| `import.html`, `js/importWorkspace.js` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | Modellimport, előnézet, diagnosztika és javítási felület. |
| `js/meshImportAdapters.js` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | STL/3MF/OBJ/PLY/glTF/GLB import adapterek; bővíthetőség és formátumkorlátok. |
| `js/meshRepair.js` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | Konzervatív hálójavítás. |
| `js/stlExporter.js`, `js/threeMFExporter.js`, `js/threeMFValidator.js` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | STL/3MF export és validálás. |
| `js/threeViewport.js` | [ÚJRAHASZNÁLANDÓ] [AUDIT] | Közös 3D nézet és kamera. |

## Új célmodulok – tervezett elhelyezés

| Célútvonal | Jelölés | Felelősség |
|---|---|---|
| `js/conversion/formatRegistry.js` | [ÚJ – T01] | Megvalósított közös hálóformátum-képességjegyzék; read/write státuszok és ismert korlátozások. |\n| `js/meshImportAdapters.js` | [MÓDOSÍTOTT] | A formátumjegyzékből olvassa az importformátumok képességeit. |\n| `tests/conversion-format-registry.test.js` | [ÚJ] | A formátumjegyzék státuszainak és a nem támogatott CAD irányoknak a regressziós tesztje. |
| `js/conversion/graph.js` | [ÚJ – T01] | Támogatott átalakítási útvonalak és veszteségosztályozás. |
| `js/conversion/jobs.js` | [ÚJ – T01] | Kötegelt feladat, progressz, megszakítás. |
| `js/optimization/meshDecimator.js` | [ÚJ – T05] | Geometriai hibakorlátos hálóegyszerűsítés. |
| `js/optimization/lodBuilder.js` | [ÚJ – T05] | LOD-szintek. |
| `js/optimization/impostorBaker.js` | [ÚJ – T05] | Nézőpont-atlaszok és impostor adatok. |
| `js/texture/bakedLighting.js` | [ÚJ – T05] | Fény-/árnyéksütés és textúra-csatornák. |
| `js/texture/atlasBuilder.js` | [ÚJ – T05] | Atlaszcsomagolás és peremkitöltés. |
| `js/shared/jobManager.js` | [ÚJ] | Worker-feladatok közös kezelése. |
| `js/shared/assetContract.js` | [ÚJ] | Közös bemeneti/kimeneti asset-szerződés. |

A célútvonalak architekturális javaslatok, nem állítások arról, hogy ezek a fájlok már léteznek. Megvalósítás előtt az importlánc és a meglévő könyvtárak ellenőrzendők.

## Fájltérkép karbantartása

Minden új modulnál frissíteni kell ezt a fájlt, a tesztleírást és a fejlesztési ütemtervet. A státusz csak a kód és a teszteredmény alapján változhat.


## T00 – Kategória-almenük

| Fájl | Jelölés | Feladat |
|---|---|---|
| data/toolDirectory.json | [MÓDOSÍTOTT] | A hosszabb kategóriák eszközei group mezővel almenücsoportokba rendezve; a katalógus marad az egyetlen adatforrás. |
| js/categoryPage.js | [MÓDOSÍTOTT] | Kategóriaoldali összecsukható almenücsoportok renderelése. |
| css/categoryPage.css | [MÓDOSÍTOTT] | Mobilbarát, tömör almenücsoport-megjelenítés. |
| tests/tool-directory.test.js | [MÓDOSÍTOTT] | Egyedi azonosítók, csoportosítás, duplikált hálójavítási bejegyzés hiányának ellenőrzése. |
| docs/muhely-navigation-terv.md | [MÓDOSÍTOTT] | A kétlépcsős navigáció és almenücsoportok működésének dokumentálása. |

A kategóriacsoportok nem hoznak létre új főmenüpontokat. A főmenü továbbra is a központi katalógus fő kategóriáit jeleníti meg; a csoportok csak a kiválasztott kategóriaoldalon láthatók.

## 2026-12-31 – 3MF festés és M06 3D export

| Fájl | Jelölés | Feladat |
|---|---|---|
| `js/slicerPaintEncoding.js` | [ÚJ] | Bambu/Prusa háromszögfestés kódolása és dekódolása, `model_settings.config`, 16 filamentes terv. |
| `js/zipStore.js` | [ÚJ] | Közös STORE ZIP-író. |
| `js/imageAnalysisExtrusionBuilder.js` | [ÚJ] | M06 régiók közvetlen extrudálása Generic Assetté. |
| `js/threeMFExporter.js`, `js/threeMFGenericExporter.js` | [MÓDOSÍTOTT] | Szeletelő-cél szerinti festés (`bambu`/`prusa`/`generic`). |
| `js/threeMFValidator.js` | [MÓDOSÍTOTT] | Festés és filament-hozzárendelés ellenőrzése. |
| `js/meshImport.js` | [MÓDOSÍTOTT] | Festés és filament-anyagok importja, `recovery` jelentés. |

Külső szeletelős ellenőrzés még nem történt; a korlátok: `docs/C-G-T14-implementation-status-2026-12-31.md`.
