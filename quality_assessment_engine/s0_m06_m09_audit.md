# QAE S0 – M06–M09 integrációs audit

**Dátum:** 2026-12-26  
**Branch:** `feature/multicolor-3mf`  
**Audit jellege:** forráskód- és interfész-audit; nem helyettesíti a futtatott teszteket vagy a gyártási validációt.

## Vezetői összefoglaló

Az M06–M09 modulokban több újrafelhasználható, verziózott API található. A QAE feladata ezek adapteres összekötése, nem a képelemzés, a 2D topológia, a 3D geometriai kernel vagy a gyártási pipeline újbóli implementálása.

| Modul | Tényleges forrás / szerződés | QAE felhasználási mód | Audit eredménye |
|---|---|---|---|
| M06 – Image Analysis | `js/imageAnalysis.js`: `analyzeImage(image, options)`, tónuseloszlás, alfa- és szegmentációs statisztikák | Új `imageQualityAssessmentAdapter.js` | Adapter elkészült; a blur/noise/sharpness metrikák nem állnak rendelkezésre, ezért explicit unsupported |
| M06 – M06 → M07 átadás | `js/imageAnalysisVectorAdapter.js`: M06 régiók és gyűrűk átalakítása Vector Document v9 compoundPath objektummá | S3 vector adapter a M07/M08 hídon keresztül validál | Meglévő átadási útvonal; forrásmutáció-mentességi teszt hozzáadva |
| M07 – Vector Engine | `js/vector/compoundPathValidator.js`, `js/vector/vectorToCompoundProfile.js`, Vector Document v9; külső kontúrok és lyukak parent kapcsolata | Új `vectorGeometryAssessmentAdapter.js` | Adapter elkészült; a nyitott/nem konvertálható profil nem kaphat PASS-t |
| M08 – Parametric 3D | `js/parametric3d/vectorGeometryIntegration.js`, Parametric Scene v1, Manifold kernel, Generic Asset adapter | S9 Parametric Scene adapter a Generic Asset + közös Geometry QA útvonalon | Adapter elkészült; a forrásjelenetet nem módosítja |
| M09 – Manufacturing Pipeline | `js/manufacturing/manufacturingWorkflow.js`: `prepare()`, `exportArtifact()`; gép-, anyag- és job-szerződések | Meglévő `manufacturingAssessmentAdapter.js` | A QAE adapter a validátort és a becslést újrahasználja; a becslés nem slicer- vagy fizikai gyártási garancia |

## A már meglévő QAE alapok

- `core/assessmentResult.js`: verziózott eredményboríték, pontszám nélkül.
- `core/assessmentContext.js`, `assessmentOrchestrator.js`, `assessmentProfileRegistry.js`: futási kontextus, sorrendtartó futtatás és verziózott profilregiszter.
- `api/assessmentContracts.js`, `api/qualityAssessmentApi.js`: publikus API és szerződésvalidáció.
- `core/assessmentFinding.js`: finding/risk normalizáció; az orchestrator határán mostantól egységesíti a részvizsgálatok findingjait, és hibás finding esetén incomplete eredményt ad.
- Mesh adapterek: alap geometria, részletes geometria, felületi orientáció, önmetszés, falvastagság, nyomtathatósági elővizsgálat.
- M04 manufacturing adapter, Mesh Repair előtte/utána összehasonlítás, stratégia-összehasonlítás és diagnosztikai panel.

## Feltárt korlátok és döntések

1. **M06:** a tónus szórása nem azonos az élességgel; a régiószám nem minőségi pontszám. A QAE nem talál ki blur/noise mérést.
2. **M07:** a compound profile sikeres konverziója nem bizonyít lézeres toolpath ütközésmentességet vagy objektumok közötti Boolean-uniót.
3. **M08:** a Parametric Scene mesh validációja nem bizonyít falvastagságot, önmetszésmentességet vagy gyárthatóságot.
4. **M09:** a preflight és a becslés nem helyettesíti a szeletelőt és a próbagyártást.
5. **Pontozás:** az összes jelenlegi QAE profil kalibrálatlan. A pontszámítás tiltva marad az S8 validációs kapu teljesüléséig.
6. **AI:** determinisztikus mérési eredményből lehet magyarázatot készíteni, de AI-következtetés csak külön provider-szerződéssel és bizonyíték-visszakövetéssel vezethető be.
7. **Mesh Repair:** az IMR független verifierének elsőbbsége és az ötödik szakasz felhasználói jóváhagyásának elhalasztása változatlan.

## S0 elfogadási kapu

- [x] M06–M09 fő API-k és adatmodellek azonosítva.
- [x] A QAE újrahasznosítja a meglévő M06/M07/M08/M09 motorokat.
- [x] Hiányzó QAE adapterek közül M06 Image, M07 Vector és M08 Parametric Scene adapter elkészült.
- [x] A célzott adaptertesztek bekerültek a `test:qae` parancsba.
- [ ] A friss QAE GitHub Actions futás zöld eredménye még nem igazolt.
- [ ] A teljes M06–M09 regresszió és böngészős elfogadási teszt még külön ellenőrzendő.

**S0 állapot:** az audit és az adaptertervezési munka megvalósított; az elfogadás CI- és regressziós eredményhez kötött.
