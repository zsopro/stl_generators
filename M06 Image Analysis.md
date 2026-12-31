# M06 – Image Analysis

**Állapot: kódoldalon lezárva (M06.2–M06.14).** A jelen munkakörben a több-régiós vektorimport, a régiónkénti rétegképzés, a compound path validátor szélső esetei, a Worker fallback és a mentett elemzés visszaállítási versenyhelyzete is rendezve. A felhasználói böngészős tesztet a kérésnek megfelelően nem futtatjuk. A 3D litofán/dombor generátorok közvetlen compound-path fogyasztása külön 3D-generátor-integrációs feladat; nem része az M06 képelemző motor és Vector Engine közötti lezárt szerződésnek.

## Cél és adatfolyam

Az M06 az M05 előkészített raszterét elemzi, az eredeti képet nem módosítja, és a következő modulok számára megőrizhető, verziózott adatot ad.

**Eredeti kép → M05 előkészítés → M06 elemzés → strukturált régió- és topológiai adat → Vector Engine / lézeres útvonalak.**

Az M06 motor DOM-független; a felület, a Worker és az alkalmazásprojekt-integráció külön adapterekben található.

## Fő API-k és adatmodell

- `analyzeToneDistribution(image, options)` – tónus- és RGB-statisztika.
- `calculateOtsuThreshold(histogram)` – Otsu küszöbérték.
- `analyzeImage(image, options)` – teljes szegmentálás és geometriai elemzés.
- `createImageAnalysisInput(prepared)` – M05 RGBA bemenet validálása és másolása.
- `serializeAnalysisResult(result)` / `deserializeAnalysisResult(record)` – verziózott projektmentés.
- `createVectorDocumentFromAnalysis(result, options)` – validált, szerkeszthető Vector Document előállítása.

A bemenet `{ width, height, data }`, ahol a `data` RGBA sorrendű, négy bájt/pixel puffer. A kimenet tartalmazza a forrásméretet és metadata-t, a tényleges beállításokat, tónusstatisztikát, bináris `Uint8Array` maszkot, `Int32Array` régiócímkéket és a régiónkénti geometriát/statisztikát.

A régiók megőrzik a területet, befoglaló téglalapot, súlypontot, kerületet, átlagos luminanciát és RGB-t, a kontúrokat, a nyers és egyszerűsített gyűrűket, a lyuk-szülő kapcsolatot, valamint a topológiai érvényességi adatokat.

## Megvalósítási szakaszok

### M06.2 – M05 integráció és képátadási szerződés
- A `Preview2DPanel.getPreparedImageData()` külön RGBA rasztert ad az aktuális alakzatmaszk, margó, zoom, eltolás és tükrözés alapján.
- A maszkon kívüli pixelek átlátszóak; az eredeti kép és a preview forrása változatlan.
- Az alapértelmezett előkészített raszter legfeljebb 1024 × 1024 pixel.
- Az adapter saját pufferbe másol, így az elemzés nem módosíthatja és nem detach-elheti az M05/preview adatát.
- Képfeltöltéskor, előkészítési beállítás változásakor és projektmegnyitáskor frissül az elemzés.

### M06.3–M06.4 – Elemzőfelület, tónus- és színrégiók
- Otsu, kézi és lokális adaptív küszöbölés; invertálás; luminancia- és színalapú mód.
- A lokális küszöb integrált összegképpel számol, állítható páratlan ablakkal és fényesség-eltolással.
- A színmód szomszédos pixeleket RGB euklideszi színtávolság alapján csoportosít.
- 4/8 szomszédság, minimális régióméret és színtávolság-tűrés állítható.
- Hisztogram, globális statisztika, régiólista és részletes régióadatok jelennek meg.
- A régiók kattintással vagy az előnézeti képen választhatók ki; több régió importálási kijelölése külön checkboxokkal történik.

### M06.5 – Topológia és kontúrkezelés
- Irányított pixelhatár-élekből zárt kontúrhurkok készülnek.
- A külső kontúrok és a belső lyukak külön gyűrűként maradnak meg, azonosítóval és parent kapcsolattal.
- A gyűrűk nyers pontsora megmarad; a Douglas–Peucker-alapú zárt kontúregyszerűsítés külön `simplifiedPoints` adatot ad.
- Egyszerűsítéskor a gyűrű irányultsága és önmetszés ellenőrzött; hibás egyszerűsítésnél az eredeti pontsor marad.
- A kontúrlimit vagy nyitott határhurok `contoursTruncated` jelzőt és érvénytelen topológiát eredményez. Ilyen geometriát a vektoradapter nem enged tovább.

