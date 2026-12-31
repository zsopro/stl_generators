# Quality Assessment Engine – fájltérkép

**Elhelyezés:** `quality_assessment_engine/`  
**Státusz:** a dokumentációs alapfájlok és az első Geometry QA vertical slice kódja létrejött; a további felsorolt modulok tervezettek.  
**Alapelv:** moduláris, tesztelhető és adapteralapú felépítés; a meglévő M06–M09 és 3D/Lézer motorok újrafelhasználása.

## 1. Jelenleg létrehozott dokumentáció

```text
quality_assessment_engine/
├── projekt leirat.md
├── fajlterkep.md
└── tervezet a tovabbiakban.md
```

## 2. Ténylegesen létrehozott forráskód

- core/assessmentResult.js
- adapters/meshGeometryAdapter.js
- adapters/meshRepairAssessmentAdapter.js
- results/assessmentComparison.js
- tests/quality-assessment-engine.test.js
- tests/quality-assessment-comparison.test.js
- modositasi_naplo.md
- .github/workflows/qae-mesh-quality.yml – célzott QAE CI ellenőrzés

A Geometry adapter a meglévő js/intelligentMeshRepair/meshPatternAnalyzer.js modult használja. A QAE tesztfuttatás parancsa: npm run test:qae.

## 3. Tervezett forráskód-struktúra

A konkrét technológiai és fájlnevek a kódintegrációs audit során véglegesítendők. Az alábbi struktúra logikai célstruktúra, nem állítás meglévő forrásfájlokról.

```text
quality_assessment_engine/
├── projekt leirat.md
├── fajlterkep.md
├── tervezet a tovabbiakban.md
├── modositasi_naplo.md
│
├── core/
│   ├── assessmentCore.js
│   ├── assessmentContext.js
│   ├── assessmentOrchestrator.js
│   └── assessmentErrors.js
│
├── api/
│   ├── qualityAssessmentApi.js
│   ├── assessmentContracts.js
│   └── resultSchema.js
│
├── profiles/
│   ├── profileManager.js
│   ├── profileSchema.js
│   ├── imageProfiles/
│   ├── geometryProfiles/
│   └── manufacturingProfiles/
│
├── metrics/
│   ├── metricsRegistry.js
│   ├── image/
│   ├── geometry/
│   ├── topology/
│   └── manufacturing/
│
├── scoring/
│   ├── scoringEngine.js
│   ├── weightingRules.js
│   ├── thresholds.js
│   └── criticalFindings.js
│
├── ai/
│   ├── aiInterpreter.js
│   ├── evidenceFormatter.js
│   ├── uncertaintyHandler.js
│   └── promptContracts.js
│
├── recommendations/
│   ├── recommendationEngine.js
│   ├── recommendationRanker.js
│   └── repairImpactEstimator.js
│
├── adapters/
│   ├── m06ImageAnalysisAdapter.js
│   ├── m07GeometryAdapter.js
│   ├── m08Geometry3DAdapter.js
│   ├── m09ManufacturingAdapter.js
│   ├── meshAdapter.js
│   ├── laserAdapter.js
│   ├── generatorAdapter.js
│   └── exportAdapter.js
│
├── results/
│   ├── resultBuilder.js
│   ├── resultRepository.js
│   ├── assessmentHistory.js
│   └── comparisonService.js
│
├── ui/
│   ├── assessmentDashboard.js
│   ├── scoreSummary.js
│   ├── findingsPanel.js
│   ├── evidenceViewer.js
│   └── recommendationsPanel.js
│
├── monitoring/
│   ├── qualityMonitor.js
│   ├── regressionMonitor.js
│   └── calibrationMonitor.js
│
└── tests/
    ├── fixtures/
    ├── unit/
    ├── integration/
    ├── regression/
    └── acceptance/
```

## 4. Könyvtárak felelőssége

| Könyvtár | Felelősség |
|---|---|
| `core/` | Értékelési folyamat és kontextus vezérlése |
| `api/` | Stabil, verziózott külső szerződés |
| `profiles/` | Célfeladat- és gépfüggő értékelési profilok |
| `metrics/` | Determinisztikus mérések és validátorok |
| `scoring/` | Súlyozás, küszöbök, kritikus hibák kezelése |
| `ai/` | Mért bizonyítékok értelmezése, bizonytalanság jelzése |
| `recommendations/` | Javítási javaslatok és hatásuk rangsorolása |
| `adapters/` | Kapcsolat a platform meglévő moduljaival |
| `results/` | Eredmények, előzmények és összehasonlítás |
| `ui/` | Értékelési eredmények megjelenítése |
| `monitoring/` | Regresszió, kalibráció és minőségváltozás figyelése |
| `tests/` | Egység-, integrációs, regressziós és elfogadási tesztek |

