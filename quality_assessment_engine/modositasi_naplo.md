# QAE módosítási napló

## 2026-12-15 – Mesh Quality Assessment Integration / első vertical slice

- Friss branch audit: a QAE könyvtárban korábban csak a három specifikációs dokumentum létezett; QAE forráskód nem volt.
- Új core/assessmentResult.js: verziózott eredményboríték, lefedettség, findingok és korlátozások; a pontszám explicit módon nem számított.
- Új adapters/meshGeometryAdapter.js: a meglévő Intelligent Mesh Repair analyzeMeshPatterns() függvényét használja, nem másolja le a topológiai algoritmust.
- Új tesztek zárt tetraéderre, nyitott felületre, több komponensre, hibás bemenetre és forrásmutáció-mentességre.
- npm run test:qae tesztparancs hozzáadva a projekt tesztláncához és külön GitHub Actions workflow készült.
- A kritikus nem-manifold megállapítás blocked státuszt eredményez; a több összefüggő komponens önmagában csak tájékoztató jellegű.
- Új results/assessmentComparison.js: azonos profilú, teljes értékelések előtte/utána összevetése, javult/romlott/vegyes/változatlan állapotokkal.
- Új adapters/meshRepairAssessmentAdapter.js: a Mesh Repair forrás- és candidate hálóját külön értékeli a közös Geometry QA adapterrel; nem módosít hálót és nem helyettesíti a független verifierét.
- Külön regressziós tesztek az eltűnő, megjelenő és nem összehasonlítható hibákra.
- Korlát: ez még nem teljes QAE Core; nincs profilkezelő, orchestrator, pontozás, UI, manufacturing QA vagy M06–M09 platformadapter.
- A Mesh Repair 5. szakasz felhasználói elfogadása elhalasztva; ez a QAE vertical slice fejlesztését nem blokkolja.


## 2026-12-19 – Mesh Quality Assessment Integration / diagnosztikai és utóértékelési réteg

