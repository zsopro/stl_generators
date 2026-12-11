# M06 – Image Analysis

Állapot: M06.2–M06.14 implementálva; a 3D generátorok közvetlen compound-path fogyasztása külön következő integrációs feladat. a 2026-12-11-i GitHub Actions futásban az M06 tesztcsomag 26/26 teszttel, a teljes 3D regressziós workflow minden tesztcsoportja sikeresen lefutott. Az eredeti forrásfotókon végzett fotóregresszió és a M06.10 Vector Editor átadás implementálva; a böngészős, valós forrásfotós elfogadás továbbra is nyitott.

## Cél és helye az architektúrában

Az M06 az M05 képelőkészítő kimenetét elemzi, de nem módosítja az eredeti képet. Önálló, DOM-független motor, amelyet a 3D képgenerátorok, a Vector Engine és a lézeres munkafolyamat is használhat.

Adatfolyam: **eredeti kép → M05 előkészítés → M06 elemzés → strukturált eredmény → Vector Engine / generátor / lézer**.

## Első implementált képességek

- RGBA puffer szerződés és bemeneti méretellenőrzés.
- Fényesség/luminancia statisztika, hisztogram, átlag, szórás, minimum és maximum.
- RGB átlag/minimum/maximum és átlátszó pixelek számlálása.
- Otsu automatikus küszöbérték, kézi fix küszöbérték és lokális adaptív küszöbölés.
- Lokális küszöbölés integrált összegképpel, állítható páratlan ablakmérettel és fényesség-eltolással.
- Színalapú összefüggő régiócsoportosítás, RGB euklideszi színtávolság-tűréssel.
- Régiónkénti átlagos RGB értékek megőrzése.
- Előtér/háttér szegmentálás, invertálás.
- 4- vagy 8-szomszédos összefüggő régiók felismerése.
- Minimális régióméret alapú zajszűrés.
- Régiónként terület, befoglaló téglalap, súlypont, átlagos luminancia, kerület és kontúrvonalak.
- Az eredeti képpuffer változatlan marad; a kimenet külön maszkot és címkézőtömböt ad.

## API

`analyzeToneDistribution(image, options)` – tónus- és színstatisztika.

`calculateOtsuThreshold(histogram)` – Otsu küszöbérték.

`analyzeImage(image, options)` – teljes elemzés és szegmentálás.

Bemenet: `{ width, height, data }`, ahol a `data` RGBA sorrendű, négy bájt/pixel puffer.

Alapbeállítások: Otsu küszöb, nem invertált maszk, 4-es konnektivitás, 1 pixeles minimális régió.

## Kimeneti szerződés

- `version`: eredményséma verziója.
- `source`: képméret.
- `settings`: ténylegesen használt küszöb- és szegmentálási beállítások.
- `tone`: globális tónus- és RGB-statisztika.
- `segmentation.mask`: bináris Uint8Array maszk.
- `segmentation.labels`: régióazonosítókat tartalmazó Int32Array.
- `segmentation.regions[]`: régiómetrikák és kontúrok.
- `statistics`: régió- és zajszűrési összesítő.

A tömbök gépen belüli futásra készülnek. Az M06.6 Worker strukturált klónozással adja vissza őket; az M06.7 verziózott szerializáló explicit typed-array jelöléssel tárolja és állítja vissza őket.

## M06.2 – M05 integráció és képátadási szerződés

- A `Preview2DPanel.getPreparedImageData()` a jelenlegi M05 előkészítési beállításokból (alakzatmaszk, margó, zoom, eltolás, tükrözés) előállít egy külön RGBA rasztert.
- A maszk külső része átlátszóvá válik; az eredeti kép és a preview forrása változatlan.
- A nagy képek alapértelmezett elemzési mérete legfeljebb 1024 × 1024 pixel, a forrásméret és az átméretezési arány metaadatként megmarad.
- `js/imageAnalysisAdapter.js` validálja és másolja az M05 RGBA puffert, így az M06 saját, izolált bemeneti memóriával dolgozik.
- Az alkalmazás indulásakor, képfeltöltéskor és projektmegnyitáskor frissül az elemzés.

