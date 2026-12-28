# M07 – Vector Engine

**Állapot 2026-12-27: M07 automatizált core és böngészős elfogadási rétege implementálva; a manuális felhasználói és fizikai gépes elfogadás külön kapu.** A VectorEngine façade, tranzakciók, CommandBus, node-szerkesztés, touch/pinch navigáció, SVG import/export, Boolean/Offset alapműveletek, Canvas 2D és Three.js render adapterek, valamint toolpath optimalizálás elkészültek. A kód- és böngészős CI eredményét az aktuális HEAD workflow-jai igazolják; a fizikai lézergép/szeletelő tesztet nem tekintjük automatizáltnak.

## 1. Cél és architektúra

A Vector Engine legyen DOM-, UI- és gépkommunikáció-független mag, amelyhez külön adapterek csatlakoznak.

**Dokumentum → geometriai műveletek → render adapter / interakciós adapter / gyártási útvonal adapter.**

Elvárt rétegek:

1. **Document Core:** dokumentum, objektumok, rétegek, csoportok, egységek, műveleti metaadatok és verziózás.
2. **Geometry Core:** koordináták, görbék, kontúrok, compound path, bounds, transzformációk, topológiai validálás és később Boolean/offset műveletek.
3. **Command & History:** objektum- és rétegmódosítások, parancsok, tranzakciók, Undo/Redo.
4. **Interaction Core:** hit-test, kijelölés, mozgatás, forgatás, méretezés és csomópontszerkesztés; a képernyő/world koordináta-átalakítás adapterfeladat.
5. **Render Adapters:** SVG/Canvas/Three.js megjelenítés. A geometriai mag nem függhet a DOM-tól.
6. **Manufacturing Pipeline:** műveleti paraméterek, geometriai útvonalak, optimalizálás és későbbi gépspecifikus export.
7. **IO Adapters:** natív projekt, SVG, M06 átadás, raster import és későbbi 3D-alkalmazások.

## 2. Jelenlegi kiinduló állapot

| Modul | Jelenlegi szerep | M07 kiinduló helyzet |
|---|---|---|
| `js/vector/document.js` | Vector Document v9, normalizálás, rétegek, objektumok | Meglévő stabil alap, szerződését dokumentálni kell |
| `js/vector/objectModel.js` | Objektum létrehozása, másolása, bounds | Tiszta maghoz közel áll |
| `js/vector/transforms.js` | Mozgatás, méretezés, ponttranszformáció | Közös Geometry Core része lehet |
| `js/vector/layerManager.js` | Rétegek és szerkeszthetőség | Meglévő szolgáltatás |
| `js/vector/selection.js` | Objektum- és csoportkijelölés | Interakciós szolgáltatás |
| `js/vector/history.js` | Snapshot-alapú Undo/Redo | Meglévő alap; parancs-/tranzakciós API később vizsgálandó |
| `js/vector/compoundPathValidator.js` | Compound path topológiai és gyártási validálás | M06-ból átadott alap |
| `js/vector/renderer.js` | SVG DOM render és SVG export | Render adapter; a tiszta path-adatot külön kell tartani |
| `js/vector/operationModel.js` | Lézeres műveleti paraméterek normalizálása | Gyártási réteg, gépfüggetlen alap |
| `js/vector/toolpathGenerator.js` | Objektumokból lézeres útvonalak | Jelenleg a geometria és a szöveg/raster DOM-alapú előállítása keveredik |
| `js/vector/routeOptimizer.js` | Útvonal-sorrend, utazási távolság és időbecslés | Külön gyártási optimalizáló |
| `js/vector/projectIO.js` | Projekt JSON szerializálása és normalizálása | IO adapter |
| `js/interaction/interactionCore.js` | Rendererfüggetlen pointer-interakciós vezérlő | Már általánosított mag |
| `js/interaction/adapters/laser.js` | Lézeres dokumentumhoz kötött koordináta- és transzformációs adapter | Működő adapter |
| `js/interaction/adapters/3d.js` | 3D interakciós szerződés | Jelenleg csak adapter-kontraktus, nem teljes 3D bekötés |
| `js/vector/editor.js` | A lézeres szerkesztő UI-ja és eseményvezérlése | Nagy, kb. 51 KB-os orchestration fájl; fokozatosan szétválasztandó |

## 3. Fontos architekturális megállapítások

- A meglévő Vector Editor már rendelkezik dokumentummodellel, rétegekkel, kijelöléssel, transzformációkkal, compound path-tal, Undo/Redo-val és lézeres útvonalakkal. Ezeket nem szabad újra megírni vagy párhuzamos adatmodellbe átmásolni.
- Az `InteractionCore` már rendererfüggetlen; a lézeres adapter működik, a 3D adapter viszont jelenleg csak a szükséges szerződést ellenőrzi.
- A `renderer.js` DOM/SVG műveleteket végez, ezért adapterként kell kezelni, nem geometriai motorként.
- A `toolpathGenerator.js` jelenleg DOM Canvas-t használ a szöveg raszterizálásához. Ezt külön raster/text adapterbe kell kivinni, hogy a geometriai útvonal-generálás Node tesztben és más környezetben is DOM nélkül futhasson.
- A `editor.js` még egyben tart UI-kötést, interakciót, projektkezelést, importot, exportot és gyártási műveleteket. A refaktorálásnak fokozatosnak és viselkedésmegőrzőnek kell lennie.
- A Vector Document jelenlegi sémája v9. A következő sémaváltás csak tényleges adatmodell-változás miatt történjen; minden régi projekt betöltése maradjon tesztelt.

## 4. Javasolt M07 fejlesztési bontás

### M07.1 – Nyilvános Engine-szerződés
- A dokumentum-, objektum-, réteg-, koordináta- és műveleti szerződés dokumentálása.
- Kötelező invariánsok: mm egység, véges koordináták, stabil objektumazonosítók, rétegkapcsolatok, compoundPath gyűrűtopológia.
- A tiszta mag és az adapterek határainak rögzítése.

### M07.2 – Vector Engine façade
- Új, vékony `js/vector/engine.js` belépési pont a meglévő modulok fölé.
- Dokumentum létrehozása/normalizálása, objektum- és rétegműveletek, kijelölés, transzformáció, validálás, mentés és előzménykezelés egységes API-n keresztül.
- Az első lépésben a façade csak a meglévő modulokat hívja; nem duplikál algoritmusokat.

### M07.3 – Geometry Core
- Közös pont-, szakasz-, görbe- és kontúrműveletek.
- Bezier görbék adaptív lapítása és pontossági toleranciája.
- Compound path és lyuktopológia közös kezelése.
- Későbbi Boolean union/subtract/intersect, offset és kontúrelőkészítés előkészítése.
- Minden művelethez determinisztikus teszt és degenerált bemenetek vizsgálata.

