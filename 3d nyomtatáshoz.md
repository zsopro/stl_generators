# 3D nyomtatáshoz – projektállapot, kódaudit és fejlesztési terv

**Felülvizsgálat dátuma:** 2026-12-10  
**Vizsgált repository:** `zsopro/stl_generators`  
**Vizsgált ág:** `feature/multicolor-3mf`  
**Hatókör:** a 3D nyomtatási és általános 3D stúdió kódja; a lézeres szerkesztő és a `js/vector/` modulcsalád szándékosan kimarad az auditból.  
**Dokumentum célja:** a jelenlegi tényleges kódállapot, a korlátozások és a következő fejlesztési lépések egyetlen, karbantartható alapdokumentumban való rögzítése.

> **Státuszszabály:** a „megvalósított” azt jelenti, hogy a kód jelen van. A „forráskódban ellenőrzött” statikus ellenőrzést jelent. A „tesztelt” csak konkrét tesztfuttatás vagy felhasználói teszt után használható. A böngészőben, mobilon, szeletelőben vagy nyomtatón nem ellenőrzött funkciót nem nevezünk késznek.

---

## 1. Vezetői összefoglaló

A projekt túllépett az eredeti, kizárólag Litofán/Dombormű célú prototípuson. Jelenleg egy böngészőben futó, modulárisodó 3D munkakörnyezet alapjai állnak rendelkezésre, amelyben már megtalálható:

- a meglévő Litofán és Dombormű generátor;
- közös Studio Core modelladat- és hálóépítési határ;
- Three.js-alapú 3D nézet és 2D előnézet;
- bináris STL- és színes 3MF-export;
- export előtti diagnosztika és 3MF ZIP/XML-validáció;
- STL/3MF import és opcionális hálójavítás külön munkafelületen;
- helyi projekt-adattár és projektkezelő felület;
- magyar/angol lokalizáció, katalógus és nyolc fő kategóriás termékstruktúra;
- külön AI 3D Stúdió felületi prototípus és kéréskontraktus;
- több új generátor-aloldal előkészítése, köztük a kulcstartó-készítő.

**Összkép:** a legfontosabb alaprétegek nagy része már kódban van, de a projekt még nem tekinthető teljes, egységes 3D platformnak. A következő fejlesztési ciklusnak nem újabb, egymástól független funkciók gyors hozzáadásáról kell szólnia, hanem a meglévő alapok stabilizálásáról, tesztelhetőségéről, a közös adatmodellek tisztázásáról és az alkalmazásvezérlő további moduláris bontásáról.

A legfontosabb elv: **egy új eszköz ne sajátítsa ki a közös működést, hanem jól meghatározott adapteren keresztül csatlakozzon a közös platformhoz.**

## 2. Termékcél és elfogadott architektúra

A hosszú távú cél egy nemzetközi, mobilon és asztali gépen is használható, AI-támogatott 3D tervező-, generáló- és nyomtatás-előkészítő platform.

A jelenlegi termékstruktúra nyolc fő kategóriája:

1. AI 3D
2. 3D generátorok
3. Textúrázás és UV
4. Háló és nyomtatás-előkészítés
5. 3D nyomtatási generátorok
6. Konverzió
7. Nézegetők
8. Lézer

A lézeres kategória a jelen dokumentum auditjának nem része.

### 2.1. Rögzített architekturális alapelvek

- Mobil-első, reszponzív webalkalmazás.
- JSON-alapú eszközkatalógus és HU/EN lokalizáció.
- Kliensoldali geometriaépítés ott, ahol ez ésszerű; szerveroldali fiók-, kvóta-, fizetés- és hosszú háttérfeladat-kezelés a későbbi platformfunkcióknál.
- A generált STL/3MF fájlokat nem szükséges projekt-előzményként eltárolni, ha a forrás és a beállítások alapján reprodukálhatók.
- A generátorok saját algoritmusa maradjon külön modulban; a közös Core validálja és egységes határon adja át a modelladatot.
- A geometriai algoritmus, a megjelenítés, az export és a diagnosztika legyen egymástól elkülöníthető.
- A javítás soha ne történjen észrevétlenül: legyen opcionális, jelentett, és az eredeti bemenet maradjon változatlan.
- A generátor és a saját export-ellenőrző ne ugyanazt a hibás feltételezést használja; az exportált fájlt függetlenül vissza kell olvasni.
- A terv, a megvalósított, a tesztelt és a korlátozott állapotot minden dokumentációban külön kell jelölni.

### 2.2. Közös platformrétegek – célarchitektúra

A hosszú távon fenntartható felosztás:

1. **App Shell:** navigáció, aktív eszköz, munkamenet, globális állapot és életciklus.
2. **Studio Core:** közös modell-/asset-szerződések, geometriai validáció, háló-adatmodell és közös műveleti interfészek.
3. **Generator Adapters:** Litofán, Dombormű, kulcstartó és későbbi generátorok saját paraméterezéssel és algoritmussal.
4. **Geometry & Mesh Services:** alakzatok, maszkok, rácsok, hálóépítés, hálódiagnosztika, javítás és transzformációk.
5. **Viewport Services:** Three.js megjelenítés, kamera, kijelölés, anyagok, segédnézetek.
6. **Import/Export Services:** formátumonkénti adapterek, validátorok, fájl-visszaolvasás.
7. **Project Services:** verziózott projektadat, mentés, betöltés, migráció és későbbi távoli adattár.
8. **Diagnostics & Tests:** különálló ellenőrzők, tesztadatok, regressziók és reprodukálható jelentések.
9. **Platform Services (később):** hitelesítés, jogosultság, kvóta, fizetés, háttérfeladat, AI-provider és közösségi szolgáltatások.

Ezek logikai rétegek. Nem szükséges minden réteghez azonnal sok apró fájlt létrehozni; a szétválasztásnak valós felelősségi határt kell követnie.

---


## 2.3. Univerzális Mesh Repair és formátumadapter-architektúra

**Elfogadott fejlesztési döntés (2026-12-11):** a hálójavítás közös, formátumfüggetlen Mesh Repair motorra épül. A fájlformátumok külön importáló és exportáló adaptereken keresztül kapcsolódnak a közös geometriai adatmodellhez. A javítási algoritmusokat nem másoljuk formátumonként.

### Adatfolyam

1. Formátumfelismerés és biztonsági korlátok.
2. Formátumspecifikus importáló adapter.
3. Közös mesh-adatmodell (pozíciók, indexek, határok, anyag- és attribútum-metaadatok).
4. Közös diagnosztika és javítási pipeline.
5. Javítás utáni, lehetőség szerint független visszaellenőrzés.
6. Formátumspecifikus exportáló adapter és új fájl létrehozása.

Az eredeti bemeneti fájl változatlan marad. A javítás nem lehet észrevétlen: minden módosítás jelentésbe kerül, és csak sikeres visszaellenőrzés után engedélyezhető a letöltés.

### Formátumállapot

| Formátum | Import | Javítási adatmodell | Megjegyzés |
|---|---|---|---|
| STL | Megvalósított | Közös háló | Bináris és ASCII; mértékegység nem tárolódik |
| 3MF | Megvalósított | Közös háló | Anyag-hozzárendelések részben megőrzöttek; komponens/textúra-korlátok dokumentálandók |
| OBJ | Megvalósított | Közös háló | Geometria, UV, normál és anyagcsoport-nevek; külső MTL/textúra külön kezelendő |
| PLY | Megvalósított | Közös háló | ASCII és bináris little/big endian; XYZ és RGB alaptámogatás |
| glTF / GLB | Megvalósított adapter | Közös háló | Jelenet geometriája, transzformációk és alapanyagok; animáció/csontozás/textúra-visszaírás nem része a háló-javító adatmodellnek |
| AMF | Megvalósított | Közös háló | Sima és ZIP-es fájl; egység, térfogatok, konstellációk, anyagok és színek. Ívelt háromszög síkként, textúra és képletes szín nélkül. Export tervezett |
| STEP / IGES | Tervezett | Tesszellálás után | CAD B-rep konverzió szükséges; nem közvetlen háromszögháló-import |
| FBX / USD / USDZ | Tervezett | Adapter/tesszellálás után | Jelenet- és anyagkezelési különbségek miatt külön adapter |

**Fontos:** az importálás és az exportálás támogatása külön képesség. Attól, hogy egy formátum beolvasható, még nem állíthatjuk, hogy veszteségmentesen vissza is exportálható. A formátumonkénti korlátokat a felületen és az exporttervben is jelezni kell.

### Javítási adatmegőrzés

A javító pipeline-nak a geometriai topológia módosításakor is összehangoltan kell kezelnie a vertex attribútumokat (színek, UV-k, normálok) és a háromszög-szintű anyagazonosítókat. Újonnan létrehozott javítófelületek attribútumai csak dokumentált, biztonságos alapértéket kaphatnak; nem örökölhetnek véletlenszerű szomszédos anyagot.

### Következő fejlesztési lépések

- [MEGVALÓSÍTOTT, CI REGRESSZIÓTESZTTEL ELLENŐRZÖTT] Adapteralapú STL/3MF/OBJ/PLY/glTF/GLB importútvonal; közös fájlméret- és hálóméret-korlátokkal.
- [MEGVALÓSÍTOTT, CI REGRESSZIÓTESZTTEL ELLENŐRZÖTT] Javításkor a vertex színek, UV-k, normálok és háromszög-anyagindexek megőrzése.
- [MEGVALÓSÍTOTT, HELYI TESZTTEL ELLENŐRZÖTT – 2026-12-30] AMF importadapter: `js/amfImporter.js`, `tests/amf-import.test.js`.
- [MEGVALÓSÍTOTT, HELYI TESZTTEL ELLENŐRZÖTT – 2026-12-30] Visszaolvasás STL/3MF/OBJ/PLY/glTF/GLB exportnál: `js/exportReadback.js`, `tests/export-readback.test.js`. Geometriai eltérés blokkolja a letöltést, színeltérés figyelmeztet. A glTF/GLB ellenőrző szintetikus fájlokkal tesztelt; a valódi Three.js GLTFExporter böngészős próbája még hátravan.
- [NYITOTT HIBA] 3MF import: a 12 elemű transzformáció forgatási része transzponáltan érvényesül, nem mm egységnél pedig az eltolás nincs átváltva (`transformPoint`, `composeTransform`, `toMatrix4` a `js/meshImport.js`-ben).
- [KÖVETKEZŐ] AMF exportadapter.
- [KÖVETKEZŐ] Nagy hálókhoz Web Worker-alapú javítás és megszakítható folyamat.
- [KÉSŐBB] STEP/IGES tesszellálási szolgáltatás és CAD-specifikus ellenőrzés.


## 3. Jelenlegi repository és kódfelépítés

Az audit a `feature/multicolor-3mf` ág aktuális fájlfáján alapult. A JavaScript-állományokat a fájllista és az import/export kapcsolatok szintjén áttekintettem; a főbb modulok forrását célzottan is megvizsgáltam. A lézeres `laser-vector.html`, `css/laserVector.css` és `js/vector/*` nem része a részletes értékelésnek.

### 3.1. Aktív belépési pont és fő alkalmazás

- `index.html`: a fő alkalmazás belépési pontja; importmapen keresztül Three.js 0.169.0-t használ, és a `js/appShell.js` köré épül.
- `css/layout.css`: a fő Studio felület globális stílusai.
- `js/appShell.js`: az alkalmazás központi vezérlője. Összeköti az állapotot, a generátorokat, a nézetet, az Inspectort, a projektkezelést és az exportfolyamatokat.
- `js/studioState.js`: induló Studio-állapot.
- `js/studioNavigation.js`: felső navigáció és eszközváltás.
- `js/inspectorRenderer.js`: Inspector felület összeállítása.
- `js/inspectorController.js`: Inspector eseménykezelése és mezőszinkronizálása.
- `js/generatorRegistry.js`: jelenleg a Litofán és Dombormű generátormódok központi regisztere.
- `js/i18n.js`, `locales/hu.json`, `locales/en.json`: fordítási infrastruktúra.
- `js/themeSettings.js`: globális megjelenési téma.
- `js/undoManager.js`: 20 lépéses közös visszavonás/újra előzménykezelő.

**Értékelés:** az első moduláris határok már kialakultak, de az `appShell.js` még mindig nagy, több felelősséget tartalmazó vezérlő. A következő fontos refaktor nem újabb UI-részletek külön fájlba helyezése, hanem a felelősségek és az adatfolyamok további tisztázása.

