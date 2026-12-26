# Quality Assessment Engine – további fejlesztési terv

**Projekt:** Quality Assessment Engine (QAE)  
**Munk branch:** `feature/multicolor-3mf`  
**Státusz:** elfogadott fejlesztési koncepció; a teljes QAE szakaszai továbbra sem tekintendők késznek. 2026-12-15-én elkészült az első, korlátozott Mesh Geometry QA vertical slice.  
**Fejlesztési elv:** előbb stabil, determinisztikus mérési alap, utána AI-értelmezés és kalibráció, végül platformintegráció és bővítés.

---

## 1. Függőségek és fejlesztési sorrend

A QAE nem kezdheti meg a teljes körű implementációt a rá épülő geometriai és gyártási alapok stabilizálása előtt.

Kötelező sorrend:

1. M06 képelemzés auditja és stabilizálása.
2. M07 2D geometriai/topológiai feldolgozás teljes lezárása.
3. M08 2D–3D geometriai integráció.
4. M09 Unified Manufacturing Pipeline.
5. QAE S0–S5: audit és determinisztikus alapmotor.
6. QAE S6–S8: AI-értelmezés, visszacsatolás, kalibráció.
7. QAE S9–S12: platformintegráció, felület, monitoring és bővíthetőség.

A QAE specifikációja és előkészítő tervezése párhuzamosan dokumentálható, de a függő modulok hiányzó képességeit nem szabad késznek feltüntetni vagy QAE-ben megkettőzni.

## 2. Párhuzamos Mesh Quality Assessment Integration munkasáv

A teljes QAE M06–M09 függőségi sorrendje változatlan. Ezzel párhuzamosan megengedett egy szűk, determinisztikus Mesh Geometry QA vertical slice fejlesztése a már meglévő 3D hálóelemző újrafelhasználásával. Ez nem jelenti az M07 lezárását, nem helyettesíti az M08/M09-et, és nem ad gyártási minősítést.

**2026-12-15 állapot:** az első eredményséma, mesh adapter, Mesh Repair előtte/utána adapter és összehasonlító szolgáltatás implementálva. Az eredmény pontszámot nem ad, a nem vizsgált területeket kifejezetten felsorolja.

## 3. Fejlesztési státuszjelölések

- **[TERVEZETT]** elfogadott cél, implementáció nélkül.
- **[FOLYAMATBAN]** a fejlesztés megkezdődött, de az elfogadási kapu nem teljesült.
- **[MEGVALÓSÍTOTT]** a kód elkészült, de nem feltétlenül teljes körűen validált.
- **[TESZTELT]** az előírt automatizált tesztek sikeresek.
- **[ELFOGADOTT]** az adott szakasz minden kötelező elfogadási feltétele teljesült.
- **[BLOKKOLT]** külső függőség vagy feltárt hiba miatt nem folytatható.

## 4. A QAE 12 fejlesztési szakasza

### S0 – Audit és stabilizálás
- M06–M09 meglévő képességeinek, API-inak és adatmodelljeinek felmérése.
- A duplikált funkciók és hiányzó mérési pontok azonosítása.
- A QAE integrációs határainak és adatforrásainak rögzítése.
- Tesztadatok, ismert hibás és jó minták előkészítése.

**Elfogadási kapu:** dokumentált modul- és függőségtérkép; minden szükséges mérésnek van kijelölt forrása; nincs indokolatlan párhuzamos motor.

### S1 – Core és egységes adatmodell
- Quality Assessment API és verziózott eredményséma.
- Assessment Core és futtatási kontextus.
- Egységes hiba-, figyelmeztetés-, kockázat- és bizonyítékmodell.
- Futtatási azonosító, időbélyeg, profilverzió és motorverzió.
- Hibás/hiányos bemenet és részleges eredmény kezelése.

**Elfogadási kapu:** séma- és szerződéstesztek; determinisztikus eredmény-összeállítás; hiányzó adat nem válik automatikusan sikeres státusszá.

