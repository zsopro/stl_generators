# M08–M14 böngészős és gyártási átadás előtti tesztösszefoglaló

Állapot: 2026-12-27  
Célág: `feature/multicolor-3mf`  
Alapul vett futás: M14 browser and manufacturing acceptance, run `52013062924`.

## 1. Legutóbbi automatizált eredmény

- 39 teszt sikeres.
- 8 teszt sikertelen.
- A futás nem tekinthető elfogadottnak.
- A korábbi M06, M07, M09 pipeline, lézeres ellenőrzés és 3D generátor regresszió külön futásai sikeresek voltak.

### A nyolc hibacsoport

1. C optimizer – LOD szint kiválasztása után az STL exportálás nem válik engedélyezetté.
2. D UV inspector – UV2 lightmap létrehozása után az export gomb tiltva marad.
3. D UV inspector – irányított lightmap bake után az export nem engedélyezett.
4. D UV inspector – AO bake után az export nem engedélyezett.
5. M14 import workspace – a diagnosztika futtatása után a státusz továbbra is „Még nem futott”.
6. Kép/logó/szöveg relief – a közös relief builder egy nem-manifold élt jelez.
7. Kép- és szöveg-relief builder – a tesztben használt képadat dekódolása InvalidStateError hibával megszakad.
8. Studio inspector – az emboss kétoldalas paramétere rejtve marad, miközben a teszt láthatóságot vár.

A pontos futási log és Playwright trace az Actions futás artefaktumában található:
https://github.com/zsopro/stl_generators/actions/runs/52013062924

## 2. Fejlesztői regressziós ellenőrzés

A projekt gyökerében:

```bash
npm ci
npm test
npm run validate:exports
npx playwright test tests/browser/m11-m14-acceptance.spec.js
```

A böngészős tesztet Chromium alatt kell futtatni. A teljes tesztkészlet csak akkor fogadható el, ha minden parancs exit code 0 eredménnyel zárul, és nincs kezeletlen böngészőoldali hiba.

## 3. M08 – Portrait Relief Studio

- [ ] 360–390 px széles mobilnézet: nincs vízszintes túlcsordulás, a vezérlők elérhetők.
- [ ] Tablet és desktop nézet: előnézet, paraméterezés és export panel használható.
- [ ] Képbetöltés, feldolgozás, keretméret, 3D generálás és QAE ellenőrzés.
- [ ] STL és 3MF export; a 3MF ZIP-tartalmának és mesh-adatainak ellenőrzése.
- [ ] Hibás/üres/átlátszó képadat és szélső paraméterek kezelése.
- [ ] Külső szeletelőben megnyitás: méret, zártság, orientáció, falvastagság, rétegek és becsült anyagfelhasználás.
- [ ] Próbaszeletelés, majd reprezentatív fizikai nyomtatás és méretellenőrzés.

## 4. M11–M13 – parametrikus CAD

### M11 – forrásprofil és 3D kapcsolat
- [ ] Profil szerkesztése után a kapcsolt 3D mesh regenerálódik.
- [ ] A profilazonosító és a forráskapcsolat megmarad mentés/betöltés után.
- [ ] Undo/Redo visszaállítja a profil- és mesh-állapotot.
- [ ] Hibás profil esetén a regenerálás blokkolt, a korábbi érvényes mesh nem sérül.

### M12 – Sketch és geometriai kényszerek
- [ ] Pontok, szakaszok és zárt profil létrehozása.
- [ ] Horizontal, vertical, coincident és méretkényszerek.
- [ ] Megoldó státusz: megoldott, alulhatározott, túlhatározott és ellentmondásos.
- [ ] Extrude és a létrejött geometria validálása.
- [ ] Undo/Redo és hibás bemenetek.

### M13 – Sweep és Loft
- [ ] Sweep zárt és nyitott profilokkal, érvényes vezetőgörbével.
- [ ] Loft több keresztmetszettel, sorrend- és kompatibilitás-ellenőrzéssel.
- [ ] Degenerált, önmetsző vagy nem kompatibilis bemenetek biztonságos elutasítása.
- [ ] Mesh zártság, normálok, térfogat és export.
- [ ] A korábban elbukott három Loft regressziós eset külön ellenőrzése.

## 5. M09 és lézeres gyártás-előkészítés

- [ ] Gép- és anyagprofil létrehozása, mentése, visszatöltése.
- [ ] Preflight eredmény frissessége forrás-, gép- vagy anyagprofil-változás után.
- [ ] STL/3MF és lézeres exportformátumok megnyitása, fájlszerkezet-ellenőrzése.
- [ ] Lézeres import, vektorizálás, szerkesztés, előnézet és export.
- [ ] Mobil/tablet vezérlők és canvas méretezés.
- [ ] Nem támogatott gépi műveletek és hiányzó profilok egyértelmű blokkolása.

## 6. M14 teljes elfogadás

- [ ] Import worker: nagyobb fájl feldolgozása, UI reszponzivitás és megszakítás.
- [ ] Diagnosztika ténylegesen lefut, az eredmény és a hibák megjelennek.
- [ ] LOD, UV unwrap/pack, UV2, lightmap és AO export.
- [ ] Kép-, SVG- és szöveg-relief zárt, validálható Generic Assetet ad.
- [ ] Generátorparaméterek a megfelelő szerkesztőn láthatók és módosíthatók.
- [ ] Desktop, tablet és mobil nézet.
- [ ] Teljes regresszió újrafuttatása.

