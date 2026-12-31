# Photo Restoration Studio – PHR 2.0 megvalósítási és ellenőrzési állapot

Ez a fájl kizárólag bizonyítékkal alátámasztott készültséget rögzíthet. A tervben szereplő vagy kódba beírt, de nem működő funkció nem kész.

Utolsó állapotfelvétel: 2026-12-27.
Kapcsolódó terv: PHR-2.0-ROADMAP.md.

## 2026-12-31 – állapotszinkron és dokumentációs helyesbítés

Ez a szakasz felülírja a 2026-12-27-i „induló állapot” táblázatokat, amelyek a későbbi kódmódosítások után már nem tekinthetők aktuális státusznak. A korábbi táblázatok történeti auditként maradnak meg; a végleges készültséghez a kód, teszt és valós képes elfogadás együtt szükséges.

| Terület | Aktuális állapot | Bizonyíték / nyitott korlát |
|---|---|---|
| PHR-00 Studio shell és alap UI | KÉSZ – alap | oldal és közös belépési felület létezik; teljes mobil/böngészős elfogadás külön kapu |
| ImageDocument / repository | RÉSZLEGES | verziózott képadatmodell és IndexedDB repository van; teljes asset-DAG, migrációs és cloud sync nincs |
| Algoritmus SDK és registry | RÉSZLEGES | SDK, registry és stage-runner létezik; teljes PHR-00–27 algoritmusleltár lefedettsége még nem bizonyított |
| Diagnosztika és sérülésdetektálás | RÉSZLEGES | heurisztikus sérüléskomponensek vannak; valós corpuson osztályonkénti precision/recall hiányzik |
| Klasszikus zajcsökkentés és tónus/szín | RÉSZLEGES | több zajmodell, denoise, tone/color és stage-runner adapter létezik; RAW és teljes ICC/CMS nincs |
| Inpainting és lokális javítás | RÉSZLEGES | local, patch és texture exemplar alapok vannak; PatchMatch, fejlett többskálás textúraszintézis és valós referencia-elfogadás hiányzik |
| Dekonvolúció és optikai korrekció | RÉSZLEGES | Richardson–Lucy és PSF-alapú prototípusok vannak; valódi PSF-becslés és reprezentatív blur corpus hiányzik |
| Többképes / multispektrális / forenzikus | RÉSZLEGES vagy ELŐKÉSZÍTETT | kódelemek és dokumentált szerződések vannak; valódi regisztrációs, VIS/UV/IR és provenance validáció nem teljes |
| Adaptív algoritmusválasztó | RÉSZLEGES | adaptive planner létezik; teljes diagnosztikai coverage, valós adatokon döntési minőség és reprodukálható benchmark még hiányzik |
| QA, tranzakció és rollback | RÉSZLEGES | QA/gate, transaction és event timeline modulok vannak; minden módosító útvonal teljes körű, romlásbiztos commit/rollback lefedettsége nincs igazolva |
| Golden Corpus és valós kalibráció | BLOKKOLT | szintetikus tesztkorpusz és kalibrációs keret létezik; licencelt valós képek, ground truth és emberi review hiányzik |
| AI és admin-only Diagnostic Validation | RÉSZLEGES / TELEPÍTÉSFÜGGŐ | consent/provider/admin kód és auth teszt létezik; éles telepítés valódi auth providerrel, rate limittel és szerveroldali jogosultsággal külön ellenőrzendő |

### PHR menü és felület státusza

A Képjavító Studio menüpont elérhető, de a menüben a „live” kizárólag azt jelenti, hogy a Studio oldal megnyitható. Nem jelenti a PHR 2.0 teljes készültségét. A leírásban ezért külön szerepelnie kell a részleges algoritmusoknak és a hiányzó RAW/ICC, valós kalibráció, arc/OCR védelem és elfogadási kapuknak.

### Kanonikus állapotforrások

1. `PHR-00-27-CODE-AUDIT.md` – kódszintű leltár és korlátok.
2. Ez a fájl – bizonyítékalapú implementációs állapot.
3. `2.0 szakaszok.md` – végrehajtási sorrend és kötelező algoritmuskészlet.
4. `PHR-2.0-ROADMAP.md` – teljes célkövetelmény és algoritmusjegyzék.

A négy dokumentum nem állíthat egymásnak ellentmondó készültséget. Ha új kód vagy CI bizonyíték érkezik, mind a státusztáblát, mind a roadmap megfeleltetését frissíteni kell.


## 1. Státuszok
- KÉSZ – 100%: implementálva, célzott teszt sikeres, regresszióban ellenőrzött; valós képes vizsgálatot külön kell jelölni.
- RÉSZLEGES – n%: működő rész van, ismert hiányossággal.
- HIBÁS – 0–99%: implementáció van, de a célzott működés hibás/megbízhatatlan.
- NEM ELLENŐRZÖTT: a kód létezhet, működés nem igazolt.
- NINCS ELKEZDVE – 0%.
- BLOKKOLT: külső adat, tesztkészlet vagy döntés hiányzik.

## 2. Meglévő klasszikus motor – dokumentált induló állapot
Forrás: PHR-CLASSICAL-REBUILD.md, ág: feature/multicolor-3mf.

| Terület | Állapot | Bizonyíték / hiány |
|---|---:|---|
| A/B/C részletes útvonal élsimítási sugárkorrekciója | RÉSZLEGES – 70% | 5-ös sugár 2-re javítva; detail:true regresszió bekerült, de a tesztfutás nem volt igazolt. |
| Hamis pozitív karcmaszk fallback megszüntetése | RÉSZLEGES – 70% | Nyers maszk fallback kivezetése és teszt dokumentált; PHR workflow eredménye nem igazolt. |
| Karc-/repedésdetektor | RÉSZLEGES – 30% | Heurisztikus jelöltek vannak; irányérzékeny kalibráció és valós fotós validálás hiányzik. |
| Sérülésosztályonkénti javítás | NINCS ELKEZDVE – 0% | Karc, repedés, impulzuszaj és folt elkülönített, validált kezelése hiányzik. |
| Golden Corpus | NINCS ELKEZDVE – 0% | Valós sértetlen/sérült párok és régiós referenciák szükségesek. |
| Valós fotós A/B/C vizsgálat | NINCS ELKEZDVE – 0% | Dokumentált vizuális összehasonlítás még nem történt. |
| Teljes PHR CI/regresszió | NEM ELLENŐRZÖTT | Korábbi CI szintaxisellenőrzés meghiúsult; a pontos ok és a későbbi eredmény igazolandó. |

### Korábban dokumentált commitok
- b0d616a49d4cee8f13a8eda033dc7e6ba44cad16 – sharpening radius javítása.
- ac7d7b6b2b6259e72429b938f5e387046d81ffcb – A/B/C detail regresszió.
- 9d08e1d, 91630d1, c6dd23a – hamis pozitív maszk fallback elleni módosítások.
A commitok létezése önmagában nem bizonyítja a teljes funkció készültségét vagy a zöld CI-t.

## 3. PHR 2.0 modulok induló státusza
Ezek új 2.0 követelmények. 0%/nem ellenőrzött státuszban maradnak, amíg kód és sikeres teszt nem bizonyítja őket.

| Modul | Induló státusz | Kötelező bizonyíték |
|---|---:|---|
| A – Forrásnormalizálás és RAW pipeline | NINCS ELKEZDVE – 0% | formátum, ICC, bitmélység és RAW tesztek |
| B – Kiterjesztett képelemzés | NEM ELLENŐRZÖTT | modulonkénti teszt és koordinátás eredmény |
| C – Sérülésdiagnosztika bővítése | RÉSZLEGES – 30% | osztályonkénti precision/recall, valós fotó |
| D – Tónus- és színnormalizálás bővítése | NINCS ELKEZDVE – 0% | színprofil- és referencia-teszt |
| E – Fejlett zajcsökkentés | NINCS ELKEZDVE – 0% | zajtípusonkénti minőség és részletmegőrzés |
| F – Dekonvolúció és optikai korrekció | NINCS ELKEZDVE – 0% | blur-kernel és optikai teszt |
| G – Sérülésjavítás és inpainting bővítése | RÉSZLEGES – 20% | maszkolt benchmark, lokális/global QA |
| H – Dokumentum/perspektíva | NINCS ELKEZDVE – 0% | dewarp, bleed-through, OCR-megőrzés |
| I – Film/szkenner-helyreállítás | NINCS ELKEZDVE – 0% | forrásspecifikus tesztadat |
| J – Minőségértékelő/döntési motor | NEM ELLENŐRZÖTT | kalibrált metrikák és küszöbök |
| K – Verziózás/rollback/orchestrator | NINCS ELKEZDVE – 0% | sikeres és romló jelölt tesztek |
| L – Eseménynapló/vizualizáció | NEM ELLENŐRZÖTT | esemény-visszajátszás és UI |
| M – Opcionális AI | NINCS ELKEZDVE – 0% | beleegyezés, provider, költség, QA/rollback |
| N – Golden Corpus/elfogadás | NINCS ELKEZDVE – 0% | verziózott corpus és teljes jelentés |

A százalékok előzetes, dokumentált előzményekből származó becslések, nem futtatott teszteredmények. Az első kód- és tesztaudit után pontosítandók.

