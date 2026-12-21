# Photo Restoration Studio – meglévő komponensek feltárása

Dokumentumazonosító: PHR-AUDIT-001  
Fő specifikáció: PHR-SPEC-000  
Fájl- és függőségi jegyzék: PHR-MANIFEST-001

Vizsgált ág: `feature/multicolor-3mf`  
Vizsgálat: Git-fa, meglévő modulok, tesztek, katalógus és navigáció.

## Újrahasznosítható elemek

| Komponens | Meglévő szerep | Tervezett felhasználás | Megjegyzés |
|---|---|---|---|
| `js/image/imagePipeline.js` | Böngészős raszterbeolvasás és tónus-/dither feldolgozás | forrásdekódolás és opcionális előfeldolgozó adapter | Nem restaurációs motor; a crop/rotate opciók a restaurációs úton alapból tiltottak |
| `js/imageAnalysis.js` | RGBA-alapú tónus-, szegmentációs és képi elemzés | diagnosztikai feature adapter | A meglévő elemzési célok nem azonosak a fotósérülés-felismeréssel |
| `js/imageAnalysisAdapter.js` | M05/M06 közötti másoló adapter | immutable pixelbuffer átadás mintája | Hasznos adatvédelmi és változatlansági minta |
| `js/imageAnalysisWorker.js` | M06 elemzés Workerben | diagnosztikai Worker minta | Üzenetprotokollt bővíteni kell progress eseményekkel |
| `js/imageAnalysisWorkerClient.js` | Worker indítás, fallback és cancel | Worker kliens mintája | A PHR saját request/cancel azonosítókat használjon |
| `portrait-relief-studio/core/portraitImageEngine.js` | Pure JS RGBA előkészítés, crop, transform, hisztogram | algoritmikus szervezés és buffer-validáció mintája | A crop/transform nem másolható automatikusan a fidelity-kritikus restore útvonalba |
| `portrait-relief-studio/core/portraitImageWorkerClient.js` | Portré pipeline Worker és main-thread fallback | nagy képes feldolgozás mintája | A restauráció külön domain és API marad |
| `js/operationFeedback.js` | Közös nem modális futás/siker/hiba állapot és százalékos visszajelzés | Operation Progress integráció | Jelenlegi DOM hostja `.editor-main`-t keres; a generikus API bővítése szükséges, nem oldal-specifikus DOM-függés |
| `js/core/ui/PlatformHeader.js` + `headerBootstrap.js` | Közös platformfejléc | Képjavító oldal fejléc | Meglévő konfiguráció használható |
| `js/workshopNavigation.js` | Közös Műhely főág navigáció | új Kép kategória | Adatvezérelt katalógus |
| `data/toolDirectory.json` | Műhely kategóriák és eszközök | Kép főág + Képjavító Studio útvonal | Fő navigáció forrása |
| `js/projectRepository.js` | Helyi projektmentési API | későbbi restaurációs projekt wrapper | PHR-09 előtt nem szabad képfájl-blob sémát feltételezni |
| `js/imageAnalysisPersistence.js` | M06 elemzési eredmény szerializálása | typed-array metaadatkezelési minta | Nem kész restaurációs projektformátum |

## Meglévő tesztelési alapok

- `tests/image-analysis.test.js`
- `tests/image-analysis-adapter.test.js`
- `tests/image-analysis-performance.test.js`
- `tests/image-analysis-persistence.test.js`
- `tests/operation-feedback.test.js`
- `tests/platform-header.test.js`
- `tests/platform-design-system.test.js`
- `tests/project-manager-ui.test.js`

A PHR tesztek nem helyettesítik ezeket; külön célzott regressziós csomagként egészítik ki.

## Hiányzó, új fejlesztések

1. Fotó-restaurációs domain modell és verziózott job schema.
2. Sérüléstípus-diagnosztika és lokalizált damage mask.
3. Konzervatív, AI nélküli inpainting és karc-/repedésjavítás.
4. Tükröződés és nem egyenletes megvilágítás korrekció.
5. De-blur, zajcsökkentés és részlet-visszaállítás.
6. Külön színező motor és színbizonytalansági modell.
7. A/B/C variánsstratégia.
8. Composition/identity preservation verifier.
9. Confidence map és Quality Gate.
10. Tiled image processing, seam control és memória-korlátok.
11. Új, közös Operation Progress event stream és részletes, hozzáférhető napló.
12. Referenciakészlet, mesterségesen sértett képpárok és regressziós pontozás.

## Fontos biztonsági korlát

A meglévő képfeldolgozó pipeline képes crop, forgatás és tükrözés végrehajtására. A Photo Restoration Studio helyreállítási szerződésében ezek nem lehetnek automatikus műveletek. A forrás és a feldolgozott kép koordinátarendszerét végig nyomon kell követni.


## Platformfejléc – konkrét integráció

A Képjavító Studio a meglévő közös fejlécet használja: js/core/ui/PlatformHeader.js, js/core/ui/PlatformBrand.js, js/core/ui/headerBootstrap.js, js/core/ui/headerConfigs.js, css/studioHeader.css és css/platform-brand.css. A Kép főágba visszavezető link célja ./category.html?category=image. Az oldal saját CSS-e nem definiálhatja újra a logót vagy a fejléc navigációját.