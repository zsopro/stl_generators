# Parametrikus 3D Studio – fájltérkép

**Ág:** `feature/multicolor-3mf`  
**Dátum:** 2026-12-11  
**Státusz:** a jelenlegi fájlok és a tervezett bővítési helyek elkülönítve.

Ez a dokumentum kizárólag a Parametrikus 3D Studio saját modulját térképezi fel. A fájlok státusza fontos: a „tervezett” bejegyzés nem jelenti azt, hogy a fájl már létezik.

## 1. Dokumentációs mappa

```text
parametric-3d-studio/
├── projekt_leirat.md
├── jovo_tervezet.md
└── fajlterkep.md
```

- `projekt_leirat.md` – megvalósult funkciók, döntések, korlátozások és aktuális állapot.
- `jovo_tervezet.md` – elfogadott termékirány, fejlesztési szakaszok és MVP-kritériumok.
- `fajlterkep.md` – ez a fájl; modulok és felelősségi határok.

## 2. Jelenlegi forráskód

A működő kód jelenleg a projekt közös JavaScript-struktúrájába illeszkedik. A dokumentáció külön mappába került, de a forrásfájlokat nem mozgatjuk át addig, amíg az importútvonalak és a build/deploy működése nincs együttesen áttervezve.

### Megvalósított

```text
js/parametric3d/
├── sceneDocument.js
└── primitiveGeometry.js

tests/
└── parametric-3d-studio.test.js
```

- `js/parametric3d/sceneDocument.js` – verziózott jelenetdokumentum, primitívparaméterek, transzformációk, objektumazonosítók és jelenetvalidáció; hozzáadás/frissítés/törlés/klónozás.
- `js/parametric3d/primitiveGeometry.js` – determinisztikus, Three.js-független, indexelt téglatest-, henger-, gömb- és kúpgeometria mm koordinátákkal.
- `tests/parametric-3d-studio.test.js` – dokumentumműveletek, paramétervalidáció és geometriai kimenetek regressziótesztjei.

### Teszt- és csomagkonfiguráció

- `package.json` – `test:parametric` parancs; a parametrikus teszt a fő tesztlánc része.
- `.github/workflows/3d-generator-regression.yml` – a fő 3D regressziós munkafolyamat; az aktuális workflow futási eredményét külön kell ellenőrizni.

## 3. Aktuális Studio-integrációs fájlok

- `parametric-3d-studio.html` – önálló szerkesztő, helyi projektválasztó és Export Manager belépő.
- `js/parametric3d/studioBootstrap.js` – Studio UI, helyi projektmentés/betöltés/törlés, Export Manager inicializálás.
- `js/parametric3d/sceneController.js` – `replaceScene()` betöltési művelet; előzmények és kijelölés alaphelyzetbe állítása.
- `js/projectRepository.js` – közös IndexedDB projekt-adattár.
- `js/exportManagerUI.js` – közös Export Manager felület.
- `css/parametric3d/studio.css` – helyi projektválasztó dialógus stílusa.
- `tests/parametric-studio-controller.test.js` – jelenetbetöltés és előzményürítés regressziótesztje.

## 3. Tervezett Studio felületi modulok

Az alábbiak célzott fájlhelyek, nem feltétlenül már létrehozott fájlok. A konkrét fájlneveket a 2. szakasz implementációja előtt a meglévő app- és UI-szerkezettel egyeztetni kell.

```text
js/parametric3d/
├── sceneDocument.js          # MEGVALÓSÍTOTT – parametrikus forrásdokumentum
├── primitiveGeometry.js      # MEGVALÓSÍTOTT – primitív hálóépítés
├── sceneController.js        # TERVEZETT – jelenetműveletek és tranzakciók
├── selectionController.js    # TERVEZETT – kijelölés és hierarchia-szinkron
├── transformController.js    # TERVEZETT – move/rotate/scale műveletek
├── viewportAdapter.js        # TERVEZETT – ThreeViewport kapcsolódási réteg
├── assetAdapter.js            # TERVEZETT – jelenet → Generic Asset
├── inspectorRenderer.js      # TERVEZETT – parametrikus tulajdonságpanel
├── inspectorController.js    # TERVEZETT – Inspector események
├── objectTreeRenderer.js     # TERVEZETT – objektumhierarchia
├── historyAdapter.js         # TERVEZETT – undo/redo integráció
└── studioBootstrap.js        # TERVEZETT – önálló Studio inicializálás
```

