# Portré Relief Studio – fájltérkép

**Repository:** `zsopro/stl_generators`  
**Ág:** `feature/multicolor-3mf`  
**Dátum:** 2026-12-15

## Projektmappa

```text
portrait-relief-studio/
├── index.html                         # Önálló szerkesztőoldal, közös platformfejléccel
├── portrait-relief-studio.css         # Reszponzív, saját szerkesztői stílusok
├── portrait-relief-studio.js          # M1–M8 UI- és állapotvezérlő
├── core/
│   ├── portraitImageEngine.js          # Alap kép-, tónus-, crop- és maszkfeldolgozás
│   ├── portraitDepthEngine.js          # M3 mélységleképezés, simítás és depth metrikák
│   ├── portraitCustomizationMetrics.js # Portré-specifikus testreszabási mérőadapter
│   ├── portraitLayerComposer.js        # M4 rétegstack, maszkperem és mélységi kompozíció
│   ├── portraitReliefMeshBuilder.js    # M5 zárt, mm-alapú relief mesh és topológia
│   ├── portraitFrameGeometry.js        # M6 parametrikus keret és díszítőprofil
│   ├── portraitImageWorker.js         # Háttérszálas kép- és mélységfeldolgozás
│   ├── portraitImageWorkerClient.js  # Worker kliens, megszakítás és főszálas fallback
│   └── portraitProjectStore.js        # IndexedDB mentés és típusos tömbök szerializálása
├── adapters/
│   ├── portraitViewportAdapter.js     # M7 közös Three.js viewport / Generic Asset adapter
│   └── portraitQualityAssessmentAdapter.js # M8 QAE geometriai értékelő adapter
├── projekt leirat.md                  # Termékcél, döntések, architektúra és állapot
├── fajlterkep.md                      # Ez a fájltérkép
└── tervezet a tovabbiakban.md         # Mérföldkövek, fejlesztési sorrend, tesztek
```

## Meglévő, újrahasznosítható fájlok

| Útvonal | Szerep |
|---|---|
| `data/toolDirectory.json` | Generátorok kategória és almenü-regisztráció |
| `js/categoryPage.js` | Kategóriaoldal, csempék, leírások és státuszok |
| `js/core/ui/headerBootstrap.js` | Közös fejléc inicializálása |
| `js/core/ui/headerConfigs.js` | `parametric3d` fejléc-konfiguráció |
| `css/design-tokens.css` | Platform design tokenek |
| `css/studioHeader.css` | Közös stúdiófejléc |
| `css/studioTheme.css` | Stúdiótéma |
| `css/platform-brand.css` | Közös márkajelzés |
| `css/sharedStudioSkin.css` | Megosztható stúdiófelületi elemek |
| `js/imageAnalysis.js` | DOM-független képelemző motor |
| `js/imageAnalysisWorker.js`, `js/imageAnalysisWorkerClient.js` | Meglévő általános képelemző Worker és kliens |
| `js/preview2D.js` | Kép-előkészítés és 2D előnézet mintája |
| `js/threeViewport.js` | Meglévő Three.js viewport és kameravezérlés |
| `js/studioCore.js` | Meglévő generátorok geometriai szerződése |
| `js/stlExporter.js` | STL export |
| `js/threeMFExporter.js` | 3MF export |
| `js/exportDiagnostics.js` | Mesh/export diagnosztika |
| `js/threeMFValidator.js` | 3MF validáció |
| `js/undoManager.js` | Közös 20 lépéses Undo/Redo megoldás mintája |
| `quality_assessment_engine/core/assessmentResult.js` | Verziózott, pontszámot nem kényszerítő QAE eredményboríték |
| `tests/portrait-relief-studio.test.js` | M1–M9 motor-, worker-, mesh-, keret-, adapter-, mentési és export-regressziók |
| `tests/browser/portrait-relief-studio-acceptance.spec.js` | M9 Chromium elfogadás: mobil szélesség, élő előnézet, mentés/visszatöltés, tájolás, STL/3MF |
| `playwright.portrait.config.js` | Dedikált Playwright-konfiguráció a Portré Relief Studio böngészős tesztjeihez |
| `.github/workflows/portrait-relief-studio-regression.yml` | Ág-specifikus szintaxis- és regressziós CI |

## Következő saját modulok – M8+ tervezett

