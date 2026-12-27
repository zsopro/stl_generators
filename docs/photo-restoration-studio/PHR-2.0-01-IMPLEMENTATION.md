# PHR 2.0-01 – Közös képadatmodell, színkezelés és forrásvédelem

Dátum: 2026-12-27  
Állapot: RÉSZLEGES – első implementáció és célzott tesztek; ICC/EXIF bináris round-trip, 16 bites és lebegőpontos böngészős import, valamint nagy képes memória/worker vizsgálat még nyitott.

## Implementált
- Közös ImageDocument és ImageFrame szerződés, több képkocka azonos vászonmérettel.
- RGB/sRGB, lineáris sRGB, CMYK, Lab D50 és YCbCr színtér-azonosítók; uint8, uint16 és float32 pixelpuffer-validáció.
- Képrégió, maszk, réteg és affin transzformáció adatmodellek.
- EXIF orientáció és metaadat-normalizálás.
- RGB↔Lab D50, RGB↔YCbCr és RGB↔CMYK matematikai konverziós primitívek; nincs automatikus, veszteséges konverzió.
- SHA-256 forrásazonosítást megkövetelő ImageVersionGraph; csak QA által elfogadott és kompatibilis jelölt commitolható, visszaállítás korábbi verzióra.
- A forrás és a frame beolvasása védett másolatot ad; az eredeti képadat nem módosítható a dokumentum API-n keresztül.

## Ismert korlátok / következő részfeladatok
- ICC profil tényleges beolvasása, színkezelő motorral történő konverzió és rendering intent még nincs bekötve; a profil bájtjai csak tárolható metaadatként.
- EXIF/XMP/IPTC mezők dekódolása és export round-trip még nincs implementálva.
- A koordináta-transzformációk tárolása kész, de képresampling és frame-hez kötött transzformációs gráf még hiányzik.
- A verziógráf memóriabeli; IndexedDB tartós snapshot/undo/redo és crash recovery külön integráció.
- A forrás hash-t a hívó adja át; fájl/Blob SHA-256 segédfüggvény és importpipeline-integráció következő feladat.
- Tile/multiresolution rendszer integrációja és worker/mobil memória-benchmark nyitott.

## Teszt
- `tests/photo-restoration-image-document.test.js`: képadat-szerződés, védett másolat, metaadat, geometria, színtér-konverzió és QA-gated verziógráf.
- A célzott tesztet futtatni kell a CI-ben; a dokumentum önmagában nem jelent teljes szakaszlezárást.