## 4. Kötelező QA/rollback tesztmátrix
| ID | Eset | Elvárt eredmény |
|---|---|---|
| QA-RB-001 | Javítás mérhetően javít | Jelölt elfogadása, új checkpoint |
| QA-RB-002 | Javítás rontja a célmetrikát | Jelölt eldobása, rollback |
| QA-RB-003 | Javítás arcot/szöveget/objektumot ront | Kötelező elutasítás |
| QA-RB-004 | Metrikák ellentmondanak | Bizonytalan, nincs automatikus elfogadás |
| QA-RB-005 | Második algoritmus fut | Utolsó jó checkpointból indul |
| QA-RB-006 | Minden módszer sikertelen | Biztonságos megállás |
| QA-RB-007 | Megszakítás futás közben | Részleges jelölt nem aktiválható |
| QA-RB-008 | Undo/redo és napló | Pontos verzió/paraméter visszaáll |
| QA-RB-009 | Alpha/ICC/bitmélység sérül | Jelölt elutasítása |
| QA-RB-010 | Lokális javítás halo-t okoz | Jelölt elutasítása vagy újrapróbálás |

## 5. Fejlesztési napló
| Dátum | Feladat | Változás | Bizonyíték | Státusz |
|---|---|---|---|---|
| 2026-12-27 | PHR 2.0 dokumentáció | Teljes terv és külön állapotnyilvántartás létrehozása | GitHub commit | DOKUMENTÁCIÓ KÉSZ |
| 2026-12-27 | Klasszikus motor audit | Részleges és nem igazolt elemek rögzítése | PHR-CLASSICAL-REBUILD.md | ELŐZETES AUDIT |

## 6. Következő feladatok
1. Meglévő PHR-00–PHR-27 terv, kód és tesztek tételes megfeleltetése.
2. PHR-CLASSICAL-REBUILD.md legutóbbi CI-futásának eredményellenőrzése.
3. QA/rollback tranzakciós mag implementálása.
4. Eredeti kép hash-alapú védelme és verzió-DAG.
5. Golden Corpus alapverzió.
6. Javítás utáni lokális és globális visszaellenőrzés.
7. Karc-/repedés-, impulzuszaj- és foltdetektorok külön validálása.
8. További algoritmusok regiszterbe illesztése, tesztelése és státuszfrissítése.

## 7. Kötelező frissítési szabály
Minden fejlesztési munkamenet végén a roadmapet és ezt az állapotfájlt össze kell vetni. A tervből hiányzó funkciót vissza kell vezetni; kész státusz csak tesztbizonyítékkal adható; részleges/hibás funkciónál százalék és konkrét hiány kötelező; CI vagy szükséges valós képes teszt nélkül 100% nem adható. A hiányzó funkciót nem szabad a tervből törölni azért, hogy a készültség jobbnak látszódjon.

## 8. PHR 2.0 új kutatási bővítések – státusz
Ezek a most hozzáadott képességek kizárólag tervként szerepelnek. Működésük nincs igazolva, ezért nem számítanak késznek.

| Képességcsoport | Állapot | Elfogadási bizonyíték |
|---|---:|---|
| O – Többképes/burst restaurálás | NINCS ELKEZDVE – 0% | regisztráció, ghosting, outlier és multi-frame tesztek |
| P – Multispektrális/speciális fény | NINCS ELKEZDVE – 0% | valódi VIS/UV/IR vagy raking-light minták és csatornakalibráció |
| Q – Képeredet/proveniencia vizsgálat | NINCS ELKEZDVE – 0% | kontrollált újratömörítési és kompozit tesztek; szakértői korlátjelölés |
| R – Régiószintű adatminőség/proveniencia | NINCS ELKEZDVE – 0% | pixelek/régiók forrás-visszakövetése és metaadatvédelmi tesztek |

## 9. Új kötelező tesztek
| ID | Eset | Elvárt eredmény |
|---|---|---|
| QA-MF-001 | Több felvétel pontosan illeszkedik | Fúzió minősége javul, forrás-hozzájárulás naplózva |
| QA-MF-002 | Mozgó objektum vagy parallax | Ghosting elkerülése, megbízhatatlan frame kizárása |
| QA-MF-003 | Egy hibás frame | Outlier frame felismerése és elutasítása |
| QA-MF-004 | Több expozíció | Highlight/shadow javulás clipping vagy halo nélkül |
| QA-MS-001 | VIS/UV/IR képek eltolódnak | Csatornaregisztrációs hiba felismerése; rossz fúzió tiltása |
| QA-MS-002 | Nincs multispektrális forrás | A funkció nem szimulálhat nem létező információt |
| QA-MS-003 | Súrlófényes felvétel | Felületi hibák jelölése, nem összekeverve a normál tónusú képpel |
| QA-PV-001 | Újratömörített vagy kompozit tesztkép | Gyanújelzés, nem kategorikus manipulációs állítás |
| QA-PR-001 | Régió másik képből átvett | Forráskép és illesztési transzformáció visszakövethető |
| QA-PR-002 | Interpolált/AI-generált terület | Eredetjelölés látható, nem minősül eredeti adatnak |


## 10. Kutatási bővítés naplója – 2026-12-27
- Többképes/burst restoration: új követelményként rögzítve; még nincs implementálva.
- Multispektrális VIS/UV/IR, UV-fluoreszcencia, súrlófény és RTI/PTM: új követelményként rögzítve; speciális bemeneti eszközök/felvételek szükségesek.
- Képeredet/proveniencia és régiószintű forráskövetés: új követelményként rögzítve; nem forenzikus bizonyíték, hanem figyelmeztető analitika.
- Új státusz: O–R modulok 0%, nincs elkezdve; a kutatási dokumentálás elkészült, a funkciófejlesztés nem.


## 11. Új fogalmi és architekturális követelmények – 2026-12-27
A roadmap 12–14. fejezete rögzíti a „manipulálás” gyűjtőfogalmat, az algoritmusgyűjtemény + adaptív vezérlő kettős modellt, az AI minimalizálási stratégiát és a P0–P12 függőségi fejlesztési tervet.

**Dokumentációs állapot:** RÉSZLEGESEN DOKUMENTÁLVA – a követelmények és a szakaszterv bekerült a roadmapbe. Ez nem jelent implementációs készültséget.

| Követelmény | Implementációs állapot | Igazolás / következő lépés |
|---|---:|---|
| „Manipulálás” egységes fogalma | DOKUMENTÁCIÓ KÉSZ | A roadmap definíciója; kódbeli egységesítés még nincs auditálva |
| Teljes algoritmusgyűjtemény | NEM ELLENŐRZÖTT | PHR-00–27 és kódleltár; minden algoritmus regiszterbe vétele |
| Adaptív algoritmusválasztó | NINCS ELKEZDVE – 0% | Diagnosztikai adatokon alapuló döntési terv és benchmark |
| Algoritmus SDK/regiszter | NINCS ELKEZDVE – 0% | Egységes plugin-szerződés és adaptertesztek |
| AI minimalizálása | DOKUMENTÁCIÓ KÉSZ | AI-hívások mérőszámlálója és klasszikus fallback még nincs |
| P0–P12 függőségi terv | DOKUMENTÁCIÓ KÉSZ | Szakaszonkénti végrehajtás és kilépési kapuk szükségesek |
| Token/költség csökkentés | NINCS ELKEZDVE – 0% | AI-hívásszám, token, költség és minőség összehasonlító mérés |

A korábban rögzített A–R modulok és algoritmusok nem törölhetők vagy hagyhatók el. A fejlesztési sorrend az előfeltételeket rendezi, nem csökkenti a végső funkciókészletet.

## 12. Státuszfrissítési szabály kiegészítése
A dokumentációban szereplő algoritmus, kutatási hivatkozás vagy tervezett modul nem bizonyít implementációt. „KÉSZ” csak akkor adható, ha a konkrét algoritmus működése célzott teszttel, integrációs/regressziós teszttel és a releváns képminőségi ellenőrzéssel igazolt. Az algoritmusgyűjtemény teljességét külön leltár- és lefedettségi tesztnek kell igazolnia.


## 13. Kiegészítő kutatás – 2026-12-27

**Ellenőrzési eredmény:** a meglévő algoritmusleltár alapvetően széles, de a minőségértékelés és a validáció erősítéséhez új adatbázisok, tanult NR-IQA jelzők, valós zaj/blur benchmarkok és könyvtárjelöltek kerültek a tervbe.

| Új elem | Besorolás | Implementációs állapot | Következő bizonyíték |
|---|---|---:|---|
| MUSIQ / TOPIQ | opcionális tanult NR-IQA | NINCS ELKEZDVE – 0% | modelladapter, verzió/hash, corpuson korreláció és OOD teszt |
| PIPAL | perceptuális restaurálási benchmark | NINCS ELKEZDVE – 0% | licenc/adathozzáférés, benchmark adapter, emberi rangsor-összevetés |
| KonIQ-10k / KonIQ++ | valós képminőség + hibacímkék | NINCS ELKEZDVE – 0% | adatkezelési/licencellenőrzés, hibatípus- és MOS-validáció |
| KADID-10k / KADIS-700k | kontrollált degradációs corpus | NINCS ELKEZDVE – 0% | reprodukálható degradációs regresszió |
| SIDD | valós szenzorzaj benchmark | NINCS ELKEZDVE – 0% | RAW-RGB és sRGB tesztútvonal, metrikajelentés |
| RealBlur / RealBlur-Tele | valós blur benchmark | NINCS ELKEZDVE – 0% | regisztrált valós képpárokon deblur teszt |
| Delta E 2000 / CAM16-UCS | színmérési kiegészítés | NINCS ELKEZDVE – 0% | színreferenciás reprodukálható teszt |
| OpenCV.js | böngészős CV/WASM könyvtárjelölt | NEM ELLENŐRZÖTT | bundle, Worker, mobil, memória és licenc audit |
| libvips / sharp | nagy képes feldolgozó könyvtárjelölt | NEM ELLENŐRZÖTT | Node/backend benchmark, memória és formátumteszt |
| scikit-image / Kornia / rawpy / Colour / pyiqa | referencia- és adapterjelöltek | NEM ELLENŐRZÖTT | szerepkör, licenc, kompatibilitás és integrációs próba |