```text
portrait-relief-studio/
├── adapters/
│   ├── qualityAssessmentAdapter.js # M8 – közös QAE adapter
│   ├── exportAdapter.js            # M8 – STL/3MF export adapter
│   └── aiProviderAdapter.js        # csak későbbi, opcionális interfész
└── ui/
    └── qualityPanel.js             # M8 – minőségértékelési felület
```

## Felelősségi szabályok

1. A saját `core` modulok DOM-függetlenek.
2. A meglévő Litofán és Dombormű generátorok belső állapotát nem módosítjuk.
3. A közös motorokat kizárólag adaptereken keresztül használjuk.
4. Az AI adapter nem kötelező függőség; konkrét AI-szolgáltató nincs a core-ba építve.
5. A menüregisztráció adatvezérelt, a csempe URL-je a projekt saját `index.html` oldala.
6. Minden új modul és teszt után ugyanebben a fejlesztési ágban frissítjük ezt a fájltérképet.


## 2026-12-19 – 1–10 pontozás előkészítése

- Új: `core/portraitQualityScoringProfile.js`.
- Hat értékelési dimenzió súlyozása összesen 100%: geometriai integritás 25%, portrérészlet 20%, mélységminőség 15%, rétegkompozíció 10%, keretilleszkedés 10%, nyomtathatóság 20%.
- A profil 1–10 skálát és szöveges értékelési sávokat definiál, de a pontozás `enabled=false` állapotban marad.
- Aktiválási feltétel: közös QAE kalibrált pontozási képesség, verziózott referenciaminta, szakértői értékelések, ismételhetőségi és értékelők közötti egyezési jelentés, küszöbvalidáció.
- A modul jelenleg csak a profil szerkezetét validálja; nem számol és nem jelenít meg pontszámot.

## 2026-12-19 – M8 UI és pontozás-előkészítés

- A geometriai QAE eredmény megjelenik a szerkesztőben: státusz, findingok, lefedettség és nem támogatott vizsgálatok.
- A felület egyértelműen jelzi, hogy az 1–10 pontozás előkészített, de inaktív; jelenleg nincs kalibrált pontszám.
- A hiányzó 17 HTML-azonosítóhoz tartozó geometriai/keret beállításokat és a 3D viewport konténert pótoltuk.
- A DOM-ID teszt regexeit javítottuk; a teszt most már ténylegesen ellenőrzi a JavaScript által használt azonosítókat.
- A Portrait regresszió sikeres a `ee25adf` HEAD-en (GitHub Actions run `50486534197`).

## 2026-12-19 – M8 első rész: QAE geometriai adapter

- Új: `adapters/portraitQualityAssessmentAdapter.js`.
- A portré relief, keret és opcionális díszítőprofil külön-külön a meglévő `validatePortraitMesh()` ellenőrzővel kerül vizsgálatra.
- A kimenet a közös `createAssessmentResult()` QAE-sémáját használja.
- Hibás/nyitott vagy nem-manifold komponens esetén `blocked` státusz keletkezik.
- A különálló, egyenként zárt komponensek tájékoztató figyelmeztetést adnak, nem automatikus hibát.
- Kalibrálatlan 1–10 pontszámot nem állít elő; a QAE `score=null`, `scoreStatus=not-calculated` értékeit megtartja.
- A szemantikus részletmegőrzés, falvastagság, túlnyúlás, Boolean-unió és nyomtatóprofil-kompatibilitás továbbra sem támogatott.
- A dedikált regressziós teszt 3 új esetet tartalmaz; a CI szintaxisellenőrzése az új adaptert is vizsgálja.
- A UI-panel és az exportfolyamat bekötése még nincs kész.


## 2026-12-19 – M08 exportintegráció

- A szerkesztő a közös `js/exportManager.js` API-n keresztül exportál STL és 3MF formátumba.
- A meglévő `js/stlGenericExporter.js` és `js/threeMFGenericExporter.js` végzi a csomagolást; új formátum-specifikus exportmotor nem készült.
- A szerkesztő az exportot blokkolja QAE kritikus topológiai hiba és `interference` / `invalid` keretillesztés esetén.
- A QAE továbbra is részleges: vizuális portréminőség, falvastagság, túlnyúlás, önmetszés és nyomtatóprofil szerinti alkalmasság nem igazolt.


