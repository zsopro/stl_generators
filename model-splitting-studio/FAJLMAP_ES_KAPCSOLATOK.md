# Modellbontó – fájl- és kapcsolatnyilvántartás

**Modul:** `MOD-STLG-MODEL-SPLITTING`  
**Branch:** `feature/multicolor-3mf`  
**Státusz:** tervezett könyvtárstruktúra; az alábbi fájlok még nem tekintendők implementáltnak.

## F0-val igazolt meglévő kapcsolódási pontok

| Forrásfájl | Igazolt felelősség | Modellbontó-kapcsolat / korlát |
|---|---|---|
| `js/genericAssetCore.js` | Generic Asset v1, mm, több mesh, material/triangle material, vertex color, UV, normál, transform | Elsődleges mesh-adatbázis; nem készül új párhuzamos mesh-contract. |
| `js/studioAssetAdapters.js` | Generátor/import/Three.js adapterek | Import adapter mezővesztése (vertex color/UV/normál) javítandó; Three.js adapter anyagkezelése korlátozott. |
| `js/meshImport.js`, `js/meshImportAdapters.js` | Mesh import és formátumfelismerés | STL/3MF/OBJ/PLY/GLTF/GLB available státusz; AMF/STEP/IGES planned. Round-trip bizonyítás szükséges. |
| `js/threeViewport.js` | Three.js viewer, Generic Asset renderelés | Meglévő viewer újrafelhasználandó; brush/picking bővítési szerződés még auditálandó. |
| `js/intelligentMeshRepair/`, `quality_assessment_engine/adapters/meshGeometryAdapter.js` | Topológiai/geometriai diagnosztika | IMR elemző újrahasználható; a QAE baseline nem fed le minden gyárthatósági metrikát. |
| `js/manufacturing/manufacturingWorkflow.js` | Gyártási preflight, becslés, export és QAE | A meglévő workflow-t kell adapterezni. |
| `js/stlGenericExporter.js`, `js/threeMFGenericExporter.js`, `js/threeMFValidator.js` | Generikus STL/3MF export és validáció | A bontott assembly round-trip és színmegőrzés még nem igazolt. |
| `model_assembly_inspector_selector/core/assemblyDataContract.js` | Assembly Contract v2 | Egységadapter szükséges a Generic Asset mm szerződéséhez. |
| `js/undoManager.js`, `js/editorHistory.js`, `js/projectRepository.js` | History és projektmentés | Bontási tranzakciók integrációja még szerződéses feladat. |
| `data/toolDirectory.json`, `locales/hu.json`, `locales/en.json` | Fő eszköznavigáció és fordítások | Két külön munkamód itemként, meglévő kategóriában; pontos ID/státusz az F0 lezárásakor rögzítendő. |

## Tervezett fájltérkép

| Tervezett útvonal | Felelősség | Kapcsolat / miért szükséges |
|---|---|---|
| `model-splitting-studio/README.md` | Termék- és architektúraspecifikáció | A modul belépési pontja és közös szerződése |
| `model-splitting-studio/FEJLESZTESI_SZAKASZOK.md` | F0–F12 ütemterv | Szakaszok, függőségek és elfogadási kapuk |
| `model-splitting-studio/FAJLMAP_ES_KAPCSOLATOK.md` | Fájl- és függőségi térkép | Megakadályozza a párhuzamos/duplikált Core-ok létrehozását |
| `model-splitting-studio/ADATMODELL.md` | Part, CutPlan, Joint, Assembly, CalibrationProfile szerződések | Core és export közös adatmodellje |
| `model-splitting-studio/ALGORITMUSOK.md` | Topológiai/geometriai/színalgoritmusok | Elemzőmotor és bontási tervező |
| `model-splitting-studio/ILLESZTESEK_ES_KALIBRACIO.md` | Kötések, hézagok, anyag/gép profil | Gyártható illesztések |
| `model-splitting-studio/TESTSTRATEGIA.md` | Fixture-ek és elfogadási tesztek | Minőség és regresszió |
| `model-splitting-studio/ADR/` | Architekturális döntések | Jelentős technikai választások nyomon követése |

## Tervezett forráskönyvtárak
`core/`, `analysis/`, `segmentation/`, `cutting/`, `planning/`, `joints/`, `calibration/`, `assembly/`, `validation/`, `io/`, `ui/`, `tests/fixtures/`.

## Kapcsolódó meglévő modulok

| Kapcsolódó modul | Kapcsolat | Újrafelhasználási szabály |
|---|---|---|
| Generikus Asset Core / Studio Asset Adapters | Bemeneti mesh, anyagok, egység és metaadat | Ugyanazt a szerződést használja; nem készül második asset-modell |
| ThreeViewport / közös viewer | 3D megjelenítés és interakció | Adapteren keresztül bővül, nem új viewer motor |
| Mesh Import Workspace | STL/3MF/OBJ/GLB betöltés | Import adaptert használja |
| Mesh Repair | Hibás háló diagnosztikája és javítása | Közös diagnosztika, nincs másolt repair algoritmus |
| Quality Assessment Engine | Minőségi/gyárthatósági pontozás | Közös validációs szerződés; QAE tényleges implementációs státuszát ellenőrizni kell |
| Unified Manufacturing Pipeline | Gép-/anyagprofil és gyártási job | Profil és validációs API összehangolása |
| STL/3MF Export | Alkatrész és assembly export | Meglévő export adapterek bővítése |
| Project Store / History | Mentés, verziózás, Undo/Redo | Közös tranzakció és projektmentés |