### 3.2. Litofán és Dombormű – meglévő generátormotor

- `js/modelBuilder.js`: a képből származó modelladatok és magasságrácsok előállítása.
- `js/solidGeometryBuilder.js`: a szilárdtest-háló csúcsainak és háromszögeinek felépítése.
- `js/embossMeshBuilder.js`, `js/buildCoinReliefGrid.js`, `js/buildThicknessGrid.js`: Dombormű- és Litofán-specifikus rács-/hálóépítés.
- `js/shapeGeometry.js`, `js/shapeMask.js`, `js/getShapePolygonMm.js`, `js/isInsideShape.js`, `js/signedDistToShapeMm.js`, `js/distToPolygon.js`, `js/distToSegmentSq.js`: alakzatok, maszkok, kontúrok és távolságszámítás.
- `js/gaussianSmooth2D.js`, `js/smoothGrid.js`, `js/percentileSorted.js`, `js/edgeRefinement.js`: képfeldolgozási, simítási és rácssegédek.
- `js/mapPoint.js`, `js/computeLitLighting.js`, `js/buildPreview3DMesh.js`: koordináta-leképezés és előnézeti segédek.
- `js/colorPaletteOptimizer.js`, `js/updateColorPalette.js`: színpaletta-képzés és színkezelés.

A két eredeti generátor algoritmusai külön maradtak. A közös Core nem írja át őket, hanem szerződésen keresztül ellenőrzi a modelladatot és a hálóépítést.

### 3.3. Studio Core

`js/studioCore.js` jelenlegi szerepe:

- a Litofán/Dombormű modelladat-szerződés validálása;
- rácsméretek, kötelező tömbök, RGB-adatméret, mód és pozitív milliméteres méretek ellenőrzése;
- közös hálóépítési belépési pont;
- csúcskoordináták, háromszögindexek és indexhatárok ellenőrzése;
- befoglaló méretek kiszámítása;
- közös adapter a 3D előnézet és az STL/3MF export számára.

**Fontos korlát:** a jelenlegi Core-szerződés még a Litofán/Dombormű heightmap-alapú modelljéhez kötődik (`frontZ`, `backZ`, rácsok, maszk, vastagság és RGB-adatok). Ez nem általános, tetszőleges mesh- vagy AI-asset-szerződés. Ezt nem szabad úgy bővíteni, hogy az eredeti generátorok működése sérüljön.

A jövőben két külön, de összehangolt szerződés szükséges:
- a meglévő heightmap-generátorok stabil szerződése;
- egy generikus 3D asset/mesh szerződés az importált, AI-ból származó vagy más generátorral létrehozott modellekhez.

### 3.4. 3D nézet és 2D előnézet

- `js/threeViewport.js`: Three.js viewport, OrbitControls, anyagok, geometria-megjelenítés és hibakezelési/fallback útvonal.
- `js/preview2D.js`: 2D előnézeti panel.
- `js/renderLitPreviews.js`, `js/renderCoinPreviews.js`, `js/renderActive3D.js`, `js/draw3DMeshToCanvas.js`, `js/renderColorBackingCanvas.js`: előnézeti és megvilágítási segédek.

**Következő feladat:** a viewport szolgáltatás és a generátorok közötti interfész legyen dokumentált és stabil. A viewport ne tudja, hogy egy mesh Litofánból, Domborműből, importból vagy AI-ból származik; csak a megjelenítési szerződést kapja meg.

### 3.5. STL és 3MF export, validáció

- `js/stlExporter.js`: bináris STL Blob előállítása és opcionális letöltése.
- `js/threeMFExporter.js`: böngészőoldali 3MF ZIP/XML csomag előállítása, BaseMaterials és háromszög-anyagindexek kezelésével.
- `js/threeMFValidator.js`: ZIP központi könyvtár, EOCD, méretek, eltolások, CRC32, XML, hálóindexek és anyag-hozzárendelések ellenőrzése.
- `js/exportDiagnostics.js`: közös hálódiagnosztika, STL visszaolvasás és export előtti/utáni ellenőrzések.
- `js/exportDiagnosticsUI.js`: külön diagnosztikai ablak, tételes vizsgálati eredmények és javítási/letöltési folyamat.
- `js/inspectorController.js`: exportgombok bekötése a diagnosztikai munkafolyamatba.

**Állapot:** a forráskód alapján az export és az önellenőrzés megvalósított. A 3MF ZIP/XML validáció nem helyettesíti a külső szeletelő kompatibilitási próbát. A Bambu Studio, OrcaSlicer és PrusaSlicer tényleges megnyitása, filament-hozzárendelése és színhelyessége külön ellenőrzési feladat.

A BaseMaterials `displaycolor` önmagában nem jelent AMS-slot vagy nyomtatófilament-profil hozzárendelést.

### 3.6. Import és hálójavítás

- `js/meshImport.js`: bináris/ASCII STL és 3MF import közös `positions/indices` hálómodellbe; méret- és elemszámkorlátok, ZIP/CRC/XML-ellenőrzés, mértékegység-átváltás, transzformációk és szín-/anyagmetaadatok kezelése.
- `js/meshRepair.js`: degenerált és duplikált háromszögek eltávolítása, nem használt csúcsok tömörítése, valamint korlátozott, kis és közel sík határhurkok lezárásának kísérlete.
- `import.html`, `css/importWorkspace.css`, `js/importWorkspace.js`: külön importáló munkafelület forgatható 3D előnézettel, diagnosztikával és opcionális javítással.

**Korlátok és kockázatok:**
- A 3MF komponens-alapú objektumok első verzióban elutasításra kerülnek.
- A javító kis, közel sík határhurkokat próbál lezárni; ez nem általános topológiai javítómotor, és nem garantálja minden nyílás biztonságos kitöltését.
- A javítás eredményét minden esetben újra kell diagnosztizálni. A felhasználó számára láthatóan külön kell választani az eltávolítást, a lezárást és a kihagyott határhurkokat.
- A toleráns import részleges mentést tesz lehetővé, de az eredmény részleges voltát és a kihagyott elemeket nem szabad elrejteni.
- A 3MF import szín- és anyagmetaadatai megőrződnek, de a teljes szerkeszthető, komponens- és assembly-szintű 3MF projektmodell még nincs meg.

### 3.7. Projektkezelés és előzmények

- `js/projectRepository.js`: verziózott IndexedDB adattár; projektek mentése, listázása, betöltése és törlése; opcionális forráskép Blob tárolása.
- `js/appShell.js` és `js/studioNavigation.js`: projektkezelő felület és navigációs bekötés.
- A projektrekord beállításokat és forrásképet tárol; a generált háló és export újraépíthető.
- `js/undoManager.js`: munkameneten belüli 20 lépéses visszavonás/újra.

**Következő feladat:** a projekt-séma és a generátorparaméterek verziózása, migrációs tesztek, nagyobb képek és IndexedDB kvótahibák kezelése, valamint a projektadat és a munkamenet-állapot határának pontosítása. A későbbi felhasználói fiók/szinkronizálás külön remote repository adapter legyen, ne az IndexedDB modulba kerüljön bele.

### 3.8. Katalógus, kategóriaoldalak és lokalizáció

- `data/toolDirectory.json`: a nyolc kategória és az eszközök központi adatforrása.
- `js/toolDirectory.js`: asztali és mobil kategórianavigáció.
- `category.html`, `js/categoryPage.js`, `css/categoryPage.css`: kategóriaoldalak.
- `tool.html`, `js/toolPage.js`, `css/toolPage.css`: egyedi eszköz-előnézeti oldalak.
- `locales/hu.json`, `locales/en.json`, `js/i18n.js`: HU/EN fordítás.
- A gyökér `catalog.json` és `data/catalog.json` régebbi/eltérő katalógusstruktúrát is tartalmaz; a továbbiakban egyetlen, kijelölt adatforrás legyen az igazság forrása.

**Fontos:** az eszközkatalógusban szereplő „élő” vagy „kész” státusz csak a felület elérhetőségét jelenti, nem a teljes runtime-, export- vagy nyomtatási validációt.

### 3.9. AI 3D Stúdió

- `js/ai3DStudio.js`: bemeneti módok, kérésvalidáció és kéréskontraktus.
- `js/ai3DStudioUI.js`: referencia-kép helyi előnézete, prompt és felületi prototípus.
- `docs/ai-3d-studio.md`: termék- és műszaki alap.
- `docs/background-job-architecture.md`: szerveroldali tartós háttérfeladat-architektúra.

**Állapot:** a felületi prototípus és a kliensoldali kéréskontraktus megvalósított. Nincs AI inference backend, provider-integráció, hitelesített kvóta-/tokenfőkönyv, tartós queue vagy worker. A felület nem generál valódi 3D modellt és nem von le tokent.

A háttérfeladat-architektúra a következő AI-fejlesztés előfeltétele; nem szabad a böngészőoldali UI-ból közvetlenül provider API-t vagy titkos kulcsot hívni.

### 3.10. Kulcstartó-generátor

- `keychain.html`, `css/keychain.css`, `js/keychain.js`: önálló Three.js generátor.
- Több forma, méret, vastagság, furatpozíció és -átmérő, több különálló szövegsor, betűtípus- és színválasztás, egyedi X/Y felirat-eltolás, domború/sík szöveg, STL és 3MF export.
- A mobil felület külön összecsukható fejlécet, sticky viewert és közös keretezett fejléc+viewer csoportot használ.

**Állapot:** a funkciók a forráskódban megvalósítottak, a felhasználói visszajelzések alapján több mobil UI iteráción átestek. A legutóbbi groupbox átalakítás után a duplikált fejlécet eltávolítottuk és az egyedi ID-k számát forráskódban ellenőriztük. A tényleges mobil böngészős elrendezést, az STL/3MF exportot és a slicerben megjelenő eredményt továbbra is valós teszttel kell igazolni.

A kulcstartó jelenleg különálló implementáció; a későbbi generátoroknál érdemes közös szöveg-, alakzat-, furat-, anyag- és exportsegéd-szolgáltatásokat kialakítani, de csak a stabil közös szerződések meghatározása után.

### 3.11. Hibás STL tesztlabor

- `testlab.html`, `js/stlTestLab.js`, `css/stlTestLab.css`.
- Szintetikus modellből hibás STL/3MF változatokat készít; előnézetet és diagnosztikát ad.
- A hibainjektálási esetek közé tartoznak a degenerált/duplikált háromszögek, hiányzó felületek/nyitott részek, nem véges koordináták, hibás normálok, érvénytelen 3MF indexek és csonka fájlok.

**Állapot:** megvalósított fejlesztői tesztlabor. A vizuális jelölés nem minden esetben mutatja a pontos sérülés térbeli helyét; a csonka fájl például nem feltétlenül lokalizálható egyetlen háromszögre.

### 3.12. Régebbi vagy alternatív kódútvonalak

- `lito&dombor.html`, `js/main.js`, `js/initApp.js` és több korábbi segédmodul a repositoryban maradt.
- A fő aktív belépési pont az `index.html` → `js/appShell.js`.
- A korábbi fájlokat nem szabad automatikusan törölni: előbb import-/hivatkozás- és használati vizsgálattal meg kell állapítani, hogy van-e külső vagy régi belépési útvonal, és hogy mely modulok osztoznak aktív logikán.

---

## 4. Tesztelési és validációs állapot

### 4.1. Meglévő automatizált tesztalap

- `tests/regression.html`: külön böngészős regressziós tesztoldal.
- `tests/regression.js`: Studio Core, geometria, hálódiagnosztika, STL-visszaolvasás, import, javítás, undo/redo és további regressziós esetek.
- A tesztkészlet szintetikus geometriákkal dolgozik; a Three.js betöltéséhez CDN/internetkapcsolat szükséges.

A regressziós fájl a lézeres editorhoz is tartalmaz teszteseteket; ezek nem részei ennek a dokumentumnak és a lézeres auditnak.

### 4.2. Korábban felhasználó által végzett fájltesztek

A korábbi felhasználói teszteredmények alapján:
- csonka STL: import és javítás sikeres;
- csonka 3MF: toleráns import sikeres, javítás nem sikerült;
- érvénytelen 3MF vertex index: import elutasította;
- nem véges STL/3MF koordináták: import elutasította;
- nyitott felület STL/3MF: import és javítás sikeres;
- duplikált/degenerált STL/3MF: import és javítás sikeres.

Ezek valós felhasználói teszteredmények, de nem fedik le az összes fájltípust, méretet és geometriai esetet.

### 4.3. Még nem igazolt külső működés