## M06.3 – Vizuális elemzőfelület

- `js/imageAnalysisUI.js` – eredeti előkészített raszter és szegmentált maszk egymás melletti előnézete.
- Otsu, kézi vagy lokális adaptív küszöbölés; sötét/világos előtér; fényesség- vagy színalapú elemzés; minimális régióméret és 4/8 szomszédos kapcsolódás.
- Luminanciahisztogram, régiószám, előtérpixel-szám, küszöbérték és tónusstatisztika.
- Kattintható régiólista és közvetlen kijelölés az eredményképen.
- A kijelölt régió részletes geometriai és statisztikai adatai: terület, befoglaló téglalap, súlypont, kerület, átlagos luminancia, kontúrok és kontúrpontok.
- `getAnalysisResult()` és `getSelectedRegion()` API-n keresztül a teljes strukturált eredmény más modulok számára is elérhető.
- A régiók `geometry` objektuma külön megőrzi a befoglaló téglalapot, súlypontot, kerületet és kontúrokat; a `statistics` objektum a pixelterületet és átlagos luminanciát. A korábbi felső szintű mezők kompatibilitásból szintén megmaradnak.
- Ha egy kontúr eléri a beállított pontkorlátot, a régió `contoursTruncated` jelzője ezt rögzíti; a felület ezt külön megjeleníti, így a részleges kontúr nem téveszthető össze teljes geometriával.
- Az M05 kép-előkészítési beállításainak módosításakor az M06 automatikusan újraelemzi az előkészített rasztert; a panel az Inspector újrarenderelésekor is megmarad.

### Régió-adatmegőrzési szerződés

Minden régió külön objektumban őrzi a `geometry` és `statistics` mezőket. A kompatibilitás miatt a korábbi felső szintű mezők is megmaradnak. A teljes elemzési eredmény a `ImageAnalysisUI` példányban marad elérhető az újraelemzésig; a tartós projektmentéshez később külön verziózott szerializáló és projekt-repository integráció szükséges.


## M06.4 – Adaptív és színalapú régióelemzés

- A küszöbölési módok között az Otsu, a kézi/fix és a lokális adaptív mód választható.
- A lokális mód minden pixelhez a környező ablak átlátszatlan pixeleinek átlagos luminanciájából számít küszöböt. A lokális ablakméret és az eltolás állítható; az ablakméret páratlan értékre normalizálódik.
- A lokális átlag számítása integrált összegképpel történik, ezért a szomszédsági átlag lekérdezése nem igényel minden pixelnél teljes ablakbejárást.
- A külön színalapú mód az átlátszatlan pixeleket szín szerint csoportosítja. A szomszédos pixelek akkor tartoznak ugyanabba a régióba, ha RGB euklideszi távolságuk a megadott tűrésen belül marad.
- A színalapú módnál a 4/8 szomszédság, a minimális régióméret és a színtávolság-tűrés külön szabályozható.
- A régiók az eddigi geometriai mezők mellett megőrzik az átlagos RGB színt (meanRgb), mind a régió felső szintjén, mind a statistics objektumban.
- Az eredmény verziója m06.4; a ténylegesen használt küszöbölési és színcsoportosítási paraméterek a settings objektumban szerepelnek.


## M06.5 – Topológia és kontúrkezelés