### M07.4 – Render adapterek
- SVG renderer és export szétválasztása a geometriai adatmodelltől.
- Egységes world/screen koordináta-leképezés és zoomfüggetlen kezelőpontok.
- Későbbi Canvas/Three.js adapter lehetőségének megőrzése.

### M07.5 – Interaction és szerkesztési parancsok
- Kijelölés, csoportkijelölés, mozgatás, forgatás, méretezés, csomópont-hozzáadás/törlés és Bezier fogantyúk.
- Egér, érintés és billentyűzet események adapteren keresztül.
- A többujjas navigáció és az egyujjas rajzolás szétválasztása.
- Minden felhasználói művelet egyetlen Undo/Redo tranzakcióként legyen kezelhető.

### M07.6 – Manufacturing / Toolpath pipeline
- Geometriai útvonal-generálás tiszta függvényekkel.
- Szöveg- és rasterizálás külön adapter.
- Műveleti sorrend, nesting, irányoptimalizálás, munkaterület-ellenőrzés és időbecslés.
- A gépspecifikus G-code és kommunikáció későbbi külön réteg marad.

### M07.7 – IO és integrációs adapterek
- Natív Vector Document projekt round-trip.
- SVG import/export támogatás bővítése.
- M06 compoundPath import és provenance megőrzése.
- Közös API előkészítése a 3D generátorok és későbbi parametrikus modulok felé.

### M07.8 – Regresszió és teljesítmény
- Dokumentum- és geometriai unit tesztek.
- Adapter contract tesztek.
- Interakciós és Undo/Redo integrációs tesztek.
- Nagy kontúrú, sok objektumos dokumentumok teljesítménytesztje.
- Régi projektfájlok visszatöltési regressziója.

## 5. M07 elfogadási feltételek

- A lézeres Vector Editor a közös Engine API-t használja, és a jelenlegi funkciói nem romlanak.
- A 3D és a lézer modul ugyanazt a dokumentum-/geometriai modellt tudja használni; nincs párhuzamos vektor-adatmodell.
- A geometriai mag DOM nélkül tesztelhető.
- A render, pointer-interakció, rasterizálás és gyártási export adapterként cserélhető.
- A compound path lyukai és provenance metaadatai import/export/Undo/Redo során megmaradnak.
- A projektmentés és a régi dokumentumok visszatöltése regressziótesztekkel védett.

## 6. Nem cél és kockázat

- Nem LightBurn-másolatot építünk; a saját moduláris architektúrát és munkafolyamatot tartjuk meg.
- Az M07 nem tartalmaz lézerhardver-kommunikációt; ahhoz később külön helyi bridge/agent réteg szükséges.
- Nem indítunk párhuzamos Vector Engine implementációt: a meglévő `js/vector/` és `js/interaction/` modulokat fokozatosan szervezzük közös API köré.
- A legnagyobb refaktorálási kockázat a jelenlegi `editor.js` UI-, interakciós és exportlogikájának összefonódása. Emiatt minden lépés után a meglévő viselkedést regressziótesztnek kell védenie.

## 7. Első konkrét munkacsomag

**M07.1 + M07.2 első része:** a dokumentumszerződés és a nyilvános Engine façade megalkotása, a meglévő modulok áthelyezése nélkül. Elsőként csak a document/object/layer/transform/validation/history műveleteket fogja össze, majd a lézeres editor fokozatosan ezen a belépési ponton keresztül hívja őket.


## 8. M07.1 – Szerződés és invariánsok (megvalósítva)

A nyilvános szerződés az `ENGINE_CONTRACT` exportban és az `M07.1`/ `M07.2` API-tesztekben jelenik meg.

- A dokumentum koordinátái milliméterben értendők; a jelenlegi Vector Document séma továbbra is **v9**.
- A dokumentum, objektumok és rétegek azonosítói stabil, nem üres azonosítók; az objektumok réteg-hivatkozásai létező rétegre mutatnak.
- A geometriai koordináták és méretek csak véges számok lehetnek.
- A compoundPath gyűrűk érvényességét a már meglévő `validateCompoundPath()` ellenőrzi; a façade nem vezet be új topológiai algoritmust.
- A DOM/SVG renderelés, képernyő-koordináta átalakítás, pointer-interakció, raszterizálás és gépkommunikáció nem része a dokumentummagnak.
- Az adatmodell változatlan: M07.1/M07.2 nem igényelt sémaemelést vagy migrációt.

## 9. M07.2 – Vector Engine façade (megvalósítva)

Új belépési pont: `js/vector/engine.js`.

### Nyilvános API

- `createVectorEngine({document, historyLimit})` és `VectorEngine`.
- Dokumentum: `getDocument()`, `snapshot()`, `replaceDocument()`, `serialize()`, `loadProject()`.
- Tranzakciók és előzmények: `transact()`, `undo()`, `redo()`, `clearHistory()`, `canUndo`, `canRedo`.
- Objektumok: `createObject()`, `updateObject()`, `removeObject()`, `duplicateObject()`, `getObjectBounds()`, `translateObject()`, `resizeObject()`.
- Rétegek: `addLayer()`, `updateLayer()`, `removeLayer()`, `reorderLayer()`, `moveObjectsToLayer()`, `getLayer()`, `canEditObject()`, `getVisibleObjects()`.
- Kijelölés: `setSelection()`, `selectAt()`, `getSelection()`, `getSelectedObjects()`, `clearSelection()`.
- Validálás és gyártási metaadat: `validate()`, `normalizeOperation()`, `validateOperation()`, `buildOperationPlan()`, `optimizeToolpaths()`.

### Fontos működési szabályok és korlátok

- A façade a meglévő `document.js`, `objectModel.js`, `transforms.js`, `layerManager.js`, `selection.js`, `history.js`, `compoundPathValidator.js`, `projectIO.js`, `operationModel.js` és `routeOptimizer.js` modulokat delegálja.
- A `transact(callback)` művelet a módosítás előtti állapotot rögzíti; hiba esetén visszaállítja a dokumentumot. A sikeres módosítás egy Undo-lépés.
- A façade nem fagyasztja le a dokumentumot: a `getDocument()` kompatibilitási okból élő dokumentumreferenciát ad. Közvetlen külső módosítás helyett a `transact()`/módosító metódusok használandók, hogy az Undo/Redo következetes maradjon.
- A `loadProject()` és `replaceDocument()` normalizálja a bemenetet, alapértelmezésben törli az előzményeket és a kijelölést.
- A `validate()` dokumentumszintű invariánsokat és minden compoundPath topológiáját ellenőrzi.
- A toolpath-generálás szöveg/raster ága továbbra is böngészős Canvas-függő; ezért nem került a DOM-független façade központi API-jába. A façade az előkészített útvonalak optimalizálását és a műveleti tervet teszi elérhetővé.
- A lézeres `editor.js` dokumentum-/objektum-/réteg-/transzformáció-/history-/validálási szolgáltatásainak importjai már a `engine.js` nyilvános belépési pontján keresztül érkeznek. A UI és a lokális dokumentum-életciklus egyelőre megmaradt; a teljes `VectorEngine` példányra történő átállás külön, viselkedésmegőrző integrációs lépés.
- Az API-teszt: `tests/vector-engine-facade.test.js`; futtatás: `npm run test:vector-engine`. A teljes `npm test` folyamatba is bekerült.