- 3MF megnyitás Bambu Studio / OrcaSlicer / PrusaSlicer programban.
- Többszínű anyag- és filament-hozzárendelés.
- Exportált háló tényleges nyomtathatósága több szeletelőben.
- Teljes böngészős regresszió a fő Studio minden generátormódján.
- IndexedDB mentés/betöltés/törlés tartós mobilos tesztje.
- Mobil érintéses, orientációváltásos és alacsony memóriás teszt.
- Nagy hálók teljesítménye és memóriaigénye.
- AI backend és háttérfeladat-rendszer – még nincs implementálva.

**Következtetés:** a projektnek van használható tesztalapja és több konkrétan kipróbált import/javítás esete, de a fő kiadási kockázat most az, hogy a forráskód-szintű készültség és a valós, külső eszközökkel igazolt kompatibilitás nincs még teljesen összekötve.

---

## 5. Kiemelt kódaudit-megállapítások és technikai adósság

### 5.1. Moduláris architektúra – jó irány, de következetesíteni kell

A Studio Core, Inspector renderer/controller, generator registry, project repository, export diagnosztika és import modulok már helyes irányba mutatnak.

A fő fennmaradó probléma az, hogy az `appShell.js` továbbra is több felelősség központi gyűjtőhelye. A cél nem a fájlméret önmagáért való csökkentése, hanem a felelősségi határok kialakítása:

- `StudioSession`: aktuális projekt, forráskép, mód és dirty state;
- `GeneratorHost`: generátor adapter kiválasztása és életciklusa;
- `ProjectController`: mentés, betöltés, törlés, migráció;
- `ExportController`: diagnosztika és exportfolyamat;
- `ViewportController`: megjelenítési állapot és viewport-frissítés;
- `PaletteController`: paletta- és anyagbeállítások;
- `NavigationController`: navigáció.

Ezek külön modulok legyenek, de csak akkor váljanak le, ha az interfészük és az adatáramlásuk egyértelmű.

### 5.2. A Core-szerződés túl szűk az univerzális 3D platformhoz

A jelenlegi `studioCore.js` értékes közös belépési pont, de a heightmap-modellre épül. Nem alkalmas arra, hogy minden jövőbeli generátor, importált mesh és AI asset ugyanazt a speciális szerződést kényszerből használja.

**Javaslat:** külön `MeshAsset` vagy `StudioAsset` szerződés:
- `schemaVersion`, `assetId`, `source`, `units`;
- egy vagy több mesh: positions, indices, opcionális normals/UV;
- materials és textúra-hivatkozások;
- bounds és transzformációk;
- metaadatok és validációs jelentés.

A Litofán/Dombormű heightmap-szerződés maradjon változatlan, és adapter alakítsa át a közös asset-szerződéshez, ahol szükséges.

### 5.3. Generátor-regiszter jelenlegi korlátja

A `generatorRegistry.js` jelenleg csak a két eredeti módhoz szolgáltat definíciót. A következő verzióban a generátor-regiszternek ne csak feliratkulcsot adjon, hanem deklarálja:
- egyedi azonosító és verzió;
- bemeneti paraméterséma és alapértékek;
- paraméter-validáció;
- generálási belépési pont;
- eredmény-adatkontraktus;
- Inspector renderer/controller adapter;
- támogatott exportformátumok;
- tesztkészlet/ellenőrzési profil.

### 5.4. Különálló generátorok közös funkciói

A kulcstartó és a későbbi 3D szöveg, névtábla, QR, kiszúró, pecsét, alátét és egyéb generátorok között várhatóan ismétlődni fog:
- alakzatgenerálás;
- furat és kivágás;
- szöveg és betűtípus-kezelés;
- több szín/anyag;
- méret- és egységkezelés;
- előnézet;
- STL/3MF export.

Ezeket közös, tiszta függvényekből és adapterekből érdemes felépíteni. A generátor-specifikus UI ne kerüljön a geometriai motorba; a geometriai motor ne függjön a DOM-tól.

### 5.5. Fájl- és modulhigiénia

Az audit során az `edgeRefinement.js` blob végén a JavaScript függvény után egy dokumentációs/példakódrészlethez hasonló, idézőjeles blokk is látható volt. Ezt külön szintaktikai ellenőrzéssel kell megvizsgálni és – ha valóban a forrásfájl része – eltávolítani vagy külön dokumentációs fájlba tenni. A modul aktív használatát is ellenőrizni kell, mielőtt az aktív generálási útvonalhoz kapcsoljuk.

A repositoryban régebbi/alternatív fájlok és több katalógus-adatfájl is van. Minden fájl esetén külön jelölni kell:
- aktív belépési útvonalon van;
- csak teszt vagy fejlesztői eszköz;
- legacy/alternatív;
- tervezett, de még nem bekötött;
- biztonságosan eltávolítható (csak hivatkozásvizsgálat után).

### 5.6. Import és javítás – konzervatív működés megőrzése

A javító jelenlegi határhurkos lezárása csak kicsi, közel sík hurkokra korlátozott. A fan trianguláció nem általános megoldás tetszőleges konkáv vagy önmetsző nyílásokra. A későbbi fejlesztés során:
- minden lezárási kísérlethez külön diagnosztikai sor tartozzon;
- a lezárt felület normáliránya és manifold állapota újraellenőrzendő;
- az automatikus javítás legyen kikapcsolható;
- a javított háló ne írja felül az eredeti importot;
- a javítás utáni validáció sikertelensége blokkolja a „kész” állapotot.

### 5.7. 3MF kompatibilitás

A belső ZIP/XML ellenőrzés fontos, de nem elég. Külön tesztmátrix szükséges:
- egyszerű egyanyagú modell;
- több BaseMaterial;
- több színű háromszög-hozzárendelés;
- keret és felület külön anyaggal;
- kétoldalas modell;
- nagyobb háló;
- import → export → újraimport kör;
- legalább két külső szeletelő.

---

## 6. További fejlesztési lépések – javasolt sorrend

A következő sorrend a meglévő kódra és a korábban elfogadott hosszú távú tervre épül. Nem cél minden platformfunkciót egyszerre megvalósítani.

### 0. szakasz – Kód- és tesztalap stabilizálása

**Prioritás: azonnali**

1. Teljes JavaScript szintaktikai ellenőrzés az összes aktív, nem lézeres modulra.
2. Importgráf ellenőrzése: hiányzó, körkörös, árva és duplikált modulhivatkozások.
3. A `edgeRefinement.js` végének és aktív használatának ellenőrzése.
4. Régi és aktív belépési pontok szétválasztása; a legacy fájlok dokumentálása, nem elhamarkodott törlése.
5. A regressziós tesztoldal lefuttatása, a hibák javítása és a tesztlefedettség bővítése.
6. A dokumentációk (`projekt leirat.md`, `fajlterkep.md`, `tervezet a tovabbiakban.md`) szinkronizálása a tényleges fájlszerkezettel.

**Elfogadás:** minden aktív modul betölthető; nincs megmagyarázatlan importhiba; a tesztkörnyezet egyértelműen megkülönbözteti a sikert, figyelmeztetést és hibát.

### 1. szakasz – Studio Core és generátor-szerződés stabilizálása

**Prioritás: nagyon magas**

1. A jelenlegi Litofán/Dombormű szerződés változatlan regressziós védelme.
2. Generikus mesh/asset szerződés megtervezése külön verziózással.
3. A két eredeti generátor adapterezése a közös asset-szerződés felé, algoritmus-újraírás nélkül.
4. Generátor-regiszter bővítése paramétersémával, validátorral, renderelővel, generáló belépési ponttal és exporttámogatással.
5. Generátorfüggetlen paramétervalidáció, egységkezelés és hibajelentés.
6. Az Inspector és a viewport csak a deklarált szerződésen keresztül kommunikáljon a generátorral.

**Elfogadás:** egy új, egyszerű tesztgenerátor hozzáadható úgy, hogy az `appShell.js`-t és a meglévő Litofán/Dombormű algoritmust nem kell módosítani.

### 2. szakasz – App Shell és projektkezelés tisztítása

**Prioritás: magas**

1. Az `appShell.js` felelősségeinek fokozatos szétválasztása.
2. A projektadat és a futó munkamenet állapotának elkülönítése.
3. Verziózott projekt-séma, migrációs függvények és migrációs regressziótesztek.
4. IndexedDB CRUD, újratöltés, nagy fájl, kvótahiba és hibás rekord tesztje.
5. Mentés/mentés másként, megnyitás és törlés UI-állapotainak tesztje.
6. Későbbi távoli adattárhoz repository interfész, de backend még nem szükséges.

**Elfogadás:** egy projekt menthető, újratöltés után visszanyitható, migrálható és törölhető; a sikertelen művelet nem hagy félkész vagy sérült állapotot.

### 3. szakasz – Közös háló- és geometriai szolgáltatások

**Prioritás: magas**

1. Mesh-adatkontraktus és egységes bounds/transform kezelés.
2. Közös hálódiagnosztika: koordináták, indexek, degenerált és duplikált lapok, fel nem használt csúcsok, él-topológia, manifold és zártság.
3. Közös, különálló javítási pipeline, minden változtatás tételes jelentésével.
4. Alakzat- és szöveggeometriai szolgáltatások szétválasztása.
5. Nagy hálókhoz memória- és futásidő-korlátok, megszakítható feldolgozás.
6. Referencia-geometriák és határesetek automatizált tesztelése.

**Elfogadás:** az importált és generált mesh ugyanazt a diagnosztikai szerződést használja; a javítás eredménye önállóan újraellenőrizhető.

### 4. szakasz – Import/export és külső kompatibilitás

**Prioritás: magas**

1. STL export és visszaolvasás regressziós tesztjei.
2. 3MF ZIP/XML/mesh/material tesztek automatizálása.
3. Import → diagnosztika → opcionális javítás → export → visszaimport teljes kör.
4. Külső slicer tesztmátrix legalább Bambu Studio és OrcaSlicer környezetben, később PrusaSlicerrel.
5. Színek, anyagindexek, keretanyag, kétoldalas felületek és filament-hozzárendelés dokumentált tesztje.
6. Nagy fájlok és részleges/hibás fájlok tesztje.

**Elfogadás:** a belső validáció mellett legalább egy dokumentált külső szeletelőteszt igazolja az adott exportprofil működését. A támogatás csak az igazolt esetekre vonatkozhat.

### 5. szakasz – Generátorcsalád bővítése újrahasznosítható elemekkel

**Prioritás: közepes–magas**

A kulcstartó után a közös szolgáltatásokra épülő, jól körülhatárolt eszközök következzenek. Javasolt sorrend:
1. 3D szöveg / névtábla;
2. QR-kódos biléta;
3. poháralátét és egyszerű dísztárgyak;
4. kiszúrók, pecsétek és sablonok;
5. összetettebb parametrikus tárgyak.

Minden új generátor:
- saját paraméter- és geometriai modullal rendelkezzen;
- a közös generátor-regiszteren keresztül csatlakozzon;
- a közös viewportot és export szolgáltatásokat használja;
- külön regressziós tesztet kapjon;
- ne másolja le a meglévő generátor teljes export- és diagnosztikai kódját.

### 6. szakasz – AI 3D háttérfeladat-rendszer

**Prioritás: a Core és a projektkezelés után**

A már elkészült AI 3D kéréskontraktus és felületi prototípus után:
1. backend- és telepítési környezet kiválasztása;
2. adatbázis, privát objektumtár, tartós queue és worker;
3. hitelesített, jogosultság-ellenőrzött job API;
4. idempotens job indítás, státusz-visszakeresés és újracsatlakozás;
5. szerveroldali kvóta-/tokenfoglalás és jóváírás;
6. AI-provider kiválasztása licenc-, költség- és minőségellenőrzéssel;
7. generikus 3D asset adapter és nyomtatási validáció.

A kliens nem tárolhat hiteles kvóta-/tokenegyenleget, provider titkos kulcsot vagy a feladat végrehajtásához szükséges kizárólagos állapotot.

### 7. szakasz – Saját 3D szeletelő

**Prioritás: hosszú távú, külön motorprojekt**

A saját szeletelő elfogadott hosszú távú irány, de nem szabad a mostani generátorok mellé egyetlen nagy, összefonódott modulként hozzáépíteni.

Javasolt felosztás:
- mesh slicing és síkmetszés;
- kontúr- és lyukrendezés;
- falak és vonalszélesség;
- kitöltési stratégiák;
- felső/alsó rétegek;
- támaszok;
- nyomtató- és firmware-profilok;
- útvonal-köztes reprezentáció;
- G-code generátor és postprocesszor;
- független G-code parser/validátor;
- rétegenkénti vizualizáció és becslések.

