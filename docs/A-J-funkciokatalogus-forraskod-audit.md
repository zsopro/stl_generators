# A–J funkciókatalógus – forráskód-megfeleltetési audit

**Ág:** `feature/multicolor-3mf`  
**Cél:** a korábban elfogadott A–J specifikáció minden funkcióját a tényleges kódhoz, menühelyhez és tesztelési állapothoz kötni.  
**Fontos:** a forrásfájl megléte önmagában nem jelenti a teljes felhasználói funkció elkészültét. A státuszok konzervatívak; csak ténylegesen ellenőrzött képesség nevezhető késznek.

## Státuszértelmezés

- **Működő alap** – konkrét algoritmus vagy adapter létezik és tesztfájl is van; ez még nem feltétlenül teljes, publikált felhasználói eszköz.
- **Részleges** – a fő technológiai alap megvan, de a teljes felhasználói folyamat, UI, integráció vagy teszt hiányzik.
- **Hiányzik** – a katalógusbejegyzés/terv megvan, de a konkrét implementáció nem található a vizsgált ágban.
- **Későbbi** – szándékosan nincs a mostani fejlesztési körben.

## A. Fájlkonvertálás

**Tervezett hely:** Műhely → Konvertálás; az import/javítási útvonalak a Modellek és előkészítés kategóriában.

| Funkció | Forrás / bizonyíték | Állapot |
|---|---|---|
| Formátumképesség-jegyzék | `js/conversion/formatRegistry.js`, `tests/conversion-format-registry.test.js` | Részleges, központi jegyzék megvan |
| STL/3MF import | `js/meshImport.js`, `js/meshImportAdapters.js` | Működő alap |
| OBJ/PLY import | `js/meshImportAdapters.js`, `tests/mesh-import-adapters.test.js` | Működő alap |
| STL/3MF/OBJ/PLY export | `js/exportManager.js`, `js/stlGenericExporter.js`, `js/threeMFGenericExporter.js`, `js/objExporter.js`, `js/plyExporter.js` | Működő alap; Export Manager regisztrálja |
| glTF/GLB import/export adapter | `js/gltfExporter.js`, `js/threeGltfAdapter.js`, `js/exportManager.js`, `js/exportManagerUI.js`, `js/parametric3d/studioBootstrap.js` | Import és export adapter megvan; a közös Export Managerbe és a Parametric Studio export UI-ba bekötve. A GLTFExporter böngészős függőséget igényel. |
| AMF, STEP, IGES | `formatRegistry.js` | Hiányzik; CAD esetén B-rep kernel szükséges |
| FBX, USD/USDZ, BLEND, SOLIDWORKS | `js/exportManager.js` formátumdefiníciói | Hiányzik; csak tervezett formátumdefiníció, nincs exporter |
| Automatikus felismerés | `js/meshImportAdapters.js` | Részleges; kiterjesztés alapján történik, tartalom-alapú sniffing és megbízható MIME-fallback nem teljes |
| Veszteségjelzés és kompatibilitás | `formatRegistry.js`, `exportManager.js` | Részleges; korlátozások és exporttervezés létezik, teljes UI-s figyelmeztetési lánc auditálandó |
| Batch konvertálás, előzmények | vizsgált konverziós fájlokban nincs igazolt teljes workflow | Hiányzik / további feltárás |

**Megjegyzés:** az STL, 3MF, OBJ és PLY export alapértelmezetten regisztrált. A glTF/GLB adapter a böngészős Three.js regisztráción keresztül kerül a közös Export Managerbe; a Node-tesztekhez függőség-injektált regisztráció készült. A glTF/GLB csak olyan felületen jelenik meg, ahol a Three.js és a GLTFExporter függőség ténylegesen regisztrálva van. Az AMF, FBX, USD/USDZ, BLEND és natív CAD formátumok továbbra is tervezettek.

## B. 3D modellvizsgálat és diagnosztika

**Tervezett hely:** Műhely → Modellek és előkészítés → Import és javítás / geometriai vizsgálat.

