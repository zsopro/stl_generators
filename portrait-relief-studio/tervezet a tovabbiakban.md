# Portré Relief Studio – fejlesztési terv

**Dátum:** 2026-12-15  
**Ág:** `feature/multicolor-3mf`  
**Aktuális állapot:** M1 implementáció stabilizálva; M2 funkciók implementálva; tesztfuttatás és böngészős elfogadás ellenőrzésre vár

## Fejlesztési szabály

Minden mérföldkő külön implementációs és tesztelési egység. A következő szakasz csak az előző automatizált ellenőrzései után indulhat. A felhasználói elfogadási tesztet nem helyettesítjük unit teszttel. AI-integráció a jelenlegi roadmapen nem része a fejlesztésnek.

## M0 – Projektleválasztás és navigáció (elkészült)

- [x] Külön `feature/multicolor-3mf` ág létrehozása a meglévő fejlesztési ágból.
- [x] Saját projektmappa.
- [x] Három alap projektjegyzet.
- [x] Új almenü a Generátorok kategóriában, saját leírással és oldallal.
- [x] Közös platformfejléc használata.
- [ ] Böngészős navigációs smoke teszt.

## M1 – Képbetöltés és tónusalapú mélységtérkép (első prototípus)

- [x] Helyi képbetöltés.
- [x] Forráskép és mélységtérkép külön előnézete.
- [x] Luminancia-alapú, determinisztikus JS feldolgozás.
- [x] Fényerő, kontraszt, mélység és invertálás.
- [x] PNG mélységtérkép export.
- [ ] Tesztképek: portré, ellenfényes portré, homogén háttér, színes fotó.
- [ ] Nagy képek teljesítmény- és memóriahatár tesztje.
- [ ] Worker-alapú feldolgozás bekötése.
- [ ] Kép EXIF-orientáció és hibás fájl tesztek.

**Elfogadás:** a bemeneti kép változatlan; azonos bemeneti kép és paraméterek azonos mélységtérképet adnak; az összes pixelérték véges és 0–255 tartományban marad.

## M2 – Kép-előkészítés és maszkolás

- Vágás, forgatás, tükrözés és képarány.
- Hisztogram és tónusgörbe.
- Lokális kontraszt és zajcsökkentés.
- Arc körüli kézi ROI és háttérmaszk.
- Előkészített raszter átadása a mélységmotornak.
- Undo/Redo és projektállapot mentése.

## M3 – Mélységmotor fejlesztése

- Alap luminancia-leképezések összehasonlítása.
- Nemlineáris görbék és lokális tónuskorrekció.
- Kézi mélységfestés és maszkalapú korrekció.
- Edge-aware simítás, részletmegőrzés.
- Mélységtérkép minőségi metrikák és determinisztikus fixture tesztek.
- Kifejezett UI-jelzés: egyetlen fotóból a JS mélységbecslés nem állít elő valódi, rejtett térbeli információt.

## M4 – Réteges portrékompozíció

- Háttér, fő portré, haj/arc/ruha régiók kézi vagy képalapú rétegei.
- Rétegenkénti Z-offset és reliefmagasság.
- Rétegek közötti átmenetek, átfedések és varratok kezelése.
- Maszkok topológiai ellenőrzése.
- Rétegkompozíció mentés/visszaállítás.

## M5 – Dombormű-geometria

- XY mm koordináták és explicit Z-magasságok.
- Alaplap és relieffelület összezárása.
- Lyukak, peremek, normálok és manifold topológia.
- Mesh builder tiszta, DOM-független core modulban.
- Unit, geometriai invariáns és regressziós tesztek.

## M6 – Parametrikus keretgenerátor

- Téglalap, lekerekített, ovális és egyedi kontúr.
- Külső méret, belső nyílás, peremszélesség, vastagság.
- Díszítőprofilok külön, kikapcsolható rétegként.
- Keret és relief csatlakozás, hézag és átfedés ellenőrzése.
- Önálló keretgeometria tesztek.

## M7 – 3D nézet és szerkesztőintegráció

- Meglévő Three.js viewport adapteres használata.
- Kamera, orbit, zoom, pan és mobil gesztusok.
- Rétegek és keret megjelenítése.
- Paraméterváltozás utáni biztonságos újragenerálás.
- Undo/Redo és állapot-helyreállítás.

## M8 – Minőségértékelés és export

- Quality Assessment Engine adapter.
- Nem véges koordináták, degenerált háromszögek, nyitott élek, nemmanifold élek, normálirány és komponensek ellenőrzése.
- STL/3MF export adapter.
- Exportált állomány visszaolvasása és validálása.
- Sikertelen ellenőrzés esetén nincs „nyomtatható/kész” státusz.

## M9 – Optimalizálás és kiadás

- Nagy felbontású képek és hálók memóriaoptimalizálása.
- Worker/async pipeline, megszakítás és progress.
- Mobil és desktop UI regresszió.
- Böngészős elfogadási tesztek és valós slicer-próba.
- Dokumentáció és verziózott kiadási jegyzőkönyv.

## M10 – Opcionális AI adapter (külön jóváhagyás után)

- Csak stabil, verziózott adapter-kontraktus.
- AI által adott maszk/mélység/layer javaslat validálása.
- Felhasználói jóváhagyás az AI-eredmény alkalmazása előtt.
- AI nélkül minden alapművelet továbbra is működik.
- Nincs kötelező AI-fiók, API-kulcs vagy hálózati hívás.

## Kiadási kapuk

- A core motorok determinisztikusak és DOM-függetlenek.
- A geometria mm-alapú, zárt és validált.
- A mentett projekt verziózott és visszaállítható.
- Az export round-trip tesztelt.
- A mobil/desktop böngészős teszt lezárt.
- A nyomtathatóságot csak validáció és slicer-próba után állítjuk.
