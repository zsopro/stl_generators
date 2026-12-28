# M09 – Egységes gyártás-előkészítési és exportfolyamat

**Állapot 2026-12-27: M09 core, export-readback és böngészős workflow implementálva; fizikai slicer/gépelfogadás külön kapu.**
**Függőség: M07 Vector Engine és M08 2D/3D Geometry Integration teljes elfogadása.**

## 1. Cél

A Vector Document v9, Parametric Scene v1 és Generic Asset v1 forrásokból reprodukálható, gépfüggetlen Manufacturing Job v1 készül. A gyártáselőkészítés validál, becsül és adaptereken keresztül exportál. Nem készül monolitikus slicer és nincs közvetlen gépvezérlés.

## 2. Implementált modulok

- `js/manufacturing/manufacturingJob.js`
  - Manufacturing Job v1 schema, forrás SHA-256, profil ID/verzió, műveleti lista, exportartefaktumok, JSON round-trip.
- `js/manufacturing/manufacturingProfiles.js`
  - Explicit lézer gép-, 3D nyomtató-, lézeres anyag- és filamentprofil normalizálás.
  - Nincs automatikusan kitalált gép-/anyagparaméter.
- `js/manufacturing/manufacturingValidation.js`
  - Közös severity/code/sourceId hibajelentés.
  - Lézer: dokumentumméret, műveleti mód, sebesség/teljesítmény/menetszám, toolpath és munkaterület.
  - 3D: Generic Asset, build volume, zárt mesh és rétegmagasság.
- `js/manufacturing/manufacturingEstimates.js`
  - Lézer: műveleti útvonalhossz és gyorsjárat-alapú becslés.
  - 3D: zárt háló térfogata, profilból számított filamenthossz/tömeg és csak elméleti alsó időkorlát.
  - Minden becslés módszerrel és bizonytalansági megjegyzéssel tér vissza.
- `js/manufacturing/manufacturingWorkflow.js`
  - M09.6 workflow-orchestrator: preflight validáció, folyamatfüggő becslés, export engedélyezése vagy blokkolása.
  - A workflow csak validált csomagot enged exportálni; a UI állapotát nem birtokolja, így beilleszthető a meglévő Studio felületekbe.

- `js/manufacturing/manufacturingExport.js`
  - Lézer SVG és gépfüggetlen toolpath JSON.
  - 3D Generic Asset STL és 3MF adapter.
  - Kötelező validáció export előtt, SHA-256 artefaktumhash és frissített job-metaadat.

## 3. Tesztek

- `tests/manufacturing-pipeline.test.js`
  - profilhatárok;
  - job v1 round-trip és hash-követelmény;
  - lézeres validáció és sebességhatár;
  - 3D zárt mesh, build volume és source hash;
  - becslések;
  - export blokkolása hibás jobnál, SVG/toolpath/STL/3MF adapterek.

A tesztek a `npm run test:manufacturing` paranccsal futnak; a teljes `npm test` részeként is bekötve. A külön `.github/workflows/m09-manufacturing.yml` workflow a 2026-12-19-i `6be159b` commiton zölden lefutott.

## 4. Még hátralévő M09

| Szakasz | Állapot |
|---|---|
| M09.1 Manufacturing Job v1 | Kész – verziózott schema, JSON round-trip és helyi korlátozott job-archívum |
| M09.2 gép-/anyagprofilok | Kész – verziózott profilkönyvtár, több profil, UI és előellenőrzési frissességkapu |
| M09.3 közös validáció | Kész alap – lézer munkaterület/toolpath, 3D zárt mesh/építési térfogat és QAE readiness; részletes falvastagság-jelentés külön QAE diagnosztika |
| M09.4 becslés | Kész – geometriai alsókorlát és forrás-hashhez kötött külső slicer JSON-becslés; vendor-specifikus közvetlen slicer API nincs |
| M09.5 export | Kész – SVG/toolpath JSON/STL/3MF/GRBL/Marlin adapterek, readback és artifact SHA-256 |
| M09.6 UI/workflow | Kész – lézer és 3D Studio panel, profilkezelés, biztonsági visszaigazolás, export és job-előzmény |
| M09.7 kiadási kapu | Automatizált unit/contract/Chromium E2E kész; kézi slicer, mobil/desktop és fizikai géppróba külön elfogadási kapu |

