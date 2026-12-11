# M06 – Image Analysis

Állapot: első, önálló elemzőmotor (M06.1) implementálva; UI-integráció és valós képeken végzett elfogadási teszt még hátravan.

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

## Következő fejlesztési lépések

1. M05 kimeneti adapterének bekötése az M06 bemeneti szerződéséhez.
2. M06 vizuális elemzőpanel: eredeti kép, maszk, régiókontúrok és régiólista szinkronizált előnézete.
3. Többszintű küszöbölés, lokális/adaptív küszöbölés és színalapú régiócsoportosítás.
4. Kontúrpoligon egyszerűsítés, lyukak és belső kontúrok explicit topológiai kezelése.
5. Nagy képekhez Web Worker feldolgozás és megszakítható folyamat.
6. Regressziós tesztek valódi M05 mintaképekkel, majd Vector Engine adapter.

## Korlátok

Az első verzió globális luminancia-küszöbölést használ. Nem végez szemantikus objektumfelismerést, nem állít elő kész SVG-t, és nem módosítja a forrásképet. A kontúrok pixelhatár-vonalak; összetett, átlósan érintkező alakzatoknál a 8-konnektivitású komponens kontúr-topológiája további finomítást igényel. A jelenlegi verzió nem helyettesíti a későbbi AI-alapú felismerést.