## 10. M07.2 lezárási ellenőrzőlista

- [x] M07.1 dokumentum- és adapterhatárok rögzítése.
- [x] Nyilvános, verziózott Engine-szerződés.
- [x] Egységes façade a dokumentum-, objektum-, réteg-, kijelölés-, transzformáció-, validálás-, IO- és előzménykezeléshez.
- [x] A lézeres editor core szolgáltatás-importjainak átvezetése a façade belépési pontjára, viselkedésváltoztatás nélkül.
- [x] Tranzakciós módosítás és hiba esetén rollback.
- [x] Meglévő modulok újrafelhasználása, algoritmusduplikáció nélkül.
- [x] Önálló Node.js regressziós tesztcsomag és npm script.
- [x] GitHub Actions M07 Vector Engine célzott workflow zöld; a teljes platform workflow-mátrixot a commit utáni futás ellenőrzi.
- [x] A lézeres editor core szolgáltatás-importjai az új façade-ra kerültek át.
- [x] A lézeres editor dokumentum-életciklusa a `VectorEngine` példányon fut; az UI adapterek külső mutációit egy tranzakciós history lépés rögzíti.
- [x] Külön CI workflow: `.github/workflows/m07-vector-engine.yml` (push/PR és manuális indításra, Node 22, syntax check és `npm run test:vector-engine`).
- [x] Valós Chromium böngészős automatizált elfogadási tesztek a M14 workflow-ban; [ ] kézi felhasználói elfogadás.



**CI-megjegyzés (2026-12-13):** A `17e220cc` commiton a `npm test` eljutott az új Vector Engine tesztcsomagig; 10 tesztből 9 sikerült. Az egyetlen bukás a compoundPath teszt túl szűk hibaüzenet-elvárása volt, nem motorhiba. Az elvárást javítottuk (`fb10c377`), a javított commit utáni GitHub Actions-futás azonban nem jelent meg, ezért a zöld utóellenőrzés még nyitott. A 3D regression ugyanazon korábbi futása emiatt piros; a M06, Laser Vector Editor és Platform UI futások azon a commiton zöldek voltak. Ezt nem tekintjük végleges CI-elfogadásnak.

## 11. M07.3 – Geometry Core (első implementációs csomag)

**Cél:** a közös geometriai műveletek DOM- és rendererfüggetlen, determinisztikus JavaScript-modulba szervezése. A koordináták továbbra is milliméterben értendők.

Új modul: `js/vector/geometry.js`.

Elsőként megvalósított primitívek:
- véges 2D pontok és vektor-algebra: összeadás, kivonás, skálázás, skalár- és vektoriális szorzat, távolság, interpoláció;
- explicit, felülbírálható lineáris és szög-tolerancia;
- sokszög előjeles területe és pontok határolókerete;
- szakasz–szakasz metszésvizsgálat, külön eredménnyel a diszjunkt, pontszerű érintkezés és kollineáris átfedés esetére;
- köbös Bezier-kiértékelés;
- adaptív De Casteljau-lapítás;
- köbös Bezier pontos, belső szélsőértékeket is figyelembe vevő tengelypárhuzamos bounds számítás.

A meglévő `js/vector/compoundPathValidator.js` marad az M06-ból származó gyűrűtopológia hiteles validátora. Az új geometriai mag nem másolja le a compound path topológiai szabályait; a későbbi metszés- és Boolean-műveletek ehhez a közös numerikus alaphoz kapcsolódhatnak.

A nyilvános `js/vector/engine.js` belépési pont újraexportálja a Geometry Core függvényeit. A `tests/vector-geometry-core.test.js` külön teszteli a primitíveket; a `npm run test:vector-engine` már ezt a tesztfájlt is futtatja.

### M07.3 további bontása

- [x] M07.3.1 – Numerikus alapszabályok és pont-/vektorműveletek.
- [x] M07.3.2 – Bounds és sokszög-terület.
- [x] M07.3.3 – Szakaszmetszés és kollineáris átfedés.
- [x] M07.3.4 – Köbös Bezier-kiértékelés, adaptív lapítás és pontos bounds.
- [x] M07.3.5 –
- [x] M07.3.6 –
- [ ] M07.3.7 – Offset/Boolean műveletek előfeltételei, robusztus degenerált-eset mátrix.
- [x] M07.3.8 –

**Tesztparancs:** `npm run test:vector-engine`. A kód GitHubra került; a tesztek futtatását a következő CI-ellenőrzésnek kell visszaigazolnia. A böngészős/felhasználói teszt továbbra is külön, későbbi kapu.


## 12. M07.3–M07.6 – Geometry, render, interaction és gyártási alapok (folyamatban)

### M07.3 – Geometry Core előrehaladás
- [x] M07.3.1–3.4 – Numerikus primitívek, bounds, szakaszmetszés és köbös Bezier.
- [x] M07.3.5 – normalizePath, pathSegments, polylineLength, pointAtPathLength, closestPointOnSegment, pointInRing és ringSelfIntersections; nyílt/zárt útvonalak egységes segédfüggvényei.
- [x] M07.3.6 – compoundPathGeometry.js normalizáló/elemző adapter. Az M06 validateCompoundPath() továbbra is az autoritatív topológiai validátor; a tolerancia konstansát a Geometry Core közösen exportálja.
- [x] M07.3.7 – Boolean Union/Subtract/Intersect a polygon-clipping backenddel; miter, bevel és round offset. Önmetsző bemenetek automatikus javítása/komplex offset-cleanup nem része a támogatott szerződésnek; hibás kontúr elutasított.
- [ ] M07.3.8 – Nagy elemszámú geometria teljesítmény- és regressziós csomag.

Numerikus javítás: a pont-szakasz és szakasz-szakasz vizsgálat toleranciája már a geometria méretéhez igazított, nem keveri össze a milliméteres lineáris toleranciát a dimenzió nélküli paraméterekkel vagy a területegységű keresztszorzattal.

