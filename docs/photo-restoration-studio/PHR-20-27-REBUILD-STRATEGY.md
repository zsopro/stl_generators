# Photo Restoration Studio – PHR-20–27 újratervezési és végrehajtási terv
Dokumentumazonosító: PHR-REBUILD-027
Repository: zsopro/stl_generators
Ág: feature/multicolor-3mf

## 0. Kiinduló megállapítás

A korábbi A/B/C próba nem bizonyította a restaurálást. A és B nulla javított pixelt jelentett, C 105 pixelt, miközben a teljes képen több mint hárommillió pixel módosult. A globális tónus-, zaj- és élességmódosítás nem tekinthető sérülésjavításnak. A „quality gate: passed” korábban geometriai/pixelmegőrzési kaput jelentett, nem a sérülés tényleges eltávolításának igazolását.

## Alapelvek

1. A forráskép immutable; minden feldolgozás új puffert ad vissza.
2. Azonos szélesség, magasság, képarány, pixelrács és alpha.
3. Arc, szem, száj, haj, ruhaminta és fontos tárgyrészlet védendő.
4. A detektor csak jelöltmaszkot ad; a confidence nem bizonyítja önmagában a sérülést.
5. A javítás és az általános képjavítás külön operátor és külön mérőszám.
6. Az AI opcionális. A klasszikus mód hálózati AI nélkül működik.
7. A színezés becslés; eredeti színek visszanyerését nem ígérjük.
8. A nagy hiányok generatív becslése csak külön AI-módban, egyértelmű jelzéssel történhet.
9. Minden módosított pixel visszakövethető legyen a feldolgozási manifestben.

## Új feldolgozási sorrend

1. Forrásvalidálás, orientáció, színcsatornák és munkapuffer.
2. Diagnosztika: zaj, elmosódás, tónus, karc, repedés, folt.
3. Képtartalom és védett régiók felismerése.
4. Sérülésosztályonkénti confidence maszk.
5. Maszkok komponensszűrése, szélesség/hossz/kontraszt és textúra alapján.
6. Védett maszkok alkalmazása és javítási jóváhagyási szabály.
7. Kis porsérülés: robusztus lokális rekonstrukció.
8. Vékony karc: iránytartó, kétoldali mintavételezés.
9. Hosszabb repedés: patch-alapú vagy szakaszos rekonstrukció.
10. Zajcsökkentés és tónusjavítás külön, visszafogott lépésben.
11. Részletkiemelés csak a zajcsökkentés után, halo-védelemmel.
12. Objektumalapú színezés külön rétegen.
13. Javítási minőségkapu, megőrzési kapu és bizonytalansági jelentés.
14. Export és reprodukálható manifest.

## Szakaszok

### PHR-20 – Sérülésdetektorok újratervezése
Fájlok:
- `photo-restoration-studio/analysis/damageDetectors.js`
- `tests/photo-restoration-phr12-19.test.js`

Feladatok:
- Vonalas sérülésnél a középvonal és két oldalsó mintavétel összehasonlítása.
- Több irányú (0°, 45°, 90°, 135°) vizsgálat.
- Valódi szélességvizsgálat a maxWidth paraméterrel.
- Folytonosság és lokális kontraszt közös confidence értéke.
- Világos és sötét karc tesztelése.
- Dust detektor kis impulzusokhoz; ne jelölje automatikusan a teljes textúrás területeket.
- Crease detektor folytonos, hosszabb struktúrákhoz.
- Detektorverzió és beállítások rögzítése.

Elfogadás:
- Szintetikus világos/sötét karc felismerése.
- Tiszta gradiensre és természetes élre korlátozott hamis pozitív.
- maxWidth tényleges hatása.
- Determinisztikus kimenet.

Állapot: első detektor-újratervezés és célzott teszt hozzáadva; teljes kalibráció még nyitott.

### PHR-21 – Komponensalapú maszkminőség
Fájlok:
- `processing/maskOps.js`
- új `analysis/damageComponents.js`

Feladatok:
- 8-kapcsolatú komponenscímkézés.
- Komponens terület, hossz, szélesség, elnyúlás, átlagos confidence.
- Rövid, izolált impulzusok és hosszú vékony karcok eltérő kezelése.
- Maszknyitás/zárás csak osztályspecifikus paraméterekkel.
- Komponensek elutasítása, ha arc- vagy textúravédett régiót érintenek.
- A komponenslista és az elutasítási ok megőrzése.

