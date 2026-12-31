# C–G és T14 végrehajtási állapot – 2026-12-31

Repository: `zsopro/stl_generators`
Aktív fejlesztési ág: `feature/multicolor-3mf`
Utolsó kódcommit a dokumentum írásakor: `9c842737`
Előzmény: `docs/C-G-T14-implementation-status-2026-12-28.md`

## 1. Implementálva

- **3MF szeletelő-festés:** `js/slicerPaintEncoding.js` (Bambu `paint_color`, PrusaSlicer `slic3rpe:mmu_segmentation`, `model_settings.config`, 16 filamentes terv), `js/zipStore.js`; bekötve a két 3MF exportálóba, a validátorba, az importba és az Export Manager, import munkaterület, MAIS, modellbontó felületekre.
- **3MF import:** filament-anyagok, háromszögenkénti filament-hozzárendelés, strukturált `recovery` adatvesztés-jelentés (`cause` mezővel).
- **M06 → 3D:** régiókontúrokból közvetlen, extrudált 3MF export.
- **Extrudálás hibajavítás:** kontúr-körüljárás és kollineáris pontok (`js/imageSvgExtrusionBuilder.js`).
- **LOD:** hiszterézis és csak változáskor újraszámolt képernyő-távolságok.
- **Felülvizsgálati javítások (`9c842737`):** assembly + Bambu alap-extruder 1; azonos színű filamentek megtartják a színt; a mentés nem nyeli el az eredeti hibát; a `lossless` az objektumszám egyezését is megköveteli.

## 2. npm-függőség és CI javítás (polygon-clipping)

- A `package-lock.json` verziókezelt (lockfileVersion 3; `polygon-clipping` 0.15.7, `earcut` 3.0.2), GitHub runneren generálta az `npm-lockfile-bootstrap.yml` (commit `fbede6a5`, 52987841559 futás: minden lépés sikeres).
- A workflow korábban nem volt indítható: a `workflow_dispatch` a fájlt az alapértelmezett ágon is megkívánja, a `main` pedig nem módosítható. A fejlesztési ágra push trigger került.
- Javított hiba a commit-lépésben: a `git diff --quiet -- package-lock.json` nem látja a követetlen fájlt, ezért a lépés „already current” üzenettel a commit előtt kilépett, miközben a futás zöld lett.
- 10 workflow `npm install` helyett `npm ci`-t használ.
- A Cloud konténerben a `registry.npmjs.org` DNS-feloldása blokkolt; ez környezeti korlát, a GitHub Actions telepítését nem érinti.

## 3. Automatizáltan tesztelve

### Helyben ténylegesen futtatva
- Teljes Node regresszió a felülvizsgálati javítások **előtti** fán: 1185 sikeres / 1 sikertelen.
- A javítások után (nem teljes `npm test`): `test:mais` 86/0, `test:export` 152/0, `test:model-splitting` 47/0, `test:qae` 114/0, `test:conversion` 49/0, `validate:exports` rc=0.
- További csomagok: `test:image-analysis` 52/0, `test:svg-extrusion` 6/0, mesh-lod-runtime 6/0, `test:test-center` 5/0.

### Helyben blokkolt (nem sikeres, nem futott le)
- `tests/vector-boolean-operations.test.js` – a `polygon-clipping` nem telepíthető.
- `test:browser`, `test:portrait-relief:browser` – `@playwright/test` nem telepíthető (`ERR_MODULE_NOT_FOUND`).

### GitHub Actions – megtekintett futások
- „M07 Vector Engine regression”: sikeres a `327a97c` és az `e49ff616` commiton; a log parancsában szerepel a `tests/vector-boolean-operations.test.js`, a csomag `# pass 117 / # fail 0`.
- Az `npm ci` átállás után (`e49ff616`) sikeres: 3D generator regression, M06, M07, M08, M09, MAIS validation, Model splitting core, Platform UI, Photo Restoration, Laser vector editor, Portrait Relief.
- A `9c842737` commiton megtekintett futások: **sikeres** a 3D generator regression, M06 image analysis, M07 Vector Engine, M08 Geometry Integration, M09 Manufacturing Pipeline, MAIS validation, Model splitting core, Model splitting browser acceptance, Platform UI, Photo Restoration, Laser vector editor, Portrait Relief, pages build, `Bootstrap npm lockfile` és **`npm dependency health`** (ez utóbbi a lockfile felkerülése óta fut zölden; korábban a hiányzó lockfile miatt elbukott). A „QAE Mesh Quality” és az „M14 browser and manufacturing acceptance” a dokumentum írásakor még futott – ezek eredménye **nem ellenőrzött**.
- A `9c842737` commit üzenete `test:mais 85/0`-t ír; a tényleges, futásból vett érték **86/0** (a commit üzenete a két új regressziós teszt egyikével eggyel elmarad). Force push tilos, ezért a commit üzenete nem lett utólag javítva.

## 4. Manuálisan ellenőrzendő

- Festett export megnyitása, filament-hozzárendelés, színhatárok és szeletelés Bambu Studio / OrcaSlicer / PrusaSlicer alatt: **egyik sem történt meg** (`docs/slicer-and-print-acceptance-checklist.md`).
- Valós 3D nyomtatás.
- Böngészős és mobil felületi ellenőrzés (szeletelő-választók, M06 3D export, LOD-váltás).
- Lézeres próbák: `docs/laser-physical-acceptance-checklist.md`.

## 5. Ismert korlátok

1. Több részes Production Extension 3MF: a `model_settings.config` kulcsa a gyökér build item azonosítója (`<part id>` gyerekekkel), az import viszont mesh-objektumonként, hatókör nélküli azonosítóval keres; a `<part>` blokkokat a parser eltávolítja. Az alap-extruderes felület semleges alapszínt kaphat. Nincs rá teszt. A saját, egyrészes exportjaink nem érintettek.
2. Festett round-trip nagyjából dupla anyagszámot mutat (az eredeti bejegyzések árván maradnak); adatvesztés nincs.
3. 16-nál több anyagnál az összevont filament színe az alapértelmezett palettára eshet, a visszaolvasási figyelmeztetés megjelenhet. Nem tesztelt.
4. PrusaSlicer objektum-extruder (`Metadata/Slic3r_PE_model.config`) nincs írva és olvasva; a Prusa export csak festés, alap-extruder 1.
5. `Metadata/project_settings.config`: az olvasó létezik és importkor lefut, de a fájlt semmi nem írja, és integrációs teszt nincs. Csonk szándékosan nem készül, mert ez a teljes Bambu projektprofil, és részlegesen valódi szeletelő nélkül nem validálható.
6. A Node teszt-DOM az attribútumokat helyi név alapján is illeszti, a böngésző nem; a validátor XML-jólformáltsági elutasítása csak böngészőben érhető el.

## 6. Hátralévő / elhalasztott

- Beágyazott 3MF textúra export/import **nem készült el**: `m:texture2d` / `m:texture2dgroup`, `3D/_rels/3dmodel.model.rels`, textúrázott 3MF gomb a UV stúdióban. Bambuhoz jelenleg a textúrázott OBJ+MTL+PNG út áll rendelkezésre.
- A fenti korlátok megoldása és a külső elfogadási próbák.