## 5. Biztonsági és minőségi határok

- Gép-/anyagprofil nélkül nem generálunk paramétereket.
- Az idő- és anyagértékek becslések; nem slicer- vagy gép által mért adatok.
- A 3D becslés a különálló mesh-ek térfogatát összeadja; átfedő mesh-ek esetén felülbecsülhet.
- Az STL/3MF export nem helyettesíti a független slicer/mesh-validációt.
- G-code postprocessor és hardverkommunikáció nem része ennek a core commitnak.
- Az exportált artefaktum SHA-256 hash-e a Manufacturing Job artefaktumlistájába kerül.

## 6. Lezárási feltételek

A szoftveres M09 core akkor tekinthető lezártnak, ha a profilkezelő és gyártás-előkészítő UI, a teljes automatizált E2E, valamint a független STL/3MF és lézeres export-readback ellenőrzés sikeres. A desktop/mobil kézi teszt, a külső slicerben végzett ellenőrzés és a valós gépes próbagyártás ettől elkülönített felhasználói elfogadási kapu; ezek hiánya nem nevezhető CI-hibának, de fizikai gyártási elfogadást sem állíthatunk nélkülük.


## 7. CI állapot – 2026-12-19

- M09 Manufacturing Pipeline: sikeres (külön workflow; szerződés, profilok, validáció, becslések, SVG/toolpath JSON/STL/3MF export és workflow preflight tesztek).
- M07 Vector Engine: sikeres.
- Laser Vector Editor checks: sikeres.
- A teljes 3D generator regression workflow a futás végén a MAIS (Model Assembly Inspector Selector) terület két tesztjén elbukott: OBJ formátumfelismerési fixture és PBR texture-reference elvárás. Ezek nem az M08/M09 tesztcsomagjai; külön MAIS hibaként kezelendők.
- A M09 célzott workflow zöld eredménye nem jelenti a M09 teljes termék-elfogadását: profil UI, integrált Studio panel, E2E, valós slicer és fizikai géppróba továbbra is szükséges.


## 8. M09.6 – Lézer Studio UI integráció (2026-12-19)

- A `laser-vector.html` meglévő Inspector felületébe bekerült a Manufacturing panel; új 15. lézeres almenü nem jött létre.
- `js/manufacturing/laserManufacturingPanel.js`: több lézer gép- és anyagprofil kezelése, normalizálás, forrás SHA-256 képzése, Manufacturing Job összeállítása, workflow preflight és SVG/toolpath JSON export.
- A panel a `window.laserVectorEditor` dokumentum- és toolpath handoff API-ját használja; a vektormotor és a toolpath generátor marad az egyetlen forrás.
- A Parametrikus 3D Studio külön Inspector-szekciót kapott: a meglévő Parametric Scene → Generic Asset adaptert használja, Manufacturing Job 3D-print csomagot állít össze, előellenőriz és STL/3MF formátumba exportál.
- A gép-/anyagprofilok a közös `manufacturingProfileStore.js` profilkönyvtárban, böngészőnkénti `localStorage` tárolásúak. Több profil mentése, aktiválása, váltása és törlése támogatott; a lézer és a 3D profilok aktív kiválasztása folyamattípusonként különálló. Felhőszinkron még nincs kész.
- Az export továbbra is fájlba készül; a panel nem kommunikál lézergéppel, és nem küld G-code-ot hardverre.
- `tests/manufacturing-panel.test.js` ellenőrzi a panel HTML/JS integrációs szerződését. A `npm run test:manufacturing` már ezt a tesztet is futtatja.


## 9. M09.6 – Parametrikus 3D Studio integráció