- A kontúrkövetés irányított pixelhatár-éleket épít, majd az élek irányát és a fordulási prioritást figyelembe véve zárt hurkokká fűzi őket. Ez a csúcsban csak átlósan érintkező pixeleknél is különálló határhurkokat tart meg.
- Minden régió geometry.rings[] tömbje külön kezeli a zárt gyűrűket. A régi contours[] tömb változatlanul elérhető a kompatibilitás miatt.
- A gyűrűk metaadatai: azonosító, nyers pontok, egyszerűsített pontok, előjeles és abszolút terület, kerület, irányultság, szerep (külső kontúr vagy belső lyuk), valamint a lyuk befoglaló külső gyűrűjének azonosítója.
- A külső kontúrok óramutató járásával egyező, a lyukak ellentétes irányú bejárást kapnak a képi koordinátarendszerben. A lyukak a befoglaló külső gyűrűhöz kapcsolódnak.
- A régió topology mezője megadja a külső kontúrok és lyukak számát, a befoglaló nélküli lyukakat, az Euler-karakterisztikát, a kontúrok zártságát és az összesített topológiai érvényességet. Az Euler-karakterisztika a régió egy összefüggő komponensét és a benne lévő lyukakat veszi figyelembe; átlósan érintkező 8-konnektivitású pixeleknél ezért a különálló külső határhurkok száma nem azonos a komponensek számával.
- A Douglas–Peucker-alapú zárt kontúregyszerűsítés külön simplifiedPoints adatot ad. A nyers kontúr mindig megmarad; az egyszerűsítés nem írja felül a pontos pixelhatárt, ellenőrzi a gyűrű irányultságát és az önmetszést. A túl összetett egyszerűsített gyűrűknél a biztonsági ellenőrzés az eredeti pontsort tartja meg.
- A felületen állítható a kontúregyszerűsítés tűrése, és a kijelölt régiónál látható a külső kontúrok, lyukak, Euler-karakterisztika, zártság és egyszerűsített pontok száma.
- Az eredmény verziója m06.5. A kontúrlimit vagy nyitott határhurok esetén a contoursTruncated jelző figyelmeztet; a részleges kontúr nem tekinthető gyártásra kész geometriának.

### M06.5 regressziós tesztek

A képelemző motor tesztjei ellenőrzik a külső kontúrt és belső lyukat, a lyuk befoglaló gyűrűhöz rendelését, az átlósan érintkező 8-konnektivitású komponens külön határhurkait, a kontúregyszerűsítést és a részleges gyűrűk biztonságos elutasítását. Az M06 tesztcsomag az M06.8 és M06.9 tesztekkel együtt 26/26 sikeres GitHub Actions tesztet adott. A teljes 3D regressziós workflow tesztcsoportjai is zöldek: generátor 9/9, export 77/77, M06 26/26, parametric 10/10. A lézeres workflow szintén sikeres.

## M06.6 – Web Worker, megszakítás és teljesítmény

- js/imageAnalysisWorker.js külön modul-Workerben futtatja a tiszta analyzeImage() motort; a DOM és a preview főszálon marad.
- js/imageAnalysisWorkerClient.js minden futtatáshoz külön Worker-példányt indít. Az RGBA puffer külön másolatot kap, és annak ArrayBufferje transfer listával kerül átadásra; az M05/preview puffer nem kerül átadásra és nem válik detached állapotúvá.
- Új elemzés indításakor az előző Worker terminate() hívással valóban leáll. A megszakítás gomb ugyanezt teszi; az előző Promise AbortErrorrel lezárul, így nincs beragadt UI-állapot.
- A request ID védi a felületet az elavult válaszoktól. A Workerben futó szinkron algoritmus nem próbál üzenetből megszakítást feldolgozni: a tényleges leállítás a Worker terminálásával történik.
- Worker nélküli környezetben a kliens szinkron fallbacket használ. Ebben a fallback módban a futó JS-számítás megszakítása nem garantálható; a felület jelzi, hogy a feldolgozás a főszálon történt.
- A felület mutatja a feldolgozási időt és a végrehajtási módot, valamint külön Megszakítás gombot ad.
- A tests/image-analysis-performance.test.js 256×256 és 512×512 determinisztikus mintaképen futtat teljes motoros smoke/performance mérést. Ezek nem merev időkorlátos benchmarkok; az időt kiírják, a kimenet szerkezeti épségét ellenőrzik. A GitHub Actions mért eredménye 84,2 ms (256×256) és 146,4 ms (512×512) volt az adott futtatókörnyezetben.