### M07.4 – Render adapterek (első rész)
- [x] viewport.js: DOM-független world/screen koordináta-átalakítás, pásztázás, kurzor körüli zoom és bounds-fit.
- [x] svgPath.js: tiszta SVG path-adat szerializálás, Bezier fogantyúk és compound path gyűrűk kezelése.
- [x] renderer.js a path-adat előállítását az új tiszta szerializálóra delegálja.
- [x] Canvas 2D és Three.js render adapterek, egységes render contract; a zoomfüggetlen szerkesztői kezelőpontok a meglévő SVG UI-adapter feladata marad.

### M07.5 – Interaction és szerkesztési parancsok (első rész)
- [x] Az InteractionCore opcionális beginGesture hookot hív, így az adapter a legelső módosítás előtt teljes dokumentum-pillanatképet rögzíthet.
- [x] js/interaction/adapters/vectorEngine.js: VectorEngine-hez kötött move/rotate/resize interakciós adapter.
- [x] Egy befejezett gesztus egyetlen Engine Undo-lépést hoz létre; a megszakított gesztus pontos dokumentum-pillanatképet állít vissza.
- [x] Csomópont-hozzáadás/törlés, Bezier-fogantyúk, billentyűzetes parancsok, touch/pinch navigáció és többobjektumos tranzakciók integrációja.
- [x] A lézeres editor dokumentum-életciklusa a VectorEngine példányon fut.

### M07.6 – Manufacturing / Toolpath pipeline (első rész)
- [x] A böngészős Canvas-szövegraszterizálás külön js/vector/adapters/browserTextRasterizer.js adapterbe került.
- [x] A generateToolpaths(objects, {rasterizeText}) függőséginjektálással DOM nélkül tesztelhető.
- [x] A köbös Bezier útvonalak rögzített 16 lépéses mintavételezés helyett adaptív Geometry Core lapítást használnak.
- [x] SVG importból származó objektumok, image/text raszteradapterek, nesting-sorrend, munkaterület-ellenőrzés és előzetes becslés a Vector/Manufacturing adapterláncban.
- [x] Gépfüggetlen gyártási pipeline szerződés és adaptertesztek (M09 Manufacturing Job v1).

### Új tesztcsomagok
- tests/vector-path-geometry.test.js
- tests/vector-viewport.test.js
- tests/vector-compound-path-geometry.test.js
- tests/vector-svg-path.test.js
- tests/vector-engine-interaction-adapter.test.js
- tests/vector-toolpath-pipeline.test.js

A fenti tesztek a npm run test:vector-engine parancsba kerültek. A legutóbbi CI-futásban a Vector Engine workflow egy adapter-pillanatkép visszaállítási teszten elbukott; a normalizálás által módosított alapértékek miatti eltérést javítottuk az exact snapshot restore használatával. A javítás utáni aktuális futás még ellenőrzés alatt áll. A 3D generator workflow korábbi hibája ugyanebből a közös tesztcsomagból eredt; az újrafuttatás eredményét külön ellenőrizni kell.

## 13. M07.7–M07.8 és M08 belépési feltétel

- M07.7 – A meglévő M06 Vector Document bridge megtartása; további SVG round-trip, 3D generátor és Parametric Studio integráció még hátravan.
- M07.8 – Teljes regresszió, nagy kontúr- és objektumszámú tesztek, régi projektek round-trip, CI és böngészős elfogadási tesztek. M07 csak ezek után zárható le.
- M08 – A repository jelenlegi dokumentációjában korábban nem volt rögzített M08 specifikáció. Javasolt következő tématerület: a közös Geometry/Vector Engine bekötése a Parametric 3D Studio és a 3D generátorok geometriai műveleteibe. Ez egyelőre előkészítési javaslat, nem elfogadott implementációs szerződés; az M07.8 lezárásakor a pontos M08 scope-ot rögzíteni kell.


## 14. M07.3.7–M07.8 – teljesítmény- és integrációs bővítés (frissítés)

- [x] M07.3.5 – Útvonal-normalizálás és nyílt/zárt útvonal-segédek.
- [x] M07.3.6 – CompoundPath geometriai adapter, közös 1e-8 mm alap-tolerancia.
- [x] M07.3.7 – 2D Boolean műveletek és miter/bevel/round offset; önmetsző inputok automatikus javítása továbbra sem támogatott.
- [x] M07.3.8 első része – 20 000 pontos útvonal és 4096 pontos compound ring stressz/regressziós fixture; a teszt a M07 workflow-ban lefutott.
- [x] M07.7 első része – js/vector/adapters/m06Engine.js közvetlen M06 → VectorEngine integráció. A már meglévő M06 adapter hozza létre a v9 Vector Documentet; az Engine ezt validálja. Nincs új adatmodell.
- [x] M07.7 – SVG import/export round-trip, M06→VectorEngine adapter és Parametric 3D Studio handoff.
- [x] M07.8 automatizált platform workflow-k és Chromium böngészős elfogadási tesztek; a kézi felhasználói elfogadás külön kapu.

M07 CI visszaigazolás: a 2026-12-14-i 634f0cdc commiton a külön M07 Vector Engine workflow sikeres. Ez a Vector Engine regressziós csomag eredményét igazolja, nem a teljes M07 vagy a böngészős elfogadás lezárását.


### M07.6 – Toolpath validálás és geometriai metrikák (új csomag)
- js/vector/toolpathMetrics.js – DOM-független toolpath-result validátor és geometriai metrikák.
- validateToolpathResult() ellenőrzi az útvonal-azonosítókat, műveleti módokat, menetszámokat, véges koordinátákat, zárt útvonalak pontszámát és raszter-metaadatokat.
- measureToolpathResult() külön méri a tényleges megmunkálási úthosszt és a szakaszok közötti utazási távolságot; összesített bounds-ot és objektum/művelet szerinti bontást ad.
- A VectorEngine validateToolpaths() és measureToolpaths() metódusokon keresztül teszi elérhetővé.
- A teszt: tests/vector-toolpath-metrics.test.js; bekerült a test:vector-engine regressziós csomagba.
- A külön M07 workflow a 2026-12-14-i 05f10f7 commiton sikeres volt.