## Fájlszintű bizonyítási szabály
Egy fájl csak akkor kap `module_id=MOD-STLG-MODEL-SPLITTING` értéket a központi registryben, ha létrejött és a tartalma/importkapcsolata ellenőrzött. Egy tervezett fájl nem kaphat implementált vagy verified státuszt. A meglévő Core-fájlok a saját moduljukhoz tartoznak; a bontó modul csak függőségi/reuse kapcsolatot kap. A központi projekt-separation-helper registryben külön modulrekord és később bizonyítékos fájlrekordok szerepelnek.

## Frissítési szabály
Minden új forrásfájl létrehozásakor ugyanabban a fejlesztési lépésben frissítendő:
1. ez a fájltérkép;
2. a projekt fő `fajlterkep.md` fájlja;
3. a központi `module_registry.json`;
4. a központi `file_registry_stl_generators.json` csak ellenőrzött blob SHA-val;
5. dependency/reuse registry csak tényleges import vagy igazolt használat esetén.


## F0 kockázatok és megoldandó szerződések

1. **Színadat-vesztés az adapterrétegben:** a Generic Asset támogat szín- és attribútummezőket, de a jelenlegi import adapter ezek egy részét nem viszi tovább. F1 csak az adapter és a round-trip tesztek javítása után kezdhető színmegőrzést garantáló módon.
2. **Egységütközés:** Generic Asset mm, Assembly Contract v2 forrás-egység. Egyetlen explicit, tesztelt konverziós határ szükséges; a koordinátákat nem szabad csendben átértelmezni.
3. **QAE-lefedettség:** a baseline topológiai diagnosztika nem azonos a teljes nyomtathatósági vizsgálattal. A nem támogatott méréseket „nem ellenőrzött” állapotként kell közölni.
4. **Viewer-képességek:** a meglévő viewer Generic Asset megjelenítésre képes, de az ecsetes kijelöléshez szükséges raycast/pick, face adjacency és selection overlay API-kat külön kell auditálni.
5. **Két felhasználói mód, egy motor:** a UI útvonalak különállók, az adatmodell, history, vágó/illesztőmotor és validáció közös. A szín- és geometriai elemzők adapterként csatlakoznak.


## F0 adapterjavítási napló



### F0 – adapterjavítások és CI-validáció (2026-12-26)

**Kódban elvégzett javítások:**

1. `js/studioAssetAdapters.js:createAssetFromImportedMesh()` már átadja a normál-, UV- és vertex-color puffereket a Generic Asset v1-nek. Megőrzi a háromszög-anyagindexeket, az import figyelmeztetéseit, textúra-referenciáit, az assembly-part metaadatokat és a forrás koordinátarendszer leíróit.
2. A 0..1 közötti normalizált színcsatornákat a Generic Asset által megkövetelt 0..255 byte-tartományra alakítja; a már 0..255 tartományú csatornákat változatlanul hagyja.
3. Az ismert forrásegységeket mm-re konvertálja (m, cm, inch, ft és mm). Ismeretlen egységnél a numerikus értéket mm-ként kezeli, de explicit figyelmeztetést és `unitAssumed` metaadatot ad. Gyártási folyamatban ezt a figyelmeztetést a felhasználó felé kötelező megjeleníteni; későbbi UI-feladat az egység megerősítése/importkorrekció.
4. `createAssetFromThreeObject()` már megőrzi a Three.js normál-, UV- és csúcsszín-attribútumait, a többanyagú geometry group hozzárendeléseket és a group metaadatokat. A normálokat a világtranszformáció inverz-transzponált 3×3 mátrixával transzformálja; szinguláris mátrixnál hibával leáll.
5. A `data/toolDirectory.json` katalógusban a két külön munkamód átkerült az AI 3D kategóriából a Háló kategóriába. A meglévő item ID-k változatlanok maradtak a hivatkozások kompatibilitása érdekében; a címek a tényleges feladatot nevezik meg, az AI csak opcionális segédként szerepel.

**Új tesztlefedettség:**
- Generic Asset import: normál/UV/szín/anyag/textúra-metaadat megőrzése.
- Byte-színcsatornák változatlan megőrzése.
- Three.js attribútum- és többanyagú group megőrzés.
- m → mm egységkonverzió és assembly metaadat megőrzése.
- Ismeretlen egységhez figyelmeztetés.

A célzott tesztmátrix és a teljes 3D regressziós futás a GitHub Actions alatt fut. Amíg minden releváns job nem sikeres, F0 nem zárható le.