### M06.6 – Worker, megszakítás és teljesítmény
- A tiszta képelemző motor külön modul-Workerben fut.
- Minden futás külön Worker-példányt és külön RGBA buffer-másolatot kap; a buffer transfer listával kerül átadásra.
- Új futás vagy megszakítás esetén az előző Worker `terminate()` hívással leáll; a korábbi kérés `AbortError`-rel zárul.
- A request ID védi a felületet az elavult válaszoktól.
- Worker hiánya, létrehozási hibája vagy futás közbeni hibája esetén főszálas fallback fut. Ebben a módban a már futó szinkron számítás megszakítása nem garantálható; a felület jelzi a végrehajtási módot.
- A teljesítményteszt 256×256 és 512×512 determinisztikus mintaképen smoke mérést végez; nem merev időkorlátos benchmark.

### M06.7 – Verziózott régióadatok és projektmentés
- Az elemzési rekord `schemaVersion: 1` jelölést és külön engine-verziót tartalmaz.
- A typed array-ek típusa explicit módon szerializálódik és visszaállításkor az eredeti típusuk áll helyre.
- A projekt-repository sémája 2; az 1-es sémájú régi projektek továbbra is betölthetők.
- A mentett M06 eredmény külön `analysis` mezőben található, nem keveredik a generátor state-tel.
- Visszaállítás csak egyező előkészített raszterméret esetén történik; eltérésnél új elemzés indul.
- A visszaállítás megszakítja az esetleg még futó Worker-kérést, ezért egy késői Worker-válasz nem írhatja felül a mentett eredményt. A mentett beállítások az UI vezérlőmezőibe is visszatöltődnek.

### M06.8 – M05 előkészített raszter regresszió
- Determinisztikus M05-output fixture: átlátszó maszkolású szürkeárnyalatos gyűrű/lyuk, két színmező, shape/transform metadata.
- Ellenőrzi a pufferizolációt, a maszk peremét, a lyuktopológiát, a színrégiókat és a metadata megőrzését.
- Ezek szintetikus M05-kimeneti fixture-ök, nem eredeti litofán/dombor forrásfotók. Valódi fotós regressziót nem állítunk késznek.

### M06.9 – Vector Document adapter
- A régiókból natív `compoundPath` objektumok készülnek, milliméteres koordinátákkal és aránytartó skálázással.
- A külső és lyukgyűrűk egy objektumon belül maradnak, megőrizve a szerepet és parent kapcsolatot.
- Az M06 provenance (engine, régió/gyűrű ID, szerep, forrásméret, terület, szín/tónus és egyszerűsítési statisztika) a dokumentumba kerül.
- A csonka, hibás vagy topológiailag érvénytelen geometriát az adapter elutasítja.

### M06.10 – Vector Editor átadás és Undo/Redo
- A vektoros import előtt előnézet mutatja a forrásméretet, lapméretet, rajzterületet, régiókat, gyűrűket, lyukakat és kihagyott régiókat.
- Jóváhagyáskor verziózott, öt perc után lejáró, egyszer használatos sessionStorage rekord adja át a dokumentumot az új Vector Editor lapnak.
- A Vector Editor az adatot validálás után külön M06 rétegbe importálja.
- A teljes import egyetlen meglévő SnapshotHistory művelet; Undo/Redo az egész importot kezeli.

### M06.11 – Több-régiós import
- Az adapter egy vagy több `regionIds` azonosítót fogad.
- A hiányzó vagy részben érvénytelen régióazonosítókat elutasítja; nem importál csendben csak részhalmazt.
- Az UI több régiót enged kijelölni és az import-előnézetben jelzi az importált/kihagyott régiókat.
- A Vector Editor a régióazonosító alapján minden régió objektumait külön rétegbe helyezi.
- Az összes régió egyetlen Undo/Redo lépés marad.

### M06.12 – Compound path és lyukgeometria
- A Vector Document sémaverzió 9.
- A renderer egy SVG path-ben, even-odd kitöltéssel jeleníti meg a külső és belső gyűrűket.
- A transzformációk és a bounds számítás a teljes compound objektum összes gyűrűjét kezelik.
- A lézeres vonalas toolpath minden gyűrűt külön útvonalként tart meg; a kitöltéses scanline a lyukakat kihagyja.

### M06.13 – Gyártási geometria validálása
- Ellenőrzi az objektumtípust, gyűrűk jelenlétét, egyedi/nem üres ID-kat, véges koordinátákat, legalább három pontot, nulla hosszúságú éleket, nulla területet és önmetszést.
- Ellenőrzi a gyűrűszerepet, a lyuk-szülő kapcsolatot, a lyuk összes csúcsának befoglalását, a lyukak egymásba ágyazását, a külső gyűrűk nestingjét és a gyűrűhatárok metszését/érintését.
- Az élhossz-küszöb opcionális figyelmeztetés; a validátor nem módosítja a geometriát.
- A szakaszvizsgálat térbeli rácsos előszűrést alkalmaz, hogy a tipikus kontúroknál ne kelljen minden élpárt teljesen összehasonlítani.

