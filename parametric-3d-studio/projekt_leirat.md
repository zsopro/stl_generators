# Parametrikus 3D Studio – projektleirat

**Projekt:** stl_generators / Parametrikus 3D Studio  
**Ág:** `feature/multicolor-3mf`  
**Indítás:** 2026-12-11  
**Státusz:** alap-adatmodell és primitív geometria megvalósítva; önálló szerkesztőfelület fejlesztés alatt.

## 1. Projektcél

A Parametrikus 3D Studio egy önálló, vizuális, milliméter-alapú 3D tervezőeszköz. A felhasználó egyszerűen helyezhet el és alakíthat objektumokat, miközben pontos méret- és paraméterbeállításokra is lehetősége van.

A termékirány egy könnyen használható, Tinkercad-szerű közvetlen szerkesztési élményt ötvöz egy komolyabb, gyártásorientált parametrikus munkafolyamattal. Nem cél a teljes értékű Fusion 360, SolidWorks vagy Blender kiváltása.

## 2. Felületi irány

A felhasználó által jóváhagyott referenciaelrendezés fő elemei:

- **Bal oldali panel:** kereshető alakzat- és eszközkatalógus, később saját komponensek.
- **Középső munkaterület:** domináns, interaktív 3D viewport, munkarács és koordinátasegédletek.
- **Jobb oldali panel:** kijelölt objektum tulajdonságai, pontos paraméterei és transzformációi.
- **Felső eszközsáv:** kijelölés, mozgatás, forgatás, méretezés, igazítás, csoportosítás, visszavonás/ismétlés, mentés és export.
- **Objektumhierarchia:** a bal panel alsó részében vagy külön összecsukható szekcióban.
- **Mobilnézet:** a három fő panel nem zsúfolódhat egymás mellé; az eszközök és tulajdonságok mobilon fiókos/összecsukható panelekben jelenjenek meg, a viewport pedig maradjon elsődleges.

A vizuális referencia sötét, kontrasztos, zöldes kiemeléseket használó CAD-szerű elrendezést mutat. A végleges megjelenés a projekt jelenlegi alapértelmezett arculatához és közös komponenseihez igazodik; a referencia nem szó szerinti másolási specifikáció.

## 3. Rögzített architekturális döntések

1. A parametrikus jelenetdokumentum a szerkesztés forrásigazsága.
2. A generált háromszögháló származtatott adat; paraméterváltozáskor újraépíthető.
3. A jelenetdokumentum nem tartalmaz DOM- vagy Three.js objektumokat.
4. A belső hosszúságegység milliméter.
5. A világ koordinátarendszere jobbsodrású, Z-up.
6. A megjelenítés a meglévő közös ThreeViewport szolgáltatáshoz adapteren keresztül csatlakozik.
7. Az export a Generic Asset és a közös Export Manager útvonalát használja.
8. A meglévő Litofán, Dombormű és Kulcstartó generátorok működését ez a modul nem írhatja át.
9. Boolean, fillet és chamfer művelet csak megfelelő, tesztelt geometriai kernel kiválasztása után kerülhet be.

## 4. Elkészült alapok

### 4.1. Jelenetdokumentum

Fájl: `js/parametric3d/sceneDocument.js`

- Verziózott jelenetdokumentum: `PARAMETRIC_SCENE_SCHEMA_VERSION = 1`.
- Three.js- és DOM-független adatmodell.
- Milliméter-alapú paraméterek.
- Primitívtípusok: `box`, `cylinder`, `sphere`, `cone`.
- Objektumazonosítók, név és transzformációk.
- Objektum hozzáadása, frissítése, törlése és klónozása.
- Jelenet- és paramétervalidáció.
- A henger felső sugara lehet nulla; a kúp saját `radiusMm` paramétert használ, így a csúcs nem mesterségesen közelített.

### 4.2. Primitív geometria

Fájl: `js/parametric3d/primitiveGeometry.js`

- Determinisztikus, indexelt háromszöghálók.
- Téglatest, henger, gömb és kúp.
- Milliméteres koordináták, Z-up.
- Véges koordináták és indexhatárok ellenőrzése.
- Three.js-független geometriai építés.

### 4.3. Automatizált tesztek

Fájl: `tests/parametric-3d-studio.test.js`

- Jelenetdokumentum műveletei.
- Hibás paraméterek elutasítása.
- Primitív geometriák kimenete és indexkonzisztenciája.

