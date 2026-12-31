# M14 – Böngészős és gyártási elfogadási tesztek

## M11–M13 kiterjesztett CAD elfogadás – 2026-12-22

A friss M11–M13 fejlesztési kör a korábbi korlátozásokat ténylegesen bővítette:
- M11: compoundPath szerkesztő több külső kontúrral és furattal; validálás mentés előtt; forrásrevízió-változás és 3D mesh újragenerálás.
- M12: többkontúros Sketch v1, téglalap és 48 szegmenses kör primitív, furatkontúr, további méret- és geometriai kényszerek, kényszerlista.
- M13: külön forrásprofil választható minden Loft állomáshoz; a valós profilkontúrok megjelennek az előnézetben.

Új/átírt elfogadási tesztek:
- M11: külső kontúrhoz furat hozzáadása, furatpont mozgatása, forrásmentés, mesh újragenerálás.
- M12: téglalap + körfurat compound Sketch, méretkényszer, solve és Manifold WASM extrudálás.
- M13: két külön forrásprofil két Loft állomáshoz, külön Z és méretarány, validált test.
- Unit: M11 többgyűrűs regenerátor; M12 midpoint/ΔX/ΔY/angle/point-on-line/symmetry; M13 eltérő forrásprofilú Loft integráció.

A CI eredményeket a friss commitokra kell ellenőrizni; a korábbi 11/11 M14 eredmény nem bizonyítja az új tesztek sikerét. A fizikai Android-eszközös tapintási teszt, a Bambu Studio próbaszeletelés és a tényleges nyomtatás továbbra is külső manuális elfogadási lépés.

## 2026-12-26 – T14 kiterjesztett elfogadási csomag
A `tests/browser/m11-m14-acceptance.spec.js` kiegészült az alábbi valós Chromium tesztekkel:
- Import workspace: bináris STL betöltése Web Workerrel, progress régió lezárása, diagnosztika indítása, 1440/1024/390 px viewport ellenőrzés.
- Generátor UI: a dombormű `twoSided` beállítása elrejti a `mirrorBack` mezőt; a callback csak validált értékeket kap.
- Kép/szöveg/SVG: háromféle relief asset létrehozása, mm egység és validált mesh ellenőrzése; script és külső SVG-képforrás elutasítása.
- Lézer: hiányzó kezelői biztonsági visszaigazolásnál export blokkolása, mind a négy visszaigazolás után sikeres preflight és fájlexport.
- A CI futások az aktuális fejlesztési commitokra elindultak, de a jelen dokumentum frissítésekor még várakozó állapotúak. A fizikai géppróba, Bambu Studio próbaszeletelés és Android érintéses teszt továbbra is manuális elfogadási kapu.

## 2026-12-26 – C szakasz nagy modell tesztjei
- A 3D Optimalizáló modellbetöltése a közös Web Worker importkliensen keresztül történik; progress régió és külön import megszakítási vezérlő jelenik meg.
- A tisztítás/decimálás közben a worker csúcs- és lapfeldolgozási progress eseményeket küld; LOD-nál a szintek progress értéke összeadódik.
- A Playwright teszt egy STL fixture-t importál a 3D Optimalizálóba, majd a háttérszálas hálótisztítást is lefuttatja.
- A teljesítmény/memória benchmark és a fizikai mobil eszközök maximális modellméret tesztje még nyitott.

## 2026-12-26 – Generátor Inspector integráció
- A M14 Playwright teszt a tényleges Studio oldalon ellenőrzi a Litofán minimális/maximális vastagság keresztmezős validációját, majd az érvényes módosítás újragenerálását.
- A Dombormű Studio oldalon ellenőrzi, hogy az egyoldalas módra váltáskor a mirrorBack mező eltűnik.


## 2026-12-27 – kiterjesztett adapterek
- A DXF → SVG külön importmodulja és regressziós tesztje bekerült; a teljes CI eredményt a commit futásán kell ellenőrizni.
- A lézergyártási export bővült a Marlin M3/M5 adapterrel; explicit gépprofil-azonosító és S-tartomány szükséges, és az export a G-code read-back validátoron fut át.
- Fizikai Marlin/GRBL géppróba, valós anyagkalibráció, Android-eszközös kézi elfogadás és biztonsági szenzorok vizsgálata továbbra is külső, helyszíni kapu.


## 2026-12-27 – DXF és lézer böngészős elfogadás bővítése
- A Playwright konfiguráció már tartalmazza a `dxf-to-svg-acceptance.spec.js` tesztet: fájlfeltöltés, konverzió, előnézet, SVG-letöltés és hibás fájl elutasítása.
- Az SVG → DXF konverter regressziós tesztjei kiterjednek a valódi köbös SPLINE és SOLID HATCH exportjára.
- A teljes M14 és M09 CI futás a legutóbbi ellenőrzéskor sorban állt; sikeres vagy sikertelen végállapot még nem igazolt.


## 2026-12-28 – SVG szerkesztő import/export kiterjesztés
- A tspan és textPath tesztek bekerültek az SVG böngészős elfogadási csomagba.
- A lineáris/radiális gradient teszt projektmentést és újratöltést, valamint SVG exportot ellenőriz.
- A userSpaceOnUse clipPath teszt az importot, projekt-normalizálást és SVG exportot ellenőrzi.
- A legújabb CI futások az új teszteket tartalmazó commiton még sorban állnak; elfogadási eredmény csak a futások befejezése után állítható.

## 2026-12-29 – M13 Sweep útvonalbiztonsági regresszió
- A Sweep hálóépítés előtt ellenőrzi a nem szomszédos 3D útvonalszakaszok minimális távolságát; önmetsző vagy érintkező középvonal esetén a művelet elutasított.
- A tests/sweep-loft.test.js regresszió fedi a keresztező, érintkező, kollineárisan átfedő, kis léptékű és térben elkülönülő szakaszokat.
- A Chromium elfogadási csomag külön ellenőrzi, hogy az önmetsző Sweep középvonal elutasítása nem hoz létre részleges jelenetobjektumot.
- A npm run test:parametric tartalmazza a Sweep/Loft regressziót; az új commiton a GitHub Actions eredményét külön ellenőrizni kell.
- A fizikai slicer- és nyomtatási próba ettől független manuális elfogadási kapu.

## 2026-12-29 regressziós követés
- A valós Manifold WASM SVG-extrudálási útvonalán talált 3MF pontossági hibára a CrossSection egyszerűsítési tolerancia 1e-4 mm értékre emelkedett; a szigorú hálóvalidáció változatlan.
- A portré-részletmérő és a kézi védőmaszk két korábban elbukott regressziós tesztjének gyökérokát javítottuk és új tesztekkel lefedtük.
- Az M13 Sweep regresszió külön teszteli a furatos, valamint a több külső régiót és önálló furatokat tartalmazó keresztmetszeteket.
- A 2026-12-29-i CI-futások queued állapotúak; az elfogadási státuszt csak befejezett, sikeres futás után lehet megadni.

## 2026-12-31 – 3MF festés: szeletelős és nyomtatási elfogadás

- A többanyagú 3MF exporthoz (Studio, Export Manager, MAIS, modellbontó, M06) kitöltendő jegyzőkönyv készült: `docs/slicer-and-print-acceptance-checklist.md`. Egyetlen pontja sincs még elvégezve.
- Helyben blokkolt: `test:browser` és `test:portrait-relief:browser` (`@playwright/test` nem telepíthető, `ERR_MODULE_NOT_FOUND`). Ezek nem tekinthetők sikeresnek.