Első változatban egyszerű, egyfúvókás FDM támogatás; utána támaszok, adaptív rétegek és többanyagú/többszínű nyomtatás.

**Elfogadás:** a generált útvonalat egy független parser visszaolvassa; a kimenet referencia-szeletelővel és felügyelt hardverpróbával összevethető.

---

## 7. Mit ne kezdjünk el még?

A hatékony fejlesztés érdekében jelenleg nem javasolt:

- több új generátort gyorsan, saját és egymástól eltérő exportmotorral hozzáadni;
- a Litofán/Dombormű algoritmusokat a Core kedvéért újraírni;
- az AI-provider integrációt a tartós háttérfeladat- és kvótarendszer előtt elkezdeni;
- a saját szeletelő fejlesztését a közös mesh-adatmodell, parser és tesztalap előtt elkezdeni;
- a 3MF-et slicer-kompatibilisnek nevezni külső teszt nélkül;
- legacy fájlokat törölni pusztán azért, mert első pillantásra nem látszanak az aktív importláncban;
- a javításokat automatikusan és visszavonhatatlanul alkalmazni.

---

## 8. Következő konkrét fejlesztési sprint

A leghatékonyabb következő munka egy stabilizáló sprint legyen, ebben a sorrendben:

1. **Teljes nem lézeres JavaScript szintaktikai és importgráf-ellenőrzés.**
2. **A `edgeRefinement.js` fájl gyanús végének célzott ellenőrzése**, mert a lekért forrásban a függvény után egy dokumentációs/példakód blokk is megjelent.
3. **A regressziós tesztkészlet futtatása és a hiányzó esetek hozzáadása**, különösen projektkezelésre, import/javításra és 3MF anyagindexekre.
4. **A Studio Core generikus asset-szerződésének megtervezése**, a jelenlegi Litofán/Dombormű szerződés változatlan megőrzésével.
5. **A generátor-regiszter bővítése és egy új, minimális próbagenerátor adapterezése**, hogy a modularitás a gyakorlatban is bizonyítható legyen.
6. **Az `appShell.js` első felelősségi szétválasztása**, csak a stabil interfészek után.
7. **Külső 3MF szeletelőteszt**, majd az eredmény dokumentálása.

A sprint végén legyen egy frissített fájltérkép, tesztjelentés és egy rövid döntési napló.

---

## 9. Fejlesztési fegyelem és kód-újrahasznosítás

Minden új modulnál kötelezően rögzítendő:

- pontos felelősség és mit nem csinál;
- bemeneti/kimeneti adatkontraktus;
- függőségek és importkapcsolatok;
- hibakezelés és erőforráskorlát;
- egység- és regressziós tesztek;
- aktív/legacy/tervezett státusz;
- UI-tól, DOM-tól és exporttól való függés;
- verziózási és migrációs igény.

Minden fejlesztési kör:
1. az aktuális ág és fájlállapot ellenőrzésével indul;
2. kis, jól körülhatárolt módosítást végez;
3. forráskód-ellenőrzéssel és releváns tesztekkel zárul;
4. a dokumentációt frissíti;
5. külön jelzi, mi lett megvalósítva és mi lett ténylegesen tesztelve.

A `main` ág és a különálló régi projekt-repository külön döntés nélkül nem módosítható.

## 10. Auditkorlátok

- Ez a felülvizsgálat a repository aktuális fejlesztői ágának fájllistáján, a modulok import/export kapcsolatain, a főbb forrásfájlok célzott olvasásán, valamint a meglévő projekt- és fejlesztési dokumentumokon alapul.
- Nem történt teljes böngészős futtatás, automatikus tesztfuttatás, külső slicerpróba vagy nyomtatási próba ebben az auditkörben.
- A lézeres szerkesztő és a `js/vector/*` modulok szándékosan kimaradtak.
- A repositoryban található régebbi/alternatív kódutak pontos használatát csak további futásidejű és hivatkozásvizsgálat tudja véglegesen tisztázni.

**Végső álláspont:** a projektnek már van elég működő alapja ahhoz, hogy ne különálló prototípusok halmazaként fejlődjön tovább. A következő nagy érték a stabil közös adatmodell, a generátor-adapterek, a független diagnosztika és a tesztelhető modulhatárok kialakítása. Ezzel minden új generátor, importáló, AI-eszköz és későbbi szeletelő ugyanazokat a megbízható alapokat használhatja, miközben a saját algoritmusai külön maradnak.


---

## 11. Funkciónkénti megvalósítási szakaszok – részletes munkabontás

Ez a fejezet a fejlesztés tényleges végrehajtási terve. A 6. fejezet nagy szakaszai a munkák sorrendjét mutatják; az alábbi bontás azt rögzíti, hogy **az egyes funkciókat milyen konkrét lépésekben kell elkészíteni**. Egy funkció csak az elfogadási feltételeinek teljesülésekor léphet a következő státuszba.

### 11.1. Közös fejlesztési kapuk minden funkcióhoz

Minden új vagy jelentősen átalakított funkció azonos életciklust követ:

- **F0 – Követelmény és határ:** cél, felhasználói esetek, nem célok, bemenetek, kimenetek, hibás bemenetek és elfogadási feltételek rögzítése.
- **F1 – Adatkontraktus és modulhatár:** önálló bemeneti/kimeneti séma, verziózás, egységek, függőségek és hibajelzések meghatározása.
- **F2 – Determinisztikus motor:** a geometriai vagy üzleti logika DOM és UI nélkül, tiszta függvényekben/modulokban elkészül.
- **F3 – Validáció és diagnosztika:** a bemenet, a köztes eredmény és a kimenet ellenőrzése; tételes, érthető hibajelentés.
- **F4 – Felületi integráció:** a funkció bekötése a közös Inspector/Viewport/Project/Export szolgáltatásokba, saját párhuzamos infrastruktúra nélkül.
- **F5 – Automatizált teszt:** pozitív, negatív, határeset, regressziós és nagy bemenetes tesztek.
- **F6 – Felhasználói és külső ellenőrzés:** böngésző, mobil, célformátum, külső szeletelő vagy hardver – attól függően, mit ígér a funkció.
- **F7 – Dokumentált kész állapot:** fájltérkép, használati leírás, korlátok, teszteredmény és státusz frissítése.

A funkciókészültség nem egyetlen „kész/nem kész” jelző. Külön kell vezetni: **tervezett → specifikált → kódban megvalósított → automatizáltan ellenőrzött → külső környezetben ellenőrzött → kiadható**.

### 11.2. Studio Core és generikus 3D asset – elsődleges alapfunkció

**Cél:** a Litofán/Dombormű algoritmusok megőrzése mellett minden generátor, importáló és későbbi AI-modul számára közös, általános 3D adatkapcsolat létrehozása.

1. **Követelményrögzítés:** különítsük el a jelenlegi heightmap-alapú modelladatot a generikus mesh/asset adatoktól. A meglévő szerződés kompatibilitását regressziós tesztek védjék.
2. **Asset-séma:** `schemaVersion`, azonosító, forrás, mértékegység, egy vagy több mesh, pozíciók, indexek, normálok, UV-k, anyagok/színek, transzformációk, bounds és metaadatok.
3. **Validátor:** tömbhosszak, indexhatárok, véges koordináták, egységek, transzformációk, anyaghivatkozások, bounds és erőforráskorlátok ellenőrzése.
4. **Adapterek:** Litofán/Dombormű → generikus asset adapter; STL/3MF import → generikus asset adapter; kulcstartó és más generátor → generikus asset adapter.
5. **Közös szolgáltatások:** normalizálás, transzformáció, bounds, mesh-klónozás, anyag-hozzárendelés és diagnosztikai eredmény.
6. **Regresszió:** az eredeti Litofán/Dombormű eredmény, méret, szín és export ne változzon észrevétlenül.
7. **Elfogadás:** új próbagenerátor beköthető úgy, hogy a Litofán/Dombormű motorját és a központi App Shellt nem kell speciális esettel módosítani.

### 11.3. Generátor-regiszter és új generátorok

**Cél:** új eszköz hozzáadása konfigurálható, ismételhető művelet legyen.

1. Generátor-kontraktus: egyedi ID, verzió, név/fordításkulcs, kategória, paraméterséma, alapértékek.
2. Paraméter-validátor és egységkezelés; hibás vagy tartományon kívüli érték ne jusson a motorhoz.
3. Generálási adapter: `create/update/dispose` életciklus, determinisztikus eredmény és megszakítási lehetőség.
4. Inspector adapter: mezők deklaratív leírása, mezőcsoportok, feltételes mezők, súgó és diagnosztikai hivatkozások.
5. Viewport adapter: a generátor csak a közös assetet adja át, ne építsen saját megjelenítőmotort.
6. Exportképességek deklarálása: STL, 3MF, később más formátumok; csak valóban támogatott formátum jelölhető.
7. Tesztcsomag és katalógusbejegyzés automatikus ellenőrzése.
8. **Próba:** egy kicsi, egyszerű parametrikus tesztgenerátor hozzáadása; ezzel bizonyítsuk, hogy az új regiszter működik.
9. **Elfogadás:** új generátor bekötése nem igényel új, generátorspecifikus elágazást az App Shellben.

### 11.4. App Shell, Inspector, Viewport és projektkezelés

**App Shell szakaszai**
1. Függőségtérkép és esemény-/állapotfolyam dokumentálása.
2. A session/project state elválasztása a nézet és a UI átmeneti állapotától.
3. Projektvezérlő leválasztása.
4. Exportvezérlő leválasztása.
5. Generátor-életciklus vezérlő leválasztása.
6. Viewport- és palettavezérlés leválasztása.
7. Csak az összehangoló alkalmazáskompozíció maradjon az App Shellben.
8. Minden leválasztás után regressziós teszt; egy nagy, egyszeri átírás helyett kis, visszaellenőrizhető lépések.

**Inspector szakaszai**
1. Paramétersémák és mezőkomponensek egységesítése.
2. Renderer és controller felelősségének rögzítése.
3. Validációs hibák mezőhöz kötése, fókuszálható hibajegyzék.
4. Mobilos mezőelrendezés, érintési célméretek és billentyűzetkezelés.
5. HU/EN hiányzó fordításkulcsok ellenőrzése.

**Viewport szakaszai**
1. Generátorfüggetlen asset megjelenítés.
2. Kamera, fény, anyag, kijelölés és segédgeometria elkülönített szolgáltatásai.
3. Erőforrás-életciklus: geometria/material/texture dispose, nézetváltás és ismételt generálás memóriaszivárgás nélkül.
4. Nagy hálók teljesítménymérése és szükség esetén LOD/egyszerűsítés.
5. Mobilos forgatás, pinch zoom, orientációváltás és WebGL-hiba/fallback teszt.

**Projektkezelés szakaszai**
1. Verziózott projekt-adatséma és migrációs függvény.
2. Mentés, listázás, betöltés, átnevezés és törlés műveletek külön repository API-n.
3. Dirty state, mentési állapot és felhasználói visszajelzés.
4. Forrásképek és nagy bináris állományok kvóta-/hibakezelése.
5. Újratöltés utáni visszaállítás és migrációs tesztek.
6. Később remote repository adapter; a kliensoldali IndexedDB maradjon külön adapter.

### 11.5. Import, hálódiagnosztika és javítás

**Import**
1. Formátumonkénti parseradapter és támogatott részhalmaz dokumentálása.
2. Biztonságos fájlméret-, ZIP-, XML-, index- és koordinátakorlátok.
3. Egység-, transzformáció-, szín- és anyagadatok normalizálása.
4. Importált modell átadása a közös asset-szerződésnek.
5. Hibás fájloknál tételes hiba és – ha támogatott – külön jelölt részleges import.
6. Import → export → visszaimport tesztkör.

**Diagnosztika**
1. Geometriai alapszámok: csúcsok, lapok, bounds, méretek.
2. Szerkezeti hibák: érvénytelen index, NaN/Infinity, degenerált és duplikált lap, fel nem használt csúcs.
3. Topológia: nyitott élek, nem manifold élek/csúcsok, összefüggő komponensek és zártság.
4. Nyomtathatósági vizsgálatok: vékony fal, kis részlet, önmetszés és normálkonzisztencia – külön, pontosan meghatározott algoritmusokkal.
5. Tételes jelentés: hiba, hely, következmény, súlyosság, javítási lehetőség.
6. Nagy hálók esetén idő-/memória-korlát és megszakítható feldolgozás.