- Új `core/meshRepairAssessmentWorkflow.js`: a QAE wrapper ellenőrzi, hogy a jelölt sikeres, azonosított IMR verifier-eredménnyel rendelkezik-e, majd a session szabályos `applyCandidate()` művelete után automatikusan lefuttatja az előtte/utána Geometry QA-t. Az IMR eredeti életciklusa és verifiere változatlan marad.
- Új `ui/meshQualityDiagnosticPanel.js`: DOM-alapú diagnosztikai panel és tiszta view-model; a javítás előtti/utáni állapotokat, metrikákat, findingokat, változásokat és korlátozásokat jeleníti meg. A DOM-szövegek `textContent`-tel kerülnek be, nem felhasználói tartalomként értelmezett HTML-ként.
- Új `tests/quality-assessment-diagnostic-panel.test.js`: view-model, pontszám nélküli megjelenítés, sikeres verifier utáni automatikus értékelés és nem ellenőrzött jelölt tiltásának tesztje.
- A `test:qae` script bővült az új modulok szintaxisellenőrzésével és a diagnosztikai integrációs teszttel.
- A QAE panel nem ad nyomtathatósági minősítést, nem helyettesíti a független verifier-t, és nem kér felhasználói jóváhagyást.
- A Mesh Repair 5. szakasz felhasználói visszaigazolása továbbra is elhalasztva; a fejlesztés ezt a döntést nem változtatja meg.
- Következő integrációs feladat: a Mesh Repair tényleges felületén a QAE workflow és panel bekötése, majd teljes QAE + IMR regressziós futtatás.
- A GitHub Actions `QAE Mesh Quality` futás a javított ágon sikeres: 15/15 célzott teszt zöld (run: https://github.com/zsopro/stl_generators/actions/runs/50479694538). A két korábbi sikertelen futás tesztelvárás-/fixture-hibáját javítottuk; a végső futás mind a 15 tesztet sikeresen teljesítette.


## 2026-12-19 – QAE bekötése a tényleges Mesh Repair felületbe

- Az `import.html` új QAE eredménykonténert kapott; a mobilbarát stílusok az `css/importWorkspace.css` fájlba kerültek.
- Az `js/importWorkspace.js` a sikeresen, függetlenül ellenőrzött jelölt alkalmazásához már nem közvetlenül a session metódust hívja, hanem az `applyCandidateWithAssessment()` wrapperen keresztül fut. Az alkalmazott munkapéldány megjelenik, majd automatikusan kirajzolódik a javítás előtti/utáni QAE panel.
- Ha a QAE diagnosztika kivételt ad, az már sikeresen alkalmazott javítás állapotát nem jelenti hibásnak és nem próbálja visszavonni; a felület külön jelzi a diagnosztikai hibát.
- Új UI regressziós teszt igazolja a workflow és panel tényleges bekötését; a `test:qae` és a QAE GitHub Actions workflow már futtatja ezt az ellenőrzést is.
- Új diagnosztikai eredménykonténer elrejtése/ürítése fájlcserénél, új diagnosztikai futtatásnál és új javítási jelöltek generálásánál megtörténik, így korábbi értékelés nem marad látható tévesen.
- A Mesh Repair 5. szakasz felhasználói visszaigazolása továbbra is elhalasztva; automatikus jóváhagyási vagy véglegesítési lépés nem került be.


## 2026-12-19 – QAE M02–M05 első implementációs kör

- **M02 – részletes Geometry QA:** új `adapters/meshGeometryDetailAdapter.js`. A meglévő IMR mesh-pattern analyzer eredményeire építve háromszög-területeloszlást, aspect ratio-t, minimális szöget, élhossz-eloszlást és sliver-gyanút mér. A küszöbök diagnosztikai alapértékek, nem univerzális gyártási szabályok.
- **M03 – felületi orientáció:** új `adapters/meshSurfaceOrientationAdapter.js`. Lapnormálokat, szomszédos normálszögeket, irányütközéseket és csak zárt manifold jelöltnél előjeles térfogatot számít. Nem állítja bizonyíték nélkül, hogy a héjak kifelé orientáltak; nem feltételez automatikusan milliméteres koordinátákat.
- **M04 – Manufacturing QA:** új `adapters/manufacturingAssessmentAdapter.js`. A meglévő M09 Manufacturing Package validátort és becsléseket hívja, nem másolja azokat. Gép-/anyagprofil vagy munkacsomag nélkül incomplete státuszt ad; a sikeres validáció sem fizikai gyártási garancia.
- **M05 – javítási stratégiák:** új `results/repairStrategyComparison.js`. Azonos QAE domain/profilverzió szerinti összehasonlítást végez; ajánlási sorrendbe csak teljesen összehasonlítható, független IMR verifier által pass státuszú jelölt kerülhet. A sorrend tanácsadó, nem alkalmaz javítást.
- Új `tests/quality-assessment-advanced.test.js`: M02–M05 szerződés- és regressziós tesztek; a `test:qae` parancs kiterjesztve az új modulokkal.
- A teljes QAE pontozás, kalibráció, önmetszés, falvastagság, támaszigény és empirikus gyártási validáció továbbra sincs késznek nyilvánítva.
- A Mesh Repair 5. szakasz felhasználói visszaigazolása változatlanul elhalasztva; a QAE nem kerülheti meg az IMR független verifierét.

## 2026-12-19 – M02/M03 bekötése a Mesh Repair utóértékelésbe

- A `meshRepairAssessmentAdapter.js` eredménysémája `qae-mesh-repair-assessment-v2` verzióra emelkedett. A baseline Geometry QA mellett M02 részletes geometriai, illetve M03 normálvektor/orientációs értékelést futtat a forrás- és jelölthálón.
- Mindhárom terület külön előtte/utána összehasonlítást kap; a három eltérő QAE domain eredményeit nem keverjük közös pontszámmá.
- A Mesh Quality panel view-modelje és UI-ja megjeleníti az M02/M03 kiegészítő metrikákat és findingokat is.
- A panel továbbra sem állít kifelé orientáltságot, nem ad fizikai mértékegységet a bemeneti hálóhoz, és nem gyártási engedély.
- A CI során feltárt hibák (M03 küszöbérték változóhivatkozás, panel szerkezeti hiba, v2 séma-elvárás, M09 figyelmeztetés helyes kezelése) javítva; a legfrissebb teljes QAE + export regressziós futás még ellenőrzés alatt áll.

## 2026-12-19 – M02–M05 automatizált CI elfogadási kapu

- A GitHub Actions `QAE Mesh Quality` futás sikeres: run [50485196216](https://github.com/zsopro/stl_generators/actions/runs/50485196216).
- Eredmények: alap QAE + Mesh Repair/UI tesztek 19/19; M02–M05 kiegészítő tesztek 9/9; teljes export/Mesh Repair regressziós csomag 99/99.
- A futás a `4b2454345cfe8bb177e1097d474d150e4c96530e` commitot validálta. A későbbi módosítások dokumentációs kiegészítések; a legfrissebb branch headre ezek után új CI futás indult.
- Ez automatizált tesztelési siker, nem helyettesíti a böngészős STL/3MF kézi ellenőrzést és a reprezentatív valós gyártási mintákkal végzett kalibrációt.

## 2026-12-19 – M04/M05 alkalmazásszintű integráció

- **M04 / M09 preflight:** a `manufacturingWorkflow.prepare()` most a már lefuttatott M09 validáció és becslés eredményét adja át a QAE adapternek. Nem futtatja le másodszor a validátort vagy becslőt. A `prepare()` mind sikeres, mind blokkolt esetben `assessment` mezőt ad vissza; az export továbbra is csak M09 `readyForExport` állapot mellett történhet.
- **M05 / Mesh Repair UI:** az import/javító felület a jelöltek QAE előtte/utána eredményét összeveti. Az ajánlási sorrendbe kizárólag teljes, azonos profilú és az IMR verifier által `pass` állapotú jelölt kerülhet. A többi jelölt látható, de kifejezetten nem rangsorolható vagy még nem ellenőrzött jelölésű.
- Új UI regressziós teszt ellenőrzi az M05 tényleges bekötését; a Manufacturing pipeline teszt külön ellenőrzi a 3D nyomtatási és lézeres M04 utat, valamint a blokkolt preflightot.
- A `test:qae` már a Manufacturing pipeline integrációs tesztet is futtatja. A QAE workflow teljes `npm test` projektregressziót és export artifact validációt indít.
- A teljes workflow futás még folyamatban van; addig a fejlesztés nem jelölhető véglegesen elfogadottnak.

## 2026-12-19 – Teljes projektregresszió és exportvalidáció sikeres

- A teljes QAE workflow sikeres: [GitHub Actions run 50509990631](https://github.com/zsopro/stl_generators/actions/runs/50509990631).
- A workflow telepítette a rögzített projektfüggőségeket, majd lefuttatta a teljes `npm test` parancsot és a `npm run validate:exports` export-artifact validációt.
- Összesített Node teszteredmény: **446/446 sikeres, 0 sikertelen** a 15 tesztcsoportban. A workflow összes lépése sikeres volt, az exportvalidáció is exit code 0-val zárult.
- A futás a `0926058702b98fb5126ea77ee25ce034ff0c4c4d` commiton történt. A jelenlegi branch ezt a commitot egy üres diffű, csak commit-metaadatot tartalmazó `1c31130fdd3280431f9525eda562f23158c68f83` commitban követi; a kódtartalom változatlan.
- Ez az automatizált projektregresszió sikerét igazolja. A böngészős, valós fájlokkal végzett felhasználói teszt, a küszöbök reprezentatív adathalmazon történő kalibrációja, valamint a dokumentáltan nem támogatott vizsgálatok továbbra is nyitottak.

## 2026-12-19 – Felhasználói elfogadási teszt összeállítva

- Létrejött a `quality_assessment_engine/felhasznaloi_teszt.md`.
- A teszt lefedi a tiszta zárt, nyitott és javítható hálók betöltését; M02/M03 metrikák; M05 verifierfüggő ajánlási sorrend; javítás utáni értékelés; állapot-reset; export; mobil/asztali megjelenítés.
- Külön jelzi, hogy M04 a M09 preflight belső eredménye, nem önálló dashboard. A felhasználói teszt nem kérheti a Mesh Repair 5. szakasz jóváhagyását, mert az továbbra is elhalasztott.

## 2026-12-26 – QAE S1 Core/API alapozás

- Létrejött az `api/assessmentContracts.js`: QAE kérés- és eredményvalidáció, a verziózott eredményséma és a pontszám nélküli, kalibrálatlan állapot szerződéses ellenőrzése.
- Létrejött a `core/assessmentContext.js`: verziózott, befagyasztott futási kontextus.
- Létrejött a `core/assessmentOrchestrator.js`: ellenőrzések sorrendtartó futtatása, részvizsgálati eredmények összesítése, hiba esetén incomplete státusz. Üres ellenőrzéslista nem minősíthető.
- Új `tests/quality-assessment-orchestrator.test.js`, bekötve a `npm run test:qae` parancsba.
- A kód a `feature/multicolor-3mf` ágon készült; a `main` ághoz nem nyúltunk.
- **Nyitott:** a friss commitokra a GitHub Actions futási eredménye még nem áll rendelkezésre; ezért a módosítás CI-elfogadása nem állítható. S0 audit és S1 teljes elfogadása továbbra is nyitott.


## 2026-12-26 – S1 CI hibaelemzés és újraellenőrzés

- Az első, `579bc1bfde31acc7615f8328264d2d3be8e0341b` commitra induló QAE workflow a függőségtelepítés előtt leállt: a commitban szereplő `package.json` végén egy szó szerinti `\\n` karakterpár miatt JSON parse hiba történt.
- Ez környezeti/konfigurációs blokkoló hiba volt; a tesztfuttatás és az exportvalidáció el sem indult, ezért az eredmény nem minősíthető kódteszt-hibának vagy sikeres tesztnek.
- A feature ág aktuálisan olvasható `package.json` tartalma JSON-ként parse-olható, és a `test:qae` script tartalmazza az új orchestrator tesztet.
- Új CI futtatást indítunk a friss ági állapotra. A sikeres elfogadást csak a futás befejezése és logellenőrzése után lehet rögzíteni.


## 2026-12-26 – S1 verziózott profilregiszter

- Létrejött a `core/assessmentProfileRegistry.js`: explicit regisztráció, profilazonosító/verzió szerinti lekérés, domain szerinti listázás, duplikált verziók tiltása és immutable profiladat.
- Az S1 profil kötelezően azonosítja a domaint és a verziót; a profilregiszter minden regisztrált profilt `uncalibrated` és `scoreEnabled: false` állapotban tart. A regisztráció nem engedélyez pontozást.
- Az `assessmentOrchestrator` opcionális regiszterrel pontos profilverziót old fel, és elutasítja a domain-eltérést.
- Új `quality-assessment-profile-registry.test.js`; az orchestrator teszt bővült verziófeloldással és domain-eltérés ellenőrzéssel. A `test:qae` és a QAE workflow path trigger is tartalmazza az új tesztet.
- A legutóbbi CI futás a `package.json` JSON parse hibája miatt még a tesztfuttatás előtt leállt. A javított aktuális fájlállapot teljes CI-ellenőrzése folyamatban; S1 nem tekinthető elfogadottnak.


## 2026-12-26 – S1 egységes finding és kockázati szerződés

- Létrejött a `core/assessmentFinding.js`: egységes finding-azonosító, kategória, súlyosság, darabszám, üzenet, JSON-kompatibilis bizonyíték és opcionális kockázati szint/likelihood/impact ellenőrzése.
- A hiányzó mérési darabszám `null` marad, a hiányzó súlyosság `unknown`; a normalizáló nem talál ki mért adatot.
- Új `tests/quality-assessment-finding.test.js`, bekötve a `test:qae` parancsba és a QAE workflow path triggerbe.
- A finding-szerződés jelenleg külön használható core komponens; a meglévő adapterek teljes mezőkompatibilitási auditja után köthető be globálisan.
- A teljes projektregresszió legutóbbi futása 3 M13 Loft tesztnél állt meg; ezért a QAE fókusztesztet a workflow elejére helyeztük, hogy a következő futásban külön látszódjon az eredménye.


## 2026-12-26 – S1 publikus Quality Assessment API

- Létrejött az `api/qualityAssessmentApi.js`: verziózott API-felület profilregisztrációhoz, lekérdezéshez és értékelésfuttatáshoz.
- Az API minden értékelést a profilregiszteren és az orchestratoron keresztül indít; a kimenetet az eredményszerződés ismételten ellenőrzi.
- Új `tests/quality-assessment-api.test.js`, bekerült a `test:qae` parancsba és a CI path triggerbe.
- A QAE workflow sorrendje módosult: először a célzott `npm run test:qae`, utána a teljes `npm test`, végül az exportvalidáció. Így a QAE saját eredménye akkor is elkülöníthető, ha más projektmodul tesztje bukik.
- A teljes projektregresszió legutóbbi ismert futása M13 Loft 3 teszthibával állt meg; a QAE fókusztesztek az akkori futásban nem indultak el. Az új API- és finding-tesztek CI-elfogadása még nem igazolt.

## 2026-12-26 – QAE S0 audit, S2/S3/S9 adapterek és S1 finding normalizáció

- Elkészült az M06–M09 tényleges API- és adatmodell-audit a `s0_m06_m09_audit.md` fájlban.
- S2 Image QA adapter: az M06 `analyzeImage()` eredményéből tónus-, alfa-, felbontás- és szegmentációs metrikákat készít. A blur/noise/sharpness vizsgálatokat unsupported-ként jelzi, nem szimulálja.
- S3 Vector Geometry QA adapter: az M07/M08 meglévő compound profile hídját használja, és a lyukak/outer ring kapcsolatait a forrásdokumentum módosítása nélkül ellenőrzi.
- S9 Parametric Scene adapter: a M08 Parametric Scene-t a meglévő Generic Asset adapterrel alakítja mesh vizsgálati bemenetté, majd a közös Geometry QA-t hívja.
- Új célzott tesztek a három adapterhez; bekerültek a `test:qae` futtatási láncba.
- S1 javítás: az orchestrator a findingokat egységesíti; hiányzó súlyosság/count esetén unknown/null marad, hibás finding esetén az adott ellenőrzés meghiúsul, az összesítés incomplete lesz.
- A friss QAE CI futás még nincs igazolva; a kód nem tekinthető elfogadottnak a célzott és teljes regresszió sikeres lefutása előtt.

## 2026-12-26 – S6–S8 és S10–S12 alap-szerződések

- S6: bizonyíték-hivatkozásos Interpreter kimeneti szerződés készült; a tényleges AI provider és a valós modellhívás nincs bekötve.
- S7: elfogad/elutasít/módosít döntésű visszajelzési rekord és explicit, injektálható mentési adapter készült; tartós alkalmazásadatbázis nincs bekötve.
- S8: referencia-készlet kiértékelő készült accuracy, kritikus precision/recall, mintaszám és küszöbök mérésével. A riport legfeljebb candidate-pass; emberi jóváhagyás nélkül nem validál profilt és nem kapcsol pontozást.
- S10: általános dashboard view-model készült; a meglévő Mesh Quality panel külön marad, teljes általános dashboard UI még nincs.
- S11: korlátos, memóriabeli monitor készült; tartós tárolás, riasztás és ütemezett regresszió-futtatás még nincs.
- S12: verziózott adapterregiszter készült; dinamikus plugin-betöltés és platform-wide bekötés még nincs.
- A lifecycle és calibration tesztek bekerültek a `test:qae` parancsba. GitHub Actions futások létrejöttek, de a jelen ellenőrzéskor még queued állapotúak.

## 2026-12-26 – S5 pontozómotor és S8 kalibrációs tanúsítvány

- Determinisztikus, súlyosság szerinti pontlevonásos pontozó készült; a critical finding kötelezően 100 pontos levonás.
- A pontozó csak teljes értékelésen, egyező profil/domain/verzió mellett fut.
- S8 candidate-pass riportból csak explicit reviewer azonosító, jóváhagyási idő és referencia-adathalmaz SHA-256 lenyomat megadásával hozható létre tanúsítvány.
- A tanúsítvány validációja ellenőrzi a profilverziót, dataset hash-t, mintaszámot, accuracy/critical precision/recall küszöböket és jóváhagyói metaadatot.
- A profilregiszter csak ilyen tanúsítvánnyal engedi a `scoreEnabled=true` profilt; az alapértelmezett profilok továbbra is `uncalibrated` állapotúak.
- Az orchestrator a pontozást a publikus API-n keresztül is végrehajtja. Hiányos vagy unknown finding esetén nem ad pontszámot, és a mérési státuszt nem hamisítja meg.
- Új teszt a kalibrált pontozásról és publikus API-integrációról; a GitHub Actions eredménye még queued.

## 2026-12-26 – S5–S12 integrációs záró kör

- S5/S8 pontozás: a kalibráció már nem csak a státusz- és critical finding felismerést ellenőrzi, hanem az összes severity-szintre a pontformula MAE hibáját is méri az emberileg címkézett expectedScore értékekhez képest. Tanúsítvány csak a score-MAE küszöb teljesülésével validálható.
- S6: provider-injektált Interpreter szolgáltatás készült; a provider azonosítója a konfigurált providerből származik, a kimenet finding-hivatkozásait validálja. Valós AI provider nincs automatikusan konfigurálva.
- S7: feedback rekordot a tárolási határ is újravalidálja.
- S9/S12: beépített adaptercsomag és adapter-alapú orchestrator kérés készült; a M06/M07/M08/M09, mesh és portré adapterek közös registry-n keresztül futtathatók.
- S10: általános, akadálymentes dashboard DOM-renderer készült; kizárólag textContent-et használ, a finding/coverage/score/korlátozás részeket külön jeleníti meg.
- S11: a monitor opcionálisan közvetlenül az orchestrator futásához kapcsolható; monitoring hiba nem változtatja meg az értékelési eredményt.
- S12: az API adapter-regiszterből deklaratív adapterlistát is futtathat.
- A vector QA már nem hagyja ki csendben a nem támogatott dokumentumobjektumokat: a teljes dokumentum kiválasztása esetén konverziós hiba incomplete eredményt ad.
- A GitHub Actions QAE futások továbbra is queued állapotúak; zöld teszteredmény még nem igazolt.


## 2026-12-29 – QAE branch audit és dashboard pontszám-megjelenítési javítás

- A `feature/multicolor-3mf` ágon újraellenőriztük a QAE README-t, S0 M06–M09 auditot, adapter-regisztert, orchestrátort, M06/M07/M08/M09 adaptereket, Mesh Repair adaptercsaládot, IndexedDB persistence-t, dashboardot, feedbacket, monitoringot, AI route-ot, M13 Loft regressziós teszteket és a QAE workflow konfigurációját.
- A dashboard modell eddig minden esetben `score: null` / `not-calculated` értéket adott, még akkor is, ha a QAE eredmény érvényes, kalibrált score-t tartalmazott. Javítva: csak teljes coverage, `scoreStatus: calculated`, 0–100 közötti véges score és scoring breakdown mellett jeleníti meg a pontszámot; hiányos vagy kalibrálatlan esetben továbbra is rejtve marad.
- Új regressziós teszt ellenőrzi a kalibrált score megjelenítését és a hiányos coverage miatti elrejtését.
- A módosított dashboard és teszt fájl GitHub-visszaolvasással ellenőrizve. Commitok: `76fc4b9b7aec93861835d93655423384e8756c9e`, `b30fa7f8dc6388dd79d285b94df3b291567c86e3`.
- **Tesztállapot:** ebben a munkamenetben helyi Node/Playwright tesztfuttatás nem történt. A módosítások utáni GitHub Actions futásokra és commit státuszokra lekérdezés nem adott vissza futást/státuszellenőrzést; ezért CI-siker nem állítható.
- **Biztonsági megállapítás:** az `api/qae/interpret.js` szerveroldali API-kulcsot használ, minimális finding-adatot küld és validálja az AI-választ, de a route-ban nincs felhasználói hitelesítés vagy rate limit. Ezt a host/auth middleware rétegben kötelező pótolni; puszta Origin ellenőrzés nem elegendő.
- **Dashboard/monitoring:** a Parametric 3D Studio M08 jelenetvizsgálata bekötött; az IndexedDB feedback és minimális eseménynapló kódja jelen van. A teljes többdomaines, központi dashboard és a tartós eseményretenció/riasztás éles környezeti validációja még nyitott.
- **Kalibráció:** a korpusz-szerződés és tanúsítványkapu jelen van, de valós, reprezentatív, emberileg címkézett M06–M09 adatkészletet és reviewer-jóváhagyást nem találtunk; score aktiválás nem engedélyezett.
- **M13/M14:** a Loft tesztforrás kiterjedt két-/többállomásos, több külső kontúros, lyukas és eltérő csúcspontszámú esetekre; a tesztforrás megléte nem bizonyít futási sikert. A teljes M13 export és M14 Playwright elfogadás friss CI-eredmény nélkül nyitott.


## 2026-12-29 – M13 Sweep centerline regressziós kapu

- A legfrissebb M13 sweep centerline-önmetszés elleni ellenőrzéshez új célzott teszt került a `tests/sweep-loft.test.js` fájlba: két nem szomszédos 3D útvonalszakasz metszése esetén a builder elutasítja a Sweep műveletet.
- A `lezaro_teszteloi_lista.md` új B/2 szakasza ellenőrzi a tiszta és önmetsző útvonalakat, valamint azt, hogy az elutasított művelet nem hagy részleges mesh objektumot.
- Commitok: `38cc767c36490b0443061c9cc5f63ee39a8d23d5` (teszt), `ff39818b0c9203aeb5b14f282a96cf615e36a106` (tesztelői lista).
- **CI:** a 3D generator, M08, M06, M07, M09 és M14 futások lekérdezéskor queued állapotúak; sikeres tesztfutás nem állítható.


## 2026-12-29 – IndexedDB monitoring és feedback retention korlát

- A `createIndexedDbAssessmentPersistence()` új `maxEventRecords` és `maxFeedbackRecords` beállítást kapott; alapértékük 5000, megengedett tartományuk 1–100000.
- Új rekord hozzáadásakor a tároló kulcsai alapján a legrégebbi rekordok törlése ugyanabban az IndexedDB tranzakcióban történik. A listázási limit ezután is külön olvasási korlát.
- A persistence teszt a hibás retention konfigurációt és az érvényes beállítás elfogadását ellenőrzi.
- Commitok: `a70e86a1aa638e48a056fc494589f2f2a6da647f` (implementáció), `3d76342c9efeee6ff49a89aebb50dbf471adf8b0` (teszt), `b28ff9f95dae317f320dadcaf0b1d78b8c9d4a94` (teszt assertion javítás).
- A retention funkciót böngészőben és valós IndexedDB környezetben még ellenőrizni kell; sikeres tesztfutást nem állítunk.


## 2026-12-29 – Retention pruning célzott regressziós teszt

- A régi IndexedDB rekordok törlési algoritmusát `pruneOldestAssessmentRecords()` tiszta, exportált helperbe emeltem.
- A QAE persistence teszt most ellenőrzi, hogy túllépéskor pontosan a legrégebbi kulcsok törlődnek, limit alatti tárolónál pedig nincs törlés.
- Commitok: `5158ce7f9ae929af64371a8dfccb4a91b804af92` (helper), `7454a654038e1f66e8fd06c44ab29df34c0c934f` (regressziós teszt).
- Ez célzott logikai teszt; a valós böngészős IndexedDB tranzakció és teljes CI továbbra is futtatandó.


## 2026-12-29 – CI-hibák részletes visszakeresése

- A korábbi QAE Mesh Quality futás (`52628485794`) és a 3D generator regression futás (`52628485778`) nem zöld: mindkettőben ugyanaz a két portré-almodul teszt bukott.
- `M10.6: validates dimensions and masks`: az akkori `portraitDetailMetrics.js` a képméret-eltérés ellenőrzése előtt a hibás RGBA bufferhosszt vizsgálta, ezért a szerződés szerinti `RangeError` helyett `TypeError` keletkezett.
- `M10.4: erase and undo/redo restore exact mask bytes`: az akkori kézi maszk ecset az erase módban is a protect falloff értéket használta, így a teljes erősségű törlés után maradhattak védelmi értékek.
- A jelenlegi branch-forrásban a két érintett modul már módosított: az M10.6 shape/dimenzió ellenőrzése különválik a pixelbuffer-validációtól; az M10.4 teljes erősségű erase a teljes ecsetlenyomatot törli, és külön részleges erősségű teszt is szerepel.
- A friss QAE és generator workflow futások a javításokat tartalmazó commitokon még queued állapotúak voltak az ellenőrzéskor. A régi futás hibáját nem tekintjük megoldottnak, amíg az új futás zöld eredménye nem igazolja.


## 2026-12-29 – QAE Studio monitoring UI

- A Parametric 3D Studio QAE párbeszédablakába bekerült a monitoring összefoglaló és az utolsó öt tartós assessment esemény listája.
- A felület megjeleníti a munkamenet eseményszámát és a PASS / warning / blocked / incomplete eloszlást; a tartós eseményeket az IndexedDB `assessment-events` store-ból olvassa.
- A megjelenítés textContent-et használ, és olvasási hibánál jelzi a tartós lista elérhetetlenségét.
- Új statikus integrációs regressziós teszt ellenőrzi a HTML célpontokat és a bootstrap bekötést.
- Commitok: `a9ff6b1c23d08ccbd4bae42a75e1217adbcd3b1b` (HTML), `d8c43dca465f8e990c7ce48888a410fff043d22a` (bootstrap), `80026e2af1e908e46d43840798bca693afa7c239` (CSS), `ab5d113764151af215f9da9854e05d4d52f206d7` (regressziós teszt).
- A monitoring UI jelenleg a Parametric 3D Studio M08 felületén érhető el; nem állítjuk, hogy külön, központi M06/M07/M08/M09 dashboard alkalmazás készült.
- A változtatásokhoz tartozó GitHub Actions futások létrejöttek, de a lekérdezéskor queued állapotúak voltak.

## 2026-12-30 – CI futtatókörnyezet és SVG extrudálási regresszió javítása

- A legfrissebb QAE futás (`52628884923`) nem tesztbukás miatt állt meg: a Playwright 1.56.1 nem tudott Chromium függőségeket telepíteni az Ubuntu 26.04 runnerre. A QAE workflow-t Ubuntu 24.04-re rögzítettem (`fc1fa73818a37e635382f865f2cda47c65dd5121`).
- Az M14 browser acceptance futás (`52628884995`) 68 sikeres teszt mellett két SVG multi-material extrudálási esetben bukott. A Manifold CrossSection 1 µm-es egyszerűsítési toleranciája után is maradtak sliver/degenerált háromszögek. Az extrudálási profil tisztítási toleranciáját 10 µm-re emeltem, a kódkommentben rögzítve a gyártási pontossági indokot (`2d6aa4811298a31de766b119a02e8f7124db6168`).
- A javítások utáni workflow-eredmény a dokumentálás pillanatában még nem állt rendelkezésre; zöld CI-t és SVG hibajavítási sikert nem állítunk.
- Az AI Interpreter route ellenőrzése megerősítette: a `api/qae/interpret.js` nem tartalmaz session hitelesítést, jogosultság-ellenőrzést vagy rate limitet. A host/deployment auth réteg és szolgáltatói konfiguráció hiányában az AI éles nyilvános telepítése továbbra is blokkolt.

## 2026-12-31 – A Mesh Repair QAE értékelés háttérszálra került

- A részletes QAE (`assessMeshRepairRun`) eddig a főszálon futott, ezért az import utáni alapértékelés, a stratégia-összehasonlítás és az alkalmazás utáni utóértékelés alatt a felület nem válaszolt. Mérés (Node 22, gömb háló): 6 240 háromszögnél ~10,9 s, ebből a wall thickness és a printability adapter a meghatározó.
- Új `quality_assessment_engine/workers/meshRepairAssessmentWorker.js` és `meshRepairAssessmentWorkerClient.js`: a vizsgálat Web Workerben fut, a kliens csak az adapterek által olvasott mezőket küldi át (positions, indices, vertexCount, triangleCount, unit, format, sourceName).
- Worker nélküli böngészőben, illetve ha a worker nem indul, ugyanaz az értékelés a főszálon fut le; az eredmény sémája változatlan (`qae-mesh-repair-assessment-v5`).
- `core/meshRepairAssessmentWorkflow.js`: az `applyCandidateWithAssessment` mostantól `assess` paraméterrel kap értékelőt (alapértelmezés a szinkron adapter), és megvárja az aszinkron eredményt. Az IMR életciklusa és a független verifier szerepe változatlan: a QAE továbbra sem engedélyez javítást.
- A közös worker-protokoll a `js/workerTask.js` modulba került (kérésazonosító, folyamatjelzés, megszakítás, főszálas tartalék), így más modulok is használhatják.
- Böngészős ellenőrzés (Chromium, 6 320 háromszögű háló): a worker elindult, a 10,8 s-os értékelés alatt 630 képkocka rendereződött, a leghosszabb képkocka 42 ms volt; korábban ez az idő teljes főszálas blokkolás volt.
- Tesztek: `tests/worker-task.test.js` (protokoll, megszakítás, tartalék, hasznos adat szűkítése, aszinkron értékelő), a `tests/import-workspace-ui.test.js` QAE bekötési ellenőrzései frissítve.