### S2 – Image QA
- Felbontás, képméret, részletesség és zaj elemzése.
- Fényerő, kontraszt, tónustartomány és dinamikatartomány.
- Élesség, elmosódás és lokális részletvesztés becslése.
- Kontúr- és régióstatisztikák felhasználása az M06 eredményeiből.
- Célprofil szerinti értékelés: litofán, domborítás, lézeres raszter és más képvezérelt feladatok.

**Elfogadási kapu:** ismert tesztképeken reprodukálható metrikák; profilfüggő értékelés; a mérési korlátok és bizonytalanságok dokumentálva.

### S3 – Geometry QA
- 2D kontúrok és vektoros objektumok ellenőrzése.
- Nyitott kontúrok, önmetszések, duplikációk és degenerált elemek vizsgálata.
- Topológiai konzisztencia, lyukak és összefüggő régiók kezelése.
- 3D hálók: zártság, manifold jelleg, normálok, metszések és érvénytelen elemek.
- M07/M08 és 3D Core eredményeinek adapteres felhasználása.

**Elfogadási kapu:** ismert jó/hibás geometriai mintakészlet; helyes hibabesorolás; nincs csendes geometriai adatvesztés.

### S4 – Manufacturing QA
- Modell és gép munkaterületének kompatibilitása.
- Anyag- és gépprofilokhoz kötött követelmények.
- Falvastagság, túlnyúlás, támaszigény és orientációs kockázatok, ahol a motor támogatja.
- Export- és gyártási paraméterek konzisztenciája.
- M09 gyártási pipeline eredményeinek felhasználása.

**Elfogadási kapu:** a támogatott gép-/anyagprofilokhoz tesztelt szabályok; nem támogatott feltételek egyértelmű jelzése.

### S5 – Pontozási és súlyozási rendszer
- Profilvezérelt pontozás.
- Részpontszámok és összesített értékelés.
- Súlyok, küszöbök és kritikus hibák külön kezelése.
- „Sikeres / figyelmeztetés / hibás / nem értékelhető” státuszok.
- Pontszám és indoklás visszakövethetősége.

**Elfogadási kapu:** azonos bemenet + motorverzió + profilverzió reprodukálható eredményt ad; kritikus hiba nem rejthető el átlagolással.

### S6 – AI Interpreter
- Determinisztikus mérési eredmények és vizuális bizonyítékok értelmezése.
- Emberileg érthető hibamagyarázatok.
- Valószínű okok és következmények elkülönítése.
- Javítási javaslatok és prioritásuk megfogalmazása.
- Bizonytalanság és hiányzó bizonyítékok kifejezett jelzése.

**Elfogadási kapu:** az AI nem találhat ki mért adatot; minden állítás visszavezethető bizonyítékra vagy jelölt következtetésre; bizonytalan esetben nem adhat hamis bizonyosságot.

### S7 – Visszacsatolás és újraértékelés
- Javítás előtti és utáni eredmények összehasonlítása.
- Felhasználó által elfogadott/elutasított javaslatok rögzítése.
- Újraértékelési folyamat és változáskimutatás.
- Javítások mellékhatásainak és regresszióinak jelzése.

**Elfogadási kapu:** minden javítás külön művelet; eredeti bemenet megőrzött; előtte/utána összehasonlítás reprodukálható.

### S8 – Kalibráció és validáció
- Metrikák és pontozási küszöbök kalibrálása reprezentatív mintákon.
- Referencia-adathalmaz és elvárt eredmények kialakítása.
- Téves pozitív és téves negatív eredmények mérése.
- Profilverziók közötti változások regressziós ellenőrzése.
- AI-magyarázatok minőségének külön értékelése.

**Elfogadási kapu:** dokumentált validációs eredmények; ismert korlátok; küszöb- vagy súlyváltozás csak verziózottan kerülhet ki.

### S9 – Platformmodul-integráció
- M06, M07, M08, M09 adapterek.
- 3D Core, hálójavítás, generátorok, lézeres és exportmodulok bekötése.
- Egységes értékelési hívás és eredménykezelés.
- Modulonkénti kompatibilitási és regressziós tesztek.