A tesztfuttatás parancsa: `npm run test:parametric`; a teszt a fő `npm test` folyamatba is bekerült. A CI-státuszt csak konkrét GitHub Actions eredmény alapján szabad sikeresnek jelölni.

## 5. Jelenlegi korlátok

A következők még nem tekinthetők elkészültnek:

- önálló, interaktív Studio UI;
- bal oldali alakzatkatalógus és objektumhierarchia;
- jobb oldali parametrikus Inspector;
- viewport kijelölés és transzformációs gizmo;
- jelenet és Generic Asset közötti teljes adapter;
- Export Manager UI-bekötés;
- böngészős és mobilos elfogadási tesztek.

A korábban elkészült alapmodulok nem jelentenek kész, használható tervezőfelületet.

## 6. Minőségi és UX-alapelvek

- A numerikus mezők és csúszkák ugyanazt az állapotot módosítsák.
- A méretek és pozíciók mm-ben jelenjenek meg.
- A transzformációk legyenek visszavonhatók.
- A kijelölés és az objektumhierarchia mindig legyen szinkronban.
- A rejtett és zárolt objektumok állapota egyértelműen látszódjon.
- Ne legyen hamis geometriai művelet: a felület ne mutasson sikeres boolean/fillet eredményt, ha a kernel nem tud érvényes hálót előállítani.
- Minden funkció dokumentált státuszt kapjon: tervezett, implementált, automatizáltan tesztelt vagy böngészőben ellenőrzött.

## 7. Kapcsolódó dokumentumok

- `jovo_tervezet.md` – fejlesztési irány és szakaszok.
- `fajlterkep.md` – modulmappák, fájlok és felelősségek.
- `../docs/parametric-3d-studio.md` – korábbi műszaki terv; a részletes, modulon belüli dokumentációval együtt kezelendő.

## 2026-12-11 – 2. és 3. szakasz első implementációja

### 2. szakasz – önálló Studio UI

- `parametric-3d-studio.html` – külön belépőoldal a főoldali dashboardról.
- `css/parametric3d/studio.css` – a jelenlegi Studio témához illeszkedő hárompaneles asztali és mobil elrendezés.
- Bal panel: kereshető primitívkatalógus és objektumhierarchia.
- Középső panel: önálló, Z-up 3D munkaterület.
- Jobb panel: geometriai paraméterek, transzformációk, név, láthatóság és zárolás.
- `js/parametric3d/studioBootstrap.js` – a felület és a vezérlőrétegek összekötése.
- Mobilon külön alakzat- és Inspector-panelnyitó vezérlők.

### 3. szakasz – kijelölés és közvetlen szerkesztés

- `js/parametric3d/viewportAdapter.js` – Three.js OrbitControls, Raycaster és TransformControls adapter.
- Kijelölés a viewportból és az objektumhierarchiából.
- Move/Rotate/Scale gizmo és numerikus pozíció/forgatás/skála mezők.
- Rácsillesztés a mozgatáshoz, kamera alapnézet és felülnézet, kijelölt objektum fókuszálása.
- Billentyűparancsok: Q kijelölés, W mozgatás, E forgatás, R méretezés, Delete törlés, Ctrl+Z/Ctrl+Y előzmények.
- `js/parametric3d/sceneController.js` – objektum-életciklus, kiválasztás, 20 lépéses undo/redo és drag tranzakciók.
- `js/parametric3d/assetAdapter.js` – parametrikus jelenetből validált Generic Asset mesh-ek előállítása.
- `tests/parametric-studio-controller.test.js` – objektum-életciklus, előzmény, transzformáció és asset adapter tesztek.

### 4. szakasz – mentés, betöltés és export első integrációja (2026-12-11)

- A Studio mentése a közös `ProjectRepository` IndexedDB-alapú tárolóját használja.
- A projektrekord `mode: "parametric"` értékkel és a verziózott parametrikus jelenetdokumentummal mentődik.
- A „Megnyitás” párbeszédablak a helyben tárolt Parametrikus 3D Studio projekteket listázza; a kiválasztott terv betölthető és törölhető.
- Betöltéskor a vezérlő validált jelenetpéldányra vált, a régi undo/redo előzményeket és kijelölést üríti.
- Az export gomb a közös Export Manager felületet nyitja meg.
- Az Export Manager a parametrikus jelenetből frissen előállított, validált Generic Asset objektumot kapja.
- A felület csak a regisztrált, elérhető formátumokat kínálja; az STL/3MF/OBJ/PLY export a közös adaptereken keresztül történik. A glTF/GLB elérhetősége a böngészős exporter-regisztrációtól függ.
- A helyi projektmentés nem felhőszinkron és nem automatikus biztonsági mentés; a projekt az adott böngésző tárhelyéhez kötődik.