## 7. Külső, fizikai validáció – ezt a böngésző önmagában nem tudja igazolni

A külső szeletelő és a fizikai nyomtató tesztjét a fejlesztői automatizmus nem helyettesíti. Minden reprezentatív STL/3MF fájlt meg kell nyitni Bambu Studio-ban vagy más cél-szeletelőben. A szeletelőben ellenőrizendő a modell sértetlensége, méret, orientáció, falak, támaszok, rétegek és a becsült anyag-/időigény. Ezután legalább egy kis méretű és egy részletgazdag reprezentatív próbadarabot ki kell nyomtatni.

## 8. Elfogadási kritérium

A fejlesztői átadás akkor tekinthető késznek, ha:
- a teljes Node regresszió sikeres;
- az exportvalidáció sikeres;
- az M14 Playwright suite minden tesztje sikeres;
- nincs page error vagy konzolhiba;
- a mobilos ellenőrzés nem mutat túlcsordulást vagy használhatatlan vezérlőt.

A gyártási elfogadás külön státusz: csak a külső szeletelő és a fizikai próba dokumentált eredménye után jelölhető késznek.

## 9. Böngészős tesztfuttatás eredménylapja

| Terület | Eredmény | Megjegyzés |
|---|---|---|
| M08 mobil / tablet | Kitöltendő | |
| M08 STL / 3MF | Kitöltendő | |
| M09 gyártás-előkészítés | Kitöltendő | |
| Lézeres modul | Kitöltendő | |
| M11 profilszerkesztés | Kitöltendő | |
| M12 Sketch / kényszerek | Kitöltendő | |
| M13 Sweep / Loft | Kitöltendő | |
| M14 teljes browser suite | Kitöltendő | |
| Külső szeletelő | Kitöltendő | |
| Fizikai nyomtatási próba | Kitöltendő | |

## 10. C–G implementációs állapot – 2026-12-27
A következő szoftveres képességek bekerültek a `feature/multicolor-3mf` ágba:
- **C:** runtime impostor LOD nézetválasztás, mesh working-set becslés, darabolt CPU benchmark, WebGL limit- és renderer-allokációs mérés.
- **D:** mip-safe UV2 atlasz-padding, chart unwrap, disk-LSCM és többchartos LSCM solver, lightmap/AO ellenőrzés, nagy UV-szigetek spread-limit nélküli csomagolása.
- **E:** verziózott schema-alapú primitive/keychain/lithophane/emboss Inspector integráció, hegesztett box/cylinder/sphere/cone hálók és manifold tesztek.
- **F:** offline vendorizált Earcut, zárt-manifold SVG kontúr-extrudálás, többszínű anyag-hozzárendelés, rasterizált SVG/kép/szöveg relief útvonal.
- **G:** GRBL és Marlin vektoros postprocesszor, GRBL dinamikus M4 raszter scanline, gép-/anyaglimit preflight, G-code read-back és biztonságos leállítás ellenőrzés.
- **T14:** Chromium Playwright tesztek kiterjesztve multi-chart LSCM-re, WebGL képességmérésre, SVG extrudálásra, raster decoderre, mobil/tablet nézetekre és gyártási read-backre.

**CI státusz:** az aktuális végleges commit tesztfutásai még várakoznak. A legutóbb sikeres M14 böngészős futás korábbi commiton történt; a GRBL raszter és az utolsó UV nagy-sziget regresszió új tesztjei csak az új CI-futás sikeres lezárása után tekinthetők igazoltnak.

**Külső elfogadás:** Bambu Studio/szeletelő import, fizikai 3D nyomtatás, lézeres gépkoordináta, firmware M3/M4/S-range és hardveres biztonsági kapuk továbbra is helyszíni, dokumentált próbát igényelnek. Ezeket a fejlesztői automatizmus nem jelölheti késznek.

## 11. CI visszaellenőrzés – 2026-12-28
A `795189c180b017d8824db2cf458ae96274d75853` commiton az alábbi automatizált workflow-k sikeresek:
- 3D generator regression tests
- M06 image analysis regression
- M07 Vector Engine regression
- M09 Manufacturing Pipeline
- Photo Restoration Studio regression
- Platform UI regression
- Laser vector editor checks
- GitHub Pages build és deployment

Az M14 Chromium browser/manufacturing acceptance workflow ugyanezen a commiton még futott az utolsó ellenőrzéskor. Az előző, `0fc8bd1ce9e40433a1574a07fecbe41b3eca99b2` commit M14 futása sikeres volt. A végleges M14 zöld státuszt csak a legfrissebb futás lezárása után kell rögzíteni.

A CI során javított további regressziók:
- PHR stage runner: wavelet adapter import, illumination flatten, radial lens alias és duplex bleed-through adapter.
- Navier–Stokes jellegű inpainting: maszkos pixelek szomszéd-alapú inicializálása.
- Maszkolt Poisson-blending: Jacobi iterációs, képméretet és védett régiókat megőrző megvalósítás.
- Euclidean distance transform: aktív maszkpixelek a seedek; az üres maszk külön kezelése.
- A PHR változatlan kimenetű no-op állapot exportálható, de kifejezetten nem-javult eredményként marad megjelölve.