## M06.7 – Verziózott régióadatok és projektmentés

- js/imageAnalysisPersistence.js az elemzési eredményt schemaVersion: 1 burkolattal menti, az engine verzióját külön megőrzi.
- A Uint8Array, Uint8ClampedArray, Int32Array és egyéb engedélyezett typed array típusok explicit típusjelöléssel és értéklistával szerializálódnak; visszaállításkor az eredeti typed array típus áll helyre.
- A geometriai objektumok, gyűrűk, pontsorok, statisztikák, beállítások, maszk és régiócímkék is megmaradnak.
- A projekt-repository sémája 1-ről 2-re bővült. Az 1-es sémájú régi projektek továbbra is betölthetők; hiányzó elemzési adat esetén a felület újraelemzést indít.
- Projektmentéskor az aktuális M06 eredmény külön analysis mezőbe kerül, nem keveredik a generátor state objektumával. Projektmegnyitáskor az eredmény csak akkor áll vissza, ha az előkészített raszter mérete egyezik a mentett forrásmérettel; egyébként friss elemzés készül.
- A tests/image-analysis-persistence.test.js ellenőrzi a typed array-ek és a beágyazott geometriai adatok körkörös mentését, valamint a hibás/verzióidegen rekordok elutasítását.


## M06.8 – M05 előkészített raszter regresszió

- Új determinisztikus M05-kimeneti tesztminták: kör alakú, átlátszó maszkolású szürkeárnyalatos gyűrű/lyuk; két színmezős előkészített kép; transzformációs és méret-metaadatok.
- A tesztek a M05→M06 pufferizolációt, a maszk átlátszó peremének kizárását, a lyuk topológiáját, a színrégiók elkülönítését és a forrás-metaadatok megőrzését ellenőrzik.
- A jelenlegi repóban és a megtalált Library állományok között nem volt elérhető eredeti, nyers litofán/dombor forrásfotó; a találatok felületi képernyőképek/mockupok voltak. Ezért a mostani tesztek reprodukálható M05-kimeneti fixture-ök, nem valódi fotókon futó regressziók. A valódi fotós elfogadási tesztet külön nyitva hagyjuk, és nem állítjuk késznek.
- Tesztfájlok: tests/m06-m05-fixtures.js és tests/image-analysis-m05-regression.test.js.

## M06.9 – Vector Document adapter

- Új js/imageAnalysisVectorAdapter.js: createVectorDocumentFromAnalysis() az M06 strukturált régió- és gyűrűadataiból a meglévő js/vector/ Vector Document modellbe készít szerkeszthető geometriát.
- A raszterkoordinátákat aránytartó módon milliméterre skálázza, a megadott lapméret közepére helyezi, és az eredeti képarányt megtartja.
- M06.12 óta minden régió egy natív compoundPath objektumként kerül át; a külső és lyukgyűrűk egy objektumon belül, külön szereppel és szülőkapcsolattal maradnak meg.
- A forrásproveniencia az objektum analysisSource mezőjében megmarad: M06 engine-verzió, régió- és gyűrűazonosító, külső/lyuk szerep, szülőgyűrű, forrásméret, terület, szín/tónus és egyszerűsítési statisztika.
- A Vector Document sémaverzió 7-ről 8-ra emelkedett; a régi dokumentumok továbbra is normalizálhatók, az új analysisSource mező hiányában null értéket kap.
- A hibás, csonka vagy topológiailag érvénytelen régiókat az adapter elutasítja; nem készít részleges, gyártásra alkalmatlan útvonalat.
- M06.12 natív compoundPath modellt vezetett be. Az SVG-megjelenítés az even-odd kitöltési szabályt használja, a lézeres útvonal-generálás pedig a külső és lyukgyűrűket külön vonalként vagy közös even-odd scanline kitöltésként dolgozza fel.
- Tesztfájl: tests/image-analysis-vector-adapter.test.js; ellenőrzi a mm skálázást, a lyuk-szülő kapcsolatot, a JSON projekt round-tripet és az érvénytelen topológia elutasítását.

