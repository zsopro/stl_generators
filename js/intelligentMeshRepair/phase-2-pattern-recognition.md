# Intelligens Mesh Repair – Phase 2: determinisztikus mintafelismerés

**Dátum:** 2026-12-11  
**Állapot:** első elemző és szabályalapú matcher implementálva; a 3D workflow `test:export` csoportja 60/60 teszttel sikeres. A teljes `npm test` egy külön Parametric 3D Studio teszthiba miatt piros.

## Cél és határ

Ez a szakasz nem javítja meg a modellt. Feladata a hálóhibák determinisztikus feltárása, geometriai/topológiai leírók létrehozása és az ismert hibacsaládokhoz tartozó javítási stratégiák felajánlása. A tényleges javítási jelöltek előállítása a 3. szakasz feladata.

## Modulok

### `meshPatternAnalyzer.js`

- Nem destruktív, determinisztikus elemzés.
- Ellenőrzi a mesh tömbjeit, darabszámait, koordinátáit és indexeit; konfigurálható csúcs-/háromszögkorlátot alkalmaz.
- Határélekből zárt hurkokat és nyitott/elágazó határkomponenseket állít elő.
- A zárt hurkokhoz megtartja:
  - csúcs- és élszám;
  - kerület és modellátlóval normalizált kerület;
  - poligon terület és normalizált terület;
  - centroid, befoglaló méret és normál;
  - szomszédos lapok átlagos normálja;
  - síkbeli eltérés RMS és maximum;
  - PCA-alapú, orientációfüggetlen alakarány;
  - kompakt­ság, élhossz-tartomány és lokális fordulási/görbületi statisztika.
- Felismeri a non-manifold éleket, azonos irányban bejáratott szomszédos éleket, degenerált és duplikált lapokat, nem használt csúcsokat és összefüggő komponenseket.
- A modellátlóval normalizált leírók támogatják a léptékfüggetlen összehasonlítást.
- Az eredmény schema-verziózott; az elemző nem módosítja a forrás mesh-t.

### `meshPatternMatcher.js`

- Verziózott, determinisztikus szabályregiszter.
- Alapértelmezett hibaminták:
  - kis, közel síkbeli zárt határhurok;
  - nem síkbeli zárt határhurok;
  - nyitott vagy elágazó határ;
  - non-manifold él;
  - degenerált lap;
  - duplikált lapcsoport;
  - winding-konfliktus;
  - több, egymástól független komponens;
  - nem használt csúcs.
- A találatok szabályazonosítót, verziót, magyarázó okokat, kockázati szintet és lehetséges stratégiaazonosítókat adnak.
- A pontszám neve és jelentése kifejezetten `rule-match-strength-not-probability`: ez szabályilleszkedési erősség, nem statisztikai valószínűség és nem javítási sikerígéret.

## Fontos korlátok

- A matcher csak stratégiákat javasol; nem hoz létre és nem alkalmaz mesh-javítást.
- A kis, síkbeli határhurok szabály a meglévő konzervatív javító korlátaihoz illeszkedő jelöltstratégia-azonosítót ajánl, de a tényleges 64 csúcsos limit és minden geometriai előfeltétel újbóli ellenőrzése a candidate adapter feladata.
- Az önmetszések teljes kimutatása, lokális görbület részletesebb becslése, vertex/face normálorientáció globális eldöntése és fejlett felületi hasonlóság még nincs kész.
- A jelenlegi határhurok-leírók modellkoordinátákat is tartalmaznak a vizsgálathoz; a matcher normalizált arányokra támaszkodik. A régi koordinátákat későbbi modellen soha nem szabad közvetlenül újrahasználni.
- A szintetikus tesztek nem helyettesítik a valós, engedélyezetten használható hibás STL/3MF mintakészletet.

## Tesztek

`tests/intelligent-mesh-repair-patterns.test.js` lefedi:
- zárt határhurok geometriai és statisztikai leírása;
- lépték-, elforgatás- és eltolásfüggetlen normalizált jellemzők;
- non-manifold, winding, duplikált és degenerált hibák;
- összefüggő komponensek és nem használt csúcsok;
- szabályalapú illesztés és stratégiajavaslat;
- regiszterduplikáció, hibás pontszám, hibás/nagy mesh és forrásváltozatlanság.

## CI-visszaellenőrzés

- GitHub Actions run: [48710379842](https://github.com/zsopro/stl_generators/actions/runs/48710379842).
- Mind a 7 mintafelismerési teszt sikeres; az összes `test:export` teszt 60/60 sikeres.
- A `test:image-analysis` 15/15 tesztje sikeres.
- A teljes `npm test` egy külön Parametric 3D Studio tesztben bukik (`tests/parametric-studio-controller.test.js:18`, elvárt 24, kapott undefined).
- A laser vector editor workflow sikeres: [48710380000](https://github.com/zsopro/stl_generators/actions/runs/48710380000).

## Következő szakasz

**3. szakasz – Javítási jelöltmotor és rangsorolás.** A matcher által javasolt stratégiaazonosítókat a candidate generator fogja végrehajtható, egymástól független RepairCandidate objektumokká alakítani. Minden jelölt külön előzetes validáción megy át; automatikus véglegesítés nem lesz.