**Javítás**
1. Eredeti háló változatlan megőrzése.
2. Javítási műveletek külön, bekapcsolható lépésekben: duplikátumok, degenerált lapok, nem használt csúcsok.
3. Határhurkok és lyukak felismerése; csak igazoltan biztonságos esetek automatikus javítása.
4. Kockázatos esetek kihagyása és részletes magyarázata.
5. Javítás utáni teljes diagnosztika és előtte/utána összehasonlítás.
6. Elfogadás: csak akkor adható „javított” státusz, ha az újraellenőrzés sikeres; különben a fájl megmarad, de a hibák láthatóak.

### 11.6. STL és 3MF – exportfunkciók elkészítési lépései

**STL**
1. Mesh-adatkontraktus és egységkezelés.
2. Bináris STL kódolás és fájlméret-/háromszögszám-korlát.
3. Független STL visszaolvasó és fejléc-/méret-/koordináta-ellenőrzés.
4. Pozitív, negatív és határérték tesztek.
5. Külső szeletelőben megnyitás és méretellenőrzés.

**3MF**
1. ZIP-csomag és kötelező fájlok előállítása.
2. XML, relationship és modellgeometria validálása.
3. BaseMaterials/ColorGroup/anyagindex hivatkozások validálása.
4. Export → saját validátor → visszaimport regressziós kör.
5. Egyszerű, többanyagú, többszínű, nagy és hibás referenciafájlok.
6. Bambu Studio, OrcaSlicer és PrusaSlicer célteszt; szín- és filament-hozzárendelés külön ellenőrzése.
7. A kompatibilitás csak az adott tesztmátrix által igazolt képességekre állítható.

### 11.7. Meglévő és tervezett generátorok – funkciónkénti lépések

Minden generátor ugyanazokat a közös alakzat-, szöveg-, mesh-, diagnosztikai és exportmodulokat használja. Az alábbi lépések a generátorspecifikus részeket sorolják fel.

**A. Litofán**
1. Képbeolvasás, szürkeárnyalat/RGB feldolgozás és bemeneti validáció.
2. Minőségi/felbontási profilok és méretezés.
3. Magasságrács és vastagságképzés.
4. Alakzatmaszk, perem és élfinomítás.
5. 2D átvilágított előnézet és 3D viewport.
6. Mesh-diagnosztika, STL/3MF export.
7. Referenciaképek és ismert méretű tesztmodellek összehasonlítása.

**B. Dombormű**
1. Kép-/szöveg-/forrásadat beolvasása és normalizálása.
2. Dombormű magasság- és mélységgörbe, alaplap és kiemelkedés.
3. Egy- és kétoldalas mód, tükrözés, perem és hordozóforma.
4. Alakzatkövetés és simított háló.
5. 2D/3D előnézet, anyag és szín.
6. Diagnosztika és STL/3MF export.
7. Referencia-geometriai és slicerpróba.

**C. 3D szöveg és névtábla**
1. Betűtípus-betöltés, karaktertámogatás és szövegkontúr.
2. Méretezés, sortörés, igazítás, ívelt/körbefutó szöveg.
3. Domború vagy vésett szöveg és alaptest.
4. Kivágás, furat, akasztó és rögzítőelemek.
5. Többsoros/többszínű anyag-hozzárendelés.
6. Előnézet, diagnosztika, STL/3MF export.
7. Betűtípus- és karakterkészlet-regresszió, külső szeletelőteszt.

**D. Kulcstartó**
1. Alakzat és méret paraméterezése.
2. Furat geometriája, elhelyezése és perem-/szélbiztonság.
3. Több szövegsor, font, szín és pozíció.
4. Geometriaépítés és önálló mesh-diagnosztika.
5. Mobilos felület és viewer/vezérlő elrendezés ellenőrzése.
6. STL/3MF export és anyag-hozzárendelés.
7. Külső slicerben méret, furat, szöveg és színek ellenőrzése.

**E. QR-kódos biléta**
1. QR-adat és hibajavítási szint validálása.
2. Modulrács és minimális nyomtatható vonal-/résméret meghatározása.
3. QR domború/süllyesztett geometria és alaptest.
4. Szöveg, keret, furat és rögzítés.
5. Kontraszt- és olvashatósági teszt nyomtatott mintán.
6. STL/3MF export és külső szeletelőteszt.

**F. Kiszúró, pecsét, sablon**
1. SVG/kép kontúrbeolvasás és vektorizálás.
2. Kontúr tisztítása, zártság, önmetszés és kis szigetek vizsgálata.
3. Falvastagság, vágóél, fogóperem, mélységgörbe.
4. Közép-szigetekhez hidak és összekötések.
5. Párosított cutter/stamp geometria és illeszkedés.
6. Mesh-diagnosztika, export és valós anyagpróba.

**G. Poháralátét, dísztárgy és parametrikus generátorok**
1. Paraméteres alakzat- és méretséma.
2. Alaptest, perem, minta és dombormű.
3. Szöveg, furat, rögzítő és anyagmodulok újrafelhasználása.
4. Geometriai határértékek és nyomtathatósági diagnosztika.
5. Előnézet és STL/3MF export.
6. Paraméterkombinációs regressziós tesztek.

### 11.8. AI 3D és AI Model Preparation Studio – funkciónkénti bontás

**AI 3D modellgenerálás**
1. Bemeneti módok és prompt-/képvalidáció.
2. Szerveroldali job API, hitelesítés, jogosultság és kvóta.
3. Tartós queue, worker, státusz és megszakítás/újracsatlakozás.
4. Provider adapter és titokkezelés.
5. Eredményfájl átvétele és generikus asset-konverzió.
6. Hálódiagnosztika, előnézet és export.
7. Költség-, hibaarány-, minőség- és terhelésteszt.

**AI Guided Model Splitting**
1. Kézi síkvágás és determinisztikus mesh-szétválasztás AI nélkül.
2. Vágási sík és alkatrész-előnézet, zárófelületek létrehozása.
3. Csatlakozócsap/furat és illesztési hézag modul.
4. Alkatrészek külön diagnosztikája és összeszerelési ellenőrzése.
5. AI szemantikus felismerés és vágásijavaslat csak ezután.
6. Felhasználói jóváhagyás, módosítás és visszavonás.
7. Többféle figurán és összetett modellen végzett teszt.

**AI Color Separation – AMS / No AMS**
1. Színforrások beolvasása: objektum/anyag, vertex/face szín, textúra/UV.
2. Színadatok normalizálása és támogatott formátumok meghatározása.
3. AMS mód: színpaletta és filament-hozzárendelési modell.
4. Többszínű 3MF export és slicerben történő filament-hozzárendelés ellenőrzése.
5. No AMS mód: színrégiók geometriai szétválasztása külön alkatrészekre.
6. Illesztések, pozicionálás, alkatrészlista és összeszerelési útmutató.
7. Vékony, lebegő, egymásba fonódó és nem önállóan nyomtatható színrégiók tesztje.

**AI Printability Optimizer**
1. Determinisztikus alapdiagnosztika: falvastagság, túlnyúlás, munkatér és kis részletek.
2. Tájolási alternatívák és összehasonlító mérőszámok.
3. Támaszigény és becsült anyag-/időhatás.
4. AI csak magyarázható javaslatot készítsen a diagnosztika eredményeiből.
5. A felhasználó jóváhagyása után determinisztikus geometriai művelet hajtsa végre a módosítást.
6. Módosítás előtti/utáni diagnosztika és export-visszaellenőrzés.

### 11.9. Saját 3D szeletelő – külön motor, fokozatos kiépítés

1. **Szeletelő-adatmodell:** mesh bemenet, gép-/anyagprofil, beállítás-pillanatkép és réteg-/útvonal-kimenet.
2. **Geometriai alap:** síkmetszés, metszésvonalak összerendezése, zárt kontúrok, lyukak és belső szigetek.
3. **Alap FDM:** külső/belső fal, vonalszélesség, kitöltés, felső/alsó réteg.
4. **Mozgástervezés:** utazó mozgások, visszahúzás, sebesség és gyorsulás profil szerint.
5. **Első réteg és tapadás:** brim, skirt és alap gép-/anyagprofil.
6. **Támaszok:** túlnyúlás, támaszgeometria, interfész és eltávolíthatóság.
7. **Minőségjavítás:** vékony falak, kis szigetek, adaptív rétegmagasság.
8. **Többanyag/többszín:** extruderhozzárendelés, anyagváltás és 3MF színcsoportok.
9. **G-code IR és postprocesszor:** technológiától független útvonalmodell, majd firmware-adapter.
10. **Független parser és validátor:** a generált G-code visszaolvasása, határértékek és állapotgép ellenőrzése.
11. **Rétegenkénti nézet és becslés:** falak, kitöltés, támasz, travel, idő és anyag.
12. **Külső összehasonlítás és hardverpróba:** referencia-szeletelő, szimulátor és felügyelt nyomtatási teszt.

### 11.10. Platformfunkciók és közösségi szolgáltatások – külön munkacsomagok

Ezek nem előfeltételei a helyi 3D generátorok fejlesztésének; a stabil Core és projektkezelés után, külön backend-termékszakaszként induljanak.

**Fiók, belépés és előfizetés**
1. Felhasználói és jogosultsági adatmodell.
2. Magic Link/OTP belépés és biztonságos session.
3. Szerveroldali jogosultság- és kvótaellenőrzés.
4. Csomagok, előfizetési életciklus és fizetési webhookok.
5. Profil, számláló, lemondás és lejárat kezelése.
6. Biztonsági, visszaélési és fizetési tesztek.

**CMS és tartalom**
1. Tartalomtípusok és szerepkörök.
2. Hírek, útmutatók, karbantartási üzenetek.
3. Kategória- és lokalizált tartalomkezelés.
4. Publikálási folyamat és auditnapló.
5. Jogosultság- és XSS/bemenetbiztonsági tesztek.

**Community Print Network**
1. Profil és alkotói portfólió.
2. Nyilvános projektek, galéria és megosztási jogosultság.
3. Kommentek, értékelések, moderáció és jelentés.
4. Nyomtatói/képességprofil és szolgáltatási ajánlat.
5. Privát üzenet és adatmegőrzési/törlési szabály.
6. Közös projektek, alkatrészfelosztás és vállalások.
7. Visszaélés-, adatvédelmi és jogosultsági tesztek.

**Creator Challenges**
1. Versenysablon, kategória és időzítés.
2. Nevezés és fájlfeltöltés.
3. Előre közzétett értékelési kritériumok és zsűri.
4. Szavazás, eredményhirdetés és díjnyilvántartás.
5. Szponzoráció és átlátható kommunikáció.
6. Jogi/adózási ellenőrzés és országkorlátozás az éles indulás előtt.

**Innovation Challenges és piactér**
1. Megrendelői kiírás és követelményrendszer.
2. Díjazás, határidő, IP/licenc és titoktartás rögzítése.
3. Pályázatkezelés, beadás, zsűrizés és elfogadás.
4. Fizetési szolgáltató, eladói azonosítás és jutalék.
5. Visszatérítés, vita, panasz és kifizetés.
6. Jogi, adózási, GDPR, KYC/AML és DAC7 felülvizsgálat.
7. Csak a megfelelési kapuk lezárása után élesíthető.

### 11.11. Függőségi sorrend – mi minek az előfeltétele?

1. Kód- és tesztalap stabilizálása.
2. Generikus asset-szerződés és közös diagnosztika.
3. Generátor-regiszter és App Shell moduláris szétválasztása.
4. Projektkezelés és import/export megbízhatósága.
5. Közös geometriai szolgáltatások (szöveg, alakzat, furat, mesh, anyag).
6. A meglévő generátorok közös szolgáltatásokra átállítása.
7. Új parametrikus generátorok.
8. AI backend és Model Preparation Studio.
9. Saját szeletelőmotor.
10. Közösségi, előfizetési, piactéri és versenyfunkciók – külön backend és megfelelési munkacsomagokkal.

A sorrend nem jelenti azt, hogy minden későbbi funkciót meg kell váratni: a független, kis kockázatú UI- és generátorfejlesztések párhuzamosíthatók, ha nem alakítanak ki új, duplikált Core-szolgáltatásokat.

### 11.12. Funkciókészültségi nyilvántartás

Minden funkcióhoz a fejlesztési naplóban az alábbi mezőket kell vezetni:

