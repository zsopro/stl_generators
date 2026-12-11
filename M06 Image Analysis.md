# M06 – Image Analysis

Állapot: M06.2 M05-adapter, M06.3 vizuális elemzőfelület, M06.4 adaptív/színalapú szegmentálás és M06.5 topológiai kontúrkezelés implementálva; valós képeken végzett böngészős elfogadási teszt még hátravan.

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

A tömbök gépen belüli futásra készülnek; JSON mentés vagy worker/üzenetküldés előtt a typed array-ek szerializálási módját külön adapternek kell kezelnie.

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

A képelemző motor tesztjei külön ellenőrzik a külső kontúrt és belső lyukat, a lyuk befoglaló gyűrűhöz rendelését, az átlósan érintkező 8-konnektivitású komponens külön határhurkait, a kontúregyszerűsítés pontszám- és irányultság-megőrzését, valamint a kontúrkorlát miatti részleges gyűrű biztonságos elutasítását. A motor tesztfájlja 13 esetet tartalmaz; az M05 adapter további 2 tesztet tartalmaz. A GitHub Actions eredményét külön ellenőrizni kell, mert a commitra jelenleg nincs visszaigazolt CI-futtatás.

## Következő fejlesztési lépések

1. M06.6 – Web Worker feldolgozás, megszakítás és nagy képek teljesítménytesztje.
2. M06.7 – régióadatok verziózott szerializálása és projektmentéshez kapcsolása.
3. M06.8 – valós M05 mintaképeken regresszió, majd Vector Engine adapter.

## Korlátok

A luminancia-alapú globális mód Otsu vagy fix küszöbölést használ; az adaptív lokális mód helyi átlagot alkalmaz. A színalapú mód szomszédos pixelek színtávolsága alapján csoportosít; nem végez szemantikus objektumfelismerést, nem állít elő kész SVG-t, és nem módosítja a forrásképet. A kontúrok pixelhatár-vonalak; a topológiai gyűrűk már külön kezelik a lyukakat és az átlós érintkezéseket, de összetett 8-konnektivitású alakzatok gyártási célú validálása továbbra is szükséges. A jelenlegi verzió nem helyettesíti a későbbi AI-alapú felismerést.