Elfogadás: ismert geometriai maszkteszt, komponensszám, méret és terület helyes; ép maszk nem válik automatikusan sérüléssé.

### PHR-22 – Robusztus lokális rekonstrukció
Fájl:
- `processing/localRepair.js`

Feladatok:
- Egyoldali, sorrendfüggő mintavételezés megszüntetése.
- Több oldalról, gyűrűnkénti mintavétel.
- Medián és súlyozott becslés zajtűrő kombinációja.
- Irányfüggő interpoláció vonalas sérülésekhez.
- Maszkhatár átmenetének kontrollált keverése.
- Bizonytalansági térkép és mintaszám.
- Nagy, textúrás vagy szemantikai hiány elutasítása.

Elfogadás: sérült pixelek hibája csökken; maszkon kívüli pixelek bitpontosan változatlanok; alpha változatlan.

### PHR-23 – Patch-alapú rekonstrukció
Új fájl:
- `processing/patchRepair.js`

Feladatok:
- Hasonló, ép patch-ek keresése a forrásképen.
- PatchMatch vagy korlátozott keresés több skálán.
- Textúra- és élfolytonosság szerinti rangsorolás.
- Arc és ismétlődő mintázat védelme.
- Forrásból nem visszanyerhető tartalomnál elutasítás vagy bizonytalansági jelzés.

Elfogadás: ismert textúrájú szintetikus sérülésen mérhető javulás, varrat- és ismétlődésvizsgálat.

### PHR-24 – Képtartalom-védelem
Új fájl:
- `analysis/contentProtection.js`

Feladatok:
- Arcdetektálás és arcrégiók védelme.
- Szem, szemöldök, orr, száj és áll körüli védősáv.
- Haj, ruházat, hímzés és háttér elkülönítése, ahol megbízható.
- Bizonytalan szegmentálásnál konzervatív védelem.
- A védelmi maszkot a rekonstrukció, zajszűrés és élesítés is tisztelje.

Elfogadás: védett területek nulla nem engedélyezett változása; szemantikai pontosságot külön validálni kell.

### PHR-25 – Színezőmotor
Új mappa:
- `colorization/`

Tervezett fájlok:
- `colorization/palette.js`
- `colorization/semanticColorizer.js`
- `colorization/colorConsistency.js`

Feladatok:
- Lab/LCh színezési réteg.
- Objektumosztályonkénti paletta és kézi korrekció.
- Színmaszkok határának finomítása.
- Bőrszín, haj, ruha és háttér külön kezelése.
- Színezési becslés és bizonytalanság megjelenítése.
- Eredeti fényesség és részlet megőrzése.

Elfogadás: színátfolyás és luminancia-eltérés mérése; a becsült színek nem jelenhetnek meg bizonyított eredeti színként.

### PHR-26 – Restaurálási minőségkapu
Fájlok:
- `quality/restorationGate.js`
- új `quality/repairMetrics.js`

Külön kapuk:
1. Geometria és alpha.
2. Védett pixelek megőrzése.
3. Sérült terület hibaelőtte/utána összehasonlítása ismert tesztmaszkkal.
4. Ép terület változási aránya.
5. Élek és textúra megőrzése.
6. Színezési artefaktumok.
7. Bizonytalanság és elutasítás.

A „technikai export érvényes” nem azonos a „restaurálás sikeres” státusszal.

### PHR-27 – Golden corpus, UI és elfogadás
Fájlok:
- `tests/fixtures/photo-restoration/`
- `tests/photo-restoration-golden.test.js`
- `ui/controller.js`
- `workers/classicalRestoration.worker.js`

Feladatok:
- Szintetikus, ismert sérülésmaszkú referenciafotók.
- Arcot és textúrát tartalmazó tesztképek.
- A/B/C azonos bemeneten valódi erősségkülönbsége.
- Worker integráció és megszakítás.
- Mobil/desktop teljesítmény.
- Vizuális összehasonlító nézet.
- Export manifest és felhasználói elfogadási lista.

## A/B/C új szemantika