| Mező | Tartalom |
|---|---|
| Funkcióazonosító | Stabil, egyedi ID |
| Funkció neve | Felhasználó számára érthető név |
| Felelős modul | Egyértelmű kódfájl vagy modulcsalád |
| Előfeltételek | Mely Core/API/modul szükséges |
| Szakasz | F0–F7 közül aktuális |
| Kódállapot | Nincs / részleges / megvalósított |
| Tesztállapot | Nincs / automatizált / mobil / külső / hardver |
| Ismert korlátok | Nem támogatott esetek és technikai adósság |
| Elfogadási feltétel | Objektíven ellenőrizhető kész kritérium |
| Következő lépés | Egyetlen konkrét, végrehajtható feladat |

**Kötelező szabály:** ne jelöljünk egy teljes termékfunkciót késznek azért, mert a felülete vagy az első működő prototípusa elkészült. A motor, az integráció, a diagnosztika, a teszt és a dokumentáció külön állapotot kapjon.

---

## 12. Stabilizálási eredmények és a generikus 3D alap megkezdése – 2026-12-10

### 12.1. Hatókör és ellenőrzési korlát

A felülvizsgálat a `feature/multicolor-3mf` ágon történt. A `main` ág és az éles weboldal nem módosult. A forrásfájlokat a GitHub aktuális ágáról újra lekértem; a korábbi dokumentumállapotot nem tekintettem bizonyítéknak.

A forrásellenőrzés nem helyettesíti a böngészős, mobilos vagy külső szeletelőben végzett tesztet. Ebben a munkamenetben a böngészős regressziós tesztoldal tényleges futtatása nem történt meg; az új tesztek a tesztfájlba kerültek, de futtatási eredményük még nincs.

### 12.2. Első szakasz – stabilizálási munkák

| Terület | Megállapítás / elvégzett munka | Státusz |
|---|---|---|
| `js/edgeRefinement.js` | A függvény után egy oda nem tartozó, idézőjeles példa-kódblokk állt, ami érvénytelen JavaScript-forrást eredményezett. A függvény utáni idegen tartalom eltávolítva. | Javítva, GitHubról visszaolvasva |
| `js/preview2D.js` | Az eredeti kép feliratának HTML-részletében egy felesleges aposztróf maradt. Eltávolítva. | Javítva, GitHubról visszaolvasva |
| `js/appShell.js` | Továbbra is központi, több felelősséget összefogó vezérlő. A projekt-, export-, generátor- és felület-életciklus különválasztása szükséges. Ebben a körben nem történt kockázatos, nagy átírás. | Feltérképezendő / későbbi kis lépések |
| `js/studioCore.js` | A szerződés továbbra is Litofán/Dombormű heightmap-adatmodellhez kötött. Ez nem generikus mesh-szerződés. | Megőrizve, adapterrel bővítendő |
| `js/threeViewport.js` | Jelenleg a legacy Studio modelladatból építi a Three.js geometriát. Generikus asset fogadása még nincs bekötve. | Megőrizve, következő integrációs lépés |
| `js/generatorRegistry.js` | A korábbi regiszter csak két statikus módot tartalmazott, és ismeretlen ID esetén csendben Domborműre esett vissza. Bővített, deklaratív regisztrációs API került be; az ismeretlen ID most `null`. | Kódban megvalósítva |
| `tests/regression.js` | A tesztfájl a 3D tesztek mellett lézeres regressziókat is tartalmaz. Ezeket nem töröltük, és a lézeres ág nem lett módosítva. A generikus asset és registry tesztek hozzáadva. | Tesztek hozzáadva, futtatásra vár |

### 12.3. Második szakasz – generikus 3D alap, első implementáció

Új modulok:

- `js/genericAssetCore.js`: verziózott, milliméter-alapú, több mesh-t támogató asset-szerződés.
- `js/studioAssetAdapters.js`: adapter a jelenlegi Litofán/Dombormű Studio mesh, az importált STL/3MF mesh és az önálló Three.js `Object3D` mesh-ek generikus assetté alakítására. A Three.js adapter a világtranszformációt a pozíciókba süti, így nem ad át Three.js objektumot a Core-nak.

A generikus asset első szerződésverziója tartalmazza:

- `schemaVersion`, stabil asset ID, név és forrásmetaadat;
- egységes mm koordinátarendszer;
- egy vagy több indexelt mesh;
- pozíciók és háromszögindexek;
- opcionális normálok és UV-k;
- anyaglista és háromszög-anyaghozzárendelés;
- opcionális 4×4 mesh-transzformáció;
- mesh-szintű csúcs-/háromszögszám és befoglaló méret;
- metaadatok;
- validáció véges koordinátákra, tömbhosszakra, indexhatárokra és anyaghivatkozásokra.

A régi Studio Core szerződése változatlan maradt. A Litofán/Dombormű adapter a meglévő `buildStudioMesh()` eredményéből készít generikus assetet; nem írja át a régi generátor algoritmusait. Az import adapter az importáló által már milliméterre normalizált mesh-adatot fogadja.

A generátorregiszter kibővült deklaratív képességmezőkkel és dinamikus regisztrációs API-val. A regiszter élő, csak olvasható nézetet ad, így az újonnan regisztrált definíciók a lekérdezhető objektumban is megjelennek. A két beépített generátor továbbra is a legacy Studio motorhoz és az új `studio-model-v1` adapterhez van rendelve.

### 12.4. Új regressziós esetek

A `tests/regression.js` fájlban új esetek szerepelnek:

1. több mesh és bounds összesítése;
2. érvénytelen index elutasítása;
3. nem létező háromszög-anyag hivatkozás elutasítása;
4. Litofán/Dombormű Studio adapter;
5. importált mesh adapter;
6. dinamikus generátor-regisztráció, élő regiszternézet és eltávolítás;\n7. Three.js Object3D adapter, világkoordináták és anyagmetaadat.

**Ezeket a teszteket még nem szabad sikeresnek jelölni:** a böngészős tesztfuttatás ebben a munkamenetben nem történt meg.

### 12.5. Nyitott feladatok a generikus 3D alap befejezéséhez

1. A generikus asset-séma külön JSON-séma vagy géppel ellenőrizhető szerződésdokumentum formájában történő rögzítése.
2. A kulcstartó tényleges modellobjektumának adapteren keresztüli bekötése és integrációs próbája (az általános Three.js Object3D adapter már elkészült).
3. A ThreeViewport generikus asset fogadására alkalmas, a legacy belépési pontot megőrző API-ja.
4. Generikus asset alapú STL/3MF export adapterek; a legacy exportok visszafelé kompatibilis megőrzésével.
5. Projektmentési séma bővítése generátorazonosítóval, asset-forrásmetaadattal és verzióval.
6. Registry és App Shell integráció; az új generátor hozzáadásához ne kelljen App Shell-specifikus elágazás.
7. A teljes regressziós oldal tényleges böngészős futtatása, különösen a Litofán/Dombormű és import/export tesztek.
8. Külső 3MF szeletelőteszt és mobilos ellenőrzés külön tesztkapuként.

### 12.6. Munkamenet-eredmény

Az első stabilizálási körben két konkrét forrásprobléma javítva, a meglévő Studio Core és viewport viselkedése megőrizve. A második szakasz első valódi kódalapja elkészült: generikus asset-szerződés, legacy/import/Three.js adapterek, bővíthető generátorregiszter és hozzáadott regressziós esetek.

**Állapot:** a 2. szakasz elkezdődött, de még nem tekinthető befejezettnek. A generikus asset jelenleg adapteren keresztül létrehozható; a teljes viewport-, export-, projekt- és kulcstartó-integráció még hátravan.

---

## 13. Kulcstartó oldal – fejléc és rögzített előnézet – 2026-12-10

A mobilos és asztali kulcstartó-oldal felső leíró doboza megszűnt. A „Kulcstartó készítő” cím a lézer vektoros szerkesztőjének fejlécmintájához igazodó, önálló felső fejlécbe került. A fejléc bal oldalán a Generátorok visszalépés, jobb oldalán az STL · 3MF formátumjelzés látható.

A 3D előnézet külön, önálló stage-konténerbe került. Ez a konténer már az oldal betöltésekor sticky pozíciót kap:
- a felső fejléc alatt rögzül;
- mobilon a beállítások elé kerül, és görgetéskor a beállítások mögött marad;
- asztali nézetben a jobb oldali oszlopban rögzül, miközben a bal oldali beállítások görgethetők;
- a viewport saját mérete a ResizeObserver alapján frissül, így a Three.js renderer a ténylegesen rendelkezésre álló helyhez igazodik.

A régi bevezető doboz összecsukási és scroll-figyelő JavaScript-kódja eltávolítva, mert a cím már a fejléc része, nincs mit összecsukni.

**Módosított fájlok:** `keychain.html`, `css/keychain.css`, `js/keychain.js`.

**Ellenőrzés:** a módosított fájlokat GitHubról visszaolvastam; a régi intro elemre és eseménykezelőire mutató hivatkozás nem maradt a kulcstartó JavaScriptben. Valós mobilböngészős görgetési tesztet ebben a munkamenetben nem futtattam, ezért a tényleges eszközön való viselkedés még ellenőrzendő.



## 14. Generikus 3D Core – generikus viewport első integrációja – 2026-12-10

### 14.1. Elkészült

A `ThreeViewport` új, különálló `updateGenericAsset(asset)` belépési pontot kapott. Ez a verziózott generikus asset-szerződést használja, és a következőket végzi:

- validálja a generikus assetet a megjelenítés előtt;
- több mesh-t képes egy közös nézetben megjeleníteni;
- pozíció-, index-, normál- és UV-adatokat köt Three.js geometriához, az asset eredeti puffereinek másolásával, így a megjelenítés nem módosítja a forrásadatot;
- kezeli a mesh 4×4 transzformációját;
- létrehozza az anyagokat és a háromszög-anyagcsoportokat;
- a teljes asset befoglalómérete alapján állítja a referencia-rácsot;
- az első generikus modellnél a kamera célpontját és távolságát a modellhez igazítja;
- WebGL hiányában a generikus modell nevét és hálóinak számát jelzi.

A meglévő `updateSolidMesh(modelData, ...)` Litofán/Dombormű belépési pont változatlanul megmaradt. A két út külön állapotot tárol, így a generikus asset megjelenítése nem alakítja át a régi modelladat-szerződést.

### 14.2. Forrásellenőrzés

- `js/threeViewport.js`: GitHubról visszaolvasva.
- JavaScript szintaktikai ellenőrzés: sikeres.
- A legacy `updateSolidMesh()` metódus jelenléte: ellenőrizve.
- A generikus `updateGenericAsset()` metódus jelenléte: ellenőrizve.

### 14.3. Még hátralévő tesztek és korlátok

A generikus viewport API még nincs bekötve a kulcstartó oldalába vagy az App Shell általános asset-életciklusába. A vizuális renderelés, többanyagú csoportok, transzformációk, kameraillesztés és WebGL nélküli viselkedés böngészős tesztje még hátravan. A jelenlegi statikus/szintaktikai ellenőrzés nem bizonyítja a tényleges WebGL-megjelenítés helyességét.

Következő lépések:
1. Böngészős integrációs teszt a generikus viewporthoz (egyszerű egyhálós, többhálós, többanyagú és transzformált referenciaeszközökkel).
2. A kulcstartó Three.js modelljének átadása a `createAssetFromThreeObject()` adapteren keresztül, és megjelenítése a generikus viewport API-val, úgy, hogy a jelenlegi kulcstartó előnézet és export ne sérüljön.
3. Generikus STL exportadapter, majd a 3MF anyagcsoportokat is megőrző exportút kialakítása.
4. Projektadat-séma bővítése generátorazonosítóval és asset-séma verzióval.

**Státusz:** a 2. szakasz folytatódik. A generikus asset-szerződés után a közös viewport első kódintegrációja elkészült; böngészős teszt és a generátorok tényleges bekötése még szükséges.


### 14.4. Bővített, többcélú exportformátum-terv

A közös STL és 3MF export közé új, önálló munkacsomag kerül: **generikus 3D és CAD exportadapterek**. A cél nem az, hogy minden formátum ugyanazt az adattartalmat ígérje, hanem hogy a generikus assetből az adott formátum által ténylegesen támogatott információt exportáljuk, és a veszteségeket előre jelezzük.

#### A. Háló- és jelenetcsere-formátumok