| Funkció | Forrás / bizonyíték | Állapot |
|---|---|---|
| Érvénytelen indexek, nem véges koordináták és attribútumhosszak | `js/meshRepair.js`, importvalidátorok | Működő alap |
| Nyitott élek, határhurkok, nem-manifold élek | `quality_assessment_engine/adapters/meshGeometryAdapter.js`, IMR elemző | Működő alap |
| Degenerált és duplikált háromszögek | QAE geometry adapter, `js/meshRepair.js` | Működő alap |
| Nem használt csúcsok, komponensek, winding konfliktusok | QAE geometry adapter | Működő alap |
| Háromszög-alak, élhossz- és részletes metrikák | `meshGeometryDetailAdapter.js` | Működő alap |
| Konzervatív javítás, sík határhurkok lezárása | `js/meshRepair.js` | Részleges; nem általános automatikus mesh-helyreállítás |
| Javítás előtti/utáni összehasonlítás, eredményjelentés | QAE results/workflow, `js/importWorkspace.js`, `meshQualityDiagnosticPanel.js` | Az alapellenőrzéskor és az ellenőrzött javítás után is megjelenik a QAE panel; a jelentés korlátait és a nem kalibrált pontszámot jelzi |
| Falvastagság, önmetszés, shell-orientáció | QAE coverage explicit unsupported jelölése | Hiányzik / nem támogatott |
| Mértékegység és fizikai méret | importadatokban van unit/bounds, teljes validációs profil szükséges | Részleges |
| Térfogat, felület, nyomtathatóság | részben QAE/manufacturing alapok | Részleges; nem szabad teljes nyomtathatósági minősítésként kommunikálni |

## C. 3D optimalizálás

**Tervezett hely:** Műhely → 3D optimalizálás. A `3D eszközoptimalizáló` első verziója már élő menüpont és böngészős oldal (`mesh-optimizer.html`); jelenleg attribútumkímélő hálótisztítást végez. A LOD, impostor és valódi polygon reduction ettől elkülönülő, még hiányzó fejlesztés.

| Funkció | Forrás / bizonyíték | Állapot |
|---|---|---|
| Duplikált/degenerált háromszögek eltávolítása és attribútumkímélő csúcsösszevonás | `js/meshOptimization.js`, `mesh-optimizer.html`, `js/meshOptimizerStudio.js`, `tests/mesh-optimization.test.js` | Első, használható tisztítási workflow elkészült; nem végez élösszevonásos decimálást |
| Mesh decimation / polygon reduction | a jelenlegi `meshOptimization.js` szándékosan nem végez geometriai élösszevonást | Hiányzik; külön, geometriai hibakorlátos decimator szükséges |
| LOD generálás | nincs igazolt LOD pipeline | Hiányzik |
| Impostor atlasz (albedo/normal/depth, 64–256 nézet) | nincs igazolt generátor/shader pipeline | Hiányzik |
| Mesh merge, instancing, draw-call optimalizálás | nincs igazolt teljes eszköz | Hiányzik |
| Scene profiler és memória benchmark | nincs igazolt önálló eszköz | Hiányzik |
| Forgatható bemutató / GIF | a közös viewport megléte önmagában nem igazolja az exportot | Részleges / hiányzik az exportworkflow |

## D. Textúra- és anyagfeldolgozás

**Tervezett hely:** Műhely → Textúrák. Ezt a kategóriát nem szabad más főmenübe szétszórni. Az UV0 alapdiagnosztika algoritmusa, pozitív területű háromszögátfedés-vizsgálata és böngészős oldala élő a Textúrák menüben (`uv-inspector.html`). Az UV unwrap/atlasz/UV2 és baked lighting nem kész.

| Funkció | Forrás / bizonyíték | Állapot |
|---|---|---|
| Anyag- és színadatok kezelése | Generic Asset / glTF adapterek és viewer oldali anyagok | Részleges |
| Raszterképek feldolgozása | `js/image/imagePipeline.js` | Működő alap, képelőkészítésre |
| Textúra-atlasz, UV island packing | nincs igazolt komplett atlasz/packing modul | Hiányzik |
| UV0 buffer, tartomány, degenerált háromszög és korlátozott sweep-line UV-háromszögátfedés vizsgálat | `js/texture/uvToolkit.js`, `uv-inspector.html`, `js/uvInspectorStudio.js`, `tests/uv-toolkit.test.js` | UV0 és háromszög-átfedés diagnosztika élő menüpontként elérhető; UV-sziget-packing, padding és bleeding továbbra sem támogatott |
| Normal map, AO textúra | nincs igazolt komplett textúrageneráló workflow | Hiányzik |
| Baked Lighting / Lightmap Baker, UV2, GLB + PNG | nincs igazolt teljes implementáció | Hiányzik |
| Anyagkönyvtár és textúra-optimalizáló UI | katalógusban tervezett, önálló működő eszköz nincs igazolva | Hiányzik |

