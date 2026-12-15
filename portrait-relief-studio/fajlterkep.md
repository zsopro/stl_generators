# Portré Relief Studio – fájltérkép

**Repository:** `zsopro/stl_generators`  
**Ág:** `feature/multicolor-3mf`  
**Dátum:** 2026-12-15

## Projektmappa

```text
portrait-relief-studio/
├── index.html                 # Önálló szerkesztőoldal, közös platformfejléccel
├── portrait-relief-studio.css # Csak a portré szerkesztő saját stílusai
├── portrait-relief-studio.js  # M1/M2 szerkesztő- és állapotvezérlő\n├── core/\n│   ├── portraitImageEngine.js # DOM-független képelőkészítés, tónus, ROI-maszk, mélység és ecsetek\n│   └── portraitProjectStore.js # IndexedDB mentés és típusos tömbök szerializálása
├── projekt leirat.md          # Termékcél, döntések, architektúra és állapot
├── fajlterkep.md              # Ez a fájltérkép
└── tervezet a tovabbiakban.md # Mérföldkövek, fejlesztési sorrend, tesztek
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
| `js/imageAnalysisWorker.js` | Képelemző Worker |
| `js/imageAnalysisWorkerClient.js` | Worker/főszál fallback kliens |
| `js/preview2D.js` | Kép-előkészítés és 2D előnézet mintája |
| `js/threeViewport.js` | Meglévő Three.js viewport és kameravezérlés |
| `js/studioCore.js` | Meglévő generátorok geometriai szerződése |
| `js/stlExporter.js` | STL export |
| `js/threeMFExporter.js` | 3MF export |
| `js/exportDiagnostics.js` | Mesh/export diagnosztika |
| `js/threeMFValidator.js` | 3MF validáció |
| `js/undoManager.js` | 20 lépéses Undo/Redo minta |\n| `tests/portrait-relief-studio.test.js` | M1/M2 motor- és projektmentési regressziós tesztek |\n| `.github/workflows/portrait-relief-studio-regression.yml` | Ág-specifikus szintaxis- és regressziós CI |

## További saját modulok – tervezett

```text
portrait-relief-studio/
├── core/
│   ├── portraitProject.js
│   ├── imagePreparation.js
│   ├── depthMapEngine.js
│   ├── layerComposer.js
│   ├── reliefMeshBuilder.js
│   ├── frameGeometry.js
│   └── portraitValidation.js
├── adapters/
│   ├── imageAnalysisAdapter.js
│   ├── workerAdapter.js
│   ├── threeViewportAdapter.js
│   ├── qualityAssessmentAdapter.js
│   ├── exportAdapter.js
│   └── aiProviderAdapter.js  # csak interfész; későbbi opcionális modul
├── ui/
│   ├── imagePanel.js
│   ├── depthPanel.js
│   ├── layerPanel.js
│   ├── framePanel.js
│   └── qualityPanel.js
└── tests/
    ├── depthMapEngine.test.js
    ├── layerComposer.test.js
    ├── reliefMeshBuilder.test.js
    ├── frameGeometry.test.js
    └── exportContract.test.js
```

## Felelősségi szabályok

1. A saját `core` modulok nem importálnak DOM-ot vagy UI-elemeket.
2. A saját algoritmusok nem módosítják a meglévő litofán/dombor generátorok belső állapotát.
3. A közös motorokat kizárólag adapterek használják.
4. Az AI adapter nem kötelező függőség; a core nem importál konkrét AI-szolgáltatót.
5. A menüregisztráció adatvezérelt, a csempe URL-je a projekt saját `index.html` oldala.
6. A fájlok és modulok bekerülése után ezt a térképet ugyanebben a commitban frissíteni kell.