## M06.10 – Vector Editor átadás, előnézet és visszavonás

- Az M06 panelen megjelent a „Vektoros import előnézete” művelet. A párbeszédablak a forrásméretet, a vektorlap és rajzterület méretét, a régiók, kontúrok/objektumok és lyukak számát, valamint a topológiai korlátozásra figyelmeztető üzenetet mutatja.
- Jóváhagyáskor a Vector Document verziózott, lejáró, egyszer használatos sessionStorage átadási rekordként kerül a Vector Editor új lapjára. Nem kerül globális window változóba és nem írja felül a meglévő projektfájlt.
- A Vector Editor az adatot validálás után külön „M06 képelemzés” rétegbe importálja. A régiócsoportok külön csoportazonosítót kapnak, az analysisSource provenance mezőket az objektummodell megőrzi.
- Az egész import egyetlen SnapshotHistory lépés. Az Undo visszaállítja az import előtti dokumentumot; a Redo újra alkalmazza a teljes importot.
- Az átadási híd ellenőrzi a sémaverziót, a dokumentum alapadatait és az ötperces lejáratot; a rekord fogyasztáskor törlődik.
- Új teszt: tests/m06-vector-import-bridge.test.js; ellenőrzi az egyszeri fogyasztást, a lejáratot és a sérült/verzióidegen payload elutasítását.
- A projekt- és editor oldali import UI böngészős kézi ellenőrzése még szükséges. A Node teszt önmagában nem bizonyítja a popup/sessionStorage böngészőviselkedést.

## M06.12 – Natív compound path és lyukgeometria

- A Vector Document sémaverzió 8-ról 9-re emelkedett; a régi projektek továbbra is normalizálhatók.
- Új objektumtípus: compoundPath. Egy régió egyetlen szerkeszthető objektum, amely több, külön azonosított gyűrűt tartalmaz. Minden gyűrű megőrzi a külső/lyuk szerepet, a parentRingId kapcsolatot és a gyűrűszintű M06 provenance adatot.
- Az SVG renderer az összes gyűrűt egy path elembe rajzolja, even-odd kitöltési szabállyal. A rétegek, kijelölés, mozgatás, méretezés és projekt-JSON round-trip az egész compound objektumot együtt kezeli.
- A lézeres toolpath generator vonalas módban külön útvonalat készít minden gyűrűhöz; kitöltéses módban az összes gyűrű metszéspontját együtt párosítja, így a lyukak nem kapnak gravírozási kitöltést.
- Teszt: tests/m06-compound-path.test.js – sémamentés, transzformáció, külső/lyuk vonalútvonal és even-odd scanline kitöltés.

## M06.13 – Gyártási geometria validálása

- Új js/vector/compoundPathValidator.js validálja a compoundPath gyűrűit: véges koordináták és legalább három pont, nem nulla terület, önmetszés, érvényes szerep, lyuk-szülő kapcsolat, lyuk befoglalása és gyűrűk közötti határmetszés.
- Az M06 adapter minden létrehozott compound path objektumot import előtt validál. Hibás geometria esetén az import megszakad; nem készül részleges vagy csendben javított útvonal.
- Opcionális minimális élhossz figyelmeztetés kérhető. A validátor nem módosítja a bemeneti geometriát; automatikus javítás külön, visszavonható fejlesztés marad.
- Teszt: tests/m06-compound-path-validator.test.js – érvényes lyuk, önmetsző kontúr, szülőn kívüli lyuk és nem módosító figyelmeztetés.

