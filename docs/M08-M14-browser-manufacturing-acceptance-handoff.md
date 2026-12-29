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


## 12. SVG import – textPath karakterpozicionálás – 2026-12-28

A `5353b52f2d4c3ba611487561193551df8a91a12b` HEAD-hez tartozó fejlesztés a korábbi, teljes szöveget egyetlen kezdőpontra helyező `textPath` importot karakterenkénti útvonal-pozicionálásra cserélte.

- A szöveg karakterei külön szerkeszthető text objektumként kerülnek be.
- A karakterek pozíciója a teljes, lapított útvonal mentén számolódik.
- A `startOffset` abszolút és százalékos értékét kezeli.
- A `text-anchor` start/middle/end igazítását figyelembe veszi.
- A `side="right"` útvonalirány-fordítást alkalmaz.
- A karakterek az útvonal érintőjének irányába fordulnak.
- A stretch/auto spacing beállítás közelítő karakterközt használ, és erről figyelmeztetést ad.

A Playwright elfogadási teszt frissült: a korábbi egyetlen szövegobjektum és „teljes görbe menti elhelyezés nem támogatott” figyelmeztetés helyett a karakterek teljes útvonal menti elhelyezését ellenőrzi.

**Még korlátozott:** az útvonal első subpath-ja kerül feldolgozásra; a komplex font shaping/ligatúra-kezelés, változó glyph advance, textLength/lengthAdjust és a teljes SVG text layout szabvány minden esete nincs lefedve. A pattern, filter és mask továbbra sem importálható szerkeszthető vektoreffektusként; ezeket nem jelöljük késznek.

**CI:** az új kódra és tesztre a `5353b52f2d4c3ba611487561193551df8a91a12b` commiton új M14 Chromium és Laser Vector workflow-k indultak. E dokumentum frissítésekor ezek még várakoztak/futottak; zöld eredmény csak a lezárult Actions futás alapján rögzíthető.


## 13. SVG embedded CSS – selectorkezelés – 2026-12-28

A `js/vector/svgImport.js` CSS-szelektor illesztése bővült, és a `tests/browser/svg-editor-acceptance.spec.js` új Chromium-esetet kapott.

Támogatott szelektorrészhalmaz:
- elem-, univerzális, ID- és class-szelektor;
- leszármazott és közvetlen gyermek kombinátor;
- attribútum jelenlét és `=`, `~=`, `|=`, `^=`, `$=`, `*=` összehasonlítás;
- `:root`, `:first-child`, `:last-child`, `:nth-child(odd/even/n)`, egyszerű `:not(...)`;
- a támogatott szabályok specifikusság és forrássorrend szerinti alkalmazása; az inline style továbbra is a szabályok után kerül feldolgozásra.

Ez nem teljes CSS motor. A pseudo-elemek, összetett pseudo-osztályok, testvérkombinátorok, CSS változók, kaszkád-rétegek, média lekérdezések és az `!important` teljes prioritáskezelése nincs megvalósítva. Ezeket nem jelöljük késznek.

A hozzáadott browser teszt a leszármazott/gyermek, attribútum, `:nth-child` és `:not` szabályokat ellenőrzi. A `7c21f31148d36ee4ba9fa384be32a41e50fea8cf` commit M14 Chromium futása a teszt hozzáadásakor még folyamatban volt.

## 14. CI ellenőrzés – 2026-12-28, 21:52 UTC

A `7c21f31148d36ee4ba9fa384be32a41e50fea8cf` kódcommiton sikeres:
- Laser Vector Editor checks (run `52393305207`): JavaScript syntax, lézeres vektormodell-tesztek, generátor tesztek.
- M09 Manufacturing Pipeline (run `52393305125`).
- M06 image analysis (run `52393305258`).
- M07 Vector Engine (run `52393305434`).
- M08 Geometry Integration (run `52393305342`).
- Platform UI (run `52393305200`).

Még futott:
- M14 Chromium browser acceptance (run `52393305263`).
- 3D generator regression (run `52393305274`).
- GitHub Pages build/deployment (run `52393302932`).

A futó tesztek eredményét nem szabad sikeresnek tekinteni a lezárásukig. A Photo Restoration Studio workflow a friss pushok között nem indult el; a korábbi átadásban szereplő sikertelen PHR futás ezért még nem tekinthető újraellenőrzöttnek.


## 15. SVG pattern paint – szerkeszthető import és SVG round-trip – 2026-12-29

A Vector Document adatmodellje `fillPattern` paint-definíciót tárol. Az SVG-import feloldja a belső `<pattern>` hivatkozásokat. Támogatott részkészlet:
- `patternUnits`: `objectBoundingBox` és `userSpaceOnUse`;
- `patternContentUnits`: `objectBoundingBox` és `userSpaceOnUse`;
- `x/y/width/height`, `patternTransform`, `viewBox`, `preserveAspectRatio`;
- beágyazott `g`, `rect`, `circle`, `ellipse`, `line`, `path`, `polygon`, `polyline`;
- a támogatott gyermekek alapvető geometriai és festési attribútumai, meglévő CSS-kaszkád mellett.

A Vector Editor natív SVG `<pattern>` definícióként jeleníti meg a mintázatot; az SVG-export megőrzi a pattern definíciót és gyermekelemeit. Chromium elfogadási teszt ellenőrzi az importot, renderelést és export round-tripet.

Korlátozások: külső erőforrások, összetett pattern-hivatkozási láncok, beágyazott gradient/pattern festések, filter/mask/clipPath a mintázat gyermekelemein és a teljes SVG pattern viewport/transform szabvány nem teljes körű. A 3D extrudáló adapter a mintázott objektumot szándékosan kihagyja, figyelmeztetéssel; nem exportál hamis egyszínű tömör testet.

A Chromium elfogadási teszt a friss commit után futtatandó. Zöld CI eredményig a funkció implementáltnak, de még nem elfogadottnak tekintendő.