### Új tesztazonosítók
QA-IQA-001–004, QA-COLOR-001, QA-REAL-001, QA-PERF-001, QA-WASM-001 – részletes leírásuk a `2.0 szakaszok.md` kiegészítésében található.

**Fontos:** a dokumentáció frissítése nem változtatja meg a korábbi implementációs százalékokat, és nem jelenti új algoritmusok vagy könyvtárak beépítését. A tanult IQA modellek nem lehetnek kizárólagos elfogadási bírók; a forráshűségi, arc-, szöveg-, geometriai és proveniencia-kapuk elsőbbséget élveznek.


## 14. Második körös könyvtárkutatás – 2026-12-27

Az újonnan talált csomagok és modellek dokumentációs jelöltek. Egyik sincs a PHR futtatókörnyezetébe integráltnak vagy teszteltnek igazolva.

| Jelölt | Tervezett szerep | Állapot | Kötelező ellenőrzés |
|---|---|---:|---|
| ONNX Runtime Web | böngészős WASM/WebGPU modellruntime | NEM INTEGRÁLT – 0% | CPU/GPU kompatibilitás, operator coverage, fallback, memória |
| Transformers.js | böngészős modelladapter | NEM INTEGRÁLT – 0% | támogatott CV pipeline, modelllicenc/méret, runtime |
| Photon | Rust/WASM alap pixelműveletek | NEM INTEGRÁLT – 0% | JS referenciaegyezés, szín/alpha, mobil benchmark |
| wasm-vips | streaming WASM képfeldolgozás | KÍSÉRLETI JELÖLT – 0% | korai fejlesztési állapot, stabilitás, memória, megszakítás |
| G'MIC | klasszikus szűrő- és offline referenciaeszköz | NEM INTEGRÁLT – 0% | CeCILL licenc, WASM/native build, binárisméret |
| ImageMagick 7 | backend/desktop konverzió | NEM INTEGRÁLT – 0% | security policy, delegate tiltás, parser- és erőforrás-limit |
| RawSpeed | RAW dekódoló kiegészítő | NEM INTEGRÁLT – 0% | kamera/CFA pontosság, LibRaw fallback |
| SimpleITK/ITK | speciális regisztráció és szegmentáció | NEM INTEGRÁLT – 0% | bundle/függőség, koordinátarendszer, regisztrációs pontosság |
| UpscalerJS | opcionális tanult restaurálás | NEM INTEGRÁLT – 0% | modelllicenc, súlyhash, mobilmemória, forráshűség |
| SwinIR / NAFNet / HAT | restaurálási modelljelöltek | NEM INTEGRÁLT – 0% | modell- és súlylicenc, ONNX export, benchmark |

Új tesztazonosítók: QA-ORT-001–003, QA-PHOTON-001, QA-VIPS-001, QA-GMIC-001, QA-IMAGEMAGICK-001, QA-RAWSPEED-001, QA-SITK-001, QA-UPSCALER-001.

**Javasolt prototípus-sorrend:** ONNX Runtime Web, Photon és OpenCV.js böngészős összevetése; libvips/sharp backend benchmark; a többi eszköz feladatspecifikus vizsgálata. A dokumentáció frissítése nem módosítja a korábbi implementációs készültségi százalékokat.


## 15. Teljes algoritmus- és technológiai felülvizsgálat – 2026-12-27
- **Dokumentációs feladat:** KÉSZ – új `PHR-2.0-ALGORITHM-REVIEW.md` létrehozva, commit: `99232535b557ac287ffa5a48fa13bd1b457360c9`.
- **Tartalom:** a tervben felsorolt algoritmuscsaládok, korábbi kutatási jelöltek, adatbázisok, modellek és futtatókönyvtárak modernitás, szerep és redundancia szerint besorolva.
- **Implementációs státusz:** változatlan. A dokumentum elkészülte nem jelenti az algoritmusok vagy könyvtárak beépítését, és nem igazolja a PHR-00–27 kódszintű teljes auditját.
- **Döntési elv:** képességet nem törlünk; az általános UI-ból kivesszük a redundáns primitíveket, belső építőelemként vagy speciális/tartalék algoritmusként megtartjuk őket. Modern módszer csak benchmarkkal válthat alapértelmezetté.
- **Következő lépés:** kódszintű leltár, Golden Corpus, majd azonos környezetű összehasonlító prototípus-benchmark.


## PHR-00–PHR-27 kódszintű audit – 2026-12-27