- `js/manufacturing/parametricManufacturingPanel.js` a meglévő `ParametricScene → Generic Asset` adaptert használja, nem készít külön geometriai motort.
- A 3D Inspectorban nyomtató- és filamentprofil adható meg, menthető helyben, majd a jelenet hash-ével együtt Manufacturing Job készül.
- Preflight: build volume, zárt mesh, profil- és forráshash, rétegmagasság; becslés: geometriai térfogat, filamenthossz/tömeg és elméleti idő-alsókorlát.
- Export: STL és 3MF. A jelenet vagy profil módosítása érvényteleníti az előellenőrzést.
- A profil UI a közös többprofilos könyvtárat használja. A böngészős E2E elfogadás sikeres; a valós nyomtató/szeletelő és fizikai gyártási elfogadás külön kézi kapu.


## 10. M09.2 – Közös többprofilos könyvtár és M09.6 UI pontosítás (2026-12-20)

- `js/manufacturing/manufacturingProfileStore.js` közös, verziózott profilkönyvtárat biztosít a lézer- és 3D gép-, illetve anyagprofilokhoz.
- A profilkönyvtár a profilokat típus szerint szűri; a lézer gép/anyag és a 3D nyomtató/filament aktív kiválasztása egymástól független.
- A felületeken elérhető a mentett profil kiválasztása, új profil létrehozása, meglévő profil frissítése és törlése. A korábbi külön lézeres és 3D profilkulcsokból első betöltéskor migrálható a régi profil.
- A lézeres gyártás-előkészítő panelhez felső eszköztári `Gyártás · M09` gyorsgomb vezet; a panel az Inspectorban kiemelt, teljes szélességű egység.
- A 3D Studio gyártási panel a közös `ParametricScene → Generic Asset` adaptert használja, és STL/3MF exportot biztosít.
- A generált primitívek azonos csúcspontjait az adapter indexelt hálóvá hegeszti; a felhasználó által importált mesh-ek topológiai hibáit nem javítja el automatikusan, hanem a validátor jelzi.
- Az előellenőrzés csak elmentett és aktív gép-/anyagprofilokkal indul; a módosított profilmezőket menteni kell.
- A közös freshness guard ellenőrzi a forráshash-t és a normalizált profilokat az előellenőrzés után, az export előtt és a fájl letöltése előtt is. A módosult snapshot nem exportálható a korábbi preflight eredménnyel.
- Automatizált szerződés-, profilkönyvtár- és freshness guard tesztek a `npm run test:manufacturing` csomagban vannak.
- A Playwright M14 böngészős csomag külön E2E teszteli a Lézer Studio panel megtalálását, több profil mentését, preflightot és toolpath JSON exportot, valamint a Parametrikus 3D Studio preflightját és STL exportját.
- 2026-12-20: a M09 Node tesztcsomag 23/23 sikeres, a M09 modulok szintaxisellenőrzése sikeres, a M14 Chromium Playwright csomag 8/8 sikeres. A Pages build/deployment is sikeres.
- A böngészős E2E lefedi a Lézer Studio panel gyorselérését, a több gép-/anyagprofil kezelését, preflightot, toolpath JSON/SVG letöltést, valamint a 3D panel profilmentését, preflightját és STL/3MF letöltését.
- A manuális slicer- és fizikai géppróba továbbra is külön elfogadási kapu; ezt automatizált CI nem helyettesíti.

## 11. Lézeres kezelői biztonsági kapu – 2026-12-26
- A `laserManufacturingPanel.js` most a négy kezelői visszaigazolást (`enclosureClosed`, `exhaustActive`, `materialVerified`, `fireWatchReady`) a `payload.operatorSafetyConfirmation` mezőben továbbítja a közös Manufacturing Workflow validátorának.
- A biztonsági jelölőnégyzetek változása érvényteleníti a korábbi preflightot; export előtt a rendszer újraellenőrzi a forrás hash-t, gép-/anyagprofilt és a visszaigazolások változatlanságát.
- A M14 Playwright teszt először üres biztonsági listával próbál exportálni, ellenőrzi a blokkolást, majd mind a négy visszaigazolás után ellenőrzi a sikeres preflightot és exportot.
- A jelölések kézi kezelői visszaigazolások, nem gépszenzorok. A szoftver nem vezérli a fizikai lézer biztonsági reteszeit, burkolatát, elszívását vagy tűzvédelmét.