### Korlátok és ellenőrzési státusz

- Az export gomb jelenleg csak a parametrikus asset-adapter kimenetének diagnosztikai JSON-előnézetét készíti; a közös Export Manager tényleges bekötése még nincs kész.
- A jelenet mentése jelenleg JSON dokumentumletöltés; a projekt-adattárba mentés/betöltés külön integráció.
- A viewport a Three.js azonos 0.169.0 verzióját használja, de önálló parametrikus adaptert kapott. A meglévő Litofán/Dombormű ThreeViewport útvonalát nem módosítja.
- Böngészős, mobilos és valós WebGL elfogadási teszt még szükséges. A GitHub Actions eredményét külön kell ellenőrizni.
- Boolean, fillet, chamfer, csoportosítás, tengelyzárolás és egyenletes skálázási kényszer nincs kész; ezek nem jelennek meg működő funkcióként.


## 2026-12-11 – Geometriai műveletek első implementációja

### 1. Geometriai alapok stabilizálása
- A jelenetdokumentum klónozása és projektbetöltése most megőrzi a csoportrekordokat és az objektumok csoporthivatkozásait.
- A jelenetcsere a kijelölést, a többes kijelölést és az Undo/Redo előzményeket is üríti.
- Csoportosításkor a korábbi csoportok nem kijelölt tagjai nem vesztik el a csoportjukat.
- A zárolt objektumok közvetlen frissítése és törlése tiltott.
- Az X/Y/Z igazítás a transzformált geometria világkoordinátás határoló dobozait használja, nem az objektum-origókat.
- Az egyenletes méretezés numerikus Inspector mezőkből arányosan skálázza mindhárom tengelyt; a TransformControls skálázó fogantyújának teljes uniform viselkedése külön böngészős finomhangolást igényel.

### 2. Geometriai műveleti rendszer és kernel
- Kernel: `manifold-3d@3.5.5`, WASM, Apache-2.0.
- A kernel az első Boolean műveletkor töltődik be a jsDelivr CDN-ről.
- Támogatott műveletek: union, difference (első kijelölt mínusz második), intersection.
- A primitív objektumok közvetlen Manifold primitívkonstruktorokkal készülnek; a korábbi Boolean eredmény mesh-ként újra felhasználható.
- A művelet csak pontosan két, látható, nem zárolt objektumra indul.
- A bemeneteket a Manifold validálja; a nem manifold vagy hibás bemenet hibaüzenetet ad, nem kap automatikus, rejtett javítást.
- Az eredmény világkoordinátás, származtatott mesh objektumként kerül vissza a jelenetbe; a két operandus helyére lép, Undo-val visszaállíthatók.
- A Generic Asset adapter és a viewport is támogatja a származtatott mesh objektumot.

### 3. Lekerekítés és letörés státusza
- A Lekerekítés és Letörés vezérlők megjelennek, de szándékosan le vannak tiltva.
- A Manifold dokumentált `smoothByNormals` és `refine` műveletei nem valós él menti fillet/chamfer parancsok. Ezekből nem készítünk félrevezető helyettesítőt.
- A tényleges fillet/chamfer külön algoritmust, élkijelölést, geometriateszteket és gyártási validálást igényel.

### 4. Automatizált tesztelés és elfogadási státusz
- Új tesztek: csoportmentés/betöltés, csoportbontás és Undo, határoló-doboz alapú igazítás, Boolean mesh létrehozás és Undo, hibás módosítás előzménymentessége.
- A Manifold adapter külön izolált tesztben ellenőrzi a WASM inicializálás egyszeriségét, a három Boolean művelet API-hívását, az eredmény mesh-ellenőrzését és a hibás bemenetek elutasítását.
- A GitHub CI JavaScript-szintaxisellenőrzése kiterjed a Manifold adapterre és az új tesztre.
- **Korlát:** az adapterteszt mock WASM API-t használ; a valódi CDN/WASM betöltés, böngészős Boolean futás, mobil/WebGL viselkedés és Bambu Studio-ban történő exportmegnyitás még kézi elfogadási tesztet igényel.

