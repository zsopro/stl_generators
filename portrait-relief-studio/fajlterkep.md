# Portré Relief Studio – fájltérkép

**Repository:** `zsopro/stl_generators`  
**Ág:** `feature/multicolor-3mf`  
**Dátum:** 2026-12-15

## Projektmappa

```text
portrait-relief-studio/
├── index.html                         # Önálló szerkesztőoldal, közös platformfejléccel
├── portrait-relief-studio.css         # Reszponzív, saját szerkesztői stílusok
├── portrait-relief-studio.js          # M1–M7 UI- és állapotvezérlő
├── core/
│   ├── portraitImageEngine.js          # Alap kép-, tónus-, crop- és maszkfeldolgozás
│   ├── portraitDepthEngine.js          # M3 mélységleképezés, simítás és depth metrikák
│   ├── portraitCustomizationMetrics.js # Portré-specifikus testreszabási mérőadapter
│   ├── portraitLayerComposer.js        # M4 rétegstack, maszkperem és mélységi kompozíció\n│   ├── portraitReliefMeshBuilder.js    # M5 zárt, mm-alapú relief mesh és topológia\n│   ├── portraitFrameGeometry.js        # M6 parametrikus keret és díszítőprofil
│   ├── portraitImageWorker.js         # Háttérszálas kép- és mélységfeldolgozás
│   ├── portraitImageWorkerClient.js  # Worker kliens, megszakítás és főszálas fallback
│   └── portraitProjectStore.js        # IndexedDB mentés és típusos tömbök szerializálása
├── adapters/\n│   └── portraitViewportAdapter.js     # M7 közös Three.js viewport / Generic Asset adapter\n├── projekt leirat.md                  # Termékcél, döntések, architektúra és állapot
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
| `tests/portrait-relief-studio.test.js` | M1–M3 motor-, customization-, worker-fallback-, mentési és DOM-kapcsolati regressziós tesztek |
| `.github/workflows/portrait-relief-studio-regression.yml` | Ág-specifikus szintaxis- és regressziós CI |

## Következő saját modulok – tervezett

```text
portrait-relief-studio/
├── core/
│   ├── layerComposer.js
│   ├── reliefMeshBuilder.js
│   ├── frameGeometry.js
│   └── portraitValidation.js
├── adapters/
│   ├── imageAnalysisAdapter.js
│   ├── threeViewportAdapter.js
│   ├── qualityAssessmentAdapter.js
│   ├── exportAdapter.js
│   └── aiProviderAdapter.js  # csak későbbi, opcionális interfész
└── ui/
    ├── layerPanel.js
    ├── framePanel.js
    └── qualityPanel.js
```

## Felelősségi szabályok

1. A saját `core` modulok DOM-függetlenek.
2. A meglévő Litofán és Dombormű generátorok belső állapotát nem módosítjuk.
3. A közös motorokat kizárólag adaptereken keresztül használjuk.
4. Az AI adapter nem kötelező függőség; konkrét AI-szolgáltató nincs a core-ba építve.
5. A menüregisztráció adatvezérelt, a csempe URL-je a projekt saját `index.html` oldala.
6. Minden új modul és teszt után ugyanebben a fejlesztési ágban frissítjük ezt a fájltérképet.