## 2026-12-27 – M09 tartós gyártási feladat-archívum és export readback
- Új js/manufacturing/manufacturingJobStore.js: verziózott (v1), korlátozott elemszámú böngészős localStorage archívum.
- A lézeres és 3D panel sikeres előellenőrzéskor elmenti a Manufacturing Jobot, minden export után pedig frissíti az artifact-listát és SHA-256 metaadatokat.
- A panel megjeleníti a mentett feladatok számát, a legutóbbi munkát és az exportok darabszámát.
- A tároló JSON snapshot export/import, folyamat szerinti szűrés, ID-alapú frissítés, törlés és maximális rekordszám-korlát funkciókat ad.
- A tároló böngészőprofilhoz kötött helyi archívum; nem állítjuk, hogy automatikusan felhőbe vagy más eszközre szinkronizál.
- STL export után a bináris readback ellenőrzi a fejlécet, a háromszögszámot, a fájlméretet, a véges normál-/csúcspontokat és a degenerált háromszögeket.
- 3MF export után a böngészős DOMParseres validator ellenőrzi a ZIP/CRC, kötelező csomagfájlok, XML-hivatkozások, mesh-indexek, anyagindexek és zárt topológia épségét. SVG export után az import adapter round-trip ellenőrzést végez; a Node runtime-ban DOMParser hiányában a readback státusza deferred.
- M14 E2E ellenőrzi a laser toolpath/SVG és a 3D STL/3MF artifactok ugyanazon feladathoz történő mentését és az export readback kaput.


## 2026-12-27 – Slicer becslés import és forrás-azonosság
- Új js/manufacturing/slicerEstimateAdapter.js: verziózott JSON szerződés, slicer neve/verziója, timeSeconds, filamentMassG/filamentLengthMm, opcionális materialVolumeMm3/layerCount és sourceHash.
- A 3D gyártási becslés csak akkor fogadja el a külső slicer riportot, ha a sourceHash pontosan egyezik a jelenlegi Parametric Scene SHA-256 hashével.
- A Parametric 3D Studio panel JSON-fájl importot ad; import után új előellenőrzés szükséges. A slicer által jelentett idő külön címkézett, nem keverjük össze a geometriai elméleti alsókorláttal.
- Ez adapter/import szerződés, nem közvetlen PrusaSlicer/Bambu Studio/Cura automatizált szeletelőkapcsolat. A valós szeletelést továbbra is külső slicer végzi.


## 9. Aktuális M09 audit és lezárási kapuk – 2026-12-28

- A `npm run test:manufacturing` a job/profil/validáció/export, GRBL/Marlin postprocessor, artifact validator, panel, preflight guard, job store és slicer-estimate adapter tesztjeit futtatja.
- A jelenlegi HEAD célzott M09 workflow-ja sikeres: https://github.com/zsopro/stl_generators/actions/runs/52341681151
- A 3D export meglévő Generic Asset → STL/3MF adaptert használja; a lézeres export a Vector Engine/toolpath útvonalra épül. Nem készül új geometriai vagy slicer motor.
- A Manufacturing Job archívum helyi, korlátozott tároló; nem felhőszinkron és nem gépvezérlő szolgáltatás.
- A gyártási becslések továbbra is becslések. A külső slicer riport importja nem azonos a beépített sliceléssel.
- A szoftveres core CI-zöldsége nem jelenti a konkrét nyomtató/szeletelő/lézer fizikai elfogadását. A desktop/mobil UI, valós slicer readback és próbagyártás felhasználói elfogadási kapu marad.



## 10. M09 lézeres gyorsjárati mérés javítása – 2026-12-28

- Javítva a `js/vector/toolpathMetrics.js`: zárt útvonal után a következő gyorsjárat a kontúr kezdőpontjától indul, nem az utolsó felsorolt csúcstól.
- Ez a lézeres becsült utazási távolságot és az ebből számított időt teszi geometriailag helyessé zárt vágások után.
- Célzott regresszió: `tests/vector-toolpath-metrics.test.js` – zárt négyzet (14 mm vágás) után a következő útvonal 10 mm gyorsjárati távolsága ellenőrzött.
- A fizikai gép gyorsulása, lassulása, sarokdinamikája és vezérlő look-ahead továbbra sincs modellezve; a becslés nem gép által mért idő.
