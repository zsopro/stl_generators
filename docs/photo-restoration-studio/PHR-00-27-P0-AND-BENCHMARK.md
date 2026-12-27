# PHR-00–27 – P0 blokkolók és összehasonlító prototípus benchmark

Dátum: 2026-12-27  
Branch: `feature/multicolor-3mf`

## Megvalósított módosítások

1. **Minőségkapu szétválasztása** – a `quality-gate.js` külön jelenti a `preservationPassed`, `repairQualityMeasured`, `repairImproved` és `acceptedForExport` állapotokat. A javulás csak sérülésmaszk + pixelpontos referencia mellett állítható mérhetőnek. A védett pixelek és alfa csatorna invariánsai ellenőrzöttek.
2. **Műveletenkénti metrikák** – az A/B/C planner külön számolja a javítás, részletjavítás, tónus és színezés által megváltoztatott pixeleket. A metrikák nem adhatók össze egyszerűen, mert a műveletek hatása átfedhet.
3. **Tónusnormalizálás opt-in** – hiányzó vagy hamis `toneEnhance` mellett nincs globális tónusmódosítás.
4. **Kanonikus automatikus pipeline** – a UI automatikus futása a klasszikus pipeline-ra irányul. A sérülésdetektor csak jelöltmaszkot ad; destruktív rekonstrukció kizárólag explicit `approvedRepairMask` mellett fut. A/B/C különböző beavatkozási profilokat kap.
5. **A/B/C összehasonlíthatóság** – konzervatív, bilateral zajszűréses, illetve erősebb bilateral + élesítési profilok. A profilok nem állítják, hogy különböző szemantikai rekonstrukciós modellek.

## Benchmark prototípus

Fájl: `photo-restoration-studio/benchmark/comparativeBenchmark.js`

Hat determinisztikus klasszikus jelöltet hasonlít össze:
- változatlan baseline,
- median 1 px,
- enyhe bilateral,
- erős bilateral,
- tónusnormalizálás,
- bilateral + élkiemelés.

Metrikák: sérült régió MAE javulás, ép régió MAE mellékhatás, futási idő, vászon- és alfa-megőrzés. A tesztfixture ismert clean/damaged párból és pontos szintetikus damage maskból áll.

## Korlátok és kapuk

- Ez **prototípus**, nem valós fotókon validált benchmark.
- A mesterséges ground truth nem helyettesíti a Golden Corpus valós portré-, papír-, film-, fading- és szkennelési eseteit.
- A böngészős futási időt több iterációval, bemelegítéssel, mediánnal és eszközprofilokkal kell majd mérni.
- A javítási minőség nem minősül igazoltnak automatikus heurisztikus damage mask alapján.
- Nincs algoritmus-alapértelmezés automatikus átállítása e prototípus rangsora alapján.

## Tesztfuttatás

`npm run test:photo-restoration` és az új `npm run test:photo-restoration-benchmark` parancs a CI-ben futtatható. A jelen munkamenetben a GitHub fájlmódosítások és visszaolvasás ellenőrizhetők; helyi Node/CI futtatás eredménye nélkül a tesztek sikeresnek nem jelölhetők.
