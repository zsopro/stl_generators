# PHR-CLASSICAL-REBUILD – fejlesztési napló

## 2026-12-27 – első integrációs hibajavítás

### Ellenőrzött kiinduló állapot
- Ág: `feature/multicolor-3mf`
- A korábbi CI-futás: `52101137335`
- A futás eredménye: **failure** a `Syntax-check restoration modules` lépésben; a regressziós lépés emiatt nem futott le.
- A hiba pontos fájl-/sorszámát a GitHub connector log-hozzáférésének korlátozása miatt nem sikerült visszanyerni. Nem állítjuk, hogy a teljes szintaktikai hibát azonosítottuk.

### Javítás
- A planner eddig `sharpenEdgeAware(..., radius=5)` paramétert adott át, miközben az operátor szerződése csak 1 vagy 2 sugarat engedélyez. Ez a részletes A/B/C útvonal futásidejű RangeError hibáját okozhatta.
- A hívást 2-es sugárra javítottuk.
- Új regressziós teszt hívja meg mindhárom A/B/C variánst `detail:true` beállítással, és ellenőrzi a kimeneti képméretet, valamint az alpha-csatorna változatlanságát.

### Commitok
- `b0d616a49d4cee8f13a8eda033dc7e6ba44cad16` – sharpening radius javítása.
- `ac7d7b6b2b6259e72429b938f5e387046d81ffcb` – A/B/C részletes útvonal regressziós tesztje.

### Validáció
- A módosítások GitHubra kerültek.
- A legújabb tesztfuttatás a friss commit után elindult; az eredmény a dokumentálás pillanatában még nem igazolt.
- Szintetikus tesztkód bővült, de valódi, sérült fényképen végzett vizuális összehasonlítás még nem történt.
- A CI korábbi szintaxisellenőrzési hibájának pontos oka továbbra is nyitott.

### Következő feladatok
1. A CI pontos szintaktikai hibájának lokalizálása és javítása.
2. Irányérzékeny karc-/repedésdetektor és a sérülésosztályonkénti javítás.
3. Impulzuszaj, szemcsézettség és foltok eltérő kezelése.
4. Golden corpus sértetlen/sérült párokkal, régióalapú minőségi mérőszámokkal.
5. Valós fényképes A/B/C összehasonlítás; a hamis pozitív javítások és részletvesztés mérése.
6. Teljes PHR CI és böngészős ellenőrzés.

## Korlátok
A jelenlegi heurisztikus detektorok jelölteket adnak, nem garantált sérülésfelismerést. A lokális interpoláció nem képes hitelesen visszaállítani nagy hiányzó részeket vagy szemantikai tartalmat. A minőségi kapu és a geometriai/alpha-megőrzés nem bizonyítja önmagában a restaurálás vizuális sikerét.


## 2026-12-27 – hamis pozitív sérülésjelölés elleni védelem

- A planner korábban visszaesett a nyers karcmaszkra, ha a komponensszűrés egyetlen jelöltet sem fogadott el. Ez megkerülhette a komponensszűrő területkorlátait, és hamis pozitív javítási jelölteket engedhetett tovább.
- Ezt megszüntettük: a javítási maszk kizárólag a komponensszűrés eredményét használja.
- A maszképítő külön exportálható lett célzott regressziós teszteléshez.
- Új teszt ellenőrzi, hogy a komponensszűrő által elutasított nagy összefüggő karcjelölt nem jut tovább javításra.
- Commitok: `9d08e1d`, `91630d1`, `c6dd23a`.
- A módosítások után a GitHub Actions több workflow-t sorba állított; a PHR-specifikus futás eredménye ebben az ellenőrzési körben még nem igazolt. A teszt sikerét ezért nem állítjuk.

### Következő fókusz
A karc-/repedésdetektor irányérzékeny kalibrálása, majd külön impulzuszaj- és foltkezelés. A jelenlegi tesztek szintetikusak; valós fotós golden corpus nélkül nem igazolható a restaurálás vizuális minősége.