### M06.14 – Végponttól végpontig regresszió
- Automatizált adatfolyam: M05 előkészített raszter → M06 elemzés → validált compoundPath → Vector Document mentés/visszatöltés → lézeres vonal- és even-odd kitöltési útvonalak.
- Ellenőrzi a külső/lyuk topológiát és a provenance lánc megőrzését.
- A böngészőablak/sessionStorage tényleges viselkedésének kézi ellenőrzése és eredeti forrásfotós elfogadás nem része a mostani automatizált tesztnek; ezeket a felhasználói tesztkörben lehet elvégezni.

## Fő fájlok és tesztek

- `js/imageAnalysis.js` – DOM-független képelemző motor.
- `js/imageAnalysisAdapter.js` – M05 → M06 pufferátadás.
- `js/imageAnalysisUI.js` – elemzőfelület és vektorimport-előnézet.
- `js/imageAnalysisWorker.js`, `js/imageAnalysisWorkerClient.js` – Worker és fallback kliens.
- `js/imageAnalysisPersistence.js` – elemzési eredmény szerializálása.
- `js/imageAnalysisVectorAdapter.js` – M06 → Vector Document adapter.
- `js/vector/m06ImportBridge.js` – egyszer használatos átadási rekord.
- `js/vector/compoundPathValidator.js` – compound path gyártási validátor.
- `tests/image-analysis*.test.js`, `tests/m06-*.test.js` – motor-, adapter-, fixture-, persistence-, validator-, bridge- és E2E tesztek.

## Korlátok és hatókörhatár

- A valódi, eredeti litofán/dombor forrásfotókon végzett regresszió nincs lefuttatva; a fixture-ök szintetikusak.
- A Vector Editor sessionStorage átadását és a böngészős Undo/Redo viselkedést nem igazolja önmagában a Node E2E.
- A luminancia/szín szerinti régióelemzés nem szemantikus objektumfelismerés és nem AI.
- A 3D litofán/dombor generátorok közvetlen compoundPath-fogyasztása külön 3D-integrációs mérföldkő. Az M06 most a strukturált, validált képelemzést és a Vector Engine felé történő átadást zárja le.

## Lezárási ellenőrzőlista

- [x] M05 → M06 adatátadás és pufferizoláció.
- [x] Tónus-, küszöb-, szín- és régióelemzés.
- [x] Kontúrkövetés, lyuktopológia és egyszerűsítés.
- [x] Worker, megszakítás, fallback és teljesítménysmoke teszt.
- [x] Verziózott mentés és projekt-visszaállítási versenyhelyzet kezelése.
- [x] M05 fixture-alapú regresszió.
- [x] Vector Document compoundPath adapter és provenance.
- [x] Egy vagy több régió kijelölése és külön réteges importja.
- [x] Compound path validálás és szélsőeset-tesztek.
- [x] M06 → Vector → projekt round-trip → lézeres toolpath E2E.
- [ ] Felhasználói böngészős teszt és eredeti fotókkal végzett elfogadási teszt – a jelen kérés szerint kihagyva.

## M06.15 – Régiókból közvetlen 3D export (3MF), 2026-12-31

### Implementálva
- `js/imageAnalysisExtrusionBuilder.js`: a régiókontúrokból (külső gyűrűk és lyukak) közvetlenül, SVG-kerülőút nélkül zárt, extrudált, színhelyes Generic Asset készül. Az érvénytelen topológiájú régiók figyelmeztetéssel kimaradnak.
- Felület (`js/imageAnalysisUI.js`, `css/layout.css`): „Régiók 3D exportja (3MF)”, 3D vastagság (mm), méretarány (mm/képpont), 3MF szeletelő-festés (Bambu Studio / OrcaSlicer, PrusaSlicer, általános). Kijelölés nélkül minden régió exportálódik.
- `js/imageSvgExtrusionBuilder.js`: körüljárás-normalizálás és kollineáris pontok szűrése; az ellentétes körüljárású lyuk korábban nyitott hálót adott.

### Automatizáltan tesztelve (helyben)
- `test:image-analysis` 52/0, `test:svg-extrusion` 6/0.

### Manuálisan ellenőrzendő
- [ ] A panel és a letöltés böngészőben (asztali és mobil).
- [ ] Az exportált 3MF Bambu Studio / OrcaSlicer / PrusaSlicer importja, színhatárai és szeletelése (`docs/slicer-and-print-acceptance-checklist.md`).
- [ ] Eredeti fotókból készült régiók nyomtatási alkalmassága.

### Hatókör
Ez az M06 saját extrudálási útja; a 3D litofán/dombor generátorok compoundPath-fogyasztása továbbra is külön, nyitott mérföldkő.
