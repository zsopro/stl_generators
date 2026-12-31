# T00–T12 teljes felmérés és végrehajtási nyilvántartás

**Aktív ág:** `feature/multicolor-3mf`  
**Alap commit a felméréskor:** `e8d8da7b2abcf409129e1ca3d28cf986379d9266`  
**Állapot:** folyamatos végrehajtás; a szakaszok csak igazolt teszt és elfogadás után zárhatók le.

## 1. Vezetői összefoglaló

A repository 587 fájl-/könyvtárbejegyzést tartalmazó, nem csonkolt Git-fája alapján a projekt nem üres alap. Már létezik többek között:
- közös Generic Asset adatmodell és importadapter-rendszer;
- STL, 3MF, OBJ, PLY exporterek és glTF adapter;
- formátum-képességjegyzék;
- minőségellenőrző motor és mesh-javítási munkafolyamat;
- kép-, litofán-, dombormű- és portrédombormű-feldolgozás;
- parametrikus 3D szerkesztő, M11–M13 komponensek;
- vektoros/lézeres szerkesztő és gyártási pipeline;
- projekt/workspace, művelettörténet, exportkezelő;
- Node és Playwright tesztcsomagok.

**Döntés:** a T00–T12 program elsődleges feladata a meglévő komponensek szerződéses összekötése, hiányzó funkciók célzott implementálása és a hibás/hiányos útvonalak javítása. Nem készül párhuzamos új geometriai, import-, export- vagy minőségmotor.

## 2. Kategória- és menüstruktúra

A Műhely felső szintje maradjon rövid és stabil. A részletes eszközök a kategóriaoldalakon összecsukható csoportokba kerülnek.

| Fő kategória | Almenük / tartalom |
|---|---|
| Konvertálás | 3D fájlkonverzió; CAD konverzió; 2D és vektoros konverzió |
| Modellek és előkészítés | Import és javítás; konverzió és ellenőrzés; geometriai vizsgálat; gyártási előkészítés |
| 3D optimalizálás | Geometriaoptimalizálás; megjelenítés-optimalizálás; eszközoptimalizálás; teljesítményvizsgálat |
| Textúrák | Anyagok és színezés; UV és textúrák; gravírozási minták; fény és árnyék |
| Generátorok | Parametrikus tervezés; kép alapú 3D; feliratok; mintázás; jelölések; papírmodellek (később) |
| Nyomtatás | Nyomtatás előkészítése; szeletelés/G-code; kalibrációs tesztek; anyagok és profilok |
| Lézer | Munkatér; képelőkészítés; gyártási beállítások; gyártási előkészítés; kimenet/ellenőrzés; generátorok |
| Nézegetők | 3D modellek; 2D/vektoros fájlok; gyártási adatok |

A Textúrák alá tartozik az UV, atlasz, anyag, baked lighting és lightmap. Az impostor a 3D optimalizálás megjelenítés-optimalizálási csoportjába kerül. Az E-step és a nyomtatóhoz tartozó tesztmodellek a Nyomtatás / Kalibrációs tesztek csoportba tartoznak. A papermodellek/origami csak későbbi, tervezett bejegyzés; most nem készül hozzá generátor. A meglévő kulcstartó, litofán, dombormű és portrédombormű modulokat tovább kell használni.

## 3. Meglévő komponensek – forrásleltár

| Terület | Meglévő útvonalak | Terv |
|---|---|---|
| Katalógus/navigáció | `data/toolDirectory.json`, `js/toolDirectory.js`, `js/workshopNavigation.js`, `js/categoryPage.js` | Egyetlen katalógus-adatforrás; kategóriaoldali csoportosítás |
| Import/mesh | `js/meshImport.js`, `js/meshImportAdapters.js`, `js/genericAssetCore.js`, `js/genericAssetAdapters.js` | Közös Generic Asset szerződés; formátum- és attribútumvalidálás |
| Export | `js/exportManager.js`, `js/stlGenericExporter.js`, `js/threeMFGenericExporter.js`, `js/objExporter.js`, `js/plyExporter.js`, `js/gltfExporter.js` | A regiszter és a ténylegesen bekötött adapterek egyeztetése |
| Minőség/javítás | `quality_assessment_engine/**`, `js/meshRepair.js`, `js/intelligentMeshRepair/**` | Meglévő motor újrafelhasználása; független ellenőrzés és forrásvédelem |
| Kép/relief | `js/image/**`, `js/imageAnalysis*.js`, `js/generators/emboss/**`, `js/generators/lithophane/**`, `portrait-relief-studio/**` | Közös adat- és minőségi adapterek, algoritmusok megőrzése |
| Parametrikus CAD | `js/parametric3d/**`, `parametric-3d-studio/**` | M11–M13 forrásprofil-kapcsolat, geometriai validáció és szerkesztési előzmény |
| Vektor/lézer | `js/vector/**`, `js/interaction/**`, `js/manufacturing/**`, `laser-vector.html` | Közös dokumentum-/műveletmodell és gyártási preflight |
| Közös szerkesztő | `js/studioCore.js`, `js/studioWorkspace.js`, `js/studioState.js`, `js/studioNavigation.js`, `js/threeViewport.js` | Meglévő workspace és viewport képességek összehangolása |
| Tesztelés | `tests/**`, `.github/workflows/**` | Minden szakaszhoz egység-, integrációs és böngészős elfogadási kapu |

