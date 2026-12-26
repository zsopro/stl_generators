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