**Elfogadási kapu:** az integrált modulok szerződéstesztjei sikeresek; a QAE nem töri meg a meglévő munkafolyamatokat.

### S10 – Dashboard és felhasználói felület
- Összesített minőségi állapot és részpontszámok.
- Hibák, figyelmeztetések, bizonyítékok és kockázatok megjelenítése.
- Javítási javaslatok és várható hatásuk.
- Bizonytalanság, hiányzó vizsgálatok és korlátozások látható jelzése.
- Mobil- és asztali használhatóság.

**Elfogadási kapu:** a felhasználó meg tudja különböztetni a mért tényt, az algoritmikus következtetést és az AI magyarázatát; a kritikus hibák jól láthatók.

### S11 – Automatizált monitoring
- Minőségi regressziók figyelése.
- Profil- és metrikaváltozások hatásának követése.
- Hibaarányok, futási idők és sikertelen értékelések mérése.
- Regressziós minták automatikus futtatása.
- Riasztási és diagnosztikai jelentések.

**Elfogadási kapu:** ismert regressziók detektálhatók; a monitoring nem módosít automatikusan forrásmodellt vagy gyártási beállítást.

### S12 – Bővíthetőség és hosszú távú intelligencia
- Új értékelési profilok és metrikák bővíthető regisztrációja.
- Új generátorok, anyagok, gépek és exportformátumok csatlakoztatása.
- Kalibrált visszajelzési adatok felhasználása ellenőrzött módon.
- Profil- és adapterkompatibilitás kezelése.
- Későbbi tanuló/ajánló képességek előkészítése validált adatokkal.

**Elfogadási kapu:** új profil vagy adapter a meglévő QAE Core módosítása nélkül, dokumentált szerződéssel és tesztekkel csatlakoztatható.

---

## 5. Kiemelt architekturális szabályok

1. **Mérés előbb, AI utána.** Az AI értelmez, magyaráz és javasol; a mérést determinisztikus motorok végzik.
2. **Nincs párhuzamos M06/M07/M08/M09.** A QAE adaptereken keresztül újrahasználja a meglévő modulokat.
3. **Nincs észrevétlen automatikus javítás.** Minden beavatkozás külön, visszavonható és naplózott.
4. **Bizonytalanság kötelező jelzése.** Hiányos bizonyítékból nem születhet kategorikus minősítés.
5. **Verziózott profilok és eredmények.** A korábbi értékelések később is értelmezhetők és összehasonlíthatók legyenek.
6. **Kritikus hibák elsőbbsége.** Magas átlagpontszám nem írhat felül blokkoló hibát.
7. **Regresszióvédelem.** A QAE integrációja nem ronthatja a már működő generátorokat, szerkesztőket és exportfolyamatokat.

## 6. Első tényleges fejlesztési feladatok

A függőségi sorrend miatt a QAE teljes implementációja előtt:

- M06 állapotának és adatmodelljének ellenőrzése;
- M07 lezárása a fennmaradó geometriai és elfogadási tesztekkel;
- M08 megvalósítása és validálása;
- M09 megvalósítása és validálása;
- a QAE S0 auditjának elvégzése a tényleges modul-API-k alapján.

Ezek után kezdhető a QAE teljes S1–S5 determinisztikus alapmotorának implementációja. A korlátozott Mesh Geometry QA vertical slice már párhuzamosan használható és továbbfejleszthető, de csak a dokumentált képességei határain belül.


## 7. 2026-12-19 – Mesh Repair integrációs vertical slice bővítése

**[MEGVALÓSÍTOTT – integrációs modulok]** Elkészült a `core/meshRepairAssessmentWorkflow.js` és a `ui/meshQualityDiagnosticPanel.js`. Az első a sikeres IMR független verifier után, a szabályos jelöltalkalmazást követően automatikus QAE előtte/utána értékelést ad; a második ezt hozzáférhető diagnosztikai panelként jeleníti meg.

