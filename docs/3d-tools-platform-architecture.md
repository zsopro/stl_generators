# 3D eszközplatform – célarchitektúra

**Állapot:** T00 alapozás elindítva  
**Célág:** `feature/multicolor-3mf`  
**Alapelv:** önállóan használható, közös technikai szerződésekre épülő modulok; később ugyanazok a modulok egy nagy szerkesztő munkafolyamatában is összeállíthatók.

## 1. Termékdöntések

- A meglévő kulcstartó-, dombormű-, litofán-, portrédombormű- és parametrikus szerkesztőket továbbfejlesztjük, nem írjuk újra.
- A konvertálás, a 3D diagnosztika, a generátorok, a képfeldolgozás és a 3D optimalizálás külön kategóriákban jelennek meg.
- Az origami/papercraft csak tervezett menüpont; ebben a programban nem készül működő generátor.
- A Textúrák kategória felel a textúra-atlasz, UV, anyag, színezés és baked-lighting munkafolyamatokért.
- A 3D optimalizálás kategória a háló-/jelenet-optimalizálást, LOD-ot, impostort és teljesítménydiagnosztikát fogja össze.
- A Nyomtatás kategória Kalibrációs tesztek csoportja a nyomtatóhoz készülő E-step, flow, hőmérséklet, retrakció, PA, XY és Z-offset tesztek helye.
- Mobil és tablet elsőrendű támogatási cél. A nehéz számítások nem blokkolhatják a felületet.

## 2. Közös modulhatárok

| Közös szolgáltatás | Felelősség |
|---|---|
| Asset I/O | Fájlméret-, típus- és tartalomellenőrzés; import/export |
| Geometry Core | Koordináták, hálótopológia, transzformációk, mértékegységek |
| Material & Texture Core | Anyagok, UV-k, textúrák, atlaszok, mipmap-peremek |
| Conversion Registry | Formátum-adapterek, képességek és veszteségjelzések |
| Generator Registry | Paraméterezett generátorok egységes leírása |
| Job/Worker Manager | Megszakítható háttérfeladatok, progressz, hibák |
| Preview/Viewport | Közös 2D/3D előnézet és kameraállapot |
| Export & Validation | Kimenetgenerálás, validálás, figyelmeztetések |
| Project State | Menthető paraméterek, forráskapcsolat és műveleti előzmény |

A közös szolgáltatásokat egyszer kell megírni. A modulok ezeket adaptereken keresztül használják; a generátorok saját algoritmusai a saját moduljukban maradnak.

## 3. Modul-szerződés

Minden új eszköz rendelkezzen:
- stabil, egyedi `id` azonosítóval és verziózott konfigurációval;
- bemeneti/kimeneti képességlistával;
- paramétersémával és alapértelmezett értékekkel;
- előfeltétel- és kompatibilitás-ellenőrzéssel;
- progressz-, megszakítás- és hibakezeléssel;
- előnézeti és export-adapterrel;
- egység-, integrációs és böngészős tesztekkel;
- magyar és angol feliratokkal;
- mobil/tablet elrendezési és teljesítményteszttel.

## 4. Technológiai irány

- Elsődleges: JavaScript/TypeScript és böngészőben futó algoritmusok.
- 3D: a már használt Three.js és a meglévő geometriai/export könyvtárak újrahasznosítása.
- Háttérmunka: Web Workers; ahol támogatott és indokolt, WebGL2/WebGPU.
- Helyi projektállapot: IndexedDB, fájlkezelésnél böngésző-kompatibilis API és letöltési fallback.
- AI nem előfeltétel. Parametrikus geometria, konvertálás, validálás és optimalizálás algoritmikus.
- Új nyelv vagy WASM csak mérhető teljesítmény-/kompatibilitási indokkal kerülhet be; Java bevezetése nem cél.

## 5. Minőségi kapuk

1. A forrásfájl sértetlen marad; a feldolgozás új kimenetet készít.
2. Ismeretlen vagy nem támogatott formátum nem jelenhet meg sikeres konverzióként.
3. Veszteséges átalakítás előtt a felhasználó kapjon érthető figyelmeztetést.
4. Nagy fájloknál méretkorlát, progressz, megszakítás és memóriaőrző feldolgozás szükséges.
5. A 3D kimenet validálása export előtt és után történjen.
6. A mobil UI nem rejthet el kritikus vezérlőket; érintéses használat kötelező.
7. A meglévő funkciók regressziós tesztjeinek zöldnek kell maradniuk.

## 6. Kapcsolódás a későbbi nagy szerkesztőhöz

A nagy szerkesztő nem külön implementáció lesz. Ugyanazokat a modulokat hívja meg közös projektállapottal és közös viewporttal. Egy munkafolyamat például: kép import → kontúr/maszk → domborítás → furat/parametrikus elem → anyag/szín → diagnosztika → optimalizálás → export.