### M07.3.7 – Boolean/Offset biztonsági előfeltételek (részben megvalósítva)
- [x] prepareBooleanOperand(): egyszerű, véges, nem nulla területű, önmetszésmentes gyűrű elővizsgálata.
- [x] offsetRing(): kifelé/befelé irányuló miter és bevel offset egyszerű gyűrűkhöz.
- [x] Önmetsző, degenerált és összeomlott befelé offset eredményeket invalidként jelöl; ilyen eredmény gyártási útvonalba nem adható tovább.
- [x] 2D Boolean union/subtract/intersect, többkomponensű eredmény és lyuktopológia; a polygon-clipping tényleges algoritmusára épülő geometriai regressziókkal.
- [x] Round join támogatott; [ ] önmetsző bemenetek automatikus feloldása és komplex offset-tisztítás. Az önmetsző bemenet jelenleg validációval elutasított.
- [x] Round join egyszerű zárt kontúrokon; [ ] robusztus görbe-offset és önmetszés-javítás.

### M07.7 – SVG export adapter (első rész)
- js/vector/svgDocument.js – Vector Document → SVG string tiszta, DOM-független exportja; méret, rétegsorrend, láthatóság, alap geometriai elemek, Bezier path, compoundPath even-odd lyukak és XML escape.
- js/vector/renderer.js exportSvg() – az új pure serializerre delegál, a régi függvényhívás kompatibilitása megmaradt.
- tests/vector-svg-document.test.js – Node környezetben, DOM nélkül teszteli az exportot.
- [x] SVG DOM-import adapter és Vector Document export/import round-trip a támogatott SVG elemekre; a teljes SVG/CSS specifikáció tudatosan nem cél.


### M07.5 – Transactionális parancsbusz (első implementáció)
- js/vector/commands.js – VectorCommandBus és bővíthető parancsregiszter.
- Beépített move/delete/duplicate/update parancsok több objektumon, egyetlen Engine tranzakcióval és egyetlen Undo-lépéssel.
- Billentyűparancs feloldás: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y, Delete/Backspace és 1 mm-es vagy Shift mellett 10 mm-es nyílbillentyűs mozgatás.
- A parancs futás után dokumentumvalidálást végez; hibás állapot esetén az Engine tranzakció rollbackel.
- tests/vector-command-bus.test.js – többobjektumos parancs, Undo, törlés, shortcut és rollback tesztek.
- [x] A parancsbusz bekötése a lézeres editor UI eseményeibe; node-edit és Bezier fogantyú parancsok.


## 2026-12-15 – M07.5 parancsbusz jogosultsági keményítés

- A beépített `move`, `delete`, `duplicate` és `update` parancsok kizárólag a VectorEngine által szerkeszthetőnek minősített objektumokon dolgoznak.
- Zárolt vagy rejtett réteg objektumai közvetlen parancshívással sem módosíthatók; a parancsok üres eredménnyel térnek vissza, és nem hoznak létre felesleges Undo-lépést.
- Új regressziók fedik a zárolt és szerkeszthető rétegek vegyes kijelölését.
- Ez célzott M07.5 keményítés, nem jelenti a CommandBus lézeres UI-integrációjának vagy a teljes M07-nek a lezárását.


## 2026-12-15 – M07.3.7 2D Boolean adapter – első implementáció

- Új `js/vector/polygonBoolean.js`: Vector Document `compoundPath` és GeoJSON MultiPolygon közötti DOM-független adapter.
- Támogatott műveletek: union, subtract/difference és intersect/intersection.
- A bemeneteket az M06 `validateCompoundPath()` ellenőrzi; a külső kontúrok és lyukak parent-kapcsolata megmarad a GeoJSON operandusban.
- Az eredmény több különálló compoundPath objektumként tér vissza; a külső/lyuk gyűrűk és szülőazonosítók validáltan épülnek fel. Az üres geometriai eredmény explicit `empty: true`, nem hibás kontúr.
- Választott backend: `polygon-clipping@0.15.7`, MIT licenc, Martinez–Rueda–Feito algoritmus. A könyvtár csak az első Boolean műveletnél töltődik be CDN-ről; a backend injektálható, így a core és a tesztek DOM-függetlenek.
- A tesztcsomag lefedi a bemeneti lyuktopológiát, a három művelet backend-leképezését, többkomponensű eredményt, üres eredményt és hibás bemenet/kimenet elutasítását.
- Fontos korlát: a mostani teszt backend-injektálási és adapter-szerződés teszt, nem az upstream könyvtár tényleges algoritmusának futtatása. A CDN-es valós böngészős integrációt és a teljes M07 CI futását külön ellenőrizni kell.
- A meglévő egyszerű miter/bevel `offsetRing()` változatlan maradt; komplex offset tisztítás és round join továbbra is nyitott.


### 2026-12-15 – M07.3.7 adapter CI-ellenőrzés
- A 2026-12-15-i `079b0a1c53950013e8cbac088c85357819325528` commiton a külön M07 Vector Engine workflow sikeres; a `test:vector-engine` részeként az új `vector-boolean-operations.test.js` teszt is lefutott.
- Ugyanezen a commiton a 3D generator, Laser vector editor, M06 image analysis és Platform UI workflow-k is sikeresek.
- A zöld CI az adapter-szerződés és a meglévő regressziók eredményét igazolja. A CDN-ről betöltött upstream polygon-clipping algoritmus tényleges böngészős futtatása, geometriai elfogadási fixture-ei és mobil/desktop UI-integrációja még hátravan.


### 2026-12-19 – M07.3.7 valódi Boolean backend regresszió
- A `polygon-clipping@0.15.7` rögzített, közvetlen projektfüggőség lett.
- A M07 CI a tesztfuttatás előtt telepíti a rögzített geometriai függőséget.
- A korábbi backend-mock tesztek mellett a valós upstream algoritmus is lefut: átfedő union/intersection, kivágott lyuk, diszjunkt multipolygon, érintkező él, több kivágó és meglévő donut topológia.
- A tesztek nettó területet, komponensszámot és lyukszerepet ellenőriznek.
- A böngészős alapértelmezett backend továbbra is a rögzített jsDelivr ESM URL-ről töltődik be; a Node regresszió a projektfüggőségből injektálja ugyanazt a könyvtárverziót.
- Ez a fejlesztés az algoritmust ténylegesen teszteli, de a teljes böngészős runtime és a manufacturing/editor elfogadási teszt továbbra is külön kapu.


## 15. 2026-12-19 – Editor / Engine integráció állapota