**[FOLYAMATBAN – alkalmazásfelületi bekötés]** A Mesh Repair tényleges felületén a wrapper meghívására és a panel renderelésére rá kell kötni az alkalmazási útvonalat. Ezt követően teljes QAE és IMR regresszió szükséges. A jelenlegi kód önmagában még nem bizonyítja, hogy az alkalmazás felülete használja az új panelt.

**Változatlan döntés:** a Mesh Repair ötödik szakaszának felhasználói visszaigazolása elhalasztva. A QAE nem kér ilyen visszaigazolást, és nem kerüli meg az IMR verifierét.


## 8. 2026-12-19 – Alkalmazásfelületi QAE bekötés

**[KÓDBAN BEKÖTVE]** Az `importWorkspace.js` az IMR sikeres alkalmazási útvonalán az automatikus QAE workflow-t hívja, és az eredményt az `import.html` új paneljén jeleníti meg. A stílusok reszponzívak. A QAE kivétel nem állítja át az IMR alkalmazás eredményét hibára.

**[TESZT / VALIDÁCIÓ]** Az import UI regressziós teszt bekerült a `test:qae` parancsba és a GitHub Actions ellenőrzésbe. A CI eredményre még várunk; a teljes böngészős, valódi STL/3MF fájllal végzett tesztet a CI önmagában nem helyettesíti.

**Változatlan döntés:** Mesh Repair 5. szakasz felhasználói visszaigazolása elhalasztva.


## 9. 2026-12-19 – M02–M05 első implementáció és integrációs állapot

| Modul | Implementáció | Bekötés | Nyitott elfogadási feltétel |
|---|---|---|---|
| M02 részletes Geometry QA | Elkészült: háromszög-terület, aspect ratio, minimális szög, élhossz-eloszlás, sliver jelzés | Mesh Repair előtte/utána és diagnosztikai panel | Küszöbök kalibrálása reprezentatív mesh készleten; önmetszés továbbra sem támogatott |
| M03 normál/orientáció | Elkészült: lapnormálok, szomszédos normálszögek, winding, feltételes előjeles térfogat | Mesh Repair előtte/utána és diagnosztikai panel | Héjonkénti orientáció, nested shell és kifelé irányultság bizonyítása még hiányzik |
| M04 Manufacturing QA | Elkészült: M09 validátor és becslés adaptere | Önálló szolgáltatás | Generátor/export/gyártási UI-bekötés, több profil és folyamat tesztje |
| M05 javítási stratégiák | Elkészült: azonos profilú QAE eredmények összevetése és tanácsadó sorrend | Önálló eredményszolgáltatás | IMR jelöltlista előnézeti/stratégia-választó felületéhez kötés, több jelölt regressziós fixture |

**Státusz:** az M02–M05 első kódváltozata megvalósított; az M02/M03 Mesh Repair integráció elkészült. A modulok nem tekinthetők teljes körűen elfogadottnak, amíg a CI és a reprezentatív tesztkészlet minden kapuja nem zöld. Az M04 sikeres validációja sem jelent fizikai gyártási garanciát; az M05 rangsora nem helyettesíti az IMR független verifierét.

**Biztonsági döntés:** a Mesh Repair 5. szakasz felhasználói visszaigazolása továbbra is elhalasztva. Sem M02–M05, sem az összehasonlító szolgáltatás nem hagy jóvá vagy alkalmaz automatikusan javítást.

### 9.1 Automatizált ellenőrzés – 2026-12-19

A `QAE Mesh Quality` workflow a `4b2454345cfe8bb177e1097d474d150e4c96530e` commiton sikeres volt: alap QAE/Mesh Repair/UI 19/19, M02–M05 9/9, export és Mesh Repair regresszió 99/99. A CI automatizált elfogadási kapu zöld; a böngészős kézi ellenőrzés, valós STL/3MF minták és profilkalibráció továbbra is nyitott feladat.

## 10. 2026-12-19 – M04/M05 integrációs állapot frissítése