## 5. Integrációs szabályok

1. A QAE nem másolja át az M06 képelemző vagy az M07/M08 geometriai motorjának belső kódját.
2. Az adapterek stabil, dokumentált bemeneti/kimeneti szerződéseket használnak.
3. A QAE saját pontozási és eredmény-összeállítási logikát tart fenn, de az alapméréseket a megfelelő moduloktól veszi át.
4. A QAE könyvtárán kívüli meglévő fájlok módosítása csak külön, célzott integrációs feladatként történhet.
5. A könyvtárban minden új fájl magyar nyelvű fejléc-kommenttel és világos felelősségleírással készüljön.
6. A tervezett fájl csak akkor kerülhet „megvalósított” státuszba, ha ténylegesen létrejött és a hozzá tartozó tesztkapuk teljesültek.

## 6. Tesztstruktúra

- **unit:** metrikák, pontozás, küszöbök, eredményséma.
- **integration:** adapterek és modulok közötti adatátadás.
- **regression:** rögzített bemenetek korábbi eredményeinek összehasonlítása.
- **acceptance:** valós munkafolyamatok és felhasználói elfogadási feltételek.
- **fixtures:** anonimizált vagy szintetikus, ismert elvárt eredményű tesztadatok.

## 7. Fájltérkép karbantartása

Minden új fájl létrehozásakor, áthelyezésekor vagy törlésekor ezt a térképet frissíteni kell. A tervezett és tényleges állapotot egyértelműen külön kell választani.


## 8. Újonnan létrehozott QAE integrációs fájlok

- `workers/meshRepairAssessmentWorker.js`, `workers/meshRepairAssessmentWorkerClient.js` – a Mesh Repair QAE értékelés Web Worker futtatása a közös `js/workerTask.js` protokollal; worker hiányában főszálas tartalék, azonos eredménysémával.
- `core/meshRepairAssessmentWorkflow.js` – a sikeresen, függetlenül ellenőrzött Mesh Repair jelölt alkalmazása után automatikusan lefuttatja az előtte/utána QAE értékelést; az IMR életciklusát nem módosítja.
- `ui/meshQualityDiagnosticPanel.js` – DOM-alapú, hozzáférhető diagnosztikai panel és tesztelhető view-model; megjeleníti az előtte/utána metrikákat, findingokat, változásokat és korlátozásokat.
- `../tests/quality-assessment-diagnostic-panel.test.js` – view-model és utóértékelési munkafolyamat integrációs tesztjei.
- `npm run test:qae` már a fenti modulok szintaxis- és regressziós ellenőrzését is tartalmazza.

A panel renderelőjét a Mesh Repair felületének integrációs pontján kell meghívni; a munkafolyamat a `session.applyCandidate()` helyett használható, így az alkalmazást követő újraértékelés nem marad opcionális a bekötött útvonalon. A régi IMR API változatlanul megmarad.

## 9. Alkalmazásfelületi integráció

- `../js/importWorkspace.js` – a `applyCandidateWithAssessment()` munkafolyamatot hívja a sikeresen ellenőrzött jelölt alkalmazásakor, majd a diagnosztikai panelt rendereli.
- `../import.html` – a `meshQualityAssessmentPanel` eredménykonténer a javítási felület alatt.
- `../css/importWorkspace.css` – reszponzív, mobilon egymás alá rendeződő előtte/utána diagnosztikai megjelenítés.
- `../tests/import-workspace-ui.test.js` – ellenőrzi, hogy a tényleges import/javítási UI az automatikus QAE utóértékelést használja.


## 10. QAE M02–M05 ténylegesen létrehozott modulok

- `adapters/meshGeometryDetailAdapter.js` – M02 részletes háromszög- és élgeometriai metrikák, sliver/minimális szög diagnosztika.
- `adapters/meshSurfaceOrientationAdapter.js` – M03 lapnormálok, szomszédos normálszögek, iránykonfliktus és feltételes előjeles térfogat.
- `adapters/manufacturingAssessmentAdapter.js` – M04 adapter a meglévő M09 Manufacturing validátorhoz és becslésekhez.
- `results/repairStrategyComparison.js` – M05 összehasonlítható, függetlenül ellenőrzött javítási jelöltek tanácsadó sorrendje.
- `../tests/quality-assessment-advanced.test.js` – M02–M05 automatizált tesztek.