- A – Konzervatív: nagy confidence, csak vékony, izolált és jól körülhatárolt sérülések.
- B – Kiegyensúlyozott: közepes confidence, kis foltok és karcok, erősebb komponensellenőrzéssel.
- C – Részletes: alacsonyabb detektálási küszöb, de nem alacsonyabb védelmi szint; bizonytalan területek nem javíthatók automatikusan.
- A/B/C különbségét nem tónuseltolásnak kell adnia, hanem a jelölt sérülésosztályoknak és a rekonstrukciós stratégiának.

## Mérőszámok – kötelező szétválasztás

- candidatePixels: jelölt sérüléspixelek.
- approvedPixels: jóváhagyott javítási pixelek.
- reconstructedPixels: ténylegesen rekonstruált pixelek.
- denoisedPixels: zajszűréssel érintett pixelek.
- toneAdjustedPixels: tónusmódosítással érintett pixelek.
- sharpenedPixels: élesítéssel érintett pixelek.
- protectedPixelsChanged: védett pixelek nem engedélyezett változásai.
- repairErrorBefore / repairErrorAfter: ismert ground truth maszk alapján.
- uncertaintyRatio: bizonytalan rekonstrukció aránya.

## Kizárások és korlátok

- Az eredeti színek nem nyerhetők vissza bizonyosan egy szürkeárnyalatos fotóból.
- Az AI-s arcjavítás új részleteket találhat ki; ezért külön mód és jelzés szükséges.
- Teljesen hiányzó képtartalom nem rekonstruálható bizonyosan.
- Nem ígérünk automatikus, hibátlan helyreállítást minden fotón.
- PHR-08 szakértői szerkesztő és fizetési integráció nem része ennek a fejlesztésnek.

## Végrehajtási sorrend

PHR-20 → PHR-21 → PHR-22 → PHR-23 → PHR-24 → PHR-25 → PHR-26 → PHR-27.

Egy szakasz csak akkor jelölhető késznek, ha a kód, teszt, UI-integráció (ha érintett), dokumentáció és CI egyaránt igazolt.


## Megvalósítási napló – 2026-12-22

### Kódban elkészült első implementációk
- PHR-20: többirányú, width-aware karcjelölt-detektor; sötét és világos szintetikus karc teszt.
- PHR-21: 8-kapcsolatú komponensanalízis és komponensszűrés; a komponensmaszk számításából eltávolítva a fölösleges kvadratikus keresés.
- PHR-22: lokális javítás távolság szerinti többoldali mintavételezéssel; maszkon kívüli pixelek és alpha megőrzése tesztelve.
- PHR-23: korlátozott, forrásból vett patch-exemplar javító API; csak explicit `repairStrategy: "patch"` esetén és kis C-maszkra használható.
- PHR-24: explicit téglalap/poligon védőmaszk-generátor. Automatikus arcfelismerés NINCS; ezt a UI is jelzi.
- PHR-25: explicit maszkokkal működő, palettaalapú színező API. A régi kapcsoló globális heurisztikus tónusszínezés maradt, ezt a UI pontosan megnevezi.
- PHR-26: ground-truth alapú sérült/ép terület MAE mérőszám és regressziós teszt.
- PHR-27: A/B/C automatikus feldolgozás Web Workerbe került, fallback maradt Worker nélküli környezetre; kép törlése megszakítja a futó Workert.
- A globális tónusnormalizálás kikerült az alapértelmezett A/B/C folyamatból; külön opt-in maradt.
- A geometriai megőrzési kapu UI-felirata elválik a tényleges restaurálási eredményességtől.

### Új tesztfájl
`tests/photo-restoration-rebuild.test.js` – PHR-21, PHR-23, PHR-24, PHR-25 és PHR-26 egység/regressziós tesztek. A `test:photo-restoration` script része.

### Még nem igazolt / további szükséges munka
- GitHub Actions teljes tesztfutás eredménye még függőben van.
- A Worker tényleges böngészős futása és mobil memória/performance tesztje még nincs igazolva.
- A UI nem tartalmaz ecsetes/poligon kézi maszkrajzolót; a védő- és színezőmaszk jelenleg programozott API-n keresztül adható meg.
- Nincs automatikus arcfelismerés vagy szemantikus szegmentálás.
- Nincs hiteles, valós fényképeken kalibrált golden corpus; a jelenlegi fixture tesztek szintetikusak.
- A patch repair még kísérleti, korlátozott, és nem bizonyít textúrahelyreállítást minden képtípuson.
- A régi automatikus színezőkapcsoló továbbra is globális színtónus-becslés; a szemantikus API csak explicit maszkokkal működik.