- A lézeres editor a dokumentumot a `createVectorEngine()` példányon keresztül birtokolja.
- Mentés/betöltés: `engine.serialize()` és `engine.loadProject()`.
- Undo/Redo: `engine.undo()` és `engine.redo()`; az editor a motor által visszaadott dokumentumreferenciát veszi át.
- Pointeres move/resize/rotate: `createVectorEngineInteractionAdapter`; egy befejezett gesztus egy Engine history tranzakció.
- A node mode/add/delete/close műveletek, a layer létrehozás/átnevezés/törlés/sorrend/láthatóság/zárolás/szín, valamint az objektum rétegbe helyezése már a publikus Engine API-t használja.
- A csoportosítás/felbontás, igazítás, lézerművelet-hozzárendelés, vászonméret-módosítás és tömeges törlés egy `engine.transact()` history lépés. A szöveg- és objektumtulajdonságok `engine.updateObject()`-on, a másolás `engine.duplicateObject()`-on fut.
- A rajzolás és import, node pointer-gesztus, raszter-előnézet és anyagteszt-mátrix most már Engine-tranzakciót vagy Engine snapshot-commitot használ. A projekt-/vászonmetaadatok és az aktív réteg kiválasztása is tranzakcióba került.
- A külön M07 Vector Engine, Laser Vector Editor és Platform UI workflow-k a 2026-12-19-i `6be159b` commiton sikeresek.
- **M07 még nem lezárt:** a teljes tranzakciós átállás, SVG import/export round-trip és böngészős/mobilos elfogadás nyitott.


### 2026-12-19 – Boolean eredményazonosítók
- A Boolean adapter korábbi, műveletek között ismétlődő `boolean-0` / `boolean-0-0` azonosítóit lecseréltük műveletenként egyedi, időbélyeg + növekvő sorszám alapú előtagra.
- A hívó explicit `idPrefix` értéket is adhat; az üres előtag elutasított.
- A külső kontúrok és lyukak azonosítói ugyanabból az egyedi objektum-előtagból képződnek, a lyuk `parentRingId` hivatkozása is ehhez igazodik.
- Új tesztek ellenőrzik az explicit előtagot, a külön műveletek közötti ID-ütközés elkerülését és az üres előtag elutasítását.


### 2026-12-19 – Egyedi ID regresszió javítása
- A műveletleképezési teszt explicit `idPrefix` értéket ad, így az ID-ellenőrzés determinisztikus marad a modul globális sorszámozásától függetlenül.
- A valós backend tesztek külön ellenőrzik, hogy két egymást követő művelet nem kap azonos objektum- vagy gyűrűazonosítót.


### 2026-12-19 – M07.7 SVG path import parser (első rész)
- Új `js/vector/svgPathParser.js`: DOM-független SVG path-data parser.
- Támogatott abszolút és relatív parancsok: M/m, L/l, H/h, V/v, C/c, S/s, Q/q, T/t, Z/z.
- A quadratic és smooth quadratic parancsok cubic Bezier fogantyúkká alakulnak; a cubic/smooth cubic fogantyúk szerkeszthető pont-metaadatként megmaradnak.
- Több alútvonalat külön visszaad, és a záró cubic szakasz első pontba visszatérő Bezier fogantyúját is megőrzi.
- Az SVG arc A/a parancsot jelenleg kifejezetten elutasítja.
- Ez még nem teljes SVG dokumentumimport: a DOMParser-alapú elem-/stílus-/transzformáció adapter és az editor round-trip bekötése következő M07.7 feladat.


### 2026-12-19 – SVG parser első CI javítása
- A normalizálás előtt a parser már nem tesz `undefined` fogantyúkulcsokat az egyszerű pontokra.
- A nem véges szám regresszió valódi túlcsorduló exponenciális értéket használ; az `Infinity` szöveg az SVG path nyelvben betű/parancs-tokenként értelmeződik.


### 2026-12-19 – M07.3.7 és M07.7 CI állapot
- A 2D Boolean adapter valódi polygon-clipping backenddel tesztelt; az egyedi eredményazonosítókra és lyuk-topológiára vonatkozó tesztek is bekerültek.
- A DOM-független SVG path parser M/L/H/V/C/S/Q/T/Z parancsokra készült el; a quadratic görbéket cubic Bezier handle-ekké alakítja, a záró cubic fogantyút is megőrzi.
- A M07 Vector Engine, 3D generator, Laser vector editor, M06, M09, Platform UI és MAIS workflow-k a 2026-12-19-i `deb9921` HEAD-en sikeresek.
- A böngészős SVG dokumentumimport adapter, az A/a ívparancs, az editor round-trip és a mobil/desktop elfogadási tesztek továbbra is nyitottak.


### 2026-12-19 – Editor Engine API migration tranche 1

- A lézeres editor gyakori node-szerkesztési, rétegkezelési, objektumtulajdonság- és többobjektumos műveletei a publikus VectorEngine API-n keresztül futnak, nem az alatta lévő dokumentumszolgáltatások közvetlen hívásával.
- Az editor-integrációs regresszióteszt kötelezően ellenőrzi az új Engine API belépési pontokat.
- A `241578db8df9f59d57f598f11ba12a128270ef7c` commiton a M07 Vector Engine, Laser Vector Editor, M06 image analysis, M09 Manufacturing Pipeline, 3D generator regression és Platform UI workflow-k sikeresek. A Pages deployment a dokumentáció frissítésekor még futott.
- Ez a fő editor-műveletek tranzakciós migrációját lefedi. M07 teljes lezárásához még SVG dokumentumimport teljesítése (path parser arc A/a és DOM/stílus/transzformáció), teljes round-trip, további közvetlen hozzáférések auditja, valamint böngészős/mobilos elfogadás szükséges.


### 2026-12-19 – Editor tranzakciós migráció tranche 2

- Az alakzat-, szöveg- és raszterkép-objektumok létrehozása a `engine.createObject()` API-ra került.
- A raszterfeldolgozás eredménye egy Engine snapshot alapján, egyetlen `recordExternalMutation()` lépésként kerül az Undo/Redo előzményekbe.
- A 25 mezős anyagteszt-mátrix egyetlen `engine.transact()` művelet.
- Az SVG import egy tranzakcióba fogja az összes importált alakzatot.
- A node pointeres szerkesztése élő előnézetet használ, majd a gesztus végén egyetlen `recordExternalMutation()` lépést rögzít.
- A M06 handoff import teljes tranzakciós átállítása és az összes közvetlen dokumentum-hozzáférés megszüntetése még nyitott.


### 2026-12-19 – Editor tranzakciós migráció tranche 3

- A M06 Vector Handoff import egyetlen `engine.transact()` műveletbe került; a réteg- és objektumlétrehozás, a vászonméret és az aktív réteg frissítése együtt visszavonható.
- A projekt nevének szerkesztése/mentése és az aktív réteg kiválasztása is az Engine tranzakciós határán keresztül történik.
- A M07 célzott CI és a Laser Editor ellenőrzés a `0f72fa1` commiton sikeres; az újabb M06 import- és metaadat-módosítások külön CI-futása még folyamatban van.
- A DOM-független SVG path parser már M/L/H/V/C/S/Q/T/Z parancsokat kezel; az A/a ív, a teljes SVG DOM import és a round-trip még nyitott.