## E. Parametrikus 3D generátorok

**Tervezett hely:** Műhely → Generátorok → Parametrikus tervezés.

| Funkció | Forrás / bizonyíték | Állapot |
|---|---|---|
| Parametrikus alapprimitívek és scene dokumentum | `js/parametric3d/primitiveGeometry.js`, `sceneDocument.js`, Studio | Működő alap |
| Újrahasználható paraméteres komponensek | `js/parametric3d/componentLibrary.js` | Működő alap |
| Sketch és geometriai kényszerek | `sketchEditor.js`, `sketchConstraints.js` | Részleges / M12 tesztcsomag |
| Sweep és Loft | `sweepLoft.js`, `m13Editors.js` | Részleges / M13 tesztcsomag |
| Vektorprofil–mesh kapcsolat és újragenerálás | `profileMeshBinding.js`, `profileMeshRegenerator.js` | Működő alap |
| Doboz, fogaskerék, zsanér, gomb, rács, gyroid, spirál stb. teljes katalógusa | generátorcsaládonkénti önálló UI és export nincs igazolva | Részleges / hiányzó generátorok |
| Telefonállvány, adapter, csatlakozó, elszívóadapter, bélyegző, cookie cutter, maszk | nincs minden elemhez külön, tesztelt generátor | Hiányzik |

## F. Képből és grafikából 3D modell

**Tervezett hely:** Műhely → Kép és Generátorok → Kép alapú 3D.

| Funkció | Forrás / bizonyíték | Állapot |
|---|---|---|
| Képelőfeldolgozás, elemzés | `js/image/**`, `js/imageAnalysis*.js` | Működő alap |
| Dombormű és süllyesztett kép | `js/generators/emboss/**` | Működő alap |
| Litofán | `js/generators/lithophane/**` | Működő alap |
| Portré dombormű | `portrait-relief-studio/**` | Működő alap |
| Vektorprofilból 3D | `js/vector/vectorToCompoundProfile.js`, `js/parametric3d/vectorGeometryIntegration.js` | Működő alap |
| Logóból 3D és általános raszterből zárt test | részben vektoros/relief alapok | Részleges |
| Szövegből 3D általános generátor | meglévő kulcstartó szövegfunkciója nem azonos az általános szövegmodell-generátorral | Részleges |
| Kontúr- és alakzatfelismerés teljes 3D workflow | M06 vektoros felismerés van, általános kép→3D pipeline hiányos | Részleges |

## G. Lézeres és rétegelt gyártási eszközök

**Tervezett hely:** Műhely → Lézer. A nyomtatási rétegezés külön a Nyomtatás kategória része.

| Funkció | Forrás / bizonyíték | Állapot |
|---|---|---|
| Vektoros dokumentum, geometria és szerkesztés | `js/vector/**`, `laser-vector.html` | Működő alap |
| Raszteres képelőkészítés | `laser-image-wizard.html`, `js/image/imagePipeline.js` | Működő alap |
| Toolpath generálás és optimalizálás | `js/vector/toolpathGenerator.js`, `routeOptimizer.js`, metrics | Működő alap |
| Gyártási validáció, becslés, preflight és export | `js/manufacturing/**` | Működő alap |
| Rétegvastagság-alapú 3D szeletelés, illesztők, lapra rendezés | model splitting nem egyenértékű teljes rétegelt gyártási pipeline-nal | Részleges / hiányos |
| Anyagvastagság, kerf kompenzáció, gépprofil, szimuláció | egyes gyártási profilok vannak, teljes lézeres felület nem igazolt | Részleges |

## H. Nyomtatási kalibráció és minőségellenőrzés

**Tervezett hely:** Műhely → Nyomtatás → Kalibrációs tesztek.

**Állapot 2026-12-31:** a `print-calibration` katalógusbejegyzés `live`, és a `printer-calibration.html` oldalon keresztül elérhető (`js/printerCalibrationStudio.js`). Az oldal a meglévő `js/printerCalibrationRegistry.js` öt modelljét kínálja (méretpontossági kocka, hőmérséklet-torony, visszahúzási torony, anyagáramlási fal, áthidalási teszt), a közös sémavezérelt paraméterűrlappal, 3D előnézettel és a közös Export Manageren át STL/3MF/OBJ/PLY exporttal. Böngészős elfogadási teszt: `tests/browser/printer-calibration-acceptance.spec.js`.