## 4. Szakaszok és tényleges állapot

Az állapotjelölések: **meglévő** = kód a repóban; **részleges** = van alap, de a teljes felhasználói munkafolyamat vagy elfogadás hiányzik; **tervezett** = még nem implementált; **blokkolt** = teszt vagy külső képesség miatt nem fogadható el.

| Szakasz | Tartalom | Felméréskori állapot |
|---|---|---|
| T00 | Leltár, kategóriák, menü, importgráf, dokumentáció | Részleges; kategória-almenük implementálva, teljes hívásgráf és böngészős ellenőrzés hátra |
| T01 | Konverziós adapter-regiszter, útvonaltervezés, veszteségjelzés, batch és validáció | Részleges; importregiszter és export manager létezik, az összes adapter útvonal és formátumpár nem kész |
| T02 | Geometriai/scene diagnosztika, méret, egység, attribútum és nyomtathatóság | Részleges; import/QAE/gyártási validáció létezik, egységes diagnosztikai felület és scene profiler hiányos |
| T03 | Parametrikus generátorcsalád | Részleges; parametrikus stúdió és néhány generátor létezik, a videóban látott teljes generátorkészlet nem igazolt |
| T04 | Kép/logó/szöveg alapú 3D | Részleges; litofán, dombormű, portrédombormű és vektoros integráció létezik; a teljes generátorkatalógus hiányos |
| T05 | Textúra, UV, atlasz, baked lighting, mesh-optimalizálás | Részleges/tervezett; anyag és szín alapok vannak, Lightmap Baker, impostor és LOD nem tekinthető késznek |
| T06 | Közös szerkesztői workflow | Részleges; workspace, state, history és viewport alapok vannak; modulok közti teljes, verziózott workflow-szerződés hiányos |
| T07 | Mobil, worker, memória, adaptív minőség | Részleges; worker-ek és reszponzív UI-k léteznek, teljes eszközmátrix és hardveres profilozás hiányzik |
| T08 | Origami/papermodellek | Későbbi; csak katalógusbejegyzés, implementáció nem része a jelen végrehajtásnak |
| T09 | Lézeres és rétegelt gyártás | Részleges; vektor/lézer/gyártási pipeline és modell-szeletelés létezik, végponttól végpontig elfogadás szükséges |
| T10 | Nyomtatókalibráció és tesztmodellek | Részleges; tesztlabor és nyomtatási modulok vannak, teljes kalibrációs készlet és mérési útmutató hiányos |
| T11 | Közös szerkesztő és modulok összekapcsolása | Részleges; meglévő Studio/workspace alapok, integrációs szerződések és teljes modul-routing hátra |
| T12 | Mobil/böngésző/gyártási elfogadási tesztek | Blokkolt; a korábbi CI futásban konkrét böngészős hibák vannak, ezeket javítani és újratesztelni kell |

## 5. Ellenőrzött CI-problémák a felméréskor

A `e8d8da7b` commiton:
- Platform UI regression: **sikeres**.
- M06 image analysis regression: **sikeres**.
- 3D generator regression: **sikertelen**, 106 tesztből 105 sikeres; egy teszt bukott. A pontos teszthiba kivonatolása és javítása szükséges.
- M14 browser/manufacturing acceptance: **sikertelen**, 23 teszt sikeres, 3 hibás:
  1. M13 Loft állomás második profiljának kiválasztása nem frissült `profile-2` értékre, `profile-1` maradt.
  2. Model-splitting browser tesztet az auth oldal loginra irányította, így nem jelent meg a régiólista.
  3. A model-splitting oldalon 360 px viewportnál vízszintes túlcsordulás jelentkezett.

Ezek nem tekinthetők a mostani fejlesztés okozta hibáknak pusztán azért, mert a jelenlegi commit tesztjeiben jelentek meg; a javítás előtt reprodukálni és a megfelelő felelősségi területhez rendelni kell őket. A hiba javítása után ugyanazt a workflow-t újra kell futtatni.

## 6. Végrehajtási sorrend és elfogadási feltételek

### T00 – Teljes audit
- [ ] HTML belépési pontok és script importok feltérképezése.
- [ ] Statikus/dinamikus JS importgráf.
- [ ] Katalógusok és lokalizációs források egységesítése.
- [ ] Duplikált funkciók és útvonalak feltárása.
- [ ] Mobil/desktop kategóriaoldal böngészős teszt.
- [ ] Fájl–funkció–teszt térkép lezárása.