**Státusz:** a PHR-20–27 modulok első implementációja és egységtesztjeinek egy része elkészült. A teljes PHR-27 elfogadás nem jelölhető késznek, amíg a CI, böngészős Worker-teszt, UI maszkszerkesztés és golden corpus nem igazolt.


### Kiegészítés – manuális védőmaszk UI és CI (2026-12-22)
- A Photo Restoration Studio UI most már lehetővé teszi, hogy a felhasználó egérrel vagy érintéssel téglalap alakú védett régiókat jelöljön ki az eredeti képen.
- A védőmaszk a Worker üzenetben a pipeline-hoz kerül; a végső A/B/C képen a védett pixeleket az eredeti forrásból visszaállítjuk, így a zajszűrés, élesítés és színezési heurisztika sem módosítja őket.
- A védőoverlay a megjelenített méretben renderel, nem foglal még egy teljes felbontású RGBA puffert.
- Új regressziós teszt ellenőrzi, hogy az A/B/C minden védett pixelét bitpontosan megőrzi.
- A külön Photo Restoration Studio GitHub Actions workflow a `5fd27aeb99e6d5d78cd8bb38dad91cc9d5727065` commiton sikeres: szintaxisellenőrzés és a teljes `test:photo-restoration` script zöld.

**Elfogadási korlát:** a sikeres automatizált teszt nem helyettesíti a valós böngészős, mobilos és valós fényképes vizuális elfogadást. Automatikus arc- és objektumfelismerés nincs; a védelmet a felhasználó jelöli ki. A szemantikus színezőmotor API-szinten rendelkezésre áll, de a kézi színmaszk-festő UI még nem készült el. A patch javító kísérleti és külön bekapcsolandó.


### Utóellenőrzés – PHR-27 pipeline opciók (2026-12-26)
- A központi `runAutomaticRestoration` eddig csak a javítás/színezés/részlet/védő- és színmaszk néhány mezőjét továbbította a változatkészítőnek. Ezért a `toneEnhance`, `repairStrategy`, `palette` és `colorStrength` beállítások egy része a UI/API és a planner között elveszhetett.
- Javítva: a pipeline az összes explicit opciót továbbítja a plannernek, miközben a manifestben reprodukálhatóan rögzíti a fontos feldolgozási kapcsolókat, a stratégia nevét, a színezés erősségét, a védett pixelek számát és a színmaszk osztályait.
- Új PHR-27 regressziós teszt ellenőrzi a stratégia és tónusopció átjutását, a manifestet és a három változatot.
- A PHR-27 opciótovábbítási regresszióval bővített Photo Restoration Studio CI sikeresen lefutott a `55dca9a6e6dfcbf807649596e04e2af5d849cdfb` commiton (szintaxisellenőrzés és teljes `test:photo-restoration`).


### 2026-12-26 – PHR-25 kézi színmaszk UI
- Az eredeti kép előnézetén ecsetes kijelölés készült négy explicit osztályhoz: bőr, haj, ruházat, háttér.
- Az ecsetméret állítható; a maszkok külön Uint8 maszkpufferekben tárolódnak, és a Worker üzenetben a teljes pipeline-hoz kerülnek.
- A kézi maszk jelenléte automatikusan bekapcsolja a maszkalapú színezést, a globális heurisztikus színező helyett.
- A felület egyértelműen jelzi, hogy a színezés becslés, és az objektumosztály kijelölését a felhasználó végzi.
- Új regressziós teszt ellenőrzi a mask forwardingot, a manifest osztálylistáját és az A/B/C eredmények explicit becslés-státuszát.

**Korlát:** az ecsetes UI első változata kör alakú festést támogat; radír, visszavonás, maszkfinomítás és színválasztó későbbi iteráció. A böngészős vizuális és mobil elfogadási teszt ettől még nem igazolt.
