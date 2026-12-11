# Parametrikus 3D Studio – műszaki terv

Állapot: **0. SZAKASZ ALAPOZÁSA ELKÉSZÜLT; 1. SZAKASZ MAGJA IMPLEMENTÁLVA, CI-ELLENŐRZÉSRE VÁR**  
Dátum: 2026-12-11  
Célág: `feature/multicolor-3mf`

## Cél és határok

A Parametrikus 3D Studio önálló, generikus vizuális szerkesztőeszköz. Nem írja át a Litofán, Dombormű vagy Kulcstartó meglévő generátormotorját. A meglévő Generic Asset szerződés, ThreeViewport és Export Manager szolgáltatásokhoz adaptereken keresztül kapcsolódik.

A szerkesztő elsődleges dokumentuma nem egy kész háromszögháló, hanem egy verziózott **parametrikus jelenetleírás**. Ez tárolja az objektumok típusát, méreteit és transzformációit; a háromszögháló ebből újraépíthető. Így a méret később is szerkeszthető marad, és nem veszítjük el a paramétereket egy mesh export/import során.

## MVP

1. Verziózott jelenetdokumentum és validáció.
2. Alap primitívek: téglatest, henger, gömb, kúp.
3. Paraméterek: méretek mm-ben, szegmensszámok, objektumnév.
4. Objektumtranszformáció: pozíció, Euler-forgatás, skála.
5. Objektumlista, kijelölés, láthatóság és zárolás.
6. 3D viewport adapter, majd Inspector-alapú paraméterszerkesztés.
7. Közös Export Managerhez kapcsolás Generic Asset adapterrel.

## Architektúra

- `sceneDocument.js`: tiszta, Three.js-független dokumentumséma és műveletek.
- `primitiveGeometry.js`: determinisztikus primitív-hálóépítés mm koordinátákban.
- UI és viewport integráció külön réteg; a jelenetdokumentum nem tartalmaz DOM- vagy Three.js objektumokat.
- A paraméteres dokumentum marad a szerkesztés forrása; a Generic Asset csak export-/megjelenítési adapterkimenet.
- A hálóépítés minden kimenetét véges koordinátákra, érvényes indexekre és háromszögszámra ellenőrizzük.

## Koordinátarendszer és transzformáció

- Egység: milliméter.
- Jobbsodrású 3D koordinátarendszer, Z a függőleges tengely.
- A primitívek lokális origója a geometriai középpont.
- Transzformáció sorrendje a későbbi Three.js adapterben: lokális geometria → skála → forgatás → pozíció.
- A forgatási paraméterek fokban tárolódnak, a renderelő adapter radiánra konvertál.

## Tudatosan későbbre hagyott funkciók

- Boolean egyesítés/kivonás, üregesítés, metszés.
- Fillet/lekerekítés és chamfer/letörés.
- Tetszőleges háló szerkesztése és CAD B-rep műveletek.
- Parametrikus kényszerrendszer és vázlat-alapú CAD.
- Mentés/szinkronizálás a meglévő projektrepozitóriumba csak a külön dokumentumséma és migráció megtervezése után.

Ezekhez igazolt geometriai kernel kell; nem készítünk látszatműveletet, amely nem-manifold vagy hibás hálót eredményezhet.

## Fejlesztési szakaszok

- [ELKÉSZÜLT] 0. szakasz – architektúra, adatmodell és felelősségi határok.
- [IMPLEMENTÁLVA, AUTOMATIZÁLT TESZT A CI-BEN FUT] 1. szakasz – jelenetdokumentum és primitív geometriák: téglatest, henger, gömb, kúp; egységtesztek.
- [TERVEZETT] 2. szakasz – önálló Studio UI, objektumlista és paraméter-Inspector.
- [TERVEZETT] 3. szakasz – kijelölés és transzformációs eszközök.
- [TERVEZETT] 4. szakasz – ThreeViewport és Export Manager adapterek.
- [TERVEZETT] 5. szakasz – első paraméteres termék-generátor (rugalmas tartó / konzol).
- [KÉSŐBB] 6. szakasz – geometriai kernel kiválasztása és boolean/fillet/chamfer megvalósíthatósági vizsgálata.

## Megvalósított alapmodulok

- `js/parametric3d/sceneDocument.js`: v1 jelenetdokumentum, mm egység, egyedi objektumazonosítók, primitívparaméterek és transzformációk validálása; objektum hozzáadás/frissítés/törlés és klónozás.
- `js/parametric3d/primitiveGeometry.js`: Three.js-független, indexelt háromszöghálók a négy MVP primitívhez.
- `tests/parametric-3d-studio.test.js`: dokumentumműveletek, hibás paraméterek és geometriai kimenetek regressziótesztje.
- `npm run test:parametric`; a fő `npm test` folyamat is meghívja.

A viewport/UI integráció még nem készült el; az eddigi eredmény nem tekinthető kész, használható Studio-felületnek.

## Minőségi kapuk

- A dokumentum és a primitív-építő Three.js és DOM nélkül tesztelhető.
- Minden geometriai paraméter tartományellenőrzött.
- A generált háló indexelt, véges koordinátájú, háromszögindex-száma 3-mal osztható.
- A régi Litofán/Dombormű/Kulcstartó folyamatok regressziómentesek maradnak.
- Minden új funkció külön jelzi: tervezett, implementált, automatizáltan tesztelt vagy böngészőben ellenőrzött.


## Önálló modul-dokumentáció

A Parametrikus 3D Studio három saját dokumentuma a repository gyökerében található `parametric-3d-studio/` mappában:

- `parametric-3d-studio/projekt_leirat.md` – megvalósult állapot és architekturális döntések.
- `parametric-3d-studio/jovo_tervezet.md` – termékirány, fejlesztési szakaszok és MVP-elfogadási kritériumok.
- `parametric-3d-studio/fajlterkep.md` – a modul tényleges és tervezett fájljai, felelősségi határai.

A dokumentáció külön mappában van, de a jelenlegi JavaScript-források továbbra is a közös `js/parametric3d/` könyvtárban maradnak. Ezek áthelyezése csak az importútvonalak és a build/deploy működésének együttes áttervezése után indokolt.

## 2–3. szakasz implementációs állapota

- [IMPLEMENTÁLVA, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] Önálló `parametric-3d-studio.html` és főoldali dashboard belépési pont.
- [IMPLEMENTÁLVA, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] Hárompaneles katalógus/hierarchia – 3D viewport – Inspector elrendezés, mobil panelváltással.
- [IMPLEMENTÁLVA, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] Viewport/hierarchia kijelölés, Move/Rotate/Scale gizmo, numerikus transzformáció, rácsillesztés és kamera nézetek.
- [IMPLEMENTÁLVA, AUTOMATIZÁLT TESZT HOZZÁADVA] Jelenetvezérlő 20 lépéses undo/redo-val és transzformációs tranzakcióval.
- [IMPLEMENTÁLVA, AUTOMATIZÁLT TESZT HOZZÁADVA] Parametrikus jelenet → Generic Asset adapter.

A közös Export Manager UI, tartós projektmentés/betöltés és a böngészős elfogadási teszt továbbra is hátravan. A 2–3. szakasz kódja nem tekinthető böngészőben igazolt, teljes kész állapotnak, amíg WebGL-es desktop és mobil teszt nem futott le.
