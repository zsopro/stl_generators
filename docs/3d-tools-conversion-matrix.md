# Konverziós rendszer – formátum- és képességmátrix

**Állapot:** követelmény- és adapterterv; nem jelent teljes formátumtámogatást.  
**Kapcsolódó szakasz:** T01

## 1. Alapelv

A bemutatott mintában több száz formátumpár szerepel. Ezt nem több száz külön konverterként valósítjuk meg. Egy központi konverziós gráf választja ki a megfelelő import-, köztes reprezentációs és export-adaptereket.

## 2. Formátumcsaládok

| Család | Példák | Elsődleges adat |
|---|---|---|
| Háló / háromszögmodell | STL, OBJ, PLY, 3MF | csúcsok, lapok, esetenként szín/anyag |
| Scene / PBR | glTF, GLB, FBX, USD/USDZ | hierarchia, transzformáció, anyag, textúra, animáció |
| CAD / B-rep | STEP, IGES | pontos felületek, testek, topológia |
| Vektor | SVG, DXF, EPS | görbék, vonalak, rétegek, mértékegységek |
| Raszter | PNG, JPG, WEBP, TIFF | pixelek, színprofil, alfa |
| Gyártás | G-code, AMF, 3MF | gyártási utasítások, anyag- és gépmetaadat |

## 3. Köztes reprezentáció és veszteség

- Hálóformátumok között a geometria többnyire átvihető, de a szín, anyag, egység, normál, UV és objektumhierarchia elveszhet.
- glTF/GLB/FBX/USD jelenetformátumok nem redukálhatók automatikusan egyszerű hálóra animáció- és jelenetveszteség nélkül.
- STEP/IGES és STL között a pontos CAD-felület háromszöghálóvá tesszelálódik; ez közelítés, nem veszteségmentes oda-vissza konverzió.
- SVG/DXF és raszter között a vektorizálás becslés; a raszterizálás felbontásfüggő.
- G-code nem általános 3D modellformátum: a modelltől a gyártási utasításig vezető út slicert vagy gyártásspecifikus feldolgozást igényel.

## 4. Adapter státuszok

Minden adapter az alábbi állapotok egyikét kapja:
- `native-read`: böngészőben natív/JS import.
- `library-read`: ellenőrzött könyvtárral import.
- `native-write`: saját export.
- `library-write`: ellenőrzött könyvtárral export.
- `partial`: korlátozott attribútum-/funkciótámogatás.
- `server-required`: böngészőben nem vállalható vagy túl erőforrásigényes.
- `unsupported`: nincs megbízható útvonal.

A menü csak olyan konverziós irányt kínálhat, amelyhez van tényleges, tesztelt útvonal.

## 5. Kötelező adapter-metaadatok

- formátumazonosító és MIME/kiterjesztés;
- olvasási/írási képességek;
- támogatott geometriai és jelenet-attribútumok;
- egység- és tengelykonvenció;
- animáció, textúra, anyag és szín támogatása;
- maximális ajánlott fájlméret és memóriaigény;
- licenc és harmadik fél függőség;
- validációs tesztfájlok és ismert korlátozások.

## 6. T01 elfogadási feltételek

- A formátum felismerése nem kizárólag fájlnéven alapul.
- A nem támogatott konverziót a rendszer megállítja, nem készít hamis vagy üres kimenetet.
- A veszteséges útvonal előre jelzi, mi fog elveszni.
- A kimenet újra beolvasható, szerkezetileg validálható.
- A nagy fájlok kezelése progressz- és megszakításképes.
- Kötegelt feldolgozásnál egy hibás elem nem teszi használhatatlanná a teljes csomagot.


## 7. Első implementált adapterállapot (T01 kezdet)

A `js/conversion/formatRegistry.js` lett a 3D hálóformátumok közös képességjegyzéke. A `js/meshImportAdapters.js` ezt használja, így az importformátumok állapota nem külön, párhuzamos listában él.

| Formátum | Import | Export | Megjegyzés |
|---|---|---|---|
| STL | Elérhető | Elérhető | A szabványos STL nem őriz anyag-/UV-/jelenethierarchiát. |
| 3MF | Elérhető | Elérhető | Szín- és build-adatok támogatottak; `assembly` opcióval az alkatrészek egyetlen, komponensekből álló összeállításként exportálhatók. Textúrák teljes round-tripje korlátozott. |
| OBJ | Elérhető | Tervezett | A forrásfájl attribútumai és MTL-erőforrásai fájlonként eltérhetnek. |
| PLY | Elérhető | Tervezett | Attribútumkiosztás fájlonként változhat. |
| glTF | Elérhető | Adapter rendelkezésre áll | A jelenet- és animációs adatok teljes round-tripje még nem garantált. |
| GLB | Elérhető | Adapter rendelkezésre áll | A GLTFExporter adapter már létezik, általános konverziós munkafolyamatba integrálása későbbi feladat. |
| AMF | Elérhető | Tervezett | `js/amfImporter.js`; az export még nincs aktiválva. |
| STEP | Tervezett | Tervezett | B-rep CAD kernel és tesszellációs szabály szükséges. |
| IGES | Tervezett | Tervezett | B-rep CAD kernel és tesszellációs szabály szükséges. |

Az „adapter rendelkezésre áll” nem egyenlő a teljes konvertáló UI-val vagy veszteségmentes round-trippel. A katalógus és a felület csak a ténylegesen ellenőrzött útvonalakat kínálhatja fel.