### T01 – Konverzió
- [ ] A tényleges import/export adapterek egyetlen képességjegyzékben.
- [ ] Tartalom-alapú fájlazonosítás (nem kizárólag kiterjesztés).
- [ ] Konverziós útvonal csak ténylegesen elérhető adapterekből.
- [ ] Veszteségosztály és figyelmeztetések.
- [ ] Batch, megszakítás, progressz, hibánkénti eredmény.
- [ ] Export utáni visszaolvasás és validálás.

### T02 – Diagnosztika
- [ ] Közös geometriai jelentés: vertex, triangle, mesh, bounds, unit, normals, UV, materials.
- [ ] Topológiai vizsgálat QAE adapteren keresztül.
- [ ] Scene/render diagnosztika külön a nyomtathatósági vizsgálattól.
- [ ] Biztonságos automatikus javítás, forrásmodell érintetlenül hagyása.

### T03–T04 – Generátorok
- [ ] Generátor-regiszter és paraméterséma egységesítése.
- [ ] Csak a hiányzó generátorok implementálása; meglévő kulcstartó/relief/litofán újraírása tilos.
- [ ] Minden generátor: validált paraméterek, preview, export, QAE, magyar/angol felirat.
- [ ] Geometriai és gyártási korlátok ellenőrzése.

### T05 – Textúra és optimalizálás
- [ ] UV és atlasz szolgáltatás.
- [ ] Lightmap Baker: UV2, padding, overlap-check, bake, export és renderer-integráció.
- [ ] Impostor: nézetatlasz, albedo/normal/depth, shader, metaadat, minőségteszt.
- [ ] Mesh decimation és LOD: geometriai hibatűrés, attribútummegőrzés és összehasonlítás.
- [ ] Minden funkció teljesítmény- és memória-mérőszámokkal.

### T06 és T11 – Közös szerkesztő
- [ ] Verziózott Asset/Operation/Project szerződés.
- [ ] Forrás- és származtatott asset kapcsolata.
- [ ] Undo/redo és reprodukálható műveleti napló.
- [ ] Közös viewport és objektum-/rétegkezelés.
- [ ] Modulok közötti explicit input/output routing.
- [ ] Önálló eszköz és közös szerkesztő ugyanazt a motort használja.

### T07 és T12 – Eszköz és elfogadás
- [ ] Worker-alapú hosszú műveletek, cancellation és progress.
- [ ] Memóriafelszabadítás és korlátok.
- [ ] Telefon/tablet/desktop viewport tesztmátrix.
- [ ] Érintéses vezérlés és billentyűzetes elérhetőség.
- [ ] Valós STL/3MF/GLB/OBJ/PLY fájlok round-trip tesztje.
- [ ] Bambu Studio és LightBurn-kompatibilis gyártási kimenetek valós ellenőrzése.
- [ ] Minden releváns CI workflow zöld.

### T09 – Lézeres gyártás
- [ ] 3D rétegezés, lapelrendezés, kerf és illesztés.
- [ ] SVG/DXF kimenet validálása.
- [ ] Gyártási preflight, anyag és gépprofil.
- [ ] Valós tesztvágás és összeállítási elfogadás.

### T10 – Nyomtatási kalibráció
- [~] E-step, flow, hőmérséklet, retrakció, PA, overhang, bridging, tűrés. Megvan: méretpontossági kocka, hőmérséklet-torony, visszahúzási torony, anyagáramlási fal, áthidalási teszt (`js/printerCalibrationRegistry.js`). Hiányzik: E-step, PA, stringing, input shaping, overhang.
- [x] A tesztek generálása a Nyomtatás / Kalibrációs tesztek menüben – `printer-calibration.html`, katalógusbejegyzés `live` (2026-12-31).
- [ ] Egyértelmű mérési és beállítási útmutató.
- [ ] Eredmény rögzítése és profilhoz kapcsolása.

## 7. Formátumígéretek és korlátozások

A menü nem ígérhet minden formátumpárra konverziót. STL/3MF/OBJ/PLY/glTF/GLB import vagy export csak az adott irányra létező és tesztelt adapter alapján jelölhető elérhetőnek. STEP/IGES natív CAD/B-rep konverziót nem szabad háromszöghálós exporttal összetéveszteni. FBX, USD/USDZ, BLEND, AMF, SOLIDWORKS és G-code csak akkor kerülhet aktív opcióba, ha tényleges adapter, licenc/függőség, teszt és veszteségjelzés rendelkezésre áll.

## 8. Működési szabály

- Nem jelölünk késznek pusztán menübejegyzést vagy üres oldalt.
- Nem ígérünk olyan exportot, amelyhez nincs adapter.
- Nem írjuk újra a már működő modulokat.
- A UI meglévő vizuális szerződése és mobil használhatósága megőrzendő.
- Minden módosítást teszt, fájltérkép és rövid changelog követ.
- A T12 program lezárása csak teljes CI és gyártási elfogadás után mondható ki.