## Kiegészítés – téglatest élkezelés (2026-12-11)

- A korábban letiltott Lekerekítés és Letörés műveletek első, valós implementációja elkészült **téglatestek összes élére**.
- A Manifold WASM `levelSet` implicit felületépítője hozza létre a lekerekített vagy letört téglatest zárt hálóját; a felhasználó mm-ben adja meg a sugarat/méretet.
- A sugár/letörés méretét a rendszer a téglatest legkisebb félméretéhez viszonyítva korlátozza.
- A létrejövő eredmény származtatott mesh objektum lesz, amelynek metaadatai megőrzik a művelet típusát. A forrásprimitív helyére kerül, Undo-val visszaállítható.
- **Korlát:** ez nem tetszőleges háló bármelyik élének kijelölhető fillet/chamfer művelete. Jelenleg kizárólag parametrikus téglatest minden élére alkalmazható; a felületi felbontás az implicit felület mintavételezéséből ered, ezért a böngészős minőség/terhelés ellenőrzése szükséges.

## Felzárkóztatási iteráció – 4–7. szakasz (2026-12-11)

### 4. szakasz – Parametrikus Inspector
- A geometriai paraméterek numerikus mezői már elérhetők a primitívekhez.
- Az objektumnév, láthatóság és zárolás szerkeszthető.
- Új objektumszín mező került az Inspectorba; a színváltozás egyetlen visszavonható műveletként kerül a jelenetbe.
- A Generic Asset adapter most az objektum saját színét adja át anyagszínként, nem minden objektumhoz fix alapértelmezett színt.
- Nyitott: a numerikus mező–slider páros, részletes anyag/átlátszóság kezelés, minőségi presetek és a valós böngészős UX-ellenőrzés.

### 5. szakasz – Előzmények és dokumentumkezelés
- 20 lépéses Undo/Redo, húzás-tranzakciók, helyi IndexedDB mentés, projektek listázása, betöltése és törlése már implementálva.
- Betöltéskor a jelenetvalidálás, kijelölés- és előzményürítés a vezérlőrétegben történik.
- A tárolás böngészőnként/helyi eszközönként különálló; felhőszinkron nincs.
- Nyitott: automatikus munkamenet-helyreállítás, dokumentumséma-migrációs stratégia és megszakadt/hibás mentés felhasználói tesztje.

### 6. szakasz – Core és export integráció
- Parametrikus jelenetből Generic Asset készül, a látható objektumok külön meshként, transzformált világkoordinátában kerülnek átadásra.
- A közös Export Manager a regisztrált exportadaptereket használja.
- Az objektumszínek most már megőrződnek az anyag-hozzárendelésben.
- Nyitott: valós böngészős STL/3MF/OBJ/PLY/glTF/GLB export, többobjektumos 3MF szín- és slicer-ellenőrzés, export utáni független validálás.

### 7. szakasz – Geometriai műveletek és kernel
- Manifold WASM 3.5.5 adapter: union, subtract, intersect.
- A Boolean eredmény származtatott meshként kerül a jelenetbe; az operandusok Undo-val visszaállíthatók.
- Téglatest összes élére első fillet/chamfer megoldás készült implicit felületből.
- Új független strukturális ellenőrző vizsgálja a kernelből érkező mesh indexeit, degenerált és duplikált háromszögeit, nyitott/nem-manifold éleit, élirány-konzisztenciáját és térfogatát; a kernel által közölt térfogattal is összeveti.
- Nyitott: a valódi CDN/WASM böngészős futás, a fillet/chamfer geometriai minőségének vizuális és metrológiai ellenőrzése, összetett/hibás bemeneti esetek, valamint a kernel-alternatívák dokumentált összehasonlítása.
- A jelenlegi fillet/chamfer nem tetszőleges élkijelölés: kizárólag parametrikus téglatest összes élére alkalmazható.

**Állapotjelölés:** az itt felsorolt „implementált” kifejezés forráskódba került funkciót jelent. A mock/Node teszt nem bizonyít valós böngészős WASM-, WebGL- vagy szeletelő-kompatibilitást.

