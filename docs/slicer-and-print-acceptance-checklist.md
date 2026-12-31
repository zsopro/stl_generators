# Szeletelő- és nyomtatási elfogadási jegyzőkönyv (3MF, többanyagú export)

**Állapot:** kitöltendő, helyszíni elfogadási dokumentum. Az automatizált teszt a
fájlszerkezetet igazolja, a szeletelő- és nyomtatókompatibilitást **nem**.
A jegyzőkönyv kitöltése nélkül a 3MF export nem nevezhető „slicer-kompatibilisnek”.

> A lézeres gyártás külön dokumentumban szerepel:
> `docs/laser-physical-acceptance-checklist.md`.

## 1. Mit igazol az automatizált teszt (és mit nem)

| Terület | Automatizáltan ellenőrzött | Csak fizikai/szeletelős próbával igazolható |
|---|---|---|
| ZIP/CRC/XML szerkezet, kötelező csomagelemek | igen (`js/threeMFValidator.js`) | – |
| Háromszög-anyagindexek tartománya | igen | a színek vizuális helyessége |
| `paint_color` / `mmu_segmentation` bitfolyam | igen (kódolás, dekódolás, 16 filament korlát) | a szeletelő valóban felismeri-e a festést |
| `Metadata/model_settings.config` objektum-extruder | igen | AMS/filament slot tényleges hozzárendelése |
| Zártság, élirány, elfajult lapok, térfogat | igen | a tényleges nyomtathatóság, tapadás, deformáció |
| Színhatár menti belső felületek (modellbontó) | igen (topológia, térfogategyezés) | illesztés, hézag, rétegtapadás |

## 2. Vizsgált build azonosítása

- Repository / ág: `zsopro/stl_generators` / `feature/multicolor-3mf`
- Commit (HEAD): [kitöltendő]
- Exportáló felület (Studio / Export Manager / MAIS / Modellbontó / M06): [kitöltendő]
- Böngésző és verzió, operációs rendszer, eszköz: [kitöltendő]
- Dátum, kezelő: [kitöltendő]

## 3. Exportált próbafájlok

| # | Forrás (felület, modell) | Szeletelő-cél | Fájl | Megjegyzés |
|---|---|---|---|---|
| 1 | [kitöltendő] | bambu / prusa / generic | [kitöltendő] | |
| 2 | | | | |
| 3 | | | | |

Ajánlott minimális fájlkészlet:

- [ ] Kétszínű, egyetlen összefüggő test (festés az alap-extrudertől eltérő háromszögekkel).
- [ ] Több különálló alkatrész egy fájlban (Modellbontó „Színhelyes 3MF assembly”).
- [ ] Színes raszterkép-relief / M06 régió-export (több mint 4 szín).
- [ ] 16-nál több anyagot tartalmazó modell (a színösszevonási figyelmeztetés ellenőrzése).
- [ ] Valódi, több részes Production Extension 3MF importja (ismert korlát: az alapszín hibás lehet).

Beágyazott 3MF textúra export nincs ezen az ágon, ezért textúrapróba nem része a jegyzőkönyvnek.

## 4. Bambu Studio / OrcaSlicer import

- [ ] A fájl hibaüzenet nélkül megnyílik.
- [ ] Az objektumok száma és elrendezése megegyezik az exporttal.
- [ ] Az objektumonkénti alap-extruder a vártat mutatja (`model_settings.config`).
- [ ] A festett háromszögek a vártnak megfelelő filamenthez tartoznak (festés nézet).
- [ ] A színhatárok a modellen a vártnak megfelelő helyen futnak (nincs eltolódás).
- [ ] Osztott (részlegesen festett) háromszög esetén az eltérés elfogadható mértékű.
- [ ] A filamentek száma nem lépi túl a gép/AMS kapacitását; a 16 feletti összevonás jelzett.
- [ ] Összeillesztett (komponenses) exportnál az alkatrészek festése érvényesül.
- [ ] Szeletelés lefut; a preview rétegei és a filamentváltások ésszerűek.
- [ ] Becsült anyagfelhasználás és idő reális.

Megfigyelt hibák, üzenetek: [kitöltendő]

## 5. PrusaSlicer import

- [ ] A fájl hibaüzenet nélkül megnyílik.
- [ ] Az `mmu_segmentation` festés megjelenik a multi-material festés nézetben.
- [ ] Az alap (festetlen) felület az 1. filamentre kerül.
- [ ] A szeletelés lefut, a filamentváltások a vártak szerint jelennek meg.

Megfigyelt hibák, üzenetek: [kitöltendő]

## 6. Visszaimportálási (round-trip) próba

- [ ] A szeletelőből mentett/exportált 3MF visszaolvasható a Modell importálása felületen.
- [ ] Az import `recovery` jelentése veszteségmentes vagy a veszteség tételesen indokolt.
- [ ] A filament-anyagok és a háromszög-hozzárendelések megmaradtak.
- [ ] A dupla anyagszám (ismert korlát) nem okoz hibás filament-hozzárendelést.

## 7. Valós nyomtatás

- Nyomtató, firmware, AMS/többanyagú egység: [kitöltendő]
- Filamentek (típus, szín, slot): [kitöltendő]
- Rétegmagasság, fúvóka, hőmérsékletek: [kitöltendő]

- [ ] A nyomtatás befejeződött, megszakadás nélkül.
- [ ] A színhatárok a nyomaton a modellnek megfelelően jelennek meg.
- [ ] A betét/átmenő színfelület mélysége elegendő (nem üt át, nem válik le).
- [ ] A falvastagság és a legkisebb részletek a vártnak megfelelően jelennek meg.
- [ ] Többalkatrészes modellnél az illesztés a kalibrált tűréssel összeszerelhető.
- [ ] A felületi minőség (varratok, színátfolyás, purge-maradvány) elfogadható.

Mért értékek, eltérések: [kitöltendő]

## 8. Mobil és tablet ellenőrzés

- Eszköz, operációs rendszer, böngésző: [kitöltendő]

- [ ] Az export felületek (szeletelő-cél választó, vastagság/méretarány mezők) használhatók.
- [ ] A letöltés elindul és a fájl megnyitható.
- [ ] A nagy modellek exportja nem fagyasztja le a lapot; a megszakítás működik.
- [ ] A viewport LOD-váltás nem villog (hiszterézis ellenőrzése), a hőterhelés elfogadható.

## 9. Eredmény

- Elfogadva / feltételesen elfogadva / elutasítva: [kitöltendő]
- Feltételek, hátralévő feladatok: [kitöltendő]
- Jegyzőkönyvet felvette: [kitöltendő]
- Dátum: [kitöltendő]

A kitöltött jegyzőkönyvet a `docs/` könyvtárban kell megőrizni, és a
C–G/T14 állapotdokumentumban (`docs/C-G-T14-implementation-status-2026-12-31.md`) hivatkozni kell rá.