**Nyitott F0-feladatok:** a valós, többobjektumos fixture-fájlok round-trip tesztje; az importált assembly hierarchiájának első osztályú Generic Asset/Assembly adaptere (jelenleg a forrás metaadat megőrződik, de nem válik automatikusan szerkeszthető közös assembly dokumentummá); viewer picking/brush API audit; a forrásvideók tényleges követelményfeldolgozása; CI hibák elhárítása.



### F0 – adapterfüggőségek szétválasztása

A CI-ben igazolt tesztelhetőségi hiba miatt a generikus mesh adapterek külön `js/genericAssetAdapters.js` modulba kerültek. Ez a fájl kizárólag a Generic Asset Core-tól függ, nem tölti be a Generator Studio Core-t vagy annak Three.js buildláncát. A `js/studioAssetAdapters.js` megtartja a generátor-specifikus `createAssetFromStudioModel()` funkciót, és kompatibilitási re-exportot ad a generikus adapterekhez. Az import/javító munkaterület közvetlenül a független adaptert használja. Ez csökkenti a modulcsatolást és lehetővé teszi a mesh import/adapter tesztek futtatását a generátor Three.js függősége nélkül.


## F0 – kijelölési szerződés

- `model-splitting-studio/MODELL_KIJELOLESI_ES_ECSET_SZERZODES.md`: a ThreeViewport fölé tervezett közös picking/selection adapter és intelligens ecset/régiónövesztés adat- és működési szerződése. F3 megvalósítási alap, nem kész implementáció.

## Megvalósított algoritmusmag fájljai

- `model-splitting-studio/core/modelSplittingCore.js`: determinisztikus mesh-topológia, régiónövesztés, geometriai/szín szerinti régiók, kijelölésműveletek, részmesh-kinyerés, vágásjelölt, kötésterv, kalibráció, exploded transzform és gyárthatósági előellenőrzés.
- `model-splitting-studio/core/ModelSplittingController.js`: közös geometry/color/combined/manual munkamenet, Undo/Redo, ecset, régiók, exportálható részmesh.
- `tests/model-splitting-core.test.js`, `tests/model-splitting-controller.test.js`: algoritmus- és controller-regresszió.
- `.github/workflows/model-splitting-core.yml`: célzott Node.js 22 CI.
- `package.json` `test:model-splitting`: dedikált ellenőrzési parancs, az általános `npm test` végére is bekötve.

- `model-splitting-studio.html`: közös, két módból megnyitható felhasználói munkafelület.
- `model-splitting-studio.js`: import, ThreeViewport face-picking/overlay, brush, régiókezelés, síkvágás, STL/3MF export, illesztés, kalibráció és előellenőrzés UI-kötése.
- `js/threeViewport.js`: Generic Asset face-picking és nem exportálható kijelölési overlay.

- Topológiai szomszédság geometriai élkoordinátákból, vertex color határ és mm-alapú ecsetsugár: `core/modelSplittingCore.js`.


## Zárt vágás és csap/furat integráció

- modelSplittingCore.js: vágási kontúrhurkok követése, belső hurkok kezelése, earcut trianguláció, zártság/non-manifold/degenerált ellenőrzés, integrált round-pin csap és vakfurat geometria.
- model-splitting-studio.js: kötésterv tárolása és átadása a következő vágásnak; zárt vágott felek STL/3MF exportja csak sikeres topológiai ellenőrzés után.
- tests/model-splitting-core.test.js: zárt kocka két félre vágása, nyitott forráskontúr elutasítása, tényleges csap/vakfurat és zárt topológia regressziós tesztje.


## Színhatár menti belső felületek

- `js/meshLoopCaps.js` (közös): kontúrkövetés, beágyazás, kontúrpont-megőrző háromszögelés; használja a síkvágás és a színfelosztás.
- `js/regionSolidPartition.js` (közös): tetszőleges felületi régiók zárt testekre bontása átmenő vágással vagy betéttel.
- `quality_assessment_engine/adapters/meshSelfIntersectionAdapter.js`: `findFocusedIntersections()` az újonnan generált lapokhoz.
- `model-splitting-studio/core/modelSplittingCore.js`: `extractSplitPlanParts()` nyitott színrégiónál a közös felosztót hívja.
- `tests/region-solid-partition.test.js`: geometriai, hibaági és színmegőrzési tesztek.


## Összeillesztett, többszínű 3MF

- `js/threeMFGenericExporter.js` (közös): `assembly` opció – a hálók 3MF komponensként egyetlen build itembe kerülnek.
- `js/threeMFValidator.js` (közös): komponenshivatkozások ellenőrzése és számlálása.
- `model-splitting-studio/core/modelSplittingCore.js`: `createAssemblyAsset()` – alkatrészekből egyetlen Generic Asset; a széthúzott nézet és az összeillesztett export közös alapja.
- `model-splitting-studio.js`: „Összeillesztett 3MF (egy fájl)” gomb, letöltés előtti visszaolvasó ellenőrzéssel.
- `tests/helpers/xmlDomParser.js` (közös teszt-segéd): minimális DOMParser a böngészőre írt validátorok Node-tesztjeihez.