A fájlok szétválasztása felelősségi alapon történjen; nem szükséges minden apró UI-függvényt külön modulba tenni.

## 4. Tervezett oldal- és stílusfájlok

A pontos elnevezés és elhelyezés a repository jelenlegi HTML-belépési és CSS-betöltési szabályaihoz igazítandó.

Lehetséges célstruktúra:

```text
parametric-3d-studio.html       # TERVEZETT – önálló Studio belépőpont
css/parametric3d/
├── layout.css                  # TERVEZETT – hárompaneles elrendezés
├── toolbar.css                 # TERVEZETT – eszközsáv
├── inspector.css               # TERVEZETT – tulajdonságpanel
└── responsive.css              # TERVEZETT – mobil/tablet elrendezés
```

A végleges arculat a projekt közös stílusát használja, nem vezet be párhuzamos, eltérő design rendszert.

## 5. Közös, újrafelhasználandó szolgáltatások

Ezek nem a Parametrikus 3D Studio saját fájljai, de a tervezett integráció kapcsolódási pontjai:

- `js/threeViewport.js` – közös Three.js viewport; a parametrikus modul adapteren keresztül használja.
- `js/genericAssetCore.js` – közös generikus 3D asset-szerződés.
- `js/studioAssetAdapters.js` – meglévő Three.js objektumok és importált mesh-ek Generic Asset adapterei; a parametrikus jelenethez külön, explicit adapter szükséges.
- `js/exportManager.js` – formátumregiszter, képességvizsgálat és exportbelépési pont.
- `js/exportManagerUI.js` – közös exportfelület.
- `js/operationFeedback.js` – közös műveleti visszajelző.
- `js/undoManager.js` – meglévő előzménykezelő; integrációja a parametrikus dokumentumműveletekhez külön ellenőrzendő.
- `css/layout.css`, `css/studioHeader.css` – közös arculat és Studio fejléc.
- `locales/hu.json`, `locales/en.json` – lokalizációs szótárak.

## 6. Tesztstruktúra – tervezett bővítés

Jelenlegi:

- `tests/parametric-3d-studio.test.js` – jelenetdokumentum és primitív geometria.

Később:

- `tests/parametric-scene-controller.test.js` – dokumentumtranzakciók és objektuméletciklus.
- `tests/parametric-transform.test.js` – transzformációs sorrend és koordinátakezelés.
- `tests/parametric-asset-adapter.test.js` – jelenet → Generic Asset adatmegőrzés.
- `tests/parametric-history.test.js` – undo/redo és tranzakciós határok.
- `tests/parametric-export.test.js` – exportterv, kimeneti struktúra és validáció.
- Böngészős elfogadási tesztek – kijelölés, gizmo, mobilnézet, kamera és Inspector.

## 7. Függőségi és határszabályok

- A `sceneDocument.js` nem importálhat DOM-ot, Three.js-t vagy UI-modult.
- A `primitiveGeometry.js` maradjon renderelőfüggetlen.
- A UI nem módosíthatja közvetlenül a származtatott mesh tömbjeit; a dokumentumvezérlőn keresztül dolgozzon.
- A viewport nem tárolhatja a parametrikus forrásadat egyetlen példányát.
- Az Export Manager felé csak validált Generic Asset adapterkimenet mehet.
- A közös szolgáltatások módosítása előtt regressziós teszt szükséges a már működő generátorokra.
- A tervezett fájl csak létrehozás után kerülhet „megvalósított” státuszba ebben a térképben.

## 8. Karbantartás

Minden új fájl, átnevezés, áthelyezés vagy törlés után ezt a térképet frissíteni kell. A dokumentációban a tervezett és tényleges fájlokat mindig külön kell jelölni.

## 2026-12-11 – 2. és 3. szakasz fájljai

### Megvalósított UI és interakciós modulok