### Automatizált ellenőrzés – 2026-12-11
- GitHub Actions: [3D generator regression tests – sikeres futás](https://github.com/zsopro/stl_generators/actions/runs/48824539401), commit: `5040bb33df239909dd64fa706a3ad475af4bc93f`.
- Parametrikus Studio tesztek: 23/23 PASS.
- Teljes generátor regresszió: 93/93 PASS.
- Export/import és egyéb regressziós csomag: 44/44 PASS.
- Független exportfájl-validálás és módosított JavaScript modulok szintaxisellenőrzése: sikeres.
- Ezek automatizált Node/CI ellenőrzések; a böngészős WASM/WebGL, mobilos interakció és külső szeletelőteszt továbbra is felhasználói elfogadási tesztet igényel.

## 4–6. szakasz felzárkóztatás – második iteráció (2026-12-13)

### 4. szakasz – Inspector kiegészítése
- A geometriai paraméterek numerikus mezői mellé szinkronizált tartománycsúszkák kerültek.
- A számmező továbbra is lehetővé tesz a csúszka tartományán túli pontos értéket; a csúszka a megjeleníthető tartományra korlátozódik.
- A szegmensszám mezők a dokumentumvalidátor határaihoz igazodnak (3–256; gömb függőleges szegmense 2–256).
- Az objektumszín továbbra is visszavonható jelenetmódosításként működik.
- Nyitott: részletes anyagparaméterek/átlátszóság és böngészős használhatósági finomhangolás.

### 5. szakasz – Automatikus helyreállítás és verziókezelés
- A meglévő `saveRecovery/loadRecovery/clearRecovery` adattároló-funkciók most bekötésre kerültek a Studio életciklusába.
- Jelenetmódosítás után 900 ms-os késleltetett automatikus helyreállítási mentés készül az IndexedDB-be; a kijelölés önmagában nem indít mentést.
- Új megnyitáskor a felhasználó dönthet a talált helyreállítási állapot visszatöltéséről vagy elvetéséről.
- A helyreállítási rekord nem jelenik meg a normál projektek listájában.
- Sikeres név szerinti mentés vagy projektbetöltés törli a régi helyreállítási pillanatképet; késleltetett mentés nem írhatja vissza azt a művelet után.
- Bevezetésre került a parametrikus jelenet explicit sémaverzió-kapuja: a jelenlegi v1 dokumentum normalizálható, ismeretlen verziót nem értelmezünk át automatikusan.
- Nyitott: tényleges jövőbeli v1→v2 migrációs függvény csak akkor készül, amikor a v2 séma mezői és kompatibilitási szabályai véglegesek; IndexedDB kvóta/privát böngészési korlátozások valós böngészős tesztje.

### 6. szakasz – Exportintegráció ellenőrzése
- A Generic Asset adapter több látható objektumot külön meshként ad át, világkoordinátás transzformációval és objektumonkénti színnel; rejtett objektumot nem exportál.
- Bővült az automatizált teszt: több objektum, eltérő színek, transzformációk és láthatósági szűrés.
- A közös Export Manager továbbra is a parametrikus Studio exportfelülete.
- Nyitott: valós böngészős letöltés és a többobjektumos/színes 3MF megnyitása Bambu Studio-ban. A Node/CI teszt ezt nem helyettesíti.

**Ellenőrzési korlát:** ezek kód- és automatizált tesztben ellenőrzött fejlesztések. A tényleges IndexedDB helyreállítás, csúszka UX, WASM/WebGL és külső szeletelő interoperabilitás felhasználói tesztje továbbra is szükséges.

## M07–M09 fejlesztési iteráció – 2026-12-19

### M07 – geometriai kernel és műveletek
- A Boolean union/subtract/intersect és a téglatest összes élére alkalmazható fillet/chamfer korábbi implementációja megmarad.
- A replaceSelectionWithMesh(meshData,{name,operation}) aláírása ellenőrizve: az operation opció szabályosan kerül a származtatott mesh metaadataiba.
- A kernel kimenetének független zárt-háló validálása kötelező; a Node mock tesztek nem igazolják a valós WASM futást.
- A Manifold CDN/WASM és a level-set felületek tényleges böngészős vizsgálata továbbra is nyitott elfogadási pont.

### M08 – újrafelhasználható parametrikus komponensek
- Új componentLibrary.js: verziózott, deklaratív komponensdefiníció, paramétertartományok, primitív alkatrészek és paraméterhivatkozások.
- instantiateComponent() paraméterfelülírással validált primitív objektumokat hoz létre; a metaadatok megőrzik a komponens azonosítóját, sémaverzióját és paraméterértékeit.
- A Scene Controller insertComponent() művelete egyetlen Undo-lépésként illeszti be a több alkatrészből álló komponenst, és csoportba rendezi.
- A teszt egy paraméterezhető kétalkatrészes tartót modellez. A felhasználó által menthető komponenskönyvtár és komponensverzió-migráció későbbi feladat.

### M09 – haladó modellezési alapműveletek
- Új patternOperations.js: determinisztikus lineáris mintázás, tengely körüli radiális mintázás és síkra tükrözés.
- A Scene Controller createPatternSelected() és mirrorSelected() műveletei a meglévő jelenetmodellben hoznak létre másolatokat; a forrásobjektumok változatlanok maradnak.
- Az új másolatok eredetét a metadata.pattern / metadata.mirror mező jelöli.
- A sketch editor, constraint solver, teljes sweep/revolve és tetszőleges profil-extrudálás nem tekinthető ezzel elkészültnek; a már létező vektor–3D profilhíd a következő integrációs alap.

Az új komponens- és mintázatlogika külön Node teszteket kap. A valós Manifold WASM/WebGL, viewport UX, mobilos gesztusok és külső slicer elfogadási tesztje külön szükséges.

### M09 kiegészítés – profilforgatás és csavart extrudálás
- A közös Manifold kernel most már kezeli a 2D Vector Document profilok forgatását (`CrossSection.revolve`) is, külön `revolveVectorProfileToScene()` adapterrel.
- Az extrudálás opcionálisan osztásszámot, csavarási szöget és felső méretarányt fogad; ezzel csavart/kúpos extrudált testek hozhatók létre a közös 2D profilhídból.
- A forgatási profil sugarának a forgástengely pozitív oldalán kell maradnia; a negatív sugarú pontokat az adapter kifejezetten elutasítja, hogy ne történjen csendes geometriai levágás.
- A tesztek a Manifold adapterhívásait mockolják; a valós WASM forgatás és csavart extrudálás böngészős elfogadási tesztje továbbra is szükséges.


## Vector Editor → Parametrikus 3D Studio átadás (2026-12-19)

- A Vector Editor „Profil küldése 3D-be” művelete átadja a kijelölt, szerkeszthető M06 `compoundPath` profilokat a Parametrikus 3D Studiónak.
- Az átadás azonos originű böngészőfülek között `sessionStorage`-on történik, verziózott `stlGenerators.vectorStudioHandoff.v1` szerződéssel. Csak a kiválasztott profilobjektumok kerülnek át, nem a teljes vektordokumentum és annak raszteradatai.
- A Parametrikus 3D Studio extrudálást vagy forgatást kínál. A meglévő `vectorGeometryIntegration.js`, Manifold kernel, Parametric Scene, Generic Asset és közös Export Manager útvonal használatos.
- Sikeres művelet után a létrejött mesh kijelölődik a 3D jelenetben; a forrás vektorobjektum változatlan marad.
- Korlát: közvetlen átadás jelenleg csak érvényes M06 `compoundPath` objektumokra engedélyezett. Egyszerű polygon/rect/ellipse/polyline automatikus konverziója, a 3D eredmény visszaszinkronizálása és a böngészős Manifold WASM runtime elfogadási tesztje még hátravan.
- A magasság és forgatási szög első felületi változata promptos bekérés; később dialógus/Inspector vezérlőre cserélendő.


## M10 – Vector profilkonverzió (2026-12-19)

- Új `js/vector/vectorToCompoundProfile.js`: zárt téglalap, lekerekített téglalap, ellipszis, sokszög, csillag, zárt törtvonal és zárt Bézier-görbe konverziója a meglévő M06 `compoundPath` szerződésre.
- A Bézier-görbék a közös Geometry Core `flattenCubicBezier` függvényével, megadott mm toleranciával lapulnak; az ellipszis felbontása korlátozott, állítható szegmensszámú.
- A már létező compoundPath objektumok validálás után megőrzik a gyűrűket és lyukakat.
- A Vector Editor most a támogatott, szerkeszthető kijelölt alakzatokat konvertálja és csak a kiválasztott objektumokat adja át a 3D Studiónak.
- Korlát: nyitott görbék, szövegek, raszterképek és lézeres útvonalak nem profilok; ezeket a rendszer elutasítja. A különálló külső kontúrok union művelete a meglévő Manifold adapter felelőssége.
- Tesztek: `tests/vector-to-compound-profile.test.js`, a Vector Engine regressziós csomag részeként.