| Formátum | Kiterjesztés | Elsődleges cél | Megjegyzés |
|---|---|---|---|
| Wavefront OBJ | `.obj` (+ opcionális `.mtl`) | Geometria és alapanyagok | Az alap Three.js OBJ exporter geometria-központú; MTL/anyag-export külön ellenőrzendő. |
| Additive Manufacturing Format | `.amf` | 3D nyomtatás, színek és anyagok | Külön AMF-író és séma-validátor szükséges. |
| FBX | `.fbx` | Jelenet, objektumok, anyagok, animáció | Dedikált exporter vagy köztes konverziós szolgáltatás szükséges. |
| PLY | `.ply` | Háló, pontfelhő, csúcsszínek | ASCII/bináris; a textúrák és UV-k támogatása korlátozott vagy nincs az alap exporterben. |
| glTF 2.0 | `.gltf` (+ erőforrások) | Valós idejű 3D, anyagok, textúrák, animáció | Elsődleges általános jelenetcsere-formátum. |
| GLB | `.glb` | Önálló, bináris glTF-csomag | Elsődleges ajánlott letölthető 3D eszközformátum. |
| USD | `.usd`, `.usda`, `.usdc` | Komplex jelenetek és pipeline-ok | USD-kompatibilis könyvtár vagy konverziós szolgáltatás szükséges. |
| USDZ | `.usdz` | Apple ökoszisztéma, AR-megjelenítés | Csomagolási és kompatibilitási validáció szükséges. |
| Blender | `.blend` | Natív Blender-projekt | Nem egyszerű mesh-export: Blender futtatása és automatizált import/scene-építés/mentés szükséges. |

#### B. CAD és műszaki adatcsere

| Formátum | Kiterjesztés | Elsődleges cél | Megjegyzés |
|---|---|---|---|
| STEP | `.step`, `.stp` | CAD geometria és műszaki adatcsere | Open CASCADE-alapú CAD/B-rep exportút. A háromszögháló nem válik automatikusan szerkeszthető parametrikus modellé. |
| IGES | `.iges`, `.igs` | CAD geometria adatcsere | CAD-kernel adapter szükséges; a támogatott geometriai entitásokat és veszteségeket külön jelezni kell. |
| SOLIDWORKS Part | `.sldprt` | Natív alkatrészfájl | A felhasználó által írt `.sldpr5` valószínűleg `.sldprt`; ezt a kiterjesztést munkahipotézisként rögzítjük, véglegesítés előtt megerősítendő. Natív exporthoz SOLIDWORKS-kompatibilis integráció/licencelt automatizálási környezet szükséges. |
| SOLIDWORKS Assembly | `.sldasm` | Natív összeállítás | Alkatrész-hierarchia, elhelyezések és hivatkozott part fájlok kezelése szükséges; egyetlen háló önmagában nem jelent valódi CAD-összeállítást. |

#### C. Kötelező export-architekturális szabályok

1. **Egy közös Export Manager:** formátumazonosító, képességek, opciók, fájlcsomag és eredményjelentés.
2. **Formátumadapterek:** minden exportáló külön modul; az App Shell nem tartalmazhat formátumonkénti geometriakódot.
3. **Képességmátrix:** formátumonként jelezni kell, hogy megmarad-e a több objektum, hierarchia, transzformáció, szín, anyag, textúra, UV, animáció, egység és CAD-topológia.
4. **Veszteségjelentés:** export előtt a felület közölje, ha például a textúra, animáció, anyagstruktúra vagy parametrikus szerkeszthetőség nem vihető át.
5. **Egység- és koordinátakezelés:** mm alapú belső adatmodellből dokumentált célformátum-konverzió; tengelyirányok és origó kezelése.
6. **Független validáció:** ahol lehetséges, export után visszaolvasás és szerkezeti ellenőrzés; CAD esetén kernel-validáció.
7. **Tesztmátrix:** több mesh, több anyag, színes modell, textúra, transzformáció, nagy háló és hibás bemenet.
8. **Külön kezelendő a mesh és a CAD:** STL/OBJ/PLY/glTF exportnál a háromszögháló a forrás; STEP/IGES esetén CAD-kernel és B-rep adatmodell szükséges. A meshből készített facettált CAD nem azonos a natív parametrikus modellel.

#### D. Javasolt megvalósítási sorrend

1. OBJ és PLY – egyszerű, közvetlen hálóexport.
2. glTF és GLB – általános, modern jelenetcsere és anyagkezelés.
3. AMF – nyomtatási fókuszú anyag-/színexport.
4. FBX – külön exporter vagy konverziós út.
5. USD és USDZ – jelenet- és AR-pipeline.
6. STEP és IGES – Open CASCADE-alapú CAD munkacsomag.
7. BLEND – Blender automatizált projektépítés és mentés.
8. SLDPRT és SLDASM – külön SOLIDWORKS-integrációs munkacsomag.

**Tervezési státusz:** elfogadott bővítési javaslat a 2. szakasz exporttervéhez; a fenti formátumok egyike sem tekintendő ettől megvalósítottnak. Az elsődleges cél a közös exportkeret és a valós képességjelentés megépítése, majd a formátumok fokozatos, tesztelt bekötése.


### 14.5. Export Manager – első fejlesztési alap – 2026-12-10

Új modul: `js/exportManager.js`.

Az első implementáció a formátumfüggetlen exportkeret alapjait hozza létre:

- központi formátumregiszter a tervezett STL, OBJ, PLY, 3MF, AMF, glTF, GLB, FBX, USD, USDZ, BLEND, STEP, IGES, SLDPRT és SLDASM formátumokhoz;
- formátumonkénti család, kiterjesztés, képességlista és korlátozás;
- a tervezett és a ténylegesen bekötött formátum egyértelmű megkülönböztetése;
- adapter-regisztráció `registerExporter()` segítségével;
- generikus asset képességvizsgálata;
- export előtti terv és figyelmeztetés a hiányzó adatokra (normál, UV, anyag, textúra, CAD B-rep, assembly);
- közös `exportGenericAsset()` belépési pont, amely validálja az assetet és egységesíti az export eredmény metaadatait.

**Fontos korlát:** ebben a commitban még egyetlen új formátumadapter sincs regisztrálva. A lista nem állítja, hogy az OBJ/PLY/glTF vagy más export már működik. Az Export Manager szándékosan „planned” státuszt ad mindaddig, amíg az adott adapter ténylegesen elkészül és teszteken átmegy.

Új teszt: `tests/export-manager.test.js`, amely ellenőrzi a formátumregisztert, a képességvizsgálatot, a CAD/textúra figyelmeztetéseket, az adapter-regisztrációt és az implementálatlan formátumok biztonságos elutasítását.

A `package.json` új `test:export` és összesített `test` parancsot kapott.

**Következő fejlesztési lépés:** az első valódi, generikus assetből működő OBJ és PLY adapter. Ezek után jöhet a glTF/GLB. A legacy Litofán/Dombormű STL és 3MF exportot csak akkor vezetjük át, amikor az új adapterek stabilak; addig a jelenlegi exportút változatlanul megmarad.


### 14.6. OBJ és PLY exportadapterek – első működő formátumok – 2026-12-10

**Elkészült és regisztrálva:** `js/objExporter.js`, `js/plyExporter.js`.

#### OBJ
- Több mesh exportja egy OBJ fájlba, külön objektumnevekkel.
- Pozíciók és indexelt háromszögek exportja.
- Opcionális UV és normál attribútumok.
- Mesh-transzformációk alkalmazása a kimeneti világkoordinátákra; normáloknál inverz-transzponált mátrixtranszformáció.
- Anyagdefiníciók külön MTL kísérőfájlban, háromszög-anyaghozzárendelés `usemtl` utasításokkal.
- Az eredmény a fő OBJ Blob mellett `companionFiles` mezőben adja vissza az MTL fájlt. A későbbi UI-nak a kísérőfájlokat együtt kell letölthető csomaggá alakítania vagy külön letöltésként kezelnie.

#### PLY
- ASCII és binary little-endian kimenet.
- Több mesh egyetlen PLY fájlba fűzése.
- Pozíciók, opcionális normálok és csúcsonkénti RGB/RGBA színek.
- A mesh-transzformációk a kimeneti csúcskoordinátákba kerülnek.
- Szín nélküli mesh esetén semleges szürke alapérték kerül a PLY csúcsszínmezőbe, ha az asset más részein már van csúcsszín.

#### Generikus asset-szerződés
A `js/genericAssetCore.js` bővült a `vertexColors` attribútummal. A szerződés most RGB vagy RGBA csatornát fogad csúcsonként, 0–255 tartományban; az értékeket validálja és Uint8Array formában tárolja. Ez nem változtatja meg a meglévő Litofán/Dombormű adatútvonalat.

#### Tesztek és korlátok
A `tests/export-manager.test.js` már tényleges OBJ/MTL és ASCII/bináris PLY kimenetet ellenőriz, továbbá több mesh, transzformáció és színadat is szerepel a tesztesetekben. A tesztfájl és az exportmodulok a CI-ben futó tesztkörbe kerültek.

**Fontos:** az OBJ/PLY adapterek az Export Manager API-ján keresztül használhatók, de a jelenlegi alkalmazás exportfelülete még nincs hozzájuk kötve. OBJ esetén a fő OBJ és a hozzá tartozó MTL fájl együtt kezelése szükséges. A PLY nem exportál textúratérképeket, és a jelenlegi asset-szerződés nem tartalmaz textúraképeket.

**Következő lépések:** CI eredmény ellenőrzése; OBJ/PLY fájlok független visszaolvasóval történő validálása; ezután glTF/GLB adapterek fejlesztése.


### glTF és GLB exportadapter – első implementáció

- `js/gltfExporter.js` – függőséginjektált Three.js scene-összeállító és glTF/GLB exportadapter. A Generic Asset több mesh-ét külön objektumként viszi át, kezeli a pozíciókat, normálokat (hiány esetén számítja), UV-kat, csúcsszíneket, anyagokat, háromszög-anyagcsoportokat és mesh-transzformációkat.
- `js/threeGltfAdapter.js` – böngészős adapter a projekt importtérképében használt Three.js 0.169.0 hivatalos `GLTFExporter` moduljához; a glTF és GLB adaptereket az Export Managerbe regisztrálja.
- `js/appShell.js` – az adapterek regisztrációja az alkalmazás inicializálásakor történik.
- A Generic Asset milliméteres koordinátáit a glTF szabványnak megfelelő méterre váltjuk a jelenet gyökércsoportjának 0,001-es skálázásával; a forrásmesh-transzformációk külön megmaradnak.
- `tests/gltf-exporter.test.js` – izolált teszt a scene-összeállításra, attribútumokra, transzformációkra, mértékegységváltásra, glTF JSON-ra és GLB fejlécére.

**Megvalósítási korlátok:** a Generic Asset jelenleg nem tartalmaz textúraképeket, ezért a glTF/GLB adapter textúra-beágyazást még nem tud érdemben használni. Az RGBA csúcsszínből jelenleg az RGB csatornák kerülnek át; az alfa csatorna megőrzése külön fejlesztés. Az exportok az Export Manageren keresztül kódszinten elérhetők, de külön felületi exportablak és felhasználói letöltési folyamat még nincs bekötve. A böngészős Three.js exporter tényleges futtatását és külső glTF-validátorral történő ellenőrzését még el kell végezni.


### Közös folyamat-visszajelző alap

- `js/operationFeedback.js` – közös, nem modális művelet-visszajelző vezérlő. A munkaterületen belüli állapotsávot csak akkor hozza létre, amikor folyamat indul; támogatja az induló, folyamatban lévő, sikeres és hibás állapotokat, valamint a tényleges százalékos előrehaladást.
- `css/layout.css` – az állapotsáv vizuális megjelenése, mobilnézeti igazítása, futásjelző animációja és siker/hiba állapotai.
- `tests/operation-feedback.test.js` – állapotátmenetek, előrehaladás, sikeres befejezés, hibakezelés és lezárás tesztjei.

**UX-elv:** nincs felugró értesítési ablak és nincs hamis százalékos folyamatjelzés. Ha egy művelet nem tud pontos előrehaladást szolgáltatni, animált folyamatjelző és szöveges fázis látszik. Sikeres letöltésnél a visszajelzés a letöltés elindítását jelenti; a böngésző letöltési mappájának tényleges mentését a webalkalmazás nem tudja garantálni.

**Következő integráció:** az Export Manager ablak, majd az exportálási folyamat bekötése az állapotvezérlőbe; ezután a mentés, javítás, generálás és más hosszabb műveletek fokozatos átvezetése.


## 2026-12-11 – Egységes Export Manager UI (első integráció)

