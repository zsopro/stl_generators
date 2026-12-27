# PHR-00–PHR-27 – kódszintű leltár és megvalósítási audit

Dátum: 2026-12-27  
Repository: `zsopro/stl_generators`  
Ág: `feature/multicolor-3mf`  
Vizsgált commit: `2242d7604fa1b21165b5ed7682d465f23e35245a`  
Hatókör: PHR-00–PHR-27 specifikáció, modulforrások, UI, Worker, tesztek, workflow és csomagparancsok.

## 1. Auditmódszer és korlát

A Git-fa teljes, nem csonkolt bejárása megtörtént (758 bejegyzés). A PHR dokumentációs specifikációit, a Photo Restoration Studio forrásmoduljait, a PHR-hez tartozó teszteket, a `package.json` tesztparancsát és a GitHub Actions workflow-t vizsgáltuk. A forráskód-ellenőrzés a kiválasztott PHR fájlok teljes tartalmának olvasásán alapul.

Ez **statikus kódaudit és dokumentált CI-előzmény-ellenőrzés**, nem teljes helyi futtatás és nem valódi böngészős/mobilos elfogadási teszt. A vizsgált commiton a PHR workflow nem indult el, mert a workflow path-szűrője nem figyeli a `docs/**` fájlokat. A legutóbbi, PHR-kódot is érintő, dokumentált futás a `55dca9a` commiton a Photo Restoration Studio workflow-ban sikeres volt (run #53, success); ez nem bizonyítja automatikusan a jelenlegi audit commit állapotát.

Státuszszabály:
- **MEGVALÓSÍTOTT – teszttel alátámasztott:** a kód és célzott teszt is létezik; a teszt konkrét szerződést igazol.
- **RÉSZLEGES:** a kódmag létezik, de integráció, UI, minőség vagy eszközteszt hiányzik.
- **ELŐKÉSZÍTETT:** szerződés/adapter vagy váz létezik, működő szolgáltatás nincs.
- **HIÁNYZIK:** a specifikált képességnek nem találtunk tényleges implementációt.
- **NEM IGAZOLT:** dokumentált korábbi CI van, de a jelenlegi commitra nincs friss futás.

## 2. Repo- és fájlleltár

A PHR alkalmazáskód a `photo-restoration-studio/` alatt található. A modulhatárok a következők:

| Rész | Tényleges fájlok | Fő szerep |
|---|---|---|
| UI és belépés | `index.html`, `photo-restoration-studio.css`, `ui/controller.js`, `ui/comparisonModel.js`, `ui/comparisonViewer.js`, `ui/colorMaskEditor.js` | betöltés, vezérlés, A/B/C, összehasonlítás, kézi maszk |
| Core | `core/contracts.js`, `core/pipeline.js`, `core/classicalPipeline.js`, `core/entitlements.js`, `core/export.js`, `core/exportBundle.js` | adat- és job-szerződés, két pipeline, jogosultság, export |
| Diagnosztika | `analysis/diagnostics.js`, `damageDetectors.js`, `damageComponents.js`, `contentProtection.js`, `faceProtectionAdapter.js` | képi statisztika, sérülésjelölt, komponensszűrés, védőmaszk |
| Feldolgozás | `processing/classical.js`, `classicalAdvanced.js`, `localContrast.js`, `maskOps.js`, `localRepair.js`, `patchRepair.js`, `referenceColor.js`, `tiles.js`, `tiledProcessor.js` | tónus, zaj, élesítés, maszk, lokális/patch javítás, színtranszfer, csempézés |
| Változatok | `variants/planner.js` | A/B/C stratégiák |
| Minőség | `quality/preservation.js`, `quality-gate.js`, `restorationGate.js`, `regionMetrics.js`, `repairMetrics.js` | geometriai, védett pixel és sérülési régió mérés |
| Színezés | `colorization/palette.js`, `semanticColorizer.js` | explicit osztálymaszkos becsült színezés |
| Worker | `workers/restoration.worker.js`, `automaticVariants.worker.js`, `classicalRestoration.worker.js` | fő pipeline és klasszikus pipeline Worker belépő |
| AI | `ai/consent.js`, `providerClient.js`, `restorationProfiles.js`, `aiOrchestrator.js` | explicit hozzájárulás és backend kliensszerződés |
| Tesztadat | `testing/goldenCorpus.js` | determinisztikus szintetikus képek és ismert maszkok |

A manifestben regisztrált File-ID-k és a tényleges fájlok nagyrészt megfeleltethetők. Két fontos figyelmeztetés: a `photo-restoration-studio.js` a manifest szerint legacy/nem betöltött kompatibilitási fájl; továbbá a két párhuzamos pipeline (`core/pipeline.js` és `core/classicalPipeline.js`) külön felelősségű, és a UI az elsőt hívja.

## 3. PHR-00–PHR-27 státusztábla

| Szakasz | Kódban megtalálható | Igazolt rész | Valós státusz |
|---|---|---|---|
| PHR-00 | Studio HTML/CSS, navigációs regisztráció, közös fejléc | feltöltés, vezérlők, kategória, fejléc szerződés teszt | **MEGVALÓSÍTOTT alap**; valódi böngészős aktuális commit teszt nem futott |
| PHR-01 | `analysis/diagnostics.js` | statisztika, luminancia, kontraszt, élességi proxy, clipping, heurisztikus jelöltmaszk | **RÉSZLEGES** – nem teljes tartalom- és sérülésdiagnosztika |
| PHR-02 | `processing/classical.js`, `variants/planner.js`, `core/pipeline.js` | medián, tónus, élesítés, A/B/C változat | **RÉSZLEGES** – A/B/C változik, de a különbség nem kizárólag javítási stratégia |
| PHR-03 | `colorizeHeuristic`, `referenceColor.js`, `semanticColorizer.js` | globális tónusbecslés, Lab statisztikai referencia-transzfer, explicit maszkos paletta | **RÉSZLEGES** – nincs automatikus szemantikai szegmentálás |
| PHR-04 | explicit protected mask és detekcióadapter | vászon/alpha/védett pixel ellenőrzés | **RÉSZLEGES** – nincs beépített arcdetektor/arcazonosság |
| PHR-05 | `quality-gate.js`, `restorationGate.js`, régiómetrikák | geometriai, alpha és explicit védett pixel kapu | **RÉSZLEGES** – a fő UI pipeline gate-je nem mér restaurálási minőséget |
| PHR-06 | `tiles.js`, `tiledProcessor.js`, Worker fájlok | tile helper és cancel protokoll unit tesztje | **RÉSZLEGES** – fő pipeline/UI útvonal nem általánosan csempézett |
| PHR-07 | `editors/detailedRepair.js` | kör ecsetes maszk és maszkolt mediánjavító core | **RÉSZLEGES** – külön szerkesztő UI és fő pipeline integráció hiányos |
| PHR-08 | `editors/expertDocument.js` | nem roncsoló maszk-rétegmodell, visibility, undo/redo | **ELŐKÉSZÍTETT CORE** – teljes szerkesztő UI, projektmentés és jogosultsági backend hiányzik |
| PHR-09 | `core/export.js`, `exportBundle.js` | PNG és JSON manifest export helper | **RÉSZLEGES** – projektmentés/visszatöltés és export-integráció teljes elfogadása hiányzik |
| PHR-10 | PHR tesztcsomag és workflow | unit/regressziós tesztcsoportok | **RÉSZLEGES** – a jelenlegi audit commiton nincs friss PHR workflow futás |
| PHR-11 | `entitlements.js`, AI consent | kliensoldali capability és consent teszt | **RÉSZLEGES** – nem szerveroldali hozzáférés- és fizetésvédelem |
| PHR-12 | `correctGamma`, `stretchTone`, `normalizeTone` | gamma, percentilis tónusnyújtás | **RÉSZLEGES** – CLAHE/LAB-Luma és színkezelés nincs |
| PHR-13 | median, bilateral, edge-aware sharpen, local contrast | determinisztikus operátorok és alpha/maszk tesztek | **RÉSZLEGES** – nincs BM3D/NLM/Wiener vagy modern modell |
| PHR-14 | karc/por/gyűrődés jelölt-detektorok | többirányú karc, impulzus és crease jelöltek | **RÉSZLEGES** – heurisztikus, nincs valós corpusra kalibrálva |
| PHR-15 | morfológia, maszkkombinálás, védett régiók | dilate/erode/open/close, threshold, protect | **MEGVALÓSÍTOTT alapszint** |
| PHR-16 | `repairMaskedLocal` | távolság szerinti többoldali mintavétel, területkorlát, uncertainty | **RÉSZLEGES** – kis hibákra, textúra/struktúra rekonstrukció nincs |
| PHR-17 | Lab global statistics transfer | referencia színkarakterének átvitele | **RÉSZLEGES** – nem objektumszintű, nem eredeti szín visszaállítása |
| PHR-18 | `evaluateRestoration` | canvas, alpha, védett pixelek | **RÉSZLEGES** – szemantikai/arcazonossági ellenőrzés nincs |
| PHR-19 | `classicalPipeline.js` | AI-mentes külön integrált API, manifest, opciók, abort és tile opcionálisan | **RÉSZLEGES** – UI fő útvonal nem ezt használja |
| PHR-20 | `damageDetectors.js` | multi-directional, width-aware karc, dust és crease | **RÉSZLEGES** – teljes kalibráció, valós negatív minták hiányoznak |
| PHR-21 | `damageComponents.js` | 8-kapcsolatú komponensanalízis, terület/aspect/confidence filter | **MEGVALÓSÍTOTT alapszint** – bounding-box-alapú maszk visszaépítésnél pontosságvesztés lehet |
| PHR-22 | `localRepair.js` | szimmetrikus lokális súlyozott mintavétel, area cap, uncertainty | **RÉSZLEGES** – kis foltok, nem strukturált textúra |
| PHR-23 | `patchRepair.js` | korlátozott source-patch exemplar keresés | **RÉSZLEGES/kísérleti** – nincs PatchMatch, többskálás keresés, védett patch-forrás ellenőrzés |
| PHR-24 | `contentProtection.js`, `faceProtectionAdapter.js` | explicit téglalap/poligon és külső detekció validálása | **RÉSZLEGES** – automatikus arcdetektálás/landmark/szemantikai szegmentálás nincs |
| PHR-25 | palette és semanticColorizer, colorMaskEditor UI | bőr/haj/ruha/háttér kézi ecsetmaszk, becsült palettaszínezés | **RÉSZLEGES** – nincs automatikus objektumosztályozás, színkonzisztencia-modul hiányzik |
| PHR-26 | `repairMetrics.js`, `regionMetrics.js`, `restorationGate.js` | ground-truth régió MAE, clean drift, protected pixels, alpha/canvas | **RÉSZLEGES** – ezek a metrikák nem teljesen vannak bekötve a fő A/B/C quality gate-be |
| PHR-27 | Worker fájlok, UI A/B/C, golden fixture és regressziók | worker üzenetvázak, megszakítási logika, szintetikus fixture és manifest | **RÉSZLEGES** – valós böngészős/mobil teszt, nagy képes stresszteszt, valós golden corpus és teljes UI elfogadás hiányzik |

## 4. Kritikus kódszintű megállapítások

### PHR-AUD-001 – Két pipeline van, a fő UI nem a klasszikus integrált pipeline-t használja
- A Studio vezérlője a `runAutomaticRestoration` függvényt használja a `core/pipeline.js` fájlból.
- A `core/classicalPipeline.js` külön, gazdagabb PHR-19 útvonal, amely sérülésosztályokat, explicit jóváhagyott javítási maszkot, védőmaszkot, tile opciót és külön restoration gate-et kezel.
- Ez funkcionális kettősséget, eltérő minőségi jelentést és tesztelési bizonytalanságot okoz.
- **Javaslat:** egyetlen canonical orchestrator legyen. A PHR-20–26 képességeket adapterekkel kell integrálni, nem a két pipeline párhuzamos bővítésével.

### PHR-AUD-002 – A fő quality gate nem restaurálási quality gate
- `quality/quality-gate.js` az `evaluateQuality` függvényben a `verifyPreservation` kimenetére támaszkodik.
- `verifyPreservation` azonos vászon esetén `passed:true` értéket ad, a pixel-MSE-t csak megjeleníti.
- Következmény: minden azonos méretű kép geometriai kapuja átmehet akkor is, ha a javítás rosszabb, túl erős vagy a sérülést nem távolította el.
- A külön `restorationGate.js` erősebb védett pixel/alpha ellenőrzést végez, de a fő A/B/C planner `evaluateQuality`-t használja.
- **Súlyosság: KRITIKUS.** A UI „accepted” jelzése jelenleg nem értelmezhető restaurálási sikernek.

### PHR-AUD-003 – A PHR-20–27 által tervezett „csak sérülésmaszkban módosíts” elv nem teljesül minden A/B/C útvonalon
- A planner először korlátozott maszkon végez javítást, de utána a bilateral denoise, local contrast, sharpen és tone műveletek a teljes képen futnak.
- A kézzel védett pixeleket a végén visszaállítja, de a nem védett, ép területek nagy része is megváltozhat.
- A dokumentált PHR-27 mérőszámok szerint a javított, zajszűrt, tónusmódosított és élesített pixeleket külön kell jelenteni. A planner jelenleg csak a reconstructedPixels és a denoisedAndTonePixels összevont mezőt adja, a denoise/tone/sharpen műveleteket nem különíti el.
- **Súlyosság: KRITIKUS.** Az általános képjavítás és a sérülésrekonstrukció eredménye nem különül el megfelelően a fő UI útvonalon.

### PHR-AUD-004 – A toneEnhance alapértelmezés eltér a dokumentált PHR-27 döntéstől
- A PHR-20–27 napló szerint a globális tónusnormalizálás kikerült az alapértelmezett A/B/C folyamatból, külön opt-in maradt.
- A `variants/planner.js` azonban `options.toneEnhance !== false` feltételt használ, tehát ha az opció hiányzik, a tónusnormalizálás bekapcsol.
- A fő `core/pipeline.js` manifestben a `toneEnhance` csak true-ként kerül rögzítésre, máskülönben false-ként látszik, miközben a planner hiányzó értéknél engedélyezi.
- **Súlyosság: KRITIKUS.** Kód és dokumentáció ellentmondása, manifest félrevezető lehet.

### PHR-AUD-005 – A csempéző feldolgozás tesztjei nem bizonyítják a valós tile seam/edge minőséget
- Két külön tile implementáció van: `tiles.js` és `tiledProcessor.js`.
- A tesztek főként identitásfeldolgozást, dimenziót, progress-t, budgetet és abortot ellenőriznek.
- A `processImageTiled` középső core tile területét másolja vissza; nincs blending az átfedő részek között. Ez determinisztikus, de a konvolúciós algoritmusoknál csak akkor seam-mentes, ha a halo/overlap megfelelő az adott kernelhez.
- A fő planner nem általánosan delegál tile API-ra; a klasszikus pipeline csak néhány operátornál opcionálisan teszi.
- **Súlyosság: MAGAS.** Egyesítsük a tile engine-t, operátoronkénti halo-szerződéssel és seam tesztekkel.

### PHR-AUD-006 – Patch Repair védelmi korlátai
- A `repairWithSourcePatches` korlátozott keresésű, pixelenként exemplar mintát keres; nem PatchMatch.
- A patch kiválasztásnál nincs explicit protectedMask-paraméter, így védett tartalomrégióból is származhat exemplar.
- A javítási maszk méretkorlátja nagyon szigorú; csak kísérleti, kis régióra.
- A PHR-23 tervben említett többskálás PatchMatch, textúra/élfolytonosság és arc/ismétlődő mintázat védelme nem teljes.
- **Súlyosság: MAGAS.** Patch repair csak explicit opt-in kísérleti funkció maradjon, amíg a forrás-patch védelem és varrat QA nincs meg.

### PHR-AUD-007 – PHR-24 nem tartalmaz automatikus arcdetektálást
- `contentProtection.js` explicit user rectangle/polygon maszkot készít.
- `faceProtectionAdapter.js` külső detektor által szolgáltatott bounding boxokat validál, confidence küszöbbel és user review-val.
- Egyik modul sem detektál önállóan arcot, landmarkot, szemet, szájat, hajat vagy ruhát.
- **Súlyosság: MAGAS.** A felületnek nem szabad automatikus arcvédelmet sugallnia.

### PHR-AUD-008 – PHR-25 szemantikus színezés csak kézi maszkra támaszkodik
- A `semanticColorizer.js` explicit osztálymaszkokat fogad, palettaszínnel tintel és becslésként jelöli az eredményt.
- Nincs automatikus szemantikus szegmentálás, automatikus osztályfelismerés vagy `colorConsistency.js` implementáció.
- A kézi ecset UI osztálymaszkokat ad; a színezés becslésként van jelölve.
- **Súlyosság: KÖZEPES/MAGAS.** A „semantic” elnevezés a kódnál nagyobb képességet sugallhat; UI-ban „kézi osztálymaszkos palettaszínezés” legyen.

### PHR-AUD-009 – Golden Corpus jelenleg szintetikus és egyszerű
- `testing/goldenCorpus.js` procedurális, photo-like gradiens/zaj/vignette/checker mintát és karc/por/gyűrődés maszkot generál.
- A teszt ellenőrzi determinisztikusságot és a MAE számítást.
- Nincs benne valódi portré, arc, haj, bőr, ruha, filmgrain, papírtextúra, fading, tintafolt, repedésháló vagy valós optikai degradáció.
- A `scoreRestoration` cleanRegionMae a clean terület és clean kép közötti eltérést számolja, ami alkalmas clean drift mérésére.
- **Súlyosság: MAGAS.** A Golden Corpus első szintű szintetikus tesztfixture, nem restaurálási minőséget validáló Golden Corpus.

### PHR-AUD-010 – A/B/C profilok nem felelnek meg teljesen a dokumentált szemantikának
- A három profil eltérő threshold, radius, denoise, sharpen, local contrast, tone erősséget használ.
- A PHR-20–27 terv szerint az A/B/C különbségének a detektálási és rekonstrukciós stratégiából kell erednie, nem tónuseltolásból.
- A jelenlegi A/B/C különbség jelentős része globális denoise/local contrast/sharpen/tone erősségből származik.
- **Súlyosság: MAGAS.** Újra kell tervezni úgy, hogy A/B/C elsősorban sérülésosztály és rekonstrukciós stratégia szerinti eltérést jelentsen.

### PHR-AUD-011 – Kliensoldali entitlement nem fizetési védelem
- `authorize` a kliens által átadott entitlement listát ellenőrzi.
- Ez megfelelő UI/capability gate, de nem akadályozza meg a klienskód manipulálását.
- AI consent adapter létezik, backend endpoint viszont nincs ebben a statikus projektben.
- **Súlyosság: MAGAS.** Éles fizetős funkció előtt szerveroldali jogosultságellenőrzés kötelező.

### PHR-AUD-012 – AI adapter csak backend kliensszerződés, nincs éles AI szolgáltatás
- Consent, A/B/C profile, same-origin backend kliens és orchestrator implementálva.
- A backend hiányában az endpoint 404-et adhat; nincs provider, model weights, ONNX Runtime Web, Transformers.js vagy külső restauráló modell integrálva.
- **Státusz: ELŐKÉSZÍTETT.** Nem működő AI restaurálási funkció.

### PHR-AUD-013 – Export és projektkezelés részleges
- PNG blob és letöltés helper, JSON manifest helper létezik.
- Nincs teljes projekt save/load, fájlverziózás, szerkesztési history export/import és reprodukálható project roundtrip teszt.
- **Státusz: RÉSZLEGES.**

### PHR-AUD-014 – A tesztlefedettség nem teljes PHR-00–27 elfogadás
- Van PHR-00, PHR-01–11, PHR-12–19, advanced, classical advanced, rebuild, variants, AI, golden corpus, calibration, UI/performance tesztfájl.
- A tesztek sok szerződést és kis szintetikus képet fednek le, de nem minden fázisnak van önálló, teljes elfogadási tesztje.
- Nincs aktuális mobil/desktop browser E2E bizonyíték, valódi nagy fotós terhelés és vizuális emberi A/B/C értékelés.
- A jelen audit commiton a workflow path filter miatt a dokumentációs commit nem indított PHR workflow-t.
- **Státusz: RÉSZLEGES / aktuális CI NEM IGAZOLT.**

## 5. Tesztleltár

A PHR workflow a következő parancsot futtatja: `npm run test:photo-restoration`.

A script a következő csoportokat fogja össze:
- PHR-00 navigáció/UI;
- PHR-01–11 diagnosztika, klasszikus alapoperátorok, A/B/C, entitlement;
- PHR-06–08 tile helper, részletes maszk, ExpertDocument;
- PHR-12–13 klasszikus fejlett operátorok;
- PHR-14–19 detektor, maszk, local repair, reference color, quality gate és klasszikus pipeline;
- PHR-20–27 komponens, content protection, patch repair, repair metrics, színező, planner és fő pipeline;
- UI/performance helper, tile budget/abort, külső detekció adapter;
- synthetic Golden Corpus és régiókalibráció;
- AI consent és backend kliensszerződés.

**Korábbi, dokumentált PHR CI:** `55dca9a6e6dfcbf807649596e04e2af5d849cdfb`, Photo Restoration Studio run #53, completed/success.  
**Auditált dokumentációs commit:** `2242d7604fa1b21165b5ed7682d465f23e35245a`, a PHR workflow nem szerepel a commit workflow-run listájában; a jelenlegi állapot CI-je ezért nem igazolt.

## 6. Prioritásos hibajegyzék a benchmark előtt

### P0 – Minőségi és tartalmi biztonsági blokkolók
1. A fő quality gate ne jelentsen restaurálási sikert pusztán azonos vászon miatt. Külön status: `preservationPassed`, `repairQualityMeasured`, `repairImproved`, `acceptedForExport`.
2. A javítás, denoise, tone, sharpen és colorize pixelhatását külön számolni és a manifestben rögzíteni.
3. Tisztázni a toneEnhance defaultot; a PHR-27 döntés szerint csak opt-in.
4. A fő pipeline és classicalPipeline összevonási tervét rögzíteni, majd egy canonical orchestratorra migrálni.
5. A/B/C profilok a dokumentált repair strategy-ket képviseljék, ne egyszerűen erősebb globális képmanipulációt.

### P1 – Algoritmus- és integrációs hiányok
6. Sérülésosztályonkénti detektor kalibrálás valós és szintetikus képeken; false positive/negative mérés.
7. Patch repair védett exemplar forrás, patch boundary blending és textúra/él QA.
8. Tile engine összevonása, kernel halo, varrat teszt, valódi nagy képes benchmark.
9. PHR-24 automatikus arcdetektor/landmark csak külön adapterként; addig explicit kézi védelem.
10. PHR-25 kézi maszk: radír, undo, feather/refine, mask edge QA; automatikus szemantikus szegmentálás csak külön benchmark után.
11. PHR-07/08 editor UI, projektmentés és visszatöltés.
12. PNG + manifest export végponttól végpontig tesztelve.

### P2 – Benchmark és modernizáció
13. Golden Corpus bővítése licencelt valós képekkel és szintetikus sérülésmaszkokkal; arc/textúra/tónus/sérülésosztály szerinti rétegzés.
14. Összehasonlító prototípus: median, bilateral/guided, NLM/BM3D jelöltek, modern denoiser/deblur/inpainting adapterek, Photon/OpenCV.js/ONNX runtime.
15. Mobil/desktop CPU/WASM/WebGPU képességmátrix és erőforrásmérés.
16. Vak emberi A/B/C teszt és restaurálási szakértői elfogadás.

## 7. A benchmark előtt javítandó alaparchitektúra

**Javasolt canonical adatfolyam:**

1. immutable source + normalized working buffer;
2. diagnosztika és degradációs osztályozás;
3. damage candidate masks + confidence;
4. protected content masks;
5. user approval / repair policy;
6. repair operator (csak approved mask);
7. separate denoise / tone / sharpen / color layers, külön kapcsolóval és külön változásstatisztikával;
8. restoration QA + preservation QA;
9. rollback vagy elutasítás;
10. manifest és export.

A benchmarknak a klasszikus és modern módszereket ugyanazon adapter-szerződés mögött kell futtatnia. A PHR-00–27 meglévő implementációit nem töröljük; előbb a duplikált pipeline-okból canonical útvonalat alakítunk ki, és a régi operátorokat referencia/backup adapterként megtartjuk.

## 8. Auditlezárás

- **Kódszintű leltár:** elkészült a PHR-00–27 teljes dokumentált szakaszaira és a repo PHR moduljainak feltárt állományaira.
- **Képességstátusz:** a táblázatban különválasztva a megvalósított alapszint, részleges, előkészített és nem igazolt állapot.
- **Kritikus hibák:** 5 P0/P1 jellegű minőségi és pipeline kockázat, további integrációs és validációs hiányok.
- **Tesztállapot:** a korábbi PHR CI sikeres volt, de az audit commiton friss PHR futás nem igazolt.
- **Nem történt:** algoritmusok átírása vagy törlése; ez most leltár és hibafeltárás.
- **Következő munkacsomag:** P0 blokkolók javítása és canonical pipeline; csak ezután érdemes összehasonlító prototípus-benchmarkot indítani.

