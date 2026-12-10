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