- Új `js/exportManagerUI.js` vezérlő került be: közös formátumválasztó, formátumleírás, export előtti figyelmeztetések és egységes indítási folyamat.
- Az Export Manager az editor felső eszköztárából nyitható meg; a felület reszponzív, mobilon egymás alá rendezi a műveleti elemeket.
- A Litofán/Dombor aktuális modellje a `createAssetFromStudioModel()` adapteren keresztül kerül a Generic Asset export útvonalra.
- A régi STL és színes 3MF export nem lett lecserélve: a felület ezeket a meglévő exportáló függvényekkel hívja, `download:false` módban, majd a közös letöltési segéddel indítja a letöltést.
- A generikus exportok: OBJ, PLY, glTF és GLB. A PLY-nál választható ASCII vagy bináris little-endian kódolás. Az OBJ kísérő MTL fájlját külön letöltésként indítja el a felület.
- Az export folyamat a nem modális `operationFeedback` rendszert használja. A befejezés szövege pontosítja, hogy a böngésző letöltése indult el, nem állítja, hogy a fájl biztosan mentésre került.
- A UI teszt ellenőrzi a Node környezetben regisztrált elérhető formátumokat; a CI syntax check bővült az új UI modullal és teszttel.
- Korlát: ez az első UI integráció a jelenlegi Litofán/Dombor modellhez. Importált mesh, kulcstartó/egyéb Three.js generátor és AI 3D asset bekötése még külön adapter-integrációt igényel. A glTF/GLB böngészős exporter regisztrációja az appShell inicializálásakor történik; Node tesztben a browser-only glTF adapter nem töltődik be.
- Korlát: OBJ+MTL két külön letöltésként indul, ZIP csomagolás még nincs. A PLY/OBJ/glTF kimenetek tényleges slicer/CAD kompatibilitását külső alkalmazásban még ellenőrizni kell.


## 2026-12-11 – 3D viewer egyujjas forgatás javítása

- A `js/threeViewport.js` OrbitControls érintéses beállításában az egyujjas gesztus tévesen `THREE.TOUCH.PAN` volt.
- Javítva `THREE.TOUCH.ROTATE` értékre: egy ujjal a modell körbeforgatható; két ujjal a korábbi `THREE.TOUCH.DOLLY_PAN` marad, tehát a pinch zoom és pásztázás nem változik.
- A desktop egérvezérléshez nem nyúltunk.
- Android készüléken végzett kézi ellenőrzés még szükséges.


## 2026-12-11 – Export Manager kiterjesztése kulcstartóra és importált hálókra

- `js/stlGenericExporter.js` – új, Generic Asset alapú bináris STL adapter. Több mesh-t kezel, alkalmazza a mesh-transzformációkat, a normálokat a háromszögekből számítja, és milliméteres koordinátákat ír a kimenetbe.
- `js/exportManager.js` – az STL adapter bekerült a közös formátumregiszterbe; a formátum csak tényleges adapterregisztráció esetén jelenik meg elérhetőként.
- `js/exportManagerUI.js` – a felület már képes külső asset-szolgáltatót fogadni, így nem kötődik kizárólag a Litofán/Dombor `latestModelData` állapotához. A standalone oldalakhoz dinamikusan létrehozható közös Export Manager párbeszédablak.
- `js/keychain.js`, `keychain.html` – a kulcstartó Three.js modellje a `createAssetFromThreeObject()` adapteren keresztül kerül a Generic Asset rendszerbe. Az új „További exportformátumok” gomb a közös STL/OBJ/PLY/glTF/GLB exportfelületet nyitja meg; a meglévő közvetlen STL és 3MF gombok változatlanul megmaradtak.
- `js/importWorkspace.js`, `import.html` – a sikeresen javított és visszaellenőrzött háló a `createAssetFromImportedMesh()` adapteren keresztül érhető el a közös Export Managerben. Az új exportgomb csak sikeres javítás után aktív; az eredeti fájl továbbra sem módosul.
- `js/zipPackager.js` – egyszerű, tömörítés nélküli ZIP csomagoló a kísérőfájlok együttes letöltéséhez. Az OBJ és MTL mostantól egy ZIP-fájlba kerül.
- `tests/export-packaging.test.js` – Generic STL transzformáció/mértékegység, elérhető formátumlista és OBJ+MTL ZIP-csomagolás regressziós tesztjei.
- A CI szintaxisellenőrzése kiterjed az új STL és ZIP modulokra, valamint a csomagolási tesztekre.

**Megmaradó korlátok / elfogadási teszt:** a kulcstartó meglévő közvetlen 3MF exportja külön legacy útvonal; a közös Export Manager generikus formátumai között a 3MF még nincs adapterrel regisztrálva. Az importált hálók közös exportja a sikeresen javított hálóra korlátozott. A böngészős kulcstartó/import exportfolyamat, a GLB tényleges letöltése, a ZIP megnyitása és külső szeletelő/CAD programban való ellenőrzése még kézi elfogadási tesztet igényel.

- A kulcstartó közös exportindítása ellenőrzi, hogy a modellépítés befejeződött-e; folyamatban lévő újragenerálás közben nem enged részleges geometriát exportálni.
- A 3D regressziós CI szintaxisellenőrzése kiterjed a `js/importWorkspace.js` fájlra is.

- `js/threeMFGenericExporter.js` – új, Generic Asset alapú 3MF Core adapter: több mesh egy gyártási objektumba kerül, a transzformációk világkoordinátára kerülnek, a mesh- és háromszög-anyaghozzárendelések színként megmaradnak, az egység milliméter.
- A kulcstartó és a javított importált háló közös Export Manager listájában most már a generikus 3MF is megjelenik; a Litofán/Dombor oldalon továbbra is a korábbi színes 3MF exportútvonal marad az alapértelmezett.
- A generikus 3MF ZIP-csomagolás és anyagszín-hozzárendelés automatizált tesztje bekerült a `tests/export-packaging.test.js` fájlba.
- Korlát: a csúcsonkénti színadatok 3MF-ben háromszögönként átlagolt anyagszínként kerülnek át, ezért a finom, csúcsonkénti színátmenetek nem őrződnek meg veszteség nélkül.


## 2026-12-11 – Exportfájlok független szerkezeti validálása

- `tests/export-validation-fixtures.js` – reprodukálható STL, 3MF, OBJ/MTL, bináris PLY és ASCII PLY fájlokat állít elő a valódi exportadapterekből.
- `tests/validate-export-artifacts.py` – Python standard library alapú, az exportáló kódtól független visszaolvasó ellenőrzés.
- A 3MF vizsgálat ZIP CRC-t, kötelező csomagelemeket, Content Types XML-t, Relationships XML-t, modell XML-t, mm egységet, csúcs- és háromszögszámot, indexhatárokat, anyagindexeket és véges koordinátákat ellenőriz.
- Az STL vizsgálat bináris fejlécet, pontos fájlméretet, háromszögszámot és véges koordinátákat ellenőriz.
- Az OBJ/MTL vizsgálat anyagkönyvtár-hivatkozást, anyagdefiníciókat, csúcs- és felületszámot, valamint indexhatárokat ellenőriz.
- A PLY vizsgálat bináris és ASCII fejlécet, rekorddarabszámot, payload méretet és véges ASCII csúcsadatokat ellenőriz.
- `js/plyExporter.js` javítás: vegyes RGB, RGBA és szín nélküli mesh-eknél egységes csúcsrekord készül; hiányzó alfa csatorna 255, szín nélküli mesh semleges szürke alapértéket kap.
- `tests/export-packaging.test.js` új regressziós tesztje lefedi a vegyes RGB/RGBA/szín nélküli PLY bináris rekordméretét és csatornáit.
- A CI `npm run validate:exports` lépése sikeresen lefutott: **31 független szerkezeti ellenőrzés PASS**, továbbá a teljes Node regressziós tesztkészlet **17/17 PASS**, a generátor tesztek **9/9 PASS**.

**Amit ez még nem bizonyít:** a fájlok külső szeletelőben/CAD programban való megnyitását és a Three.js GLTFExporter valós böngészős futását. A glTF/GLB Node-teszt jelenleg mock exporterrel a scene-összeállítást és a konténerfejlécet ellenőrzi; valódi GLB interoperabilitási teszt és Bambu Studio/Blender kézi elfogadási teszt még szükséges.


## 2.4. Mesh Repair – bemeneti szerződés és attribútumkezelés (2026-12-11)

A közös javítómotor a javítás megkezdése előtt ellenőrzi a mesh belső konzisztenciáját:

- a pozíciótömb hossza hárommal osztható, és megfelel a megadott csúcsszámnak;
- a háromszögindex-lista hossza hárommal osztható, és megfelel a háromszögszámnak;
- minden koordináta véges, minden index egész és a csúcstartományon belüli;
- a vertexColors (RGB/RGBA), UV, normál és háromszög-anyagindex tömbök hossza összhangban van a háló méretével.

A konzervatív, síkbeli nyíláslezáráskor az új középcsúcs nem kap üres/érvénytelen attribútumot: a szín és UV a peremcsúcsok átlagából készül, a normál átlagolás után normalizálódik. Az új fedőháromszögek anyagindexe explicit, ismeretlen érték marad (0xFFFFFFFF), nem örököl önkényesen szomszédos anyagot.

A forrásmesh és a hozzá tartozó tömbök változatlanok maradnak. A javítás csak új kimeneti mesh-t állít elő. A részletes regressziók a tests/mesh-repair.test.js fájlban vannak; a CI-futtatás eredményét külön kell rögzíteni, miután a GitHub Actions lefutott.

**Korlát:** a síkbeli fedés továbbra sem általános lyukkitöltő algoritmus. Összetett, nem síkbeli, nagy vagy elágazó határhurkok kimaradnak, és külön diagnosztikai figyelmeztetést igényelnek. A sikeres javítás utáni független visszaellenőrzés továbbra is kötelező.


**CI-eredmény (2026-12-11):** a Mesh Repair frissítést tartalmazó ág commitján a `3D generator regression tests` és a `Laser vector editor checks` GitHub Actions munkafolyamat egyaránt sikeresen lefutott. Run ID-k: `48699157000` és `48699157007`. Ez automatizált regressziós eredmény; böngészős és külső szeletelőprogramos elfogadási tesztet nem helyettesít.


## Parametrikus 3D Studio – új fejlesztési feladat (2026-12-11)
A hálójavítás fejlesztésétől elkülönítve új vizuális eszköz indul. A külön műszaki terv: `docs/parametric-3d-studio.md`. Az első alapmodulok elkészültek: verziózott jelenetdokumentum és négy primitív (téglatest, henger, gömb, kúp) hálóépítője. A UI, kijelölés/transzformációs eszközök, viewport és Export Manager integráció még hátravan. A boolean/fillet/chamfer műveletek igazolt geometriai kernel kiválasztásáig nem részei az MVP-nek.

---


## 15. Modellbontó és összeállító stúdió

A részletes specifikáció és a szakaszterv a `model-splitting-studio/` könyvtárban található. A modul a Háló és nyomtatás-előkészítés kategóriába kerül, nem új főmenübe. Geometriai, színalapú és kombinált automatikus bontást, intelligens ecsetet, manuális vágást, többféle kötést, anyag-/gépfüggő kalibrációt, Exploded View-t, alkatrész-diagnosztikát és STL/3MF exportot fog össze. A részletes F0–F12 szakaszok és a fájlkapcsolati szabályok a modul dokumentumaiban szerepelnek. Ez jelenleg specifikáció, nem implementált funkció.


## Modellbontó és összeállító

- `model-splitting-studio.html` / `model-splitting-studio.js`: két külön Háló-kategóriás belépési mód közös munkafelülettel.
- `model-splitting-studio/core/modelSplittingCore.js`: determinisztikus topológia, régiónövesztés, geometriai/szín szerinti régiók, manuális kijelölés, vágásisík-klippelés, kötésterv, kalibráció, exploded transzform, alkatrészkinyerés és assembly manifest.
- `model-splitting-studio/core/ModelSplittingController.js`: közös módvezérlés, brush, Undo/Redo, alkatrész- és összeállítási műveletek.
- `js/genericAssetAdapters.js`: importált hálók generikus adatmodellre alakítása.
- `js/threeViewport.js`: Generic Asset face-picking és nem destruktív kijelölési overlay.
- `tests/model-splitting-core.test.js`, `tests/model-splitting-controller.test.js`, `tests/browser/model-splitting-acceptance.spec.js`: algoritmus-, vezérlő- és böngészős tesztek.
- `.github/workflows/model-splitting-core.yml`: célzott algoritmusmag-CI.