- **Auditdokumentum:** [PHR-00-27-CODE-AUDIT.md](./PHR-00-27-CODE-AUDIT.md)
- **Audit commit:** `49d9adf43c4b8f124e674c2693dda0167ffa5137`
- **Vizsgált commit:** `2242d7604fa1b21165b5ed7682d465f23e35245a`
- A PHR-00–27 specifikáció, a forrásmodulok, UI, Worker, tesztfájlok, package script és GitHub Actions workflow kódszintű leltára elkészült.
- A PHR-00–27 nem tekinthető teljesen késznek: több szakasz csak részleges, különösen a szemantikai arc-/objektumvédelem, a valós restaurálási minőségkapu, a fő pipeline integráció, a patch repair, a valódi Golden Corpus és a böngészős/mobil elfogadás.
- Kritikus auditmegállapítások: két párhuzamos pipeline; a fő A/B/C quality gate csak vászonméretet igazol; a denoise/tone/sharpen a javítási maszkon kívül is módosít; a toneEnhance default ellentmond a PHR-27 dokumentált döntésének; az A/B/C különbség jelentős része globális képmanipulációból ered.
- **CI:** a korábbi PHR workflow `55dca9a` commiton sikeres volt (run #53), de az audit commiton a PHR workflow nem indult el, ezért aktuális CI státusz: NEM IGAZOLT.
- Ez a kódaudit nem módosította a restauráló algoritmusokat. A következő fejlesztési kapu a P0 minőségi blokkolók és a canonical pipeline rendezése, majd a benchmark.


## PHR-00–27 P0 blokkolók és összehasonlító benchmark – 2026-12-27

- **Megvalósítási dokumentum:** [PHR-00-27-P0-AND-BENCHMARK.md](./PHR-00-27-P0-AND-BENCHMARK.md)
- **Quality gate:** külön preservation, repair-quality-measured, repair-improved és accepted-for-export mezők; vászoneltérés és védett pixel módosítása blokkol.
- **Műveleti metrikák:** repair, tónus, denoise, sharpen és referencia-szín pixelenkénti hatása külön naplózható; a teljes A/B/C variáns metrikái ezt továbbviszik.
- **Tónus:** globális tónusnormalizálás csak explicit `toneEnhance: true` esetén fut.
- **Kanonikus útvonal:** az automatikus UI-pipeline a klasszikus orchestrátoron fut; az automatikus sérülésmaszk jelölt, a javítás a felhasználó által bekapcsolt javítási opció vagy explicit jóváhagyott maszk esetén fut. Patch stratégia is támogatott.
- **A/B/C:** konzervatív, enyhe bilateral és erősebb bilateral + élesítés profil; a régi `createVariants` API megmarad kompatibilitási/diagnosztikai útvonalként.
- **Benchmark prototípus:** hat klasszikus jelölt, ismert szintetikus ground truth, damage-region MAE, clean-region drift, idő, canvas és alpha ellenőrzés. Új parancs: `npm run test:photo-restoration-benchmark`; a fő PHR tesztparancs és a GitHub Actions workflow is meghívja.
- **CI státusz:** az első futások feltártak javítandó regressziókat (forrás-szintaxis, A/B/C metrikainicializálás, pipeline manifest kompatibilitás és AI-consent tesztüzenet); ezek javítva. A végső GitHub Actions PHR-futás sikeres: run #162, job `photo-restoration`, minden szintaxis-, regressziós és benchmark-teszt zöld. A P0 javítások és a szintetikus prototípus CI-szinten igazoltak; valós fotókon történő minőségi validáció továbbra is hátravan.


## PHR Learning Engine és Diagnostic Validation – 0.1.0 alapréteg

- **Döntési alap:** [PHR-DEC-0001 v1.0.0](./decisions/PHR-DEC-0001-human-in-the-loop-learning-and-admin-validation.md).
- **Megvalósítási napló:** [PHR-LEARNING-ENGINE-IMPLEMENTATION.md](./PHR-LEARNING-ENGINE-IMPLEMENTATION.md).
- **Elkészült:** verziózott eset-/címke-/jelölt szerződések; emberi review állapotok; pozitív tanulási ajánlás csak emberileg jóváhagyott diagnózis és kiválasztott jelölt esetén; IndexedDB Blob-alapú helyi adattár; eseménynapló; külön admin diagnosztikai oldal; 41 képes import UI-alap.
- **Biztonsági korlát:** az adminoldal fail-closed módon működik, és csak megbízható auth bootstrap által biztosított `PHR_ADMIN_AUTH.authorize()` után engedélyezett. A tényleges szerveroldali/session integráció még nincs bekötve; ezért jelenlegi statikus kiszolgálás esetén az adminoldal zárva marad. Ez szándékos, nem megkerülendő.
- **Hiányzik:** a PHR diagnosztikai pipeline és az A/B/C restaurálási eredmények teljes integrációja, képi jelölt-előnézet és vizuális választó, auth adapter valós sessionnel, export/import/backup/törlés, böngészők közötti szinkron, valós 41 fotós import és emberi címkézés, független új fotós validáció.
- **Teszt:** új `tests/photo-restoration-learning.test.js`, a `npm run test:photo-restoration` részeként. A CI-futtatás eredményét külön kell igazolni.
- **Státusz:** ALAPRÉTEG IMPLEMENTÁLVA; teljes Learning Engine és admin rendszer NEM KÉSZ.


### PHR Learning Engine – 2026-12-27 frissítés

- A `diagnostic-validation.js` szintaxishibája javítva; a következő CI #176 sikeres lett (szintaxis, regresszió, golden-fixture, benchmark).
- Az admin jelöltkártyákon megjelent az eredeti és a restaurált jelölt közötti csúszkás összehasonlítás első változata.
- A felhasználó döntése: a már használt admin felhasználónév/jelszó marad az ideiglenes hitelesítési mód. A titkos adat nem kerülhet a publikus kódba. A tényleges backend/session hitelesítés még hátravan; a statikus adminoldal továbbra is fail-closed, amíg megbízható auth provider nem áll rendelkezésre.
- Nyitott: részletes A/B/C összehasonlító UX, hitelesítési backend/provider, diagnosztikai pipeline teljes integrációja, maszk/annotáció, export/import/backup/törlés, 41 kép importja és független validáció.


## 2026-12-27 – szerveroldali admin belépés

- Elkészült az `/api/phr-admin/auth` serverless végpont: POST login, GET session ellenőrzés, DELETE logout.
- Az admin belépés a már rögzített felhasználónév/jelszó megtartására készült; az értékek kizárólag deployment szerverkörnyezeti titkokból olvashatók (`PHR_ADMIN_USERNAME`, `PHR_ADMIN_PASSWORD`, `PHR_ADMIN_SESSION_SECRET`). Semmilyen hitelesítő adat nincs a repositoryban vagy a kliensoldali kódban.
- A session HttpOnly, Secure, SameSite=Strict cookie, nyolcórás lejárattal; beállítás hiányában a végpont fail-closed módon 503-at ad.
- Az admin UI belépési űrlapja a szerver végpontot hívja, nincs localStorage/query-string alapú auth.
- Új teszt: `tests/phr-admin-auth.test.js`; bekerült a PHR tesztparancsba és a CI szintaxisellenőrzésébe.
- Telepítési útmutató: `docs/photo-restoration-studio/PHR-ADMIN-AUTH-DEPLOYMENT.md`.
- **Telepítési feltétel:** a deployment platformon még be kell állítani a három titkos környezeti változót. A repository commit önmagában nem aktiválja a belépést. A platform `api/` serverless támogatását és HTTPS-t is ellenőrizni kell.


### 2026-12-27 – Learning Engine backup és elérhetőség

- Elkészült a tanulási adatbázis export/validálás alapmodulja: verziózott manifest, képi Blobok exporton belüli Base64-kódolása, SHA-256 ellenőrzés, séma- és hivatkozásellenőrzés.
- A backup modul három céltesztje: round-trip képforrás, módosított képadat integritáshibája, árva jelölt/sémaverzió elutasítása.
- A modul a PHR tesztparancsba és a PHR CI szintaxisellenőrzésébe bekerült. A CI futás eredményét a lezáráskor külön kell rögzíteni.
- A repo gyökerében nem található `vercel.json` vagy `netlify.toml`; a GitHub Pages beállítás ezen a kapcsolaton keresztül nem volt lekérdezhető. Emiatt a publikus telepítési URL és a serverless API éles elérhetősége nincs igazolva.
- Forrásoldali admin fájl: `photo-restoration-studio/admin/diagnostic-validation.html`. A várható GitHub Pages útvonal `https://zsopro.github.io/stl_generators/photo-restoration-studio/admin/diagnostic-validation.html`, de ezt nem szabad éles belépési címként kezelni addig, amíg a Pages deployment és a `/api/phr-admin/auth` backend nincs igazolva.
- A hitelesítési szerverváltozók deployment oldali beállítása és a HTTPS-es login/session/logout próba továbbra is kötelező kapu.

## 2026-12-27 – PHR 2.0-01 első implementációs kör

- Új közös adatmodell: `photo-restoration-studio/core/imageDocument.js`.
- ImageDocument/ImageFrame, régió, maszk, réteg, affin transzformáció, metaadat-normalizálás és többképkockás azonos vászon-szerződés.
- Színtér-azonosítók: sRGB, linear-sRGB, CMYK, Lab D50, YCbCr; mintatárolás: uint8, uint16, float32.
- Matematikai RGB↔Lab, RGB↔YCbCr és RGB↔CMYK konverziós primitívek. Az ICC profil tárolható, de ICC-alapú színmenedzsment még nem kész.
- SHA-256 forrásazonosítást megkövetelő memóriabeli verziógráf; QA nélkül nem commitol, vászoneltérés esetén elutasít, rollback támogatott.
- Célzott teszt: `tests/photo-restoration-image-document.test.js`; a PHR tesztparancsba bekerült.
- Állapot: RÉSZLEGES. Az ICC/EXIF/XMP/IPTC round-trip, tényleges Blob-hash importintegráció, tartós IndexedDB verziózás, worker/tile integráció, 16 bites és float32 valós képes teszt, memória- és böngészős QA még hátravan.

## 2026-12-27 – PHR 2.0-02 SDK és algoritmusregiszter

- Új `core/algorithmSdk.js`: verziózott algoritmusszerződés, bemeneti és paramétervalidálás, előfeltétel/ellenjavallat, erőforrásbecslés, prepare/estimate/execute, dry-run, megszakítás, eseménynapló és QA-visszajelzés.
- Új `core/algorithmRegistry.js`: központi 31 elemes algoritmusleltár; implemented/partial/planned állapotok, kereshető regiszter és coverage összesítő.
- Új konformancia-teszt: `tests/photo-restoration-algorithm-sdk.test.js`; PHR tesztparancs és CI szintaxisellenőrzés kibővítve.
- A leltár őszintén jelzi, hogy jelenleg 0 meglévő algoritmus van végrehajtható SDK-adapterként bekötve. A meglévő forrásmodulok implementált vagy részleges állapotát nem keverjük össze az adapterkészültséggel.
- 2.0-02 státusz: SDK/registry alap IMPLEMENTÁLVA; teljes algoritmusonkénti adapterezés és valódi algoritmus-specifikus QA a következő integrációs szakaszok feladata.
- 2.0-01 továbbra is RÉSZLEGES: ICC színmenedzsment, metaadat round-trip, Blob-hash import, tartós verziózás és valós böngészős/memória tesztek hiányoznak.

## 2026-12-27 – PHR 2.0-03–06 fejlesztési kör

- 2.0-03: `core/restorationTransactions.js` – technikai, lokális/globális és környezeti QA-kapuk; védett régió ellenőrzés; QA-gated candidate commit, abort, stale transaction tiltás, rollback, snapshot/restore és eseménynapló. Céltesztek hozzáadva. Teljes OCR/arc/objektum QA és IndexedDB crash recovery még nincs.
- 2.0-04: `import/sourceNormalizer.js` – bináris aláírás-alapú forrásfelismerés, méretkorlát, MIME/extension eltérés, Web Crypto SHA-256, injektálható dekóder/metaadat-olvasó, provenance és EXIF-orientáció alkalmazása. Valódi RAW/HEIF/AVIF/JXL/JP2/EXR/DICOM dekóderek és szenzor/optikai kalibráció hiányzik.
- 2.0-05: `analysis/imageAnalysis.js` – luminancia, hisztogram, percentilis, statisztika, entrópia, korreláció, Sobel, lokális variancia, 1D Haar/DCT és GLCM. A teljes 2D/frekvencia-, tartalmi- és szemantikai algoritmuscsalád még hiányos.
- 2.0-06: `analysis/degradationDiagnostics.js` – zajmaradék, blur-gyanú, impulzuszaj és lineáris eltérés jelöltek, blocking-gyanú, bizonytalansági térkép. Heurisztikus jelöltek, nem validált sérülésosztályozás.
- 4 célzott tesztfájl bekerült a PHR tesztparancsba; algoritmusregiszter 10 új képességbejegyzéssel bővült.
- Állapot: a 2.0-03–06 alapmoduljai IMPLEMENTÁLVA/RÉSZLEGESEN IMPLEMENTÁLVA; egyik szakasz sem tekinthető teljesen lezártnak, amíg az összes roadmap algoritmus, adapter, valós képes Golden Corpus, precision/recall, teljes regresszió és teljesítményteszt nincs igazolva.

## 2026-12-27 – Hiánypótlás és PHR 2.0-07 első implementáció

- 2.0-01 kiegészítés: `core/imageDocumentRepository.js` IndexedDB repository, eredeti Blob elkülönített immutable rekordja, SHA-256 kötelező forrásazonosító, QA-gated verziócommit, parent/head ellenőrzés, verziótörténet, rollback és eseménynapló. Böngészős IndexedDB integrációs tesztfájl hozzáadva; tényleges böngészős futás még szükséges.
- 2.0-02 kiegészítés: a 2.0-07 hét klasszikus művelete végrehajtható SDK-adapterként bekerült a központi regiszterbe: percentilis stretch, gamma, tone curve, gray-world, histogram match, CLAHE, CIEDE2000. A teljes regiszter 100%-os adapterlefedettsége továbbra sincs meg.
- 2.0-03 kiegészítés: tartós verziótár és QA-gated commit alap bekerült; globális arc/OCR/objektum QA és valódi browser crash recovery még nincs.
- 2.0-04–06 hiánylista továbbra is nyitott: valódi RAW/HEIF dekóderek és szenzorprofil; teljes 2D/frekvencia és szemantikai analízis; kalibrált, sérülésosztályonkénti diagnosztika és valós képes precision/recall. Az alapmodulok nem helyettesítik ezeket.
- 2.0-07: `processing/toneColor.js` – percentile stretch, gamma, tónusgörbe, gray-world white balance maszkos védelemmel, histogram matching, CLAHE első változat, CIEDE2000. Öt célzott tesztcsoport hozzáadva.
- Tesztek bekerültek a `test:photo-restoration` parancsba. CI futás még szükséges; a fenti tesztfájlok megléte önmagában nem futási bizonyíték.

## PHR 2.0-07–08 – 2026-12-27 fejlesztési napló és bizonyítéki korlátok

### 2.0-07 további klasszikus algoritmusok
- `processing/toneColorAdvanced.js`: rolling-ball háttérbecslés és single-scale Retinex első CPU implementáció.
- `color/iccManagement.js`: ICC v2/v4 profilfejléc/tagtábla bounds-validálás, színkezelő (CMS) adapter szerződés. **Teljes ICC transzformáció nincs beépítve**: azt LittleCMS/egyenértékű, licencelt és tesztelt CMS/WASM motorral kell ellátni; a profil-ellenőrző nem CMS.
- A CLAHE első változatának csempehatár-interpolációja és teljes színpipeline még nyitott.
- További hiány: multi-scale Retinex, illumination/reflection decomposition, Bradford/CAT16, Lab color transfer, gamut mapping, highlight recovery, HDR fusion, ICC rendering intent/black point proofing teljes tesztje.

### Forrásdekódolás és védelem
- A forrásnormalizáló felismeri a RAW/DNG család kiterjesztéseit, de nem tartalmaz RAW dekódert. RAW fejlesztéshez LibRaw/RawSpeed WASM vagy szerveroldali dekóder, kamera-specifikus black level/white balance/CFA/demosaic/linearization és valódi kamerafájl tesztkorpusza szükséges. Ezt a repo jelenlegi függőségei és tesztadatai nem biztosítják; a felismerést dekódolásként feltüntetni hibás lenne.
- `analysis/globalProtection.js`: globális face/OCR/object detector adapterek egységes futtatása, maszkegyesítés, coverage és review gate. Beépített arc/OCR/modellek nincsenek; hiányzó motorok explicit módon jelöltek, automatikus elfogadás tiltott.
- `testing/realPhotoCalibration.js`: valós fotó esetek kötelező metaadatainak és SHA-256-nak ellenőrzése, szintetikus esetek kizárása, precision/recall/F1 mérés. A 41 valós felhasználói kép és független reviewer címkék még nincsenek a repóban, ezért valós kalibrációs eredmény nem állítható.

### 2.0-08 zajcsökkentési első implementáció
- `processing/denoise.js`: median, separable Gaussian, bilateral, 1D Haar soft-threshold shrinkage, patch NLM (szigorú keresési/patch korlátok), first-difference MAD zajbecslés.
- A műveletek bekerültek az algoritmusregiszter SDK-adapterei közé, továbbá rolling-ball és Retinex adapterek.
- `tests/photo-restoration-phr08.test.js`: determinisztikus és szerződéses tesztek; a teljes csomaghoz hozzáadva.

### Nyitott elfogadási kapuk
A 2.0-07 és 2.0-08 továbbra is RÉSZLEGES. Hiányzik a valós fényképeken mért PSNR/SSIM/LPIPS és régióvédelmi benchmark, RAW motor, teljes CMS, OCR/face/object modellek, 2D wavelet és zajtípus-specifikus Poisson/speckle/film-grain útvonal, chroma denoise, tile/worker nagyfelbontású útvonal és böngészős memória/performance mérések. A kód és tesztfájl feltöltése nem CI-siker bizonyítéka.


## 12. PHR 2.0-07–10 végrehajtási állapot – 2026-12-27

A státusz csak a jelenlegi kódra és a hozzáadott tesztekre vonatkozik. A CI-futás a dokumentum frissítésekor még nem zárult le.

| Szakasz | Ténylegesen hozzáadott/ellenőrzendő képesség | Állapot | Nyitott hiány |
|---|---|---|---|
| 2.0-07 | Percentilis/gamma/tónusgörbe/gray-world/hisztogram/CLAHE; morfológiai opening alapú rolling-ball háttérbecslés; single-scale Retinex; gray-world/max-RGB/shades-of-gray fehéregyensúly; közös stage-runner adapterek | RÉSZLEGES | Nem teljes illumination/reflektancia-szétválasztás; shades-of-gray, max-RGB, gamut-adaptáció, Lab transfer, CAM/CIE proofing és gamut mapping hiányos; ICC csak profil-ellenőrzés + injektálható CMS-szerződés. |
| 2.0-08 | Median/Gaussian/bilateral/NLM; adaptive median, guided jellegű lokális szűrés, lokális Wiener, anisotropic diffusion, stabilizált ROF-jellegű TV-iteráció, chroma denoise, 2D Haar shrinkage, zajbecslés; közös stage-runner | RÉSZLEGES | BM3D/BM4D, sparse/dictionary, low-rank/WNNM/robust PCA, wavelet packet és teljes CFA/film-grain modell nincs implementálva. Valós zajtípusonkénti benchmark és seam/halo/oversmoothing QA szükséges. |
| 2.0-09 | Gaussian/motion PSF-generátor, iteratív Wiener-referencia, Richardson–Lucy, unsharp mask, alap artifact screen, vignette/radial distortion/chromatic aberration/rolling-shutter korrekció; stage-runner adapterek és preview QA | RÉSZLEGES | Valódi PSF-becslés, blind deconvolution, térben változó kernel, regularizált TV/TGV/sparsity prior, optikai lencse-/rolling-shutter korrekció és valós blur corpus hiányzik. |
| 2.0-10 | Harmonic Jacobi inpainting (javított iterációszámlálással), Telea-jellegű frontos súlyozott kitöltés, diffúziós NS-jellegű közelítés, korlátozott Poisson kitöltés, exemplar patch, élvezérelt frontinterpoláció; közös stage-runner védőmaszkkal | RÉSZLEGES | A Telea/NS implementációk referenciaalgoritmus-közelítések, nem teljes OpenCV/PDE implementációk; határpixel- és sikertelen maszkkezelés külön ellenőrzött. PatchMatch, texture synthesis, irányított kontúr, biharmonikus/PDE, multiscale, robust PCA, multiband blending és seam optimalizálás hiányzik. |
| RAW/DNG | Nincs igazolt dekóder backend | BLOKKOLT | Valódi RAW motor (pl. LibRaw/RawSpeed WASM vagy szerveroldali dekóder), CFA tesztfájlok és színreferenciák szükségesek. |
| ICC/CMS | ICC fejléc/tag bounds parser és CMS adapter-szerződés | RÉSZLEGES | Valós ICC v2/v4 színtranszformációs motor, rendering intent és profilkonformancia corpus hiányzik. |
| Globális arc/OCR védelem | Külső detektor adapterek validálása, maszképzés és kötelező emberi review | RÉSZLEGES | Beépített face/landmark/OCR detektor nincs; a hiányzó motor nem tekinthető lefedettnek. |
| Valós képes kalibráció | Valós eset-manifeszt és precision/recall/F1 kiértékelő | BLOKKOLT | Valós, licencelt képek, ground-truth régiók/címkék, szakértői review és külön test split kell. |

### 12.1. Új kód és regressziós lefedés
- `processing/denoiseAdvanced.js`: adaptive median, guided lokális szűrés, lokális Wiener, anisotropic diffusion, TV-jellegű regularizáció, chroma denoise, zajmodell-becslés és 2D Haar wavelet.
- `processing/deconvolution.js`: Gaussian/motion PSF, Wiener-referencia, Richardson–Lucy, unsharp mask és alap túlélesítési artefaktum-szűrés.
- `processing/inpaintingAdvanced.js`: harmonic, Telea-jellegű, NS-jellegű és egyszerű Poisson kitöltés.
- `core/algorithmRegistry.js`: az új algoritmusok regiszteradapterei.
- `tests/photo-restoration-phr08-10.test.js`: méret-, alpha-, PSF-normalizáció-, maszkhatár-, nagy maszk-elutasítás- és regisztertesztek.
- `package.json`: az új szintaxis- és regressziós tesztek bekerültek a PHR tesztparancsba.

**Fontos korlát:** a fenti tesztfájlok hozzáadása nem bizonyít sikeres CI-t. A 2.0-08–10 szakasz egyikét sem jelöljük KÉSZ-nek a valós képes benchmark, teljes algoritmusleltár, teljes regresszió és CI zöld eredménye nélkül.


| 2.0-11 | Homográfia/perspektíva, integral-image Sauvola, Niblack, Wolf, skew-becslés, morfológiai dokumentumháttér-flattening; közös stage-runner dokumentum preview útvonallal | RÉSZLEGES | Deformálható dewarp, optical flow, lokális regisztráció, bleed-through, tintaszétválasztás és OCR-védelem még hiányzik. |\n\n## 13. Admin restaurálási labor és PHR 2.0-11–15 – 2026-12-28

### 13.1. Admin felület – tesztelhető munkafolyamat
A `photo-restoration-studio/admin/diagnostic-validation.html` oldal újratervezett, közvetlenül használható laborfelület. A korábbi API-bejelentkezési kapu eltávolításra került, mert a GitHub Pages statikus hoszt nem futtatja a szerveroldali API-t, és a felhasználó kérésére most a fejlesztési/tesztelési munkafolyamat az elsődleges. A felület egyértelműen jelzi: nem szerveroldali védelem, az esetek az adott böngészőprofil IndexedDB-jében maradnak.

Fő kategóriák:
- Képtár: többképes import, keresés, státuszszűrés, SHA-256, eredeti előnézet, eset törlése.
- Diagnosztika: luminancia, kontraszt, élenergia, dinamika, clipping, telítettség, heurisztikus sérülésjelölt-térkép.
- Restaurálás: A/B/C klasszikus variánsok, tónusnormalizálás opt-in, részletmód és opcionális heurisztikus színezés.
- Összehasonlítás és QA: előtte/utána wipe csúszka, jelöltmetrikák, emberi jóváhagyás/elutasítás/továbbjavítás/nem értékelhető.
- Tanulási adatok: kézi sérüléscímkék, esetállapot, eseménynapló.
- Adatkezelés: teljes tanulási backup/restore, aktív eset export, helyi adatbázis törlése.
- Speciális labor: Sauvola binarizálás, negatív invertálás, glare jelölt-térkép, adaptív terv, jelölt-eltérés térkép, többképes transzlációs illesztés és mediánfúzió.

### 13.2. PHR 2.0-11–15 kódállapot
| Szakasz | Implementált első algoritmuscsomag | Állapot | Hiányzó teljes képességek |
|---|---|---|---|
| 2.0-11 | Homográfia becslés 4 pontból, perspektivikus warp, Sauvola binarizálás, projekciós deskew becslés | RÉSZLEGES | Deformálható mesh dewarp, optical flow, lokális regisztráció, bleed-through, tintaszétválasztás, OCR-konzisztencia és könyvgerinc-korrekció. |
| 2.0-12 | Negatív invertálás, flat-field korrekció, scanline banding korrekció, glare-jelölt maszk | RÉSZLEGES | Film base/orange mask kalibráció, IR dust removal, több expozíciós/HDR-fúzió, valódi scanner profil és film/papír corpus. |
| 2.0-13 | PSNR, blokkos SSIM-közelítés, jelölt-eltérés térkép, full-reference párértékelés | RÉSZLEGES | MS-SSIM, FSIM, LPIPS, NIQE/BRISQUE/PIQE, confidence interval, OOD és emberileg kalibrált küszöbök, valódi Golden Corpus. |
| 2.0-14 | Diagnosztika-alapú, magyarázható klasszikus algoritmus-javaslat, erőforrásfigyelmeztetés, kötelező emberi jóváhagyás | RÉSZLEGES | Teljes függőségi DAG, paraméterkeresés, worker/GPU ütemező, corpuson tanult rangsorolás és fix baseline-nal összehasonlítás. |
| 2.0-15 | Transzlációs regisztráció, eltoláskorrekció, pixel-medián fúzió | RÉSZLEGES | Rotáció/skála/deformálható regisztráció, robust exposure fusion/HDR, ghost removal, mozgásmaszk, fókuszstack és bizonytalansági modell. |

### 13.3. Korlátok és tesztelési állapot
- A speciális admin műveletek előnézetet és külön jelöltet készítenek; az eredeti képet nem írják felül.
- A heurisztikus glare/sérülésmaszk nem ground truth, és nem jogosít fel automatikus javításra.
- A filmnegatív invertálás nem tartalmaz kalibrált narancsmaszk-eltávolítást.
- A többképes fúzió azonos méretű képeket és transzlációs illesztést támogat; parallaxist/rotációt nem kezel teljesen.
- A minőségmodulban a PSNR/SSIM csak azonos képpárból és valódi referencia esetén értelmezhető. A jelölt-eltérés nem kalibrált valószínűség.
- A GitHub Actions teljes PHR regressziójának zöld eredménye és böngészős kézi elfogadási teszt még szükséges. A felület ettől függetlenül a Pages statikus oldalán API nélkül is használható.



## 2026-12-28 – A/B/C futáscsoportok és 2.0-16–20 első implementációs alap

- Az admin A/B/C generálás minden indításkor egyedi futásazonosítót rögzít a jelöltek paramétereiben; az ismételt generálások külön csoportban jelennek meg, nem keverednek egyetlen jelöltlistába.
- A változatnézet külön, változatlan referencia-kártyán mutatja az eredeti képet. A régebbi, futásazonosító nélküli jelöltek „Korábbi futások / importált jelöltek” csoportba kerülnek.
- 2.0-16 első modul: valós forráscsatornák regisztrációja, false-colour kompozit és súrlófény-gradiens jelölt térkép. A hiányzó UV/IR adatot nem szimulálja.
- 2.0-17 első modul: proveniencia-csomópontok, régióeredet, gráfvalidáció és óvatos forenzikus jelzők. Nem állít hamisítási bizonyosságot.
- 2.0-18 első modul: AI-alkalmassági kapu explicit hozzájárulással, dokumentált klasszikus próbálkozással és provider-adattal; minden AI-kimenet csak jelölt.
- 2.0-19 első modul: tényleges motor-események idővonalának normalizálása és visszajátszható állapot-redukciója.
- 2.0-20 első modul: képpixel-/memória-büdzsé, importkorlát és QA-kötött commit/rollback tranzakció.
- Célzott teszt: `tests/photo-restoration-phr16-20.test.js`, a fő PHR tesztparancsba kötve.

**Státusz: RÉSZLEGES.** A fenti modulok alapműveleteket és szerződéseket biztosítanak; nem jelentik a teljes multispektrális kalibráció, teljes forenzikus eredetbizonyítás, éles AI-provider, teljes UI eseményvisszajátszás, Worker/DAG scheduler, teljes E2E és valós képes elfogadás elkészültét. A PHR regresszió jelenleg korábbi tesztbukásokat is tartalmaz; zöld CI nélkül nincs lezárás.


## 14. Végrehajtási főkönyv és bizonyítékalapú státusz – 2026-12-28

Ez a fejezet felülírja a korábbi, optimistább státuszértelmezést. A szakasz csak akkor KÉSZ, ha az algoritmus, a tényleges pipeline-integráció, az admin UI, a regresszió, a valós képes validáció, a QA/rollback és a dokumentáció egyaránt igazolt.

### 14.1. Aktuális ellenőrzött állapot

| Szakasz | Kód jelenléte | Pipeline/UI-integráció | Tesztbizonyíték | Valós képes validáció | Végső státusz |
|---|---|---|---|---|---|
| 2.0-07 | Részleges adapterek | Részleges | Részleges | Nincs igazolva | RÉSZLEGES |
| 2.0-08 | Több algoritmuscsalád | Részleges | Célzott tesztek vannak; teljes CI nem zöld | Nincs igazolva | RÉSZLEGES |
| 2.0-09 | Registry és adaptív planner alapok | Részleges | Részleges | Nincs corpuson igazolva | RÉSZLEGES |
| 2.0-10 | Több inpainting/dekonvolúciós alapalgoritmus | Részleges | Célzott tesztek vannak | Nincs igazolva | RÉSZLEGES |
| 2.0-11 | Homográfia, warp, Sauvola, skew | Részleges | Célzott tesztfájl | Nincs igazolva | RÉSZLEGES |
| 2.0-12 | Negatív, flat-field, scanline, glare | Részleges | Célzott tesztfájl | Nincs igazolva | RÉSZLEGES |
| 2.0-13 | PSNR, SSIM-közelítés, eltérés | Részleges | Célzott tesztfájl | Nincs kalibrálva | RÉSZLEGES |
| 2.0-14 | Adaptív ajánló | Részleges | Célzott tesztfájl | Nincs corpuson tanítva/validálva | RÉSZLEGES |
| 2.0-15 | Transzlációs regisztráció és mediánfúzió | Részleges | Célzott tesztfájl | Nincs valós többképes validáció | RÉSZLEGES |
| 2.0-16 | Spektrális csatornák, hamis színezés, súrlófény-jelző | Részleges | Célzott teszt hozzáadva; CI újrafutás alatt | Nincs valós multispektrális corpus | RÉSZLEGES |
| 2.0-17 | Proveniencia-gráf és forenzikus jelzők | Részleges | Célzott teszt hozzáadva; CI újrafutás alatt | Nincs teljes forráslánc-validáció | RÉSZLEGES |
| 2.0-18 | AI-alkalmassági és hozzájárulási kapu | Részleges | Célzott teszt hozzáadva; CI újrafutás alatt | Nincs provideres integrációs teszt | RÉSZLEGES |
| 2.0-19 | Esemény-idővonal és állapot-replay | Részleges | Célzott teszt hozzáadva; CI újrafutás alatt | Nincs minden engine műveletre bekötve | RÉSZLEGES |
| 2.0-20 | Erőforrásbecslés, importlimitek, tranzakcióalap | Részleges | Célzott teszt hozzáadva; CI újrafutás alatt | Nincs böngészős terhelés/rollback elfogadás | RÉSZLEGES |

### 14.2. Legutóbbi CI hiba és javítás

A 2026-12-28-i `52202634132` PHR workflow a `Syntax-check restoration modules` lépésben állt meg. A hiba oka a `core/algorithmSdk.js` fájlba véletlenül literális `
` karakterpárként bekerült sortörés volt, nem algoritmus-tesztbukás. A sortörés javítva lett a `82ff18fa47466edc2f3ce10151a76193ba9ca841` commitban. Az új PHR workflow az ellenőrzés pillanatában `52205554097` azonosítóval QUEUED állapotú volt; a javítás sikerét még nem bizonyítja.

### 14.3. Kötelező további végrehajtási tételek

- 2.0-07: valós RAW dekóder és ICC CMS kiválasztása/integrálása; face/landmark/OCR motorok tényleges futtatása; védőmaszk és review UI; licencelt valós képes kalibráció.
- 2.0-08: hiányzó zajmodellek (Poisson/speckle/filmgrain), BM3D vagy igazolt alternatíva, NLM optimalizálás, chroma denoise, 2D wavelet és csempe-halo seam QA teljes pipeline-bekötése.
- 2.0-09: minden algoritmus végrehajthatóságának leltára; függőségi DAG; paraméterkeresés és corpuson mért rangsorolás; baseline és rollback összevetés.
- 2.0-10: inpainting stratégia-választó, maszkhatár és védett forrás-patch garancia, artefaktum/határ QA, valós karc/szakadás/hiányzó felület teszt.
- 2.0-11–15: deformálható dokumentum-dewarp és bleed-through; filmkalibráció és IR dust workflow; teljes referencia nélküli és full-reference IQA; DAG/worker planner; robusztus multi-image registration, ghost removal és HDR/fókuszstack.
- 2.0-16–20: UI-műveletek és valós pipeline bekötése; forráscsatorna- és proveniencia-mentés; AI-provider adapter csak explicit consent után; minden engine esemény naplózása; valódi worker erőforrásütemezés és tartós QA/rollback tranzakció.
- Minden szakaszhoz külön valós képes benchmark, admin elfogadási forgatókönyv és CI zöld futás szükséges.

**Nincs szakasz lezártnak nyilvánítva.** A célzott teszt hozzáadása vagy a modul regiszterbe vétele önmagában nem elfogadási bizonyíték.


### 14.4. Regressziós hibák javítása a 2026-12-28-i újrafuttatás előtt
- `core/algorithmSdk.js`: a normalizált algoritmusdefinícióból korábban kimaradtak a `prepare`, `estimate` és `validateOutput` végrehajtható hookok. Ezeket a normalizált szerződés most megtartja; így a QA-elutasítás ténylegesen végrehajtódik.
- `tests/photo-restoration-phr07.test.js`: a védett pixel alfa-csatornájának ellenőrzése rossz indexre hivatkozott. Az ellenőrzés a ténylegesen védett első pixel alfa-indexére került.
- A következő PHR workflow `52205660688` a módosítások után QUEUED állapotban indult. Eredményét külön ellenőrizni kell; a javítás önmagában még nem zöld tesztbizonyíték.


## 15. Végrehajtási napló – admin-integráció és algoritmus-kiegészítések

Dátum: 2026-12-28. Branch: `feature/multicolor-3mf`.

### Tényleges módosítások
- Gray-world fehéregyensúly: ha nincs legalább 16 nem védett minta/csatorna, a művelet biztonságosan változatlan képet ad vissza; ez megakadályozza, hogy egyetlen képpontból hibás színkorrekció készüljön.
- Új `processing/noiseModels.js`: Poisson–Gaussian zajbecslés, Anscombe/inverz Anscombe, speckle és filmgrain szűrés, kollaboratív patch zajcsökkentés.
- Új `processing/textureInpainting.js`: forráspatch-alapú exemplar rekonstrukció, maszkméret-korlát és védett régió támogatás.
- Az új algoritmusok bekerültek az algoritmusregiszterbe; célzott teszt: `tests/photo-restoration-phr08-10-completion.test.js`.
- Learning Repository: tartós `recordEvent` művelet került be.
- Admin: A/B/C futások started/progress/complete/error eseményei naplózódnak; a tanulási nézet az esemény-idővonalat mutatja.
- Admin: 2.0-16 súrlófény-elemzés, 2.0-17 proveniencia/forenzikus jelzők, 2.0-18 AI-hozzájárulási kapu, 2.0-20 erőforrásbecslés megjelenik a speciális laborban.
- Admin: patch-alapú, speckle és filmgrain zajcsökkentés, Richardson–Lucy dekonvolúció és exemplar patch javítás külön jelöltként futtatható.
- Minden mentett restaurálási jelölthöz forrásból és algoritmusműveletből álló proveniencia-gráf kerül a diagnosztikai metaadatba.
- Import pixelkorlátot és restaurálás előtti memória-büdzsét ellenőriz.
- A package tesztparancs szintaxisellenőrzésbe bevonja az új modulokat és az admin kódot.

### Bizonyíték és korlát
A GitHub Actions PHR-futtatások az új commitok után elindultak, de az ellenőrzés pillanatában a legfrissebb run `52207837921` QUEUED állapotú volt. Zöld regresszió, böngészős E2E és valós képes elfogadás még nincs igazolva. Az új algoritmusok klasszikus referencia-implementációk, nem állítják magukról, hogy BM3D vagy teljes PatchMatch. A 2.0-07–20 státusz ezért továbbra sem zárható le.


## 9. 2026-12-28 – PHR 2.0-07–11 véglegesítési kör

A 2.0-07–11 szakaszokhoz célzott véglegesítési regressziós csomag került a `tests/photo-restoration-phr07-11-finalization.test.js` fájlba, és bekerült a `test:photo-restoration` CI-folyamatba. A csomag ellenőrzi a tónus-/színműveleteket, Retinex és háttérmező kimenetet, zajszűrő-családokat, alfa-megőrzést, általánosított Anscombe transzformáció oda-vissza helyességét, PSF/dekonvolúció operátorokat, klasszikus inpaintinget, védett régiókat, dokumentum-geometriát és az algoritmusregiszter elérhetőségét.

| Szakasz | Ellenőrzött / működő rész | Továbbra is nyitott, ezért nem KÉSZ |
|---|---|---|
| 2.0-07 | Tónusgörbe, gamma, percentilis stretch, gray-world, CLAHE, Delta-E 2000, rolling-ball jellegű háttérbecslés, single-scale Retinex; regresszió | Valódi ICC CMS/proofing, teljes chromatic adaptation és gamut mapping, régiószintű bőrtónus-/szövegvédelem, valódi RAW/HDR referencia-kalibráció |
| 2.0-08 | Median/Gaussian/bilateral/wavelet/NLM alapok, adaptive median, guided, Wiener, anisotropic diffusion, TV, chroma, 2D Haar, Poisson-Gaussian becslés, Anscombe, speckle, grain, patch filter; RGBA alpha tesztek | BM3D/BM4D és TGV/low-rank/sparse/WNNM referenciaimplementációk, valós ISO/szenzorprofil, régiós adaptív arc-/haj-/szövegvédelem, tile seam/halo benchmark |
| 2.0-09 | Gaussian/motion PSF, Wiener- és Richardson–Lucy iteráció, unsharp mask, élesítési artefaktum-szűrés; regresszió | Vak PSF-becslés, térben változó dekonvolúció, lencsetorzítás/kromatikus aberráció/rolling-shutter korrekció, valós blur benchmark és kernelbizonytalanság |
| 2.0-10 | Harmonic, Telea-jellegű, Navier–Stokes-jellegű, Poisson és exemplar patch alapmódszerek; explicit maszk, túl nagy maszk elutasítása, védett régió kizárása | Irányított kontúr/structure tensor, PatchMatch, biharmonikus és hierarchikus inpainting, robust PCA/low-rank, multiband/seam optimalizálás, sérülésosztályonkénti valós QA |
| 2.0-11 | Homográfia, perspektivikus warp, Sauvola, skew-becslés; regresszió | Niblack/Wolf, OCR-megőrzés, bleed-through, dokumentumszegmentálás, nemlineáris papír-/könyvgerinc-dewarp, optical-flow/deformálható regisztráció |

**Kódjavítás:** a Poisson-Gaussian általánosított Anscombe transzformáció gain-skálázása és inverze algebrailag konzisztens lett; a klasszikus inpainting operátorok közös védőmaszkot fogadnak, és a védett pixeleket kizárják a javítási maszkból.

**CI-bizonyíték:** Photo Restoration Studio workflow run `52297417274`, commit `58f619b08b011c3b9bd44522949565a0e6143101`, conclusion: success. Ez a futás az új 2.0-07–11 regressziós tesztcsomag és a teljes meglévő PHR regressziós/benchmark/admin tesztparancs sikerét igazolja. A védőmaszk utólagos szigorítása külön új CI-futást igényel. Szintetikus/egységteszt nem helyettesíti a valós fotókon végzett kalibrációt és böngészős elfogadást.
\n\n## 14. PHR 2.0-07–11 közös véglegesítési kör – 2026-12-28\n\n- Új `processing/classicalStageRunner.js`: egységes, nem destruktív preview futtatási szerződés a tónus/szín, zajcsökkentés, dekonvolúció/élesítés, maszkolt inpainting és dokumentum/perspektíva műveletekhez.\n- A stage runner minden eredményt technikai QA-n ellenőriz (méret, puffer, véges értékek, alpha, védett pixelek), és nem állítja, hogy a technikai QA vizuális minőségbizonyíték. Minden jelölt emberi ellenőrzést igényel.\n- `core/algorithmRegistry.js`: a közös stage-runner műveletei külön adapterazonosítókkal regisztrálva.\n- `denoiseAdvanced.js`: a TV-szűrő stabilizált ROF-jellegű iterációra cserélve; az alpha változatlan. Ez referenciaimplementáció, nem teljes TGV/BM3D.\n- `toneColorAdvanced.js`: a rolling-ball háttérbecslés minimumszűrő helyett diszkes morfológiai opening közelítést használ.\n- `inpaintingAdvanced.js`: harmonic solver tényleges iterációszáma jelentésre kerül; Poisson iterációk felső korlátja validált.\n- `quality/quality-gate.js`: pixelpontos javulásmérés hiányában az automatikus exportjóváhagyás tiltott; csak emberi jóváhagyás vagy explicit, tesztelési célú felülbírálás engedélyezheti.\n- Új `tests/photo-restoration-stage-runner.test.js`: 07–11 műveletleltár, forrás-immutabilitás, alpha/védett pixel, dokumentumtranszformáció, maszk-validáció, TV és minőségkapu tesztek. A `test:photo-restoration` parancs része.\n- A 07–11 szakaszok státusza továbbra is RÉSZLEGES: hiányzik a teljes ICC CMS, valós RAW/decode, BM3D/BM4D és további kutatási algoritmusok, valódi PSF/blind deconvolution, teljes PDE/Poisson/patch-match inpainting, deformálható dokumentum-dewarp/OCR/bleed-through, valós fotós corpus és browser performance teszt.\n- CI státusz: az új stage-runner tesztet tartalmazó legfrissebb futás eredményét külön ellenőrizni kell; addig nem adható KÉSZ minősítés.\n
## 2026-12-28 – 2.0-07–11 kiegészítő implementációs kör

Új, ténylegesen végrehajtható klasszikus operátorok kerültek be a `processing/phr07to11Extensions.js` modulba, központi algoritmusregiszter-adapterekkel és a közös preview stage-runner útvonalba integrálva.

| Szakasz | Új implementáció | Tesztelési lefedés | Nyitott korlát |
|---|---|---|---|
| 2.0-07 | Max-RGB és Shades-of-Gray fehéregyensúly; lokális megvilágítás-lapítás | forrásimmutabilitás, védett pixel, alpha és kimeneti méret | nincs ICC CMS, gamut mapping/proofing, valódi bőrtónus-kalibráció vagy HDR visszanyerés |
| 2.0-08 | Meglévő denoiser-család regressziós lefedése a közös tesztcsomagban | zajmodell, alpha és véges kimenet tesztek | BM3D/BM4D, TGV, dictionary learning, low-rank/RPCA, valódi zajprofil-benchmark hiányzik |
| 2.0-09 | Kromatikus aberráció csatornaeltolásos korrekciója; radiális lencsetorzítás korrekció | paraméterkorlát, alpha, méret és determinisztikus kimenet | automatikus PSF/lencsekalibráció, térben változó dekonvolúció és valós optikai minták hiányoznak |
| 2.0-10 | Kapcsolt komponensek és pontos euklideszi távolságtranszformáció | 4/8 kapcsolat, komponensméret, távolságmező | irányérzékeny detektorok, biharmonikus/multiscale javítás és teljes sérülésosztály QA hiányzik |
| 2.0-11 | Niblack és Wolf lokális binarizálás; kétoldalas bleed-through csökkentés | dimenzió, alpha, forrásvédelem és bemeneti validáció | OCR motor/karaktermegőrzés, dokumentumdewarp, tintaszétválasztás és valódi duplex illesztés hiányzik |

Új teszt: `tests/photo-restoration-phr07-11-extensions.test.js`. A `test:photo-restoration` regressziós parancs kiegészült ezzel a teszttel. A `tests/photo-restoration-stage-runner.test.js` az új kép-, optika- és dokumentumoperátorokat is ellenőrzi.

**Státusz:** a 2.0-07–11 szakaszok továbbra is RÉSZLEGES státuszúak. A fenti implementáció nem helyettesíti a hiányzó RAW/ICC motorokat, külső detektorokat, fejlett zaj- és inpainting módszereket, OCR-t, valós fotós kalibrációt és böngészős elfogadást. CI-zöld eredmény csak az adott commitra sikeres workflow után rögzíthető.
\n\n### 14.1. További 07–11 kiegészítések\n- 2.0-07: max-RGB és shades-of-gray fehéregyensúly külön, maszk- és alpha-védett algoritmusként.\n- 2.0-09: vignettálás, Brown–Conrady radiális/tangenciális torzítás, kromatikus aberráció és soronkénti rolling-shutter korrekció. Ezek klasszikus, paraméterezett korrekciók; kamera-specifikus kalibráció még szükséges.\n- 2.0-11: Sauvola integral-image lokális statisztikával O(N) ablaklekérdezéssel, továbbá Niblack, Wolf és morfológiai opening alapú dokumentumháttér-flattening.\n- Minden új művelet a stage-runneren keresztül preview-only kimenetet ad; a technikai QA nem helyettesíti a valós képi minőségértékelést.\n
Kiegészítő 2.0-10 implementáció: bináris maszk dilatáció, erózió, opening, closing; 4/8-kapcsolatú connected components; pontos euklideszi távolságtranszformáció; irányérzékeny lineáris sérülésjelölt-detektor. A komponenskeresés és a távolságtranszformáció lineáris/többmenetes megoldásra került, nem teljes pixelpár-keresésre. A detektor heurisztikus jelöltet ad, emberi ellenőrzés nélkül nem tekinthető sérülésdiagnózisnak.


### 14.2. Admin-integráció és futásnapló – 2026-12-28
- A `diagnostic-validation.html` speciális laborában külön 2.0-07–11 műveleti csoport érhető el: max-RGB és shades-of-gray fehéregyensúly, adaptív medián, Richardson–Lucy, vignettálás, lencsetorzítás, kromatikus aberráció, rolling shutter, Niblack, Wolf és dokumentumháttér-kiegyenlítés.
- `admin/restoration-runner.worker.js`: az egyedi stage preview-k is külön Workerben futnak, nem a fő UI szálon.
- `admin/diagnostic-validation.js`: a futások eseményazonosítóval naplózódnak; a QA-eredmény és a műveleti manifest a mentett jelölt diagnosztikai metaadataihoz kerül. Esetváltás közbeni befejezés nem csatolja a képet az újonnan kiválasztott esethez.
- A felületen a sikeres technikai QA után is kötelező az emberi vizuális ellenőrzés. A visszautasított művelet nem kap automatikus jelölt-elfogadást.
- Böngészős E2E, valós képes kalibráció, ICC/RAW külső motor és a 2.0-07–11 teljes algoritmuslista továbbra is nyitott elfogadási kapu.
\n- 2.0-10 kiegészítés: `edgeGuidedInpaint` kis maszkokra élérzékeny frontterjesztéses interpolációt ad; a nagy vagy egyedi szemantikai hiányok rekonstrukcióját nem állítja. Regiszter- és stage-runner adapter, valamint célzott teszt készült.\n- A legfrissebb PHR workflow-futás a dokumentumfrissítéskor várakozó állapotban van; a teljes CI-siker még nincs igazolva.\n

### 14.3. Minőségkapu szigorítása és regressziós bizonyíték – 2026-12-28
- A változatlan, byte-azonos no-op jelölt többé nem kaphat automatikus exportjóváhagyást. Kifejezett `no-op-no-restoration-improvement` okkal kerül visszautasításra.
- Referenciakép nélküli módosított jelölt csak explicit emberi jóváhagyással vagy külön engedélyezett, nem automatikus ellenőrzési móddal léphet tovább.
- Új regressziós tesztek ellenőrzik a no-op elutasítását, az emberi jóváhagyás szükségességét, valamint azt, hogy az ICC-metaadat-ellenőrzés nem téveszthető össze tényleges CMS-színtranszformációval.
- Érintett fájlok: `photo-restoration-studio/quality/quality-gate.js`, `tests/photo-restoration-phr07-11-finalization.test.js`.
- A PHR workflow a legutóbbi kódváltozásokra elindult, de a rögzítés pillanatában még nem adott befejezett eredményt. A 2.0-07–11 státusz továbbra is RÉSZLEGES.