| Modul | Kód | Integráció | Automatizált lefedés | Fennmaradó elfogadási feltétel |
|---|---|---|---|---|
| M02 Geometry QA részletek | Megvalósított | Mesh Repair előtte/utána + panel | Sliver, determinisztika, input immutabilitás | Referencia mesh készlet, küszöbkalibráció, önmetszés és degenerált extrémek bővítése |
| M03 orientáció | Megvalósított | Mesh Repair előtte/utána + panel | Zárt tetraéder, nyitott felület, normálok | Héjonkénti orientáció, nested shell, kifelé irányultság bizonyítása |
| M04 Manufacturing QA | Megvalósított | M09 `manufacturingWorkflow.prepare()` mindkét folyamatában | 3D nyomtatás, lézer, hibás preflight | Több profil/határérték, profil-katalógus és fizikai gyártási validáció nem része a jelenlegi motorhatárnak |
| M05 javítási stratégiák | Megvalósított | Mesh Repair jelöltpanel | Verifier pass, nem ellenőrzött és profil-inkompatibilis jelölt | Nagyobb többjelöltes referencia-fixture és böngészős használhatósági teszt |

**Automatizált elfogadás:** a `test:qae` kiterjesztve a M09 Manufacturing pipeline integrációs tesztekkel; a QAE GitHub workflow teljes `npm test` regressziót és export artifact validációt futtat. Az új futás eredménye még nem tekinthető ismertnek, amíg GitHub Actions le nem zárja.

**Nem szabad „teljes QAE S0–S12 kész” státuszt adni:** az AI Interpreter, validált profilrendszer/pontozás, reprezentatív kalibráció, tartós eredménytörténet, monitoring és általános platform adapterek külön fejlesztési munkák. A jelen feladat a Mesh Quality M02–M05 munkasáv lezárására fókuszál; ezek hiányát nem fedjük el.

### 10.1 Teljes automatizált ellenőrzés – 2026-12-19

