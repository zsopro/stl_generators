# ADR-0001 – Külön geometriai és színalapú munkamód, közös bontómotor

- **Állapot:** Elfogadva
- **Dátum:** 2026-12-26
- **Modul:** `MOD-STLG-MODEL-SPLITTING`

## Kontextus

A felhasználó két különböző elsődleges céllal indít modell-előkészítést: a modell formája/szerkezete alapján szeretne bontani, vagy a színek/anyagok alapján szeretne nyomtatható részeket létrehozni (AMS / No AMS). A két folyamat jelentős eszköz- és adatmodell-átfedést mutat.

## Döntés

1. Két külön felhasználói belépési pont és munkamód készül:
   - Geometriai modellbontás.
   - Színalapú modellbontás (AMS / No AMS).
2. Nem kérünk külön, előzetes bontástípus-beállítást; a felhasználó a céljának megfelelő munkamódot nyitja meg.
3. A két munkamód ugyanazt a Model Splitting Core-t, közös dokumentum-/alkatrészmodellt, historyt, viewer-integrációt, kijelölő- és vágóeszközöket, illesztőmotort, kalibrációt, validációt és exportot használja.
4. A geometriai és színalapú elemzés külön szolgáltatás/adapter, és a két eredmény közösen is felhasználható.
5. Az intelligens ecset, régiónövesztés, manuális kijelölés, vágás, alkatrészkezelés, kötés, Exploded View és ellenőrzés mindkét módban elérhető.
6. A kombinált bontás a két mód közötti átjárható munkafolyamat, nem harmadik önálló beállítási képernyő.
7. AI csak opcionális szemantikai segítség; a geometriai műveletek és validáció determinisztikusak.

## Következmények

- A felhasználó számára világos a belépési pont és a feladat.
- A közös eszközök csak egyszer implementálandók és tesztelendők.
- A két mód külön automatikus javaslat-generálást és releváns súlyozást használhat.
- A projektállapotnak tárolnia kell az aktív munkamódot, de az nem korlátozhatja a közös eszközök használatát.
- A módváltásnak meg kell őriznie a betöltött modellt, kijelöléseket, bontási tervet és Undo/Redo előzményeket.

## Elutasított alternatívák

- Egyetlen összevont felület külön bontástípus-beállítással: kevésbé egyértelmű belépési pont.
- Két teljesen külön implementáció: duplikálná a geometriai, vágási, illesztési és gyártási szolgáltatásokat.

## Elfogadási feltételek

- Két külön menübejegyzés/indítófelület.
- Közös Core és közös eszköz API-k, duplikált viewer és export nélkül.
- Módváltáskor nincs adat- vagy historyvesztés.
- A színalapú mód képes geometriai eszközt használni, a geometriai mód pedig színrégiót is felvenni a tervbe.
- Kombinált javaslatok reprodukálhatók és a felhasználó által javíthatók.