- `parametric-3d-studio.html` – önálló Studio oldal, hárompaneles munkaterület.
- `css/parametric3d/studio.css` – desktop/mobil elrendezés és komponensstílusok.
- `js/parametric3d/studioBootstrap.js` – UI események, objektumhierarchia, Inspector, eszközsáv és billentyűparancsok.
- `js/parametric3d/sceneController.js` – jelenetműveletek, kijelölés, előzmények és transzformációs preview/commit.
- `js/parametric3d/viewportAdapter.js` – Three.js viewport, orbit kamera, raycast kijelölés és TransformControls.
- `js/parametric3d/assetAdapter.js` – jelenetből Generic Asset létrehozása.
- `tests/parametric-studio-controller.test.js` – vezérlő- és adapterregressziók.
- `index.html` – dashboard csempe a Parametrikus 3D Studio megnyitásához.
- `package.json` – a parametrikus tesztcsoport a scene és Studio controller teszteket is futtatja.

### Ismert integrációs határok

- A parametrikus viewport önálló adaptert használ ugyanazzal a Three.js verzióval; nem változtatja meg a meglévő generátoroldalak viewportját.
- A Generic Asset adapter elkészült, de a közös Export Manager UI még nincs bekötve.
- A mentés jelenleg JSON letöltés; a ProjectRepository integráció még hátravan.
- Böngészős/mobilos elfogadási teszt és CI-eredmény még nem igazolt.


## Geometriai műveletek – új és módosított fájlok

- `js/parametric3d/manifoldKernel.js` – lusta Manifold WASM betöltés és Boolean adapter.
- `js/parametric3d/sceneDocument.js` – csoportok validálása/megőrzése és származtatott mesh objektumtípus.
- `js/parametric3d/sceneController.js` – csoporttagság, zárolás, világkoordinátás bounding box igazítás, Boolean eredmény csere és Undo/Redo.
- `js/parametric3d/primitiveGeometry.js` – származtatott mesh pufferek validálása.
- `js/parametric3d/viewportAdapter.js` – Boolean mesh viewport-megjelenítése és cache-frissítése.
- `js/parametric3d/assetAdapter.js` – Boolean mesh Generic Asset exportja.
- `js/parametric3d/studioBootstrap.js` – kétobjektumos Boolean vezérlők és visszajelzések.
- `tests/parametric-boolean.test.js` – izolált Manifold API adaptertesztek.
- `tests/parametric-studio-controller.test.js` – csoport, igazítás, mesh csere, Undo és validáció regressziók.
- `THIRD_PARTY_NOTICES.md` – Manifold Apache-2.0 licenc- és forrásmegjelölés.

## Kiegészítés – téglatest élkezelés (2026-12-11)

- A korábban letiltott Lekerekítés és Letörés műveletek első, valós implementációja elkészült **téglatestek összes élére**.
- A Manifold WASM `levelSet` implicit felületépítője hozza létre a lekerekített vagy letört téglatest zárt hálóját; a felhasználó mm-ben adja meg a sugarat/méretet.
- A sugár/letörés méretét a rendszer a téglatest legkisebb félméretéhez viszonyítva korlátozza.
- A létrejövő eredmény származtatott mesh objektum lesz, amelynek metaadatai megőrzik a művelet típusát. A forrásprimitív helyére kerül, Undo-val visszaállítható.
- **Korlát:** ez nem tetszőleges háló bármelyik élének kijelölhető fillet/chamfer művelete. Jelenleg kizárólag parametrikus téglatest minden élére alkalmazható; a felületi felbontás az implicit felület mintavételezéséből ered, ezért a böngészős minőség/terhelés ellenőrzése szükséges.

## Felzárkóztatási iteráció – új fájlok és frissítések

- `js/parametric3d/geometryValidation.js` – független indexelt háromszögháló-ellenőrzés: véges koordináták, indexhatárok, degenerált/duplikált háromszögek, zárt élek, nem-manifold élek, élirány-konzisztencia és térfogat.
- `tests/parametric-geometry-validation.test.js` – zárt tetraéder elfogadása és hibás hálók elutasításának tesztjei.
- `js/parametric3d/manifoldKernel.js` – a Boolean és élkezelési eredmények független ellenőrzőn mennek át; a hálóból számolt térfogat a kernel térfogatával is összevetésre kerül.
- `js/parametric3d/assetAdapter.js` – az objektumszínt átadja a Generic Asset anyaglistájába; megőrzi a forrástípust és a csoportazonosítót a mesh metaadataiban.
- `parametric-3d-studio.html` és `studioBootstrap.js` – objektumszín Inspector vezérlő.
- `tests/parametric-studio-controller.test.js` – színmegőrzési export-regresszió.
- `package.json` és `.github/workflows/3d-generator-regression.yml` – az új hálóellenőrző teszt és szintaxisellenőrzés bekerült a CI tesztláncába.