A QAE workflow [50509990631](https://github.com/zsopro/stl_generators/actions/runs/50509990631) sikeres. A teljes `npm test` lefutott: **446/446 teszt sikeres, 0 hiba**, majd a `npm run validate:exports` is sikeresen zárult. A futás commitja `0926058702b98fb5126ea77ee25ce034ff0c4c4d`; a jelenlegi kódág ettől csak üres diffű commitban tér el.

Ez a kódregressziós elfogadási kapu zöld. A felhasználói böngészős teszt még szükséges. A mérési küszöbök kalibrációja és a külön jelzett nem támogatott tulajdonságok nem tekinthetők elvégzettnek. A teljes QAE S0–S12 terv (AI interpreter, profilkezelés/pontozás, eredménytörténet, monitoring és platformszintű adapterek) továbbra is külön, későbbi fejlesztési program; a jelen lezárt munkasáv az M02–M05 Mesh Quality integráció.

## 10. 2026-12-26 – QAE S1 Core/API alapozás

**[MEGVALÓSÍTOTT – részfeladat]** Létrejött az egységes kérés- és eredményszerződés validátora, az immutable assessment context és a sorrendtartó aszinkron orchestrator. Az orchestrator hibás részellenőrzés, kivétel vagy hiányos lefedettség esetén nem adhat PASS eredményt; pontszámot nem számít.

**[TESZT BEKÖTVE]** Új `quality-assessment-orchestrator` teszt a `test:qae` futás része. A GitHub Actions teljes projektregresszióját még ellenőrizni kell.

**Státuszkorrekció:** S0 audit/elfogadás továbbra sincs teljesítve, S1 csak részben valósult meg. Következő kapu: M06–M09 tényleges API-audit, majd a profilregiszter, teljes szerződéses hibamodell és Core elfogadási tesztek. A pontozás és kalibráció addig nem kapcsolható be.


## 11. 2026-12-26 – S1 profilregiszter (megvalósított, CI-függő)

- Verziózott profilregiszter készült explicit regisztrációval és immutable profilobjektumokkal.
- A profilregiszter kizárólag `uncalibrated` profilokat enged, `scoreEnabled` mindig false; a pontozási funkció nem aktiválható ezen a rétegen.
- Az orchestrator a megadott profilregiszterből oldja fel a verziót, és domain-eltérésnél elutasítja a futást.
- Új profilregiszter teszt bekerült a QAE tesztparancsba és a CI path triggerbe.
- **Elfogadási állapot:** kód megvalósítva, automatizált CI elfogadás még nincs igazolva. Az S1 további részei – egységes bizonyíték-/kockázatmodell, futásazonosító tartós tárolása, API kompatibilitási szerződések – hátravannak.


## 12. 2026-12-26 – S1 publikus API és finding modell (CI-függő)

- Létrejött a verziózott publikus API, amely a profilregiszterrel és orchestratorral együtt működik, és az eredményborítékot visszaellenőrzi.
- Elkészült az egységes finding/kockázati szerződés validátora; a meglévő adapterekre történő globális rákapcsolás előtt adapter-kompatibilitási audit szükséges.
- A QAE workflow a célzott QAE tesztet a teljes projektregresszió elé helyezi.
- **Elfogadási állapot:** implementáció megvalósítva, de az új kód automatizált tesztelfogadása még nem igazolt. A korábbi teljes projektregresszió M13 Loft hibák miatt megállt.

 
## 11. 2026-12-26 – S0 audit és S2/S3/S9 adapterbővítés

A tényleges M06–M09 interfészeket külön audit dokumentum rögzíti: `s0_m06_m09_audit.md`.

**[MEGVALÓSÍTOTT – adapterek]**
- S2 Image QA: `adapters/imageQualityAssessmentAdapter.js`, M06 `analyzeImage()` újrafelhasználásával.
- S3 Vector Geometry QA: `adapters/vectorGeometryAssessmentAdapter.js`, M07 compound path validáció és M08 profilhíd újrafelhasználásával.
- S9 Parametric Scene QA: `adapters/parametricSceneAssessmentAdapter.js`, M08 Parametric Scene → Generic Asset → Geometry QA útvonalon.
- S1 orchestrator finding normalizáció: egységes finding modell, fail-closed hiányos adatok esetén.

**[TESZTBE KÖTVE – CI EREDMÉNYRE VÁR]** A három adapter új tesztje és a finding normalizáció regressziós tesztje bekerült a `test:qae` láncba. A célzott QAE workflow friss eredményét még ellenőrizni kell.

**Továbbra sem elfogadott:** S5 pontozás és S8 kalibráció reprezentatív referencia-adatok nélkül nem kapcsolható be; S6 AI Interpreter csak bizonyíték-alapú provider-szerződéssel készülhet el; S7 tartós visszacsatolás, S10 általános dashboard, S11 monitoring és S12 bővítési regiszter külön implementációs és tesztkapu.

 
## 12. 2026-12-26 – S6–S8 és S10–S12 alap-szolgáltatások

**[MEGVALÓSÍTOTT – szerződés / alapkomponens]**
- S6: `core/assessmentInterpretation.js` – a külső AI provider válaszát finding-azonosítókhoz köti, következtetésnél bizonytalanságot követel. Ez még nem AI provider-integráció.
- S7: `core/assessmentFeedback.js` – visszajelzési rekord és explicit persistence injekció. Tartós adattár és újraértékelési alkalmazásfolyamat még nincs bekötve.
- S8: `core/assessmentCalibration.js` – referenciaesetek pontosságát és kritikus hibák precision/recall értékeit méri. Candidate-pass után is emberi felülvizsgálat szükséges.
- S10: `ui/assessmentDashboardModel.js` – általános dashboard view-model. Teljes UI, bizonyítéknéző és mobil/asztali interakció még hiányzik.
- S11: `core/assessmentMonitor.js` – korlátos, memóriabeli eseménygyűjtés. Tartós monitoring és riasztás még hiányzik.
- S12: `core/assessmentAdapterRegistry.js` – verziózott, domain-ellenőrzött adapterregiszter. A teljes platformmodulok dinamikus regisztrációja még hiányzik.

**[BLOKKOLT / SZÁNDÉKOSAN KIKAPCSOLVA]**
- S5 pontozás: nincs validált kalibrációs tanúsítvány és reprezentatív referencia-készlet; pontszám nem kapcsolható be.
- S8 végleges elfogadás: nincs valós, címkézett, reprezentatív M06–M09 referencia-adathalmaz és független felülvizsgálat.
- S6 teljes AI funkció: nincs bekötött provider, modellverzió-kezelés és valós válaszok minőségi validációja.

**[CI]** A célzott QAE workflow és a hozzá tartozó regressziós workflow-k elindultak, de az utolsó ellenőrzéskor queued állapotúak voltak. A végleges teszteredmény a workflow lezárása után rögzíthető.

 
## 13. 2026-12-26 – S5/S8 pontozási kapu implementáció

**[MEGVALÓSÍTOTT – pontozási infrastruktúra]** A `core/assessmentScoring.js` determinisztikus severity-penalty pontozást ad. A kritikus finding 100 pontos levonással jár; ismeretlen súlyosságú vagy nem mért count esetén nincs pontszám.

**[MEGVALÓSÍTOTT – kalibrációs tanúsítvány]** A candidate-pass riport csak explicit reviewer metaadat és referencia-adathalmaz SHA-256 lenyomat mellett alakítható validációs tanúsítvánnyá. A profilregiszter ellenőrzi a tanúsítvány profil- és adathalmaz-kapcsolatát, a mintaszámot, valamint a kritikus precision/recall és accuracy küszöböket.

**[BEKÖTVE]** Az orchestrator a pontozást kizárólag regisztrált, tanúsítvánnyal jóváhagyott profil esetén végzi. Alapértelmezett és kalibrálatlan profiloknál a score továbbra is null.

**[NYITOTT]** Valós, reprezentatív M06–M09 referencia-adathalmaz, független reviewer jóváhagyása és valós profilkalibráció nem áll rendelkezésre; ezért jelenleg a projektben nincs engedélyezett, ténylegesen kalibrált pontozási profil.

 
## 14. 2026-12-26 – S5–S12 integrációs bővítés

**[MEGVALÓSÍTOTT – S5/S8]** A pontformula már referencia-adathalmazhoz kalibrálható: az expectedScore címkéket a tényleges severity-penalty formulával hasonlítja össze, score-MAE küszöböt számít, és csak candidate-pass riportból, explicit reviewer jóváhagyással, dataset SHA-256 lenyomattal készülhet tanúsítvány. A pontozó csak ilyen profil mellett fut.

**[MEGVALÓSÍTOTT – S6]** Provider-injektált Interpreter szolgáltatás; a válasz finding ID-kra hivatkozik, a következtetések bizonytalanságot jelölnek. A valós AI provider/model bekötése továbbra is környezeti konfigurációt igényel.

**[MEGVALÓSÍTOTT – S9/S12]** Beépített adapterek és adapteralapú orchestrator kérés: M06 Image, M07 Vector, M08 Parametric Scene, M09 Manufacturing, mesh Geometry és Portrait Relief. Az API a regisztrált adapterekből értékelést futtat.

**[MEGVALÓSÍTOTT – S10]** Általános dashboard view-model és biztonságos DOM-renderer. A teljes alkalmazásoldalra történő bekötés és vizuális elfogadási teszt még külön UI-integrációs feladat.

**[MEGVALÓSÍTOTT – S11]** Korlátos in-memory monitoring, az orchestratorból opcionálisan hívható. Tartós adattár, riasztás és ütemezett regressziófigyelés nincs bekötve.

**[MEGVALÓSÍTOTT – S7]** Feedback rekord és explicit persistence injekció, a mentési határon újravalidálva. A platform tényleges adattárához való csatlakoztatás még környezeti integráció.

**[CI]** Az új célzott QAE tesztek és a teljes regressziós lánc futása elindult, de a legutóbbi ellenőrzéskor a GitHub Actions feladatok queued állapotban voltak. A végleges elfogadás ezért továbbra is CI-függő.