Ezek első implementációs változatok. A tesztkapu sikeréig nem jelölhetők elfogadottnak; a nem támogatott vizsgálatok (önmetszés, falvastagság, kifelé orientáltság bizonyítása, szeletelő- és fizikai gyártási validáció) explicit korlátozásként szerepelnek.

## 11. M02/M03 tényleges Mesh Repair integráció

- A `adapters/meshRepairAssessmentAdapter.js` a baseline Geometry QA mellett meghívja a M02 részletes geometriai és M03 felületi orientációs adaptert a javítás előtti és utáni hálóra.
- Az összehasonlítás domainenként külön történik; különböző profilok eredményei nem kerülnek közös rangsorba vagy összesített pontszámba.
- A `ui/meshQualityDiagnosticPanel.js` a kiegészítő vizsgálatok metrikáit és findingjait is megjeleníti.
- M04 és M05 jelenleg önálló, tesztelt QAE szolgáltatás: az M04 a M09 validációs/becslési API-t használja, az M05 összehasonlítható, függetlenül ellenőrzött jelöltek ajánlási sorrendjét készíti. Ezek külön UI- és pipeline-bekötése még hátravan.

## 12. M04/M05 alkalmazásintegráció

- `../js/manufacturing/manufacturingWorkflow.js` – a M09 preflight eredményéhez csatolja a QAE M04 értékelést; ugyanazt a validációt és becslést használja, nem futtatja le újra.
- `adapters/manufacturingAssessmentAdapter.js` – opcionális `prepared` bemenettel a M09 preflight által már előállított validációt/becslést fogyasztja.
- `../js/importWorkspace.js` – a Mesh Repair jelöltlistáján megjeleníti a M05 minőségi összehasonlítást.
- `../import.html` – `repairStrategyAssessment` panel az M05 ajánlási állapotokhoz.
- `../css/importWorkspace.css` – M05 panel reszponzív stílusai.
- `../tests/manufacturing-pipeline.test.js` – M04 3D nyomtatási és lézeres preflight integrációs tesztek.
- `../tests/import-workspace-ui.test.js` – M05 UI-integrációs regressziós teszt.

**Biztonsági korlát:** M05 csak ajánlást mutat, nem választ és nem alkalmaz automatikusan. M04 QAE eredménye nem írhatja felül az M09 exportblokkolását.

## 13. Felhasználói elfogadási teszt

- `felhasznaloi_teszt.md` – a M02–M05 Mesh Quality integráció lépésenkénti böngészős elfogadási tesztje; tartalmazza a tesztadatok előkészítését, a tiszta/nyitott/javítható hálók elvárt eredményét, az M05 rangsor ellenőrzését, az M02/M03 előtte/utána panelt, a mobilnézetet és a visszajelzési sablont.

A teszt külön jelzi, hogy M04 jelenleg belső M09 preflight eredmény, nem külön felhasználói dashboard.

## 9. QAE S1 – első Core/API alapréteg

Ténylegesen létrehozva a feature ágon:
- `api/assessmentContracts.js` – kérés- és eredményszerződés ellenőrzése; kalibrálatlan eredményben tiltja a pontszámot.
- `core/assessmentContext.js` – verziózott, immutable futási kontextus.
- `core/assessmentOrchestrator.js` – regisztrált ellenőrzések sorrendtartó futtatása; kivétel vagy hiányos részvizsgálat esetén nem adhat PASS státuszt.
- `../tests/quality-assessment-orchestrator.test.js` – kontextus, szerződés, sikeres futás, üres ellenőrzéslista és hibás/hiányos futás tesztje.

A teszt bekerült a `npm run test:qae` parancsba. Ez az S1 alapozó része, nem jelenti az S1 teljes elfogadását: a profilregiszter, teljes hibamodell, futásazonosító-/eredménytörténet-tárolás és API-kompatibilitási kapuk még hiányoznak.


## 10. S1 profilregiszter
- `core/assessmentProfileRegistry.js` – verziózott, immutable QAE profilok regisztrálása, lekérése és domain szerinti listázása; pontozás és kalibráció aktiválása nélkül.
- `tests/quality-assessment-profile-registry.test.js` – verziókezelés, duplikáció, immutabilitás és nem kalibrált státusz.
- `core/assessmentOrchestrator.js` – opcionális profilregiszterből történő pontos profilfeloldás és domain-egyezés ellenőrzése.