## M10 – Vektorprofil-konverzió (2026-12-20)

- A `js/vector/vectorToCompoundProfile.js` a Vector Document v9 zárt alakzatait validált `compoundPath` profilokká alakítja.
- Támogatott bemenetek: rect, roundedRect, ellipse, polygon, star, zárt polyline, zárt Bezier és már létező compoundPath.
- A köríves alakzatok felbontása paraméterezhető; a Bezier-görbék adaptív flatteninget használnak megadott mm-toleranciával.
- A konverzió ellenőrzi a zárt kontúrt, véges koordinátákat, önmetszést, nulla területet, gyűrű- és lyuktopológiát; hibás profilt nem ad tovább.
- Megőrzi a dokumentum metaadatait, a forrásobjektum-azonosítót, nevet, réteget, csoportot, láthatóságot, zároltságot és forrástípust. A kimeneti compoundPath geometriai bounds mezőket is kap.
- A publikus `VectorEngine.convertToCompoundProfiles()` API tranzakcióként cseréli le a kiválasztott objektumokat; zárolt/rejtett objektum vagy réteg nem konvertálható. Undo/Redo támogatott.
- Tesztek: `tests/vector-to-compound-profile.test.js` – alakzattípusok, lyukak, forgatás, görbetolerancia, determinisztikusság, hibás bemenetek, metaadat-megőrzés, Engine-validáció, zárolás, Undo/Redo.
- A M10 automatizált kapuja a M07 Vector Engine és a 3D generator regressziós workflow része. A böngészős UI-elfogadás és az M11 tényleges mesh-regenerálás külön szakasz.


### 2026-12-20 – M10 CI és böngészős elfogadási eredmény

- A M07 Vector Engine regressziós workflow a M10 Engine API-val és Undo/Redo tesztekkel sikeres.
- A 3D generator regressziós workflow a M10 konverziós és a kapcsolódó parametrikus profil/regenerálási tesztekkel sikeres.
- A valós Chromium tesztben a M10 primitive → compoundPath konverzió, dokumentumvalidáció és Undo/Redo eset sikeres volt.
- A teljes M11–M14 böngészős workflow korábbi futása más, Manifold WASM runtime hibák miatt sikertelen lett; a M10 saját böngészős tesztje ettől függetlenül zöld. A Manifold import map verzióját 4.0.0-ra frissítettük, ennek új browser CI ellenőrzése folyamatban van.


## 11. M07 SVG parser és DOM-import bővítés – 2026-12-21

- Az A/a elliptikus ívparancs támogatott; a parser SVG endpoint-paraméterezésből legfeljebb 90 fokos köbös Bézier szegmenseket állít elő.
- Kezeli a relatív/abszolút íveket, elforgatott ellipsziseket, ismételt paramétercsoportokat, nulla sugarú egyenes szakaszokat és azonos végpontú üres íveket.
- A nagyív- és irányjelző kizárólag 0 vagy 1 lehet; hibás és nem véges bemenetet elutasít.
- Új js/vector/svgImport.js böngészős adapter: path, rect, circle, ellipse, line, polyline, polygon; csoportok, örökölt prezentációs attribútumok, inline style, viewBox és affine transform (matrix/translate/scale/rotate/skewX/skewY).
- A laser-vector SVG importja a közös adaptert hívja, az objektumok egyetlen VectorEngine tranzakcióban jönnek létre.
- A nem támogatott elemeket (például text/image/use, clipPath és szűrők) a rendszer figyelmeztetésben jelzi; ez nem teljes SVG/CSS implementáció. A külső stylesheet, font/text shaping, gradient/pattern festékek és a clip/mask/filter kompozitálás külön fejlesztési kör.
- Hozzáadott parser- és Playwright böngészős tesztek az ívparancsra, transzformációkra, stílusöröklésre és az editor importútvonalára.
- A commitok után a CI futtatása szükséges; a tesztforrás hozzáadása önmagában nem jelent elfogadott böngészős eredményt.


### 2026-12-21 – SVG import topológia, koordináták és editor-integráció

- Az SVG DOM adapter a viewBox user-unit koordinátáit a dokumentum fizikai méretére képezi le; a csoport- és elemtranszformációk egymásba ágyazva alkalmazódnak.
- A zárt SVG path több alútvonala egy compoundPath objektummá áll össze. A gyűrűk pont-bennefoglalt vizsgálattal outer/hole szerepet és parentRingId kapcsolatot kapnak, így a belső kivágások nem külön kitöltött alakzatként jelennek meg.
- Az egyszeres zárt path továbbra is szerkeszthető Bezier/polygon objektum marad; a többgyűrűs path lyukstruktúrája a Vector Document compoundPath sémáját használja.
- Az SVG importált objektumai egyetlen Engine-tranzakciót alkotnak. A Command Bus most már a nyílbillentyűs mozgatást is kezeli: normál lépés 1 mm, Shift mellett 10 mm.
- A Chromium elfogadási teszt ellenőrzi a path-íveket, viewBox koordinátákat, csoporttranszformációkat, örökölt stílusokat, lyuk-topológiát és a VectorEngine → SVG export → SVG import körutat.
- A tudatosan nem támogatott elemek továbbra is figyelmeztetéssel kimaradnak: szöveg/font shaping, raszterkép, külső CSS, gradient/pattern, clip/mask/filter és use hivatkozások. Ezért a támogatás kiterjedt, de nem a teljes SVG/CSS specifikáció.


## 2026-12-21 – SVG import/export és editor elfogadás bővítése

A korábbi M07.7 SVG adapter bővült M07.8 funkciókkal. A bővítés célja a gyakori, gyakorlatban használt SVG dokumentumok szerkeszthető vektorelemekre bontása, a nem biztonságos külső erőforrások letöltése nélkül.

### Újonnan támogatott import

- SVG `viewBox` és `preserveAspectRatio`: alapértelmezett `xMidYMid meet`, illetve `none`; a `slice` igazítási mód is a viewBox transzformáció része.
- Beágyazott egyszerű CSS: elem-, `.class`, `#id`, összetett `tag.class`/`tag#id` szelektorok, deklarációs kaszkád, prezentációs attribútumok, inline stílus.
- SVG szöveg: szövegtartalom, fontcsalád, méret, súly, dőlt stílus, horgony, baseline, kitöltés/körvonal és átlátszóság; a szöveg szerkeszthető `text` objektum marad.
- Beágyazott base64 PNG/JPEG/WebP/GIF/BMP képek; külső URL-t nem tölt le. Az eredeti képarány-beállítás megőrződik.
- Helyi `use` és `symbol` hivatkozások, `symbol viewBox`, x/y eltolás és ciklikus hivatkozásvédelem.
- Csoport- és elemtranszformációk, görbék, ívparancsok, compound path lyukstruktúrák.
- Kitöltés/körvonal átlátszóság, csoport-opacity, vonalvég és vonalcsatlakozás.
- A Vector Document normalizálás, editor renderer és SVG serializer megőrzi a fenti szöveg- és megjelenítési metaadatokat.

