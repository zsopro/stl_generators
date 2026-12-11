# M06 – Image Analysis

Állapot: M06.2 M05-adapter és M06.3 vizuális elemzőfelület implementálva; valós képeken végzett böngészős elfogadási teszt még hátravan.

## Cél és helye az architektúrában

Az M06 az M05 képelőkészítő kimenetét elemzi, de nem módosítja az eredeti képet. Önálló, DOM-független motor, amelyet a 3D képgenerátorok, a Vector Engine és a lézeres munkafolyamat is használhat.

Adatfolyam: **eredeti kép → M05 előkészítés → M06 elemzés → strukturált eredmény → Vector Engine / generátor / lézer**.

## Első implementált képességek

- RGBA puffer szerződés és bemeneti méretellenőrzés.
- Fényesség/luminancia statisztika, hisztogram, átlag, szórás, minimum és maximum.
- RGB átlag/minimum/maximum és átlátszó pixelek számlálása.
- Otsu automatikus küszöbérték és kézi, fix küszöbérték.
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
- Automatikus Otsu vagy kézi küszöbérték, sötét/világos előtér választás, minimális régióméret és 4/8 szomszédos kapcsolódás.
- Luminanciahisztogram, régiószám, előtérpixel-szám, küszöbérték és tónusstatisztika.
- Kattintható régiólista és közvetlen kijelölés az eredményképen.
- A kijelölt régió részletes geometriai és statisztikai adatai: terület, befoglaló téglalap, súlypont, kerület, átlagos luminancia, kontúrok és kontúrpontok.
- `getAnalysisResult()` és `getSelectedRegion()` API-n keresztül a teljes strukturált eredmény más modulok számára is elérhető.
- A régiók `geometry` objektuma külön megőrzi a befoglaló téglalapot, súlypontot, kerületet és kontúrokat; a `statistics` objektum a pixelterületet és átlagos luminanciát. A korábbi felső szintű mezők kompatibilitásból szintén megmaradnak.
- Az M05 kép-előkészítési beállításainak módosításakor az M06 automatikusan újraelemzi az előkészített rasztert; a panel az Inspector újrarenderelésekor is megmarad.

### Régió-adatmegőrzési szerződés

Minden régió külön objektumban őrzi a `geometry` és `statistics` mezőket. A kompatibilitás miatt a korábbi felső szintű mezők is megmaradnak. A teljes elemzési eredmény a `ImageAnalysisUI` példányban marad elérhető az újraelemzésig; a tartós projektmentéshez később külön verziózott szerializáló és projekt-repository integráció szükséges.

## Következő fejlesztési lépések

1. M05 kimeneti adapterének bekötése az M06 bemeneti szerződéséhez.
2. M06 vizuális elemzőpanel: eredeti kép, maszk, régiókontúrok és régiólista szinkronizált előnézete.
3. Többszintű küszöbölés, lokális/adaptív küszöbölés és színalapú régiócsoportosítás.
4. Kontúrpoligon egyszerűsítés, lyukak és belső kontúrok explicit topológiai kezelése.
5. Nagy képekhez Web Worker feldolgozás és megszakítható folyamat.
6. Regressziós tesztek valódi M05 mintaképekkel, majd Vector Engine adapter.

## Korlátok

Az első verzió globális luminancia-küszöbölést használ. Nem végez szemantikus objektumfelismerést, nem állít elő kész SVG-t, és nem módosítja a forrásképet. A kontúrok pixelhatár-vonalak; összetett, átlósan érintkező alakzatoknál a 8-konnektivitású komponens kontúr-topológiája további finomítást igényel. A jelenlegi verzió nem helyettesíti a későbbi AI-alapú felismerést.
