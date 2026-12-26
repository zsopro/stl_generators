# Modellbontó – fájl- és kapcsolatnyilvántartás

**Modul:** `MOD-STLG-MODEL-SPLITTING`  
**Branch:** `feature/multicolor-3mf`  
**Státusz:** tervezett könyvtárstruktúra; az alábbi fájlok még nem tekintendők implementáltnak.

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