Továbbra is hiányzik: E-step, stringing, pressure advance, input shaping, overhang és tűrésvizsgálat generátora, a mérési útmutató, valamint az eredmények profilhoz kötése.

A projektben létezik gyártási pipeline és tesztlabor infrastruktúra, a katalógus korábban a teljes kalibrációs csoportot `planned` jelöléssel mutatta. A tényleges E-step, flow, hőmérséklet-torony, retraction, stringing, pressure advance, input shaping, bridging, overhang, tűrés és méretpontossági generátorokat egyenként kell azonosítani, UI-hoz kötni és elfogadási teszttel igazolni. Jelen auditban a teljes készlet nem tekinthető késznek.

## I. 3D megjelenítés és export

**Tervezett hely:** Műhely → Nézegetők; a mentés/letöltés a közös Export Manageren keresztül.

| Funkció | Forrás / bizonyíték | Állapot |
|---|---|---|
| Közös 3D viewport és kamera | `js/threeViewport.js`, Studio | Működő alap |
| STL/3MF/OBJ/PLY export | Export Manager négy konkrét regisztrált exporterrel | Működő alap |
| glTF/GLB exporter adapter | `js/gltfExporter.js` | Részleges; teljes export-manager bekötés nem igazolt |
| 3D modell összehasonlítás, GIF export | nincs igazolt egységes eszköz | Hiányzik |
| Közös export UI és validáció | `js/exportManager.js`, export UI és tesztek | Részleges / modulonként ellenőrizendő |
| SVG/DXF megjelenítés és toolpath/G-code viewer | vektoros viewport létezik; általános viewer útvonal nem igazolt | Részleges |

## J. Későbbi papírmodellezés

**Tervezett hely:** Generátorok → Papírmodellek – később.

Papermodellek, origami, 3D-ből papírsablon, hajtás/ragasztás jelölés, számozás, lapelrendezés és összeállítási útmutató: **későbbi fejlesztés**. Ezekhez ebben a végrehajtási körben nem készül implementáció.

## Katalógus és tényleges elérhetőség – megállapítások

1. A `data/toolDirectory.json` jelenlegi katalógusa 9 fő kategóriát és számos `planned` bejegyzést tartalmaz. A `live` jelölés csak menüelérési állapot; nem teljes funkcionális tanúsítvány.
2. A Textúrák, 3D optimalizálás, Nyomtatás és Nézegetők kategóriákban sok eszköz jelenleg tervként szerepel. Ez több ponton helyes, mert a hozzájuk tartozó teljes eszköz/UI nincs implementálva.
3. Néhány már létező motor vagy algoritmus nem kapott önálló menüutat. Ezeket a meglévő modulok újraírása nélkül kell bekötni.
4. A katalógus jelenlegi `live/planned` modellje nem fejezi ki a `részleges`, `fejlesztés alatt` és `tesztelt` állapotot. Ezt külön, kompatibilis metaadattal kell bővíteni; a menü működését nem szabad egy nem támogatott státuszértékkel eltörni.
5. A következő implementációs prioritás: konverziós jegyzék és exporter-regiszter konzisztencia; közös diagnosztikai panel QAE adapterekkel; majd a meglévő parametric/manufacturing/image/vector eszközök valódi menüútvonalai és elfogadási tesztjei.

## Következő elfogadási kapuk

- Minden `live` elemnél a cél URL vagy action létezzen, betöltődjön és legyen legalább egy releváns tesztje.
- Minden `planned` elemnél legyen világos, hogy hiányzó algoritmus, hiányzó UI, hiányzó integráció vagy külső függőség miatt tervezett.
- A formátumjegyzék írási/olvasási státusza egyezzen a tényleges adapterekkel.
- A QAE eredmény soha ne adjon `pass` minősítést, ha a lefedettség hiányos vagy az elemzés megszakadt.
- A gyártási export csak sikeres preflight után legyen engedélyezett.
- Mobil, desktop és böngészős elfogadási tesztek nélkül a menü- vagy UI-funkció nem tekinthető lezártnak.