## 11. S1 publikus API és finding szerződés
- `api/qualityAssessmentApi.js` – publikus QAE API: profilregisztráció, profillekérdezés, értékelésindítás és eredményvalidáció.
- `core/assessmentFinding.js` – egységes finding/kockázati mezők validációja és normalizálása.
- `tests/quality-assessment-api.test.js` és `tests/quality-assessment-finding.test.js` – API- és finding-szerződés regressziós tesztek.

## 2026-12-26 – S0–S3/S9 adapterbővítés

- `s0_m06_m09_audit.md`: M06–M09 tényleges API- és adatmodell-audit.
- `adapters/imageQualityAssessmentAdapter.js`: M06 tónus/alfa/felbontás/szegmentáció QAE adapter.
- `adapters/vectorGeometryAssessmentAdapter.js`: M07 compound path + M08 profilhíd QAE adapter.
- `adapters/parametricSceneAssessmentAdapter.js`: M08 Parametric Scene → Generic Asset → közös Geometry QA adapter.
- Tesztek: `quality-assessment-image.test.js`, `quality-assessment-vector.test.js`, `quality-assessment-parametric-scene.test.js`.
- `assessmentOrchestrator.js`: részvizsgálati findingok normalizálása az orchestrációs határon.

## 2026-12-26 – S6–S12 előkészítő szolgáltatások

- `core/assessmentInterpretation.js`: bizonyíték-hivatkozásos AI Interpreter kimeneti szerződés.
- `core/assessmentFeedback.js`: explicit elfogad/elutasít/módosít feedback rekord és injektált persistence adapter.
- `core/assessmentCalibration.js`: referencia-adathalmaz értékelése; csak candidate-pass/rejected státusz, automatikus kalibráció nincs.
- `ui/assessmentDashboardModel.js`: általános dashboard view-model, pontszám nélkül.
- `core/assessmentMonitor.js`: korlátos, memóriabeli monitoring; külső telemetria nincs.
- `core/assessmentAdapterRegistry.js`: verziózott adapterregiszter domain-szerződéssel.
- Teszt: `tests/quality-assessment-lifecycle.test.js`, `tests/quality-assessment-calibration.test.js`.

## 2026-12-26 – S5 pontozás és S8 jóváhagyási kapu

- `core/assessmentScoring.js`: severity-penalty alapú determinisztikus pontozás, csak profilhoz kötött és emberileg jóváhagyott kalibrációs tanúsítvánnyal.
- `core/assessmentCalibration.js`: candidate-pass riport és kritikus precision/recall ellenőrzés.
- `core/assessmentProfileRegistry.js`: validált profil csak megfelelő tanúsítvánnyal, scoring paraméterekkel és scoreEnabled=true állapottal regisztrálható.
- `core/assessmentOrchestrator.js`: pontszámot csak a regisztrált, tanúsítványos profil alapján számít; hiányos vagy ismeretlen finding esetén score=null marad.
- Teszt: `tests/quality-assessment-scoring.test.js`.

## 2026-12-26 – S5/S6/S9/S10/S11/S12 integrációs bővítés

- `core/assessmentScoring.js`: nyers pontformula és tanúsítványhoz kötött pontozás; a kalibráció a severity-súlyokat is összeveti a referencia expectedScore értékeivel.
- `core/assessmentInterpretation.js`: explicit provider-injektált interpreter szolgáltatás.
- `core/builtInAssessmentAdapters.js`: M06 image, M07 vector, M08 Parametric Scene, M09 manufacturing, mesh geometry és portrait relief beépített adapterek.
- `core/assessmentAdapterRegistry.js`: adapterválasztásból orchestrator-checkek készítése.
- `core/assessmentOrchestrator.js`: adapteralapú kérés, kalibrált pontozás és opcionális monitoring integrálva.
- `ui/assessmentDashboardModel.js`: általános dashboard modell és biztonságos DOM-renderer.
- `core/assessmentFeedback.js`: visszajelzési rekord ellenőrzése a persistence határán.


## 9. 2026-12-29 audit és lezárási dokumentumok

- `qae_2026-12-29_audit.md` – a QAE teljes branch-forráskód auditja, M06–M09 adapterleltár, AI Interpreter biztonsági megállapítások, CI/kalibráció/M13/M14 állapot és nyitott lezárási kapuk.
- `lezaro_teszteloi_lista.md` – kibővítve az AI Interpreter deployment hitelesítési, jogosultsági, rate-limit és request-size elfogadási kapuival.
- `README.md` – dokumentálja a dashboard score megjelenítésének fail-closed szabályát.
- `modositasi_naplo.md` – rögzíti a 2026-12-29 branch auditot, a dashboard score javítást és a még nem igazolt CI/UAT állapotot.