### Biztonság és ismert korlátok

- Külső kép/CSS/font erőforrás nem kerül letöltésre.
- A gradient/pattern paint server, filter, clipPath és mask hatás nem válik szerkeszthető geometriává; figyelmeztetéssel kimarad.
- A CSS szelektor támogatás szándékosan egyszerű: nincs teljes selector engine, pseudo selector, descendant/child selector vagy `@import`.
- A `tspan`/`textPath` tartalma egyszerű szöveggé vonható össze; a részszövegek eltérő formázása és a szöveg görbére fűzése nem teljesen megőrzött.
- A `symbol` saját viewBox-a támogatott, de az SVG specifikáció minden viewport/overflow/clip kombinációja nem. A `slice` méretezési/igazítási transzformáció kiszámított, de a viewporton kívüli geometria levágása nem teljesen modellezett.
- A támogatott elemekre törekszünk szerkeszthető, körbejárható import/exportra; a teljes SVG 1.1/2.0 és CSS specifikáció támogatása nem állítható.

### Automatizált elfogadási tesztek

Új Playwright csomag: `tests/browser/svg-editor-acceptance.spec.js`

- CSS kaszkád és szerkeszthető szöveg, projekt JSON mentés/betöltés és SVG round-trip.
- `defs/use/symbol` feloldás és ciklikus referencia elleni védelem.
- Beágyazott raster kép, forgatás, opacity, export és külső kép blokkolása.
- `preserveAspectRatio` meet/none geometriai ellenőrzés.
- A tényleges Laser Vector Editor UI-ban SVG import, egyetlen Undo/Redo tranzakció, `.lvp` mentés és SVG export.

Kézi elfogadási forgatókönyv: `M07 SVG Editor User Acceptance.md`; a tesztfájlok a `tests/browser/fixtures/` mappában találhatók.

**Lezárási szabály:** az automatizált CI sikeres futása szükséges, de nem helyettesíti a felhasználói tesztlap kitöltését. A fizikai lézergép/szeletelő elfogadás külön gyártási teszt.


## 2026-12-26 – M07.5 CommandBus editor-integráció, node-parancsok
- A lézeres editor objektum törlését, többobjektumos duplikálását és a Delete/Backspace, Ctrl/Cmd+Z, Ctrl/Cmd+Y billentyűparancsokat a VectorCommandBus kezeli.
- A csomópontműveletek külön tranzakciós parancsokat kaptak: `addNode`, `deleteNode`, `setNodeMode`, `toggleClosed`.
- A Bézier-szakasz felezőponti beszúrása de Casteljau felosztással történik; a két eredeti végpont és az új pont fogantyúi geometriailag pontosak maradnak.
- A zárt útvonal utolsó→első szakaszára is beszúrható pont; nyílt útvonal végpontja után nem engedünk érvénytelen indexet.
- A node parancsok a zárolt/rejtett rétegeket ugyanúgy tiszteletben tartják, mint az objektumparancsok.
- Új Node regressziók: de Casteljau geometria, undo, minimum pontszám, sarok/szimmetrikus mód, nyitás/zárás és zárolt réteg.
- Az editor UI regressziós teszt ellenőrzi, hogy a toolbar és a billentyűzetes/node műveletek a CommandBuson keresztül futnak.


## 2026-12-27 – M07 render adapterek és offset kerekített illesztés
- A js/vector/renderAdapters.js közös adapter-szerződést, Canvas 2D és injektált Three.js renderelést biztosít.
- A Canvas adapter támogatja a Bezier fogantyúkat, compoundPath even-odd lyukakat, rétegláthatóságot, szöveget és injektált raster-képfeloldást.
- A Three.js adapter ShapeGeometry/Line geometriát készít; a compoundPath lyukakat Shape.holes-ként őrzi meg, a nem támogatott text/image elemekre figyelmeztet.
- Az offsetRing most miter, bevel és round csatlakozást támogat. A round join a külső íveket legfeljebb 15 fokos lépésekre bontja; önmetsző offset továbbra is invalid és nem exportálható automatikusan.
- A render adapterek és a round offset új Node regressziókat kaptak.


## 12. Aktuális M07 audit és lezárási kapuk – 2026-12-28

- A meglévő `js/vector/engine.js` façade a Vector Document, objektum-, réteg-, kijelölés-, transzformáció-, history-, validációs, IO- és toolpath szolgáltatásokat fogja össze; a `js/vector/commands.js` a tranzakciós szerkesztési parancsokat biztosítja.
- A lézeres editor fő szerkesztési útvonalai Engine/CommandBus tranzakciókat használnak. A dokumentumreferencia kompatibilitási okból továbbra is elérhető; külső közvetlen mutáció nem támogatott szerkesztési API.
- A célzott M07 workflow a `fe18a18f1b10ada1a42bc7a907ec76aabe84e9d5` HEAD-en sikeres: https://github.com/zsopro/stl_generators/actions/runs/52341681091
- A jelenlegi automatizált tesztkör tartalmazza a Geometry Core, SVG parser/document/import, Boolean, offset-preflight, toolpath, CommandBus, render adapter és editor-integráció regresszióit.
- Az SVG import/export kiterjedt, de nem teljes SVG/CSS specifikáció: többek között a gradient/pattern paint server, filter, clipPath/mask kompozitálás és teljes tspan/textPath shaping továbbra is korlátozott. A nem támogatott elemekre nem állítható veszteségmentesség.
- Külön elfogadási kapu marad a kézi desktop/mobil SVG- és editorhasználat, valamint a fizikai lézergép próba. Ezeket a CI nem helyettesíti.



## 13. M07.6 toolpath-mérési regresszió – 2026-12-28

- A közös `js/vector/toolpathMetrics.js` a geometriai útvonalhossz mellett a két útvonal közötti gyorsjárati távolságot is méri.
- A zárt kontúr fizikai végpontja a kezdőpont, ezért a következő útvonal gyorsjárati távolságát ettől a ponttól kell számítani; a nyitott útvonal továbbra is az utolsó ponton végződik.
- A `tests/vector-toolpath-metrics.test.js` célzott regressziója ezt a zárt/nyitott végponti szerződést ellenőrzi. Ez a mérőmodul az M09 lézeres időbecslésének közös forrása.