## 4–6. szakasz felzárkóztatás – új és módosított kapcsolódások

- `js/parametric3d/studioBootstrap.js` – geometriai számmező + tartománycsúszka párosok, IndexedDB automatikus helyreállítási mentés/visszaállítás, helyreállítási snapshot törlése explicit mentés/betöltés után.
- `js/parametric3d/sceneDocument.js` – `migrateParametricScene()` verziókapu: jelenlegi v1 normalizálása, ismeretlen verziók biztonságos elutasítása.
- `js/parametric3d/sceneController.js` – a jelenetcsere a verziókapun keresztül történik.
- `css/parametric3d/studio.css` – párosított Inspector számmező/csúszka stílus.
- `tests/parametric-3d-studio.test.js` – sémaverzió-kapu és default értékek tesztje.
- `tests/parametric-studio-controller.test.js` – többobjektumos export: színek, transzformációk és rejtett objektumok kizárása.

- js/parametric3d/componentLibrary.js – verziózott parametrikus komponensdefiníció és példányosítás.
- js/parametric3d/patternOperations.js – lineáris/radiális mintázás és tükrözés.
- tests/parametric-component-library.test.js – komponensséma és paramétertartomány tesztek.
- tests/parametric-pattern-operations.test.js – mintázási és tükrözési tesztek.

- js/parametric3d/manifoldKernel.js – validált profilforgatás és paraméterezett csavart/kúpos extrudálás a közös Manifold kernelen.
- js/parametric3d/vectorGeometryIntegration.js – revolveVectorProfileToScene() vektorprofil → forgástest → Parametric Scene/Generic Asset adapter.
- tests/m08-vector-geometry-integration.test.js – M09 forgatás és csavart extrudálás adaptertesztek.


## Vector Editor integráció – 2026-12-19

- `js/vector/editor.js` – kijelölt, szerkeszthető `compoundPath` profilok átadása verziózott sessionStorage szerződéssel.
- `laser-vector.html` – „Profil küldése 3D-be” művelet a Vector Editor eszközsávjában.
- `js/parametric3d/studioBootstrap.js` – handoff fogadása, extrudálás/forgatás indítása, eredmény beillesztése és kijelölése.
- `js/parametric3d/vectorGeometryIntegration.js` – meglévő profil→Manifold→Parametric Scene→Generic Asset adapter; párhuzamos geometriai motor nem készült.
- `parametric-3d-studio.html` – Vector extrudálás és Vector forgatás műveleti gombok.
- `tests/m08-vector-geometry-integration.test.js` – izolált geometriai adaptertesztek; a DOM/sessionStorage átadási út külön böngészős elfogadási tesztet igényel.


## M10 – Vector profilkonverzió fájljai

- `js/vector/vectorToCompoundProfile.js` – zárt vektorobjektumok validált compoundPath profilokká alakítása, Bézier-lapítás és ellipszis mintavételezés.
- `tests/vector-to-compound-profile.test.js` – konverziós regressziók (téglalap, lekerekített téglalap, ellipszis, compoundPath-lyukak, polygon, Bézier, nyitott profil elutasítása).
- `js/vector/editor.js` – a konverziós adapter használata a 3D átadás előtt.
- `package.json` – új teszt a `test:vector-engine` csomagban.


## M11–M13 CAD profile workflow
- `../js/parametric3d/compoundProfileEditor.js` – multiple outer rings and holes, parent contour selection, source profile undo/redo.
- `../js/parametric3d/sketchConstraints.js` and `../js/parametric3d/sketchEditor.js` – multi-contour CAD Sketch, editable rectangle/circle primitives, dimensional and geometric constraints, Manifold extrusion.
- `../js/parametric3d/m13Editors.js` – visual Sweep path editor and Loft stations with independent source profile selection.
- `../js/parametric3d/vectorGeometryIntegration.js` – per-station Loft source provenance stored in Parametric Scene metadata.