## M06.11 – Régiószintű import

- Az M06 vektoradapter támogatja a `regionIds` szűrőt: a teljes elemzés helyett kizárólag a kijelölt régiók gyűrűit készíti elő.
- Az import-előnézetben bekapcsolható a „Csak a kijelölt régió importálása” opció. Kijelölés nélkül a művelet nem indítható el.
- Az előnézet külön jelzi az importált és kihagyott régiók számát; a létrehozott objektumok megőrzik a kiválasztott régió eredeti azonosítóját és gyűrűprovenienciáját.
- A teljes import és a részleges import ugyanazt a Vector Editor réteges, visszavonható átadási útvonalat használja.
- A regressziós teszt több régiót szimulál, ellenőrzi a kiválasztott régió azonosítóját, a kihagyott régió számlálását és a nem létező régió elutasítását.

## M06.11–M06.14 – implementációs bontás

A korábbi dokumentáció M06.10 után nem tartalmazott részletes M06.11–M06.14 specifikációt. Az alábbi bontás ezért a meglévő M06 adatmodell és Vector Engine architektúra alapján rögzített fejlesztési sorrend, nem korábbi, már elfogadott specifikáció.

### M06.11 – Régiószintű import és beállítások
**Állapot: implementálva**
- Teljes elemzés vagy csak egy kijelölt régió importálása.
- A régióazonosító és a gyűrűproveniencia megőrzése; az előnézet külön jelzi a kihagyott régiók számát.
- Több régió együttes kijelölése és külön rétegre bontása a következő bővítés része.

### M06.12 – Compound path és lyukgeometria
**Állapot: implementálva.** A Vector Document v9 compoundPath objektumot, even-odd SVG renderelést és lyukérzékeny lézeres útvonal-generálást használ.

### M06.13 – Gyártási geometria ellenőrzése
**Állapot: implementálva.** A validátor önmetszést, területet, lyukbefoglalást, parent kapcsolatot és gyűrűhatár-metszést ellenőriz; a hibás geometriát elutasítja, és nem javítja át észrevétlenül.

### M06.14 – Végponttól végpontig M06 → Vector regresszió
**Állapot: implementálva a M06 és Vector Engine közötti adatfolyamra.**
- E2E teszt: M05 előkészített raszter → M06 elemzés → validált compoundPath → Vector Document mentés/visszatöltés → lézeres vonal- és even-odd kitöltési útvonalak.
- Ellenőrzi a külső/lyuk topológiát és a provenance lánc megőrzését.
- A közös 3D generátorok közvetlen compoundPath fogyasztása még külön integrációs feladat; a jelenlegi E2E nem állítja, hogy a litofán/dombor 3D mesh már az M06 compound pathból épül.
- Eredeti, nyers litofán/dombor forrásfotókon végzett böngészős regresszió továbbra is szükséges; a jelenlegi szintetikus fixture-ök ezt nem helyettesítik. Ehhez eredeti forrásképfájl szükséges.



## Korlátok

A Vector Editor compound path és a lézeres toolpath adatút már topológiahelyes; a 3D litofán/dombor generátorok közvetlen compoundPath bemenete még nem része az M06.14-nek.

A luminancia-alapú globális mód Otsu vagy fix küszöbölést használ; az adaptív lokális mód helyi átlagot alkalmaz. A színalapú mód szomszédos pixelek színtávolsága alapján csoportosít; nem végez szemantikus objektumfelismerést, nem állít elő kész SVG-t, és nem módosítja a forrásképet. A kontúrok pixelhatár-vonalak; a topológiai gyűrűk már külön kezelik a lyukakat és az átlós érintkezéseket, de összetett 8-konnektivitású alakzatok gyártási célú validálása továbbra is szükséges. A jelenlegi verzió nem helyettesíti a későbbi AI-alapú felismerést.