## 2026-12-20 – M8 exportvalidálás és M10 kapcsolódó Vector Engine modul

- M8: a szerkesztő a közös `validateThreeMFBlob()` validátorral ellenőrzi a 3MF csomagot a letöltés előtt; az STL/3MF round-trip regresszió a `tests/portrait-relief-studio.test.js` fájlban található.
- M8: a pontozási profil előkészített, de kalibráció hiányában inaktív. Böngészős/WebGL, mobil és slicer elfogadás továbbra is külső kiadási kapu.
- M10 nem a Portré Relief Studio saját modulja: a Vector Engine profilkonverziója a `js/vector/vectorToCompoundProfile.js` és a publikus `VectorEngine.convertToCompoundProfiles()` API útvonalon érhető el.
- M10 tesztek: `tests/vector-to-compound-profile.test.js`; a részletes mérföldkőleírás a `M07 Vector Engine.md` végén található.

| `core/portraitReferenceOptimizer.js` | M10 referenciaalapú automatikus portréminőség-elemzés, részletvédő térkép és beállításajánló |


## 2026-12-29 – M10.3–M10.8 fejlesztési bővítés

### Új core modulok
| Útvonal | Felelősség |
|---|---|
| `core/portraitFaceLandmarkDetector.js` | Klasszikus CV-alapú arcjelölt és szem/orr/száj landmark becslés; konfidencia és visszautasítás |
| `core/portraitManualProtection.js` | Visszafordítható lokális részletvédő/törlő ecset, delta-alapú Undo/Redo |
| `core/portraitSkinSmoothing.js` | YCbCr bőrmaszk és adaptív, élvédő bőrfelület-simítás |
| `core/portraitDetailMetrics.js` | Eredeti/feldolgozott kép kontraszt-, él-, finomrészlet- és RMSE összehasonlítása |
| `core/portraitCalibrationCorpus.js` | Golden Corpus séma, kép-ujjlenyomat, próbálkozásnapló, JSON import/export, igazolt sikeres beállítások visszakeresése |

### UI és feldolgozási integráció
- `portrait-relief-studio.js`: M10.3 arcpont-becslés, kézi landmark-áthelyezés, védőecset, bőrsimítás, minőségmérők és kalibrációs folyamat.
- `index.html`: új M10 vezérlők és Golden Corpus panel.
- `core/portraitImageWorker.js` és `core/portraitImageWorkerClient.js`: bőrsimítás Worker és főszálas fallback útvonalon; automatikus és kézi védőmaszk továbbítása.
- `core/portraitImageEngine.js`: bőrsimítás és kézi védelmi állapot.

### Új tesztek
- `tests/portrait-face-landmark-detector.test.js`
- `tests/portrait-manual-protection.test.js`
- `tests/portrait-skin-smoothing.test.js`
- `tests/portrait-detail-metrics.test.js`
- `tests/portrait-calibration-corpus.test.js`
- `tests/browser/portrait-relief-studio-acceptance.spec.js`: M10.3–M10.8 böngészős integrációs lefedettség.
- `tests/image-relief-asset-builder.test.js`: 64×64 színes relief mesh zártság és élirány ellenőrzés.

### Státusz és korlátok
- M10.3 jelenlegi algoritmusa klasszikus bőrszín/geometria/kontraszt heurisztika; nem validált, univerzális arcfelismerő vagy biometrikus landmark-detektor.
- M10.4 négy alap landmark kézi áthelyezését és részletvédő ecsetet biztosít; pont hozzáadás/törlés és teljes anatómiai arckorrekció még hiányzik.
- M10.7–M10.8 infrastruktúra rendelkezésre áll, de a hiteles Golden Corpus referencia-képek és szakértőileg ellenőrzött kalibrációs eredmények feltöltése/ellenőrzése még hátra van.
- A dedikált Portrait CI-t frissítettük, hogy az új M10 unit teszteket is futtassa.
- M14 korábban dokumentált hibái: SVG compound extrusion degenerált Manifold háromszögek, SVG import emiatt nem hoz létre objektumokat, színes portré 3MF élirány-validáció, M12 pontválasztó túl széles P5/P50–P53 illesztése. A P5/P6 teszt-szelektor pontosítva; a többi javítás CI-igazolása függőben van.
