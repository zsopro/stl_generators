# Fájltérkép – stl_generators

> A térkép a feature/multicolor-3mf ág aktuális GitHub-fájlszerkezete alapján készült. A modulok szerepét a fájlnevek és az ellenőrzött import-/hívási kapcsolatok alapján foglalja össze. Ahol a pontos szerep nem volt teljesen ellenőrizhető, a leírás általános.

## Gyökér
- docs/project-manager-responsive-design.md – A Projektkezelő elfogadott desktop/tablet/mobil elrendezése, színpalettája, kártya- és állapot-szabályai.\n- docs/user-account-project-storage-plan.md – Felhasználói fiók, helyi projektmentés, opcionális felhőszinkron, csomagonkénti tárhelykvóta és tárhelykezelő műszaki/üzleti terve.

- M07 Vector Engine.md – A Vector Engine auditja, M07.1 szerződése és M07.2 façade API-ja, megvalósítási/lezárási ellenőrzőlistája.
- index.html – Nyilvános termékbemutató oldal; a közös eszközkatalógusból épülő kategória-accordionokkal.\n- studio.html – A korábbi Studio alkalmazás belépőpontja; a js/appShell.js modult tölti be.
- import.html – Önálló, mobilbarát STL/3MF import-, 3D előnézet- és hálódiagnosztikai munkafelület.
- tool.html – A még tervezett eszközök egységes, státuszjelzett előnézeti oldala.
- printer-calibration.html – Nyomtatókalibrációs modellgenerátor oldal (méretpontossági kocka, hőmérséklet- és visszahúzási torony, anyagáramlási fal, áthidalási teszt); sémavezérelt paraméterek, 3D előnézet és közös Export Manager.
- catalog.json – Gyökérszintű katalógusadat.
- styles.css – Gyökérszintű stílusfájl.
- README.md – Rövid projekt-azonosító.
- Plain.txt – Szöveges projektfájl; szerepe külön felülvizsgálandó.
- lito&dombor.html – Korábbi/alternatív HTML-oldal; nem ez az index.html aktív belépési pontja.
- fajlterkep.md – Ez a fájltérkép.
- tervezet a tovabbiakban.md – Jövőbeli ötletek és fejlesztési terv.
- projekt leirat.md – A megvalósult rendszer műszaki leírása.

- css/universalStudio.css – Univerzális Litofán/Dombormű Studio shell: hárompaneles desktop elrendezés, kompakt eszköztár, mobil panel- és nézetkezelés; meglévő generátor DOM/ID-k megőrzésével.

- tests/regression.html – Vizuális Tesztközpont: kézzel indítható böngészős regressziós csomag és GitHub Actions státuszok.
- css/test-center.css – A Tesztközpont közös Design System tokenekre épülő reszponzív felülete.
- js/testCenterStatus.js – A fejlesztői ág legutóbbi GitHub Actions futásainak csak olvasó státusznézete.
- tests/test-center.test.js – A Tesztközpont felületének és integrációjának Node.js regressziós tesztje.

## CSS, adatok és lokalizáció
- css/layout.css – Fő alkalmazás felületi elrendezése.
- css/importWorkspace.css – Az önálló import/javítás oldal reszponzív stílusai.
- css/toolPage.css – A tervezett eszközök előnézeti oldalának stílusai.
- data/catalog.json – Katalógusadat-fájl; az aktív felhasználási útvonalát külön ellenőrizni kell.
- locales/hu.json, locales/en.json – Magyar és angol fordítási szótárak.

## JavaScript – aktív alkalmazás és nézet
- js/appShell.js – Aktív alkalmazásvezérlő: állapot, felület, események, modell-újraépítés, STL/3MF export meghívása.
- js/importWorkspace.js – Az import.html felület fájlfeltöltése, Three.js előnézete, diagnosztika, opcionális mesh-javítás és exportkezelő-integráció.
- js/meshImportAdapters.js – Formátumfelismerés és adapteralapú STL/3MF/OBJ/PLY/AMF/glTF/GLB import a közös mesh-adatmodellbe; a CAD-formátumok állapotát külön jelzi.
- js/importedMesh.js – Az importadapterek közös kimeneti hálómodellje, ellenőrzése és biztonsági korlátai.
- js/amfImporter.js – AMF (sima és ZIP-es) import: egység, térfogatok, konstellációk, anyagok, színek.
- js/xmlScanner.js – Közös, DOM nélküli XML-olvasó (eseményalapú és fa).
- js/zipReader.js – Közös, szigorú ZIP-olvasó a 3MF és az AMF importhoz.
- js/lengthUnits.js, js/meshTransforms.js, js/hexColor.js – Közös mértékegység-, mátrix- és színsegédek.
- js/exportReadback.js – Közös visszaolvasásos exportellenőrzés; a letöltést adó felületek `exportVerifiedAsset` függvénye.
- js/gltfReader.js – Three.js nélküli glTF/GLB-olvasó az exportellenőrzéshez.
- js/threeViewport.js – Three.js WebGL 3D nézet, kamera/vezérlés, anyagok és fallback.
- js/preview2D.js – Korábbi 2D maszk-előnézet modul; a félreérthető második előnézeti kártya jelenleg nem jelenik meg.
- js/i18n.js – Nyelvválasztás és fordítási segédrendszer.
- js/catalogMenu.js, js/main.js, js/initApp.js – Katalógus-/indítási és korábbi alkalmazásmodulok; az aktív belépési láncban betöltésük külön ellenőrzendő.

## JavaScript – modell és geometria
- js/modelBuilder.js – Képből modelladatok és magasságrácsok előállítása; RGB-adatok megőrzése.
- js/solidGeometryBuilder.js – Szilárdtest-háló csúcsainak és háromszögeinek előállítása.
- js/embossMeshBuilder.js, js/buildCoinReliefGrid.js, js/buildThicknessGrid.js – Dombor- és litofán rács-/hálóépítő modulok.
- js/shapeGeometry.js, js/shapeMask.js, js/getShapePolygonMm.js, js/isInsideShape.js, js/signedDistToShapeMm.js, js/distToPolygon.js, js/distToSegmentSq.js – Alakzatok, maszkok, kontúrok és távolságvizsgálatok.
- js/edgeRefinement.js, js/gaussianSmooth2D.js, js/smoothGrid.js, js/percentileSorted.js – Élsimítási, simítási és statisztikai segédfüggvények.
- js/mapPoint.js – Koordináta-leképezési segéd.

## JavaScript – export és megjelenítés
- js/meshRepair.js – Konzervatív hálójavítás; degenerált/duplikált lapok eltávolítása, korlátozott síkbeli nyíláslezárás, vertex-attribútumok és háromszög-anyagindexek megőrzése.
- js/stlExporter.js – Bináris STL-export a szilárdtest-háló alapján.
- js/threeMFExporter.js – 3MF csomag és szín-/anyag-hozzárendelések előállítása; letöltés előtt meghívja a csomagvalidátort.
- js/threeMFValidator.js – A ZIP-bejegyzések, CRC32 értékek, kötelező XML-fájlok, hálóindexek, anyagpaletta- és komponenshivatkozások böngészőoldali ellenőrzése.
- js/buildPreview3DMesh.js, js/draw3DMeshToCanvas.js, js/computeLitLighting.js, js/renderActive3D.js, js/renderCoinPreviews.js, js/renderLitPreviews.js – 3D/2D előnézet- és megvilágítási segédmodulok.

## JavaScript – UI és műveleti segédek
- js/applyRecommendedDefaultsOnLoad.js, js/embossPanel.js, js/handleFile.js, js/formatPairNum.js, js/syncHeightFromWidth.js, js/syncWidthFromHeight.js, js/syncNumFromRange.js, js/syncRangeFromNum.js, js/updateBadges.js, js/setOperation.js, js/setStatus.js, js/closeAllInfoPopovers.js, js/initInfoIcons.js – Beállítások, fájlkezelés, értékszinkronizálás és UI-segédek.
- js/updateColorPalette.js, js/renderColorBackingCanvas.js, js/downloadBackingImage.js, js/printBackingImage.js – Színpaletta és háttérkép-kezeléshez kapcsolódó modulok; az aktív appShell.js használatuk külön ellenőrzendő.

## Karbantartási szabály
Minden létrehozás, törlés, átnevezés vagy áthelyezés után frissítendő. A tényleges szerepet és az import-/hívási kapcsolatokat is ellenőrizni kell. Nem aktív fájlt nem szabad aktívként feltüntetni.

## Legutóbbi felületi és exportmódosítások
- A 3MF-export központi könyvtár fejlécének mezőeltolódása javítva.
- A keret színe külön anyagindexet kap a 3MF-ben, a 3D előnézet pedig az aktuális anyagpreset színét használja.
- Az alapminta középső díszjele eltávolítva; a második, félreérthető 2D maszk-előnézeti kártya rejtve.
- A mobil toolbar, 3D nézet és beállítási mezők méretezése finomítva.

- [MEGVALÓSÍTOTT] A 3MF ZIP-validátor a központi könyvtárat és az EOCD rekordot is ellenőrzi.

## Szilárdtest-háló zártságának javítása
- [MEGVALÓSÍTOTT, SZINTETIKUS GEOMETRIAI REGRESSZIÓTESZTTEL ELLENŐRZÖTT] A `solidGeometryBuilder.js` körvarrata index szerint is záródik: a gyűrűk 360 egyedi szegmenst tárolnak, a záró szegmens az első csúcshoz kapcsolódik, nincs duplikált varratcsúcs.
- [MEGVALÓSÍTOTT] A kép és a keret átmenetéből eltávolítva az azonos XY-helyre eső, nulla szélességű köztes gyűrű; a keret gyűrűi folytonosan interpolálnak a képfelület peremétől a külső peremig.
- [MEGVALÓSÍTOTT] A felső és alsó ventilátorok, valamint a külső oldalfal háromszögsorrendje kifelé mutató, egységes normálirányt követ.
- [MEGVALÓSÍTOTT] A 3MF szín-hozzárendelése a pozitív Z normálú felső felületeket színezi, összhangban az új háromszögsorrenddel.
- [MEGVALÓSÍTOTT] A 3MF-validátor elutasítja a degenerált háromszögeket, a nyitott/nem-manifold éleket és az inkonzisztens élirányokat.
- [ELLENŐRZÖTT, SZINTETIKUS TESZT] A módosított 360 szegmenses, 96 radiális + 8 keretgyűrűs tesztgeometria 149 760 háromszöget eredményezett; 0 degenerált háromszög, 0 nyitott él, 0 túlhasznált él és 0 inkonzisztens élirány mellett.
- [ISMERT KORLÁT] A feltöltött korábbi `lithophane_rect_86x86mm_bambu.3mf` még a régi geometriát tartalmazza: azon 720 degenerált háromszög és 422 nyitott él volt mérhető. Az új kódot még böngészőben kell futtatni, majd új exporttal valós szeletelőben ellenőrizni.

- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] A domborítás beállítása külön egy-/kétoldalas választómező lett. Kétoldalas módban a 3MF-export a felső és alsó, közel vízszintes domború képfelületeket is színezi; a hátoldali színmintavétel követi a vízszintes tükrözési beállítást. Egyoldalas módban a hátoldal nem kap képszínt.

- [MEGVALÓSÍTOTT, MOBILON ELLENŐRIZENDŐ] A mobil munkaterület rögzített, teljes képernyős elrendezést kapott: a 3D előnézet állandóan látható, kizárólag az inspector beállítási panelje görgethető. A Three.js nézet ResizeObserverrel követi a konténer méretváltozását.


## Studio felület – első moduláris átalakítás
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] Az alkalmazás felső navigációja külön eszközválasztó sávot kapott; a Litofán és Dombormű gomb a meglévő generátormódokat váltja, az Alakzatok gomb megnyitja a katalógusfiókot.
- [MEGVALÓSÍTOTT] A katalógus oldalsáv külön, becsúszó eszközfiókként működik, így az asztali munkaterületet nem szűkíti folyamatosan.
- [MEGVALÓSÍTOTT] Az asztali Studio két fő területe a központi 3D viewport és a jobb oldali Inspector; mobilon a viewport felül marad, az Inspector külön görgethető.
- [MEGVALÓSÍTOTT] A felső eszköz-navigáció eseménykezelése külön `js/studioNavigation.js` modulba került.
- [TERVEZETT] Projektek, közösség, sablonkönyvtár, AI Model Preparation Studio és szerveroldali fiók-/billing funkciók külön modulokként és oldalterületekként épülnek majd ki; jelenleg ezek még nem működő funkciók.

- [MEGVALÓSÍTOTT] A Studio induló állapota külön `js/studioState.js` modulba került; a felső eszköz-navigáció külön `js/studioNavigation.js` modulból működik. Az `appShell.js` ezek összekötéséért felel.


## Következő Studio fejlesztési ütem – Inspector és generátor-regiszter
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] Az Inspector panel összeállítása külön `js/inspectorRenderer.js` modulba került; az `appShell.js` csak meghívja a renderelőt, az állapot és az eseménykezelés továbbra is az alkalmazásvezérlőben maradt.
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] Létrejött a `js/generatorRegistry.js` központi regiszter a Litofán és Dombormű módokhoz. A regiszter szolgáltatja a generátorspecifikus Inspector-szakasz címkulcsát; új generátor felvételekor ez bővíthető.
- [MEGVALÓSÍTOTT] Az előző körben létrehozott hibás `</header>r>` HTML-részlet javítva.
- [ELLENŐRZÉS KORLÁTJA] A megadott GitHub Pages URL-t a böngészős lekérő nem tudta megnyitni, ezért valós böngészőben történő interakciós teszt nem történt.
- [PUBLIKÁLÁSI ÁLLAPOT] A GitHub API szerint a repó alapértelmezett ága `main`; az éles Pages oldal forrása ebből a vizsgálatból nem volt közvetlenül lekérhető. A módosítások kizárólag a `feature/multicolor-3mf` ágon vannak, így a Pages URL-en nem tekinthetők publikáltnak. A `main` ágat nem módosítottuk.
- [KÖVETKEZŐ] Inspector-eseménykezelés és paramétervezérlők további modulokra bontása; ezután böngészős regresszióteszt, majd a 3MF export újraellenőrzése.


## Studio következő szint – Inspector vezérlés szétválasztása
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] Az Inspector eseménykezelése és a range/számmező párosok szinkronizálása külön `js/inspectorController.js` modulba került.
- [MEGVALÓSÍTOTT] Az Inspector nézet `js/inspectorRenderer.js` modulja az új vezérlőt hívja; a beállítási mezők eseményei kikerültek az `appShell.js` osztályból.
- [MEGVALÓSÍTOTT, DUPLIKÁLT KÖTÉS ELTÁVOLÍTVA] A felső navigáció eseményeit kizárólag a `js/studioNavigation.js` kezeli. Az `appShell.js` korábbi, párhuzamos Litofán/Dombormű/Alakzatok eseménykötései eltávolítva.
- [MEGVALÓSÍTOTT] A 3MF export eseménykezelése az Inspector vezérlőmodulban maradt, az exportmotor továbbra is a külön `threeMFExporter.js` modul.
- [ELLENŐRZÉS KORLÁTJA] A modulok GitHubról történő visszaolvasása és a hivatkozások statikus ellenőrzése megtörtént; valódi böngészős futtatás és interakciós regresszióteszt még szükséges.
- [KÖVETKEZŐ] A Litofán és Dombormű beállítási mezőinek külön generátorspecifikus konfigurációs/renderelő modulokba szervezése, majd automatikus tesztek és mobil böngészős ellenőrzés.


## Hibajavítás – menü, anyagválasztás és kétoldalas színezés
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] A mobil menü nyitásakor a kezdeti `is-collapsed` állapot többé nem tartja nullaszélességen az oldalsávot; a nyitott mobil fiók explicit módon visszakapja a szélességét.
- [MEGVALÓSÍTOTT] A hamburger menü és az Alakzatok navigáció ugyanazt a fióknyitó logikát használja; a menü eseményei a `studioNavigation.js` modulban vannak.
- [MEGVALÓSÍTOTT] Az anyagválasztó (`ctrlMaterial`) és a nyomtatási színmód (`ctrlPrintColorMode`) eseményei állapotfrissítést és újrarajzolást indítanak.
- [MEGVALÓSÍTOTT] A 3D előnézetben megszűnt az alsó oldali vertexek fehérre kényszerítése. Kétoldalas dombornál mindkét felület a kép színadatait kapja; tükrözött hátoldalnál a színmintavétel is tükrözött.
- [ELLENŐRZÉS KORLÁTJA] A 3MF exportáló már korábban is külön kezelte a negatív normálú (hátoldali) háromszögeket, és kétoldalas modellnél engedte a színezésüket. Az új javítás ezt a 3D előnézetben teszi következetessé. Valós telefonos böngészőteszt és szeletelőpróba továbbra is szükséges.


## Alapértelmezett neumorfikus arculat és globális színtéma
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] A `css/layout.css` egységes sötét navy/lila neumorfikus felületet, mélyített kártyákat, gradienssel kitöltött tartományvezérlőket és modern toggle megjelenést ad a meglévő vezérlőknek; az eredeti checkbox-azonosítók és eseménykezelők megmaradnak.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] A hamburger fiókban az Alkalmazásbeállítások helyére Alapbeállítások került. A megnyíló ablakban jelenleg kizárólag az oldal színtémája választható: narancs–piros, zöld–sötétzöld vagy sárga–sötétsárga.
- [MEGVALÓSÍTOTT] A téma az egész oldalon CSS-változókon keresztül érvényesül, és a `localStorage` megőrzi az újratöltések között. Az alapértelmezett téma a narancs–piros.
- [MEGVALÓSÍTOTT] Új modul: `js/themeSettings.js`; az `appShell.js` inicializálja. A `index.html` tartalmazza a megjelenési beállítások párbeszédablakát.
- [MEGVALÓSÍTOTT] A tartományvezérlők kitöltési aránya változtatás közben frissül a `js/inspectorController.js` modulban.
- [ELLENŐRZÉS KORLÁTJA] A GitHub fájlmódosítások commitolva vannak, de valódi böngészős, mobilos és billentyűzetes hozzáférhetőségi teszt még nem történt; ezért a működés ELLENŐRZÖTT státuszt nem kap.

## 3MF filament-paletta és anyagpreset javítás
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] A 3MF export a fénykép palettájától külön BaseMaterial bejegyzést ad a keret/alap anyagának. Így a keret színe nem foglalja el és nem vonja össze a fotó négy színének egyik indexét.
- [MEGVALÓSÍTOTT] A 3MF háromszög-hozzárendelései a fotófelületekhez a fotópaletta indexeit, a kerethez és oldalfalakhoz külön anyagindexet használnak. Márvány preset esetén egy további sötét szemcseanyag jelenik meg determinisztikus, térbeli mintázattal.
- [MEGVALÓSÍTOTT] A 3D előnézet keret- és oldalfelületei a kiválasztott anyagpreset tényleges színét használják; a márvány előnézet szabályos, ismételhető sötét szemcséket kap.
- [ELLENŐRZÉS KORLÁTJA] A Bambu Studio által ténylegesen felkínált filamentek számát és a színek vizuális megjelenését még valós exporttal kell ellenőrizni. A 3MF BaseMaterials displaycolor vizuális színadat, nem önmagában nyomtatófilament-profil vagy AMS slot-hozzárendelés.

## 3D Studio Core – első integrációs réteg
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] Új `js/studioCore.js` közös belépési pontot ad a jelenlegi Litofán/Dombor modelladat- és hálófolyamatához. A meglévő generátor-algoritmusok változatlanul a `modelBuilder.js` és `solidGeometryBuilder.js` modulokban maradnak.
- [MEGVALÓSÍTOTT] A Core modell-adat szerződést ellenőriz: rácsméretek, kötelező tömbök, RGB-adatméret, mód és pozitív mm-méretek.
- [MEGVALÓSÍTOTT] A Core közös hálóépítési belépési pontja ellenőrzi a csúcskoordinátákat, háromszögindexeket, indexhatárokat, valamint kiszámítja a befoglaló méretet.
- [MEGVALÓSÍTOTT] Az `appShell.js` modellépítése, a Three.js előnézet, az STL-export és a 3MF-export most a közös Core adaptert használja. A tényleges geometriát továbbra is a meglévő geometriai builder állítja elő; a váltás célja a közös validációs határ, nem a geometriai algoritmus újraírása.
- [SZÁNDÉKOSAN NEM VÁLTOZOTT] A meglévő Litofán/Dombor számítás, beállítások, színpaletta, kétoldalas működés, fájlformátumok és exportfelületek megmaradtak.
- [KÖVETKEZŐ TERVEZETT LÉPÉS] Generátorfüggetlen projektadat-séma, műveleti/előzmény modell és célzott automatikus tesztkészlet. Új generátor csak ezek után csatlakozzon.
- [ELLENŐRZÉS KORLÁTJA] A GitHub fájlokat visszaolvastuk, a hivatkozások és integrációk statikusan ellenőrizhetők; böngészős regressziós futtatás, valós STL/3MF export és slicerpróba ebben az ütemben nem történt.
## Projektkezelés – első adatmegőrzési alap
- `js/projectRepository.js` – Böngészőoldali projekt-adattár IndexedDB-re építve. Projekt mentése/frissítése, listázása, betöltése és törlése; verziózott projektrekord, Studio-állapot és opcionális forráskép-Blob tárolása.
- A generált háló/STL/3MF nem kerül a projektrekordba: a modell a forrásképből és a mentett beállításokból újraépíthető.
- A modul jelenleg önálló adattárolási réteg; a felhasználói Projektek felület és az appShell integráció még nincs bekötve.
## Projektkezelő felület – adattár bekötése
- `index.html` – A felső Projektek navigációhoz tartozó párbeszédablak, projekt-névmező, mentés/mentés újként műveletek és projektlista.
- `js/studioNavigation.js` – A felső Projektek gomb az alkalmazás projektkezelőjét nyitja meg.
- `js/appShell.js` – Projektmentés, lista-megjelenítés, megnyitás, törlés, kép Blob-konverzió és munkamenet-frissítés; mobil eszköztár-hozzáférés.
- `locales/hu.json`, `locales/en.json` – Projektkezelő feliratok és visszajelzések magyarul és angolul.
## Tesztkörnyezet
- `tests/regression.html` – Önálló, böngészőből megnyitható regressziós tesztoldal; nem része a felhasználói alkalmazás normál felületének.
- `tests/regression.js` – Szintetikus Litofán/Dombormű modelladatokkal futó ellenőrzések: Studio Core adatvalidáció, geometria-alapellenőrzések, degenerált háromszögek, egy keretes modell teljes élzártsága és hibás bemenet elutasítása.
- A tesztoldal a Three.js 0.169.0 verzióját ugyanarról a CDN-ről importálja, mint az alkalmazás. Internetkapcsolat szükséges a Three.js modul betöltéséhez; fizetős szolgáltatás és backend nem szükséges.
- A tesztkészlet jelenleg első alapréteg. STL/3MF fájlszintű tesztek és export előtti önellenőrzés még fejlesztendő.

## Exportdiagnosztika és fájl-visszaellenőrzés
- `js/exportDiagnostics.js` – Közös hálódiagnosztika, STL bináris fájl visszaolvasása és exportált elemszámok összehasonlítása a forrás hálóval; 3MF validátor adapterezése.
- `js/exportDiagnosticsUI.js` – Külön Studio Diagnostics párbeszédablak, tételes vizsgálati eredmények, figyelmeztetések/hibák és a sikeres ellenőrzés utáni letöltés.
- `js/stlExporter.js` – Bináris STL Blob előállítása opcionális közvetlen letöltéssel; diagnosztikai módban letöltés nélkül adja vissza a fájlt.
- `js/threeMFExporter.js` – 3MF Blob előállítása, ZIP/XML validálása és opcionális közvetlen letöltés.
- `js/inspectorController.js` – Az STL és 3MF exportgombokat a diagnosztikai munkafolyamathoz köti.
- A diagnosztika külön réteg; a külső szeletelő-kompatibilitást nem igazolja.

- `js/exportDiagnosticsUI.js` – A diagnosztikai ablak reszponzív megjelenítése: széles desktop modal, kétoszlopos kompakt eredménylista, sticky fejléc és bezárógomb, mobilon tömör egyoszlopos lista.


## 3D modellimport – első alapréteg
- `js/meshImport.js` – Formátumfüggetlen hálóimportáló. Bináris és ASCII STL, valamint 3MF ZIP-csomag beolvasása közös `positions/indices` hálóba.
- STL esetén a fájl hosszát, háromszögszámát és koordinátáit ellenőrzi; jelzi, hogy az STL nem tartalmaz mértékegységet.
- 3MF esetén ellenőrzi a ZIP központi könyvtárát, bejegyzéseit, CRC32 értékeit, méretkorlátait és a modell XML-t; kezeli a tárolt és deflate-raw ZIP-bejegyzéseket, a build item transzformációkat és a mértékegység-átváltást.
- A 3MF BaseMaterials és ColorGroup paletták, valamint a háromszög-anyagindexek metaadatként megmaradnak. A komponens-alapú objektumokat az első verzió kifejezetten elutasítja, nem hagyja el csendben.
- Az importáló az eredeti File/Blob referenciát visszaadja, de nem módosítja és nem írja felül a forrásfájlt.
- `tests/regression.js` – bináris STL, ASCII STL, csonka STL és egyszerű tárolt ZIP-es 3MF import regressziós esetek.
- Korlát: a fájlimport API elkészült, de még nincs felhasználói feltöltőfelület, 3D előnézeti bekötés vagy javítási/export munkafolyamat. Böngészős tesztfuttatás még szükséges.


## Importáló munkafelület
- [MEGVALÓSÍTOTT] Az `import.html` közvetlenül elérhető, és a főoldal Háló kategóriájából, mobilmenüjéből, valamint a Háló dashboard-kártyáról is megnyitható.
- STL (bináris/ASCII) és a `meshImport.js` által támogatott 3MF fájlok feltöltése, forgatható Three.js előnézete és hálódiagnosztikája.
- Opcionális, konzervatív javítás után STL-letöltés. A 3MF-be exportálás, komponens-alapú 3MF objektumok és automatikus hézagzárás nem része ennek az első UI-változatnak.
- A felület böngészős runtime- és mobiltesztje még szükséges; a GitHub-commit önmagában nem igazolja a futtatást.
- `tests/import-workspace-ui.test.js` – Import munkafelület fájlfeltöltési eseményének és a Háló kategória magyar navigációs címkéinek Node.js regressziós ellenőrzése.


## Eszközkatalógus és előkészített aloldalak
- `data/toolDirectory.json`: a nyolc fő kategória közös adatforrása, az eszközök címeivel, leírásaival, státuszával és útvonalával.
- `js/toolDirectory.js`: ebből építi fel az asztali és mobil kategóriamenüt.
- `tool.html` + `js/toolPage.js` + `css/toolPage.css`: egyedi eszközazonosító alapján külön aloldalt jelenít meg; a még el nem készült funkciókat Hamarosan státusszal mutatja.
- A működő Litofán, Dombormű és hálóimport/javítás eszközök a meglévő munkafelületre mutatnak.

## Kategóriaoldalak és vizuális eszközcsempék
- `category.html`: kategóriaoldal, a `?category=<id>` paraméter alapján.
- `js/categoryPage.js`: a közös `data/toolDirectory.json` katalógusból felépíti az adott kategória eszközcsempéit, rövid leírással, státusszal és témához illő SVG-miniatúrával.
- `css/categoryPage.css`: reszponzív, mobilon egyoszlopos csemperács.
- A kezdőlap nyolc kategóriacsempéje a megfelelő kategóriaoldalra vezet. Az eszközcsempék a működő eszközöknél a meglévő munkafelületre, a tervezetteknél a saját eszköz-előnézeti oldalra vezetnek.
- `js/appShell.js`: kezeli a kategóriaoldalról érkező, már működő AI 3D, Dombormű és Litofán eszköz közvetlen megnyitását.

## Lézeres 2D vektorszerkesztő – első fejlesztési szakasz

- `laser-vector.html` – Önálló, reszponzív lézeres vektorszerkesztő.
- `css/laserVector.css` – A szerkesztő külön stílusai; a vászon, objektumlista és rétegpanel mobilon is átrendeződik.
- `js/vector/document.js` – 4-es verziójú, visszafelé kompatibilis dokumentummodell. A régi, rétegek nélküli projektek betöltéskor automatikusan alapértelmezett réteget kapnak. Objektumokhoz rétegazonosító, dokumentumhoz aktív réteg és következő rétegazonosító tartozik.
- `js/vector/objectModel.js` – Objektumazonosítók, objektum-létrehozás és geometriai határolókeretek külön adatmodulban.
- `js/vector/layerManager.js` – Réteg létrehozása, átnevezése, színezése, láthatósága, zárolása, sorrendezése, törlése és objektumok rétegek közötti mozgatása.
- `js/vector/selection.js` – Kijelölési szabályok és a zárolt/rejtett rétegek védelme.
- `js/vector/transforms.js` – Objektumeltolás és méretezés; a Bézier-pontok mellett a be-/kimenő fogantyúkat és csomópontmódokat is megőrzi.
- `js/vector/history.js` – Különálló, korlátozott méretű dokumentum-pillanatkép előzménykezelő.
- `js/vector/projectIO.js` – Projekt JSON/.lvp szerializálása és validált, verziómigrációt végző betöltése.
- `js/vector/renderer.js` – Rétegsorrend szerinti SVG-megjelenítés, rejtett rétegek kihagyása és réteg-láthatóságot figyelembe vevő SVG-export.
- `js/vector/paint.js` – Közös kitöltési szabály (zárt/nyitott alakzat, gradiens, mintázat) és a pattern-definíciók ellenőrzése; a szerkesztő, az SVG-import/-export, a Canvas adapter és a projektbetöltés használja.
- `js/vector/editor.js` – Az UI eseményeinek összekötése a fenti modulokkal; az editor már nem tartalmazza közvetlenül a réteg-, előzmény-, transzformációs és projektkezelési logikát.
- A munkafelület valódi rétegpanelt és külön objektumlistát tartalmaz. Rétegek létrehozhatók, átnevezhetők, törölhetők (az utolsó réteg megtartásával), színezhetők, elrejthetők, zárolhatók és sorrendezhetők. Az objektumok másik rétegbe helyezhetők.
- A rejtett rétegek nem jelennek meg az előnézetben és az SVG-exportban; a zárolt réteg objektumai nem módosíthatók. A rejtett objektumok az objektumlistából továbbra is kijelölhetők és visszakapcsolhatók.
- Javítva az `Új dokumentum` gomb eseménykezelése és a `Teljes vászon` gomb működése.
- Javítva a Bézier-méretezés: az objektum pontjai, fogantyúi és csomópontmódjai együtt transzformálódnak. Az eltolás, igazítás és duplikálás is a közös transzformációs modult használja.
- A projektmodell 3-as verziójáról a 4-es verzióra történő migráció megőrzi a korábbi objektumokat és Bézier-adatokat.
- `tests/regression.js` – Lézeres tesztek a régi projekt migrációjára, rétegkezelésre, Bézier-fogantyúk megőrzésére, projekt-mentés/visszatöltésre, zárolt réteg kijelölésére és előzményekre.
- A forrásfájlok JavaScript-szintaktikai ellenőrzése sikeres; az önálló objektum-/réteg-/Bézier-/projekt-/előzmény tesztfuttatás 7/7 sikeres eredményt adott. A böngészős regressziós oldal 29 tesztesetet tartalmaz, ebből 7 célzott lézeres teszt.
- A GitHub Pages valódi böngészős futtatása, érintőképernyős teszt, SVG-export-visszaolvasás és valós felhasználói interakciós ellenőrzés még hátravan; ezek nélkül a szakasz kódoldali alapja kész, de a teljes felhasználói elfogadás még nem igazolt.



## Lézeres szerkesztő – 2. fejlesztési szakasz (megvalósítva, elfogadási teszt hátra)
- `laser-vector.html` és `css/laserVector.css` – A rajzeszközök külön, állandóan elérhető, vízszintesen görgethető eszközsorba kerültek a vászon fölé. A rajzeszközök nem foglalnak többé külön oldalsó sávot, így a beállítások és a vászon közötti hely nem szűkül.
- Rajzeszközök: kijelölés, csomópont-szerkesztés, téglalap, lekerekített téglalap, ellipszis, vonal, szabad sokszög, csillag, törtvonal, Bézier-görbe, szabadkézi rajz és szöveg.
- Szövegobjektumok – A szöveg, betűméret és betűcsalád szerkeszthető; az objektum a projektben és SVG-exportban megmarad.
- Vászonnavigáció – Nagyítás/kicsinyítés gombokkal, Ctrl/Meta + egérgörgővel; Space + húzás vagy középső egérgomb a pásztázáshoz. Vízszintes és függőleges milliméter-vonalzók követik a dokumentumméretet és a nagyítást.
- `js/vector/rasterImage.js` – Képimport PNG/JPG/WEBP/GIF/BMP formátumból (20 MB korlát); böngészőoldali szürkeárnyalatos feldolgozás, fényerő, kontraszt, gamma, küszöbérték, Floyd–Steinberg és Bayer dithering, valamint feldolgozási felbontás. Az eredeti és a feldolgozott kép is menthető a projektben.
- Képgravírozás – A képek külön Image műveletet kapnak, a rasterbeállítások az objektumhoz mentődnek; az SVG-export beágyazza a feldolgozott PNG-t.
- `js/vector/toolpathGenerator.js` – Gépfüggetlen útvonal-előkészítés: vágási/vonalas kontúrok, Bézier-görbék közelítése, zárt alakzatok kitöltési rasztersorai, képek rasztersorai és többlépéses útvonalak. Az útvonalak külön JSON-fájlba exportálhatók.
- Anyagteszt – 5×5-ös sebesség–teljesítmény próbaminta készíthető (500–2500 mm/perc, 10–50% teljesítmény), minden cella külön műveleti paramétert kap.
- `js/vector/operationModel.js` – Cut, Line, Fill és Image műveletek; paraméterellenőrzés és idő-/útbecslés.
- `js/vector/document.js` – 6-os dokumentumverzió; régebbi projektek automatikus migrációja, szöveg-, kép- és raszterbeállításokkal.
- `tests/regression.js` – Külön regressziós esetek az útvonal-generálásra, rasztermenetekre és böngészős képfeldolgozásra.

**Korlátozások és következő fejlesztési kör:** az útvonalterv gépfüggetlen JSON, nem G-code és nem vezérel lézert. A szövegobjektumok a böngésző Canvas API-ján keresztül ideiglenes raszterforrássá alakulnak az útvonal-exporthoz; a projektben továbbra is szerkeszthető szövegként tárolódnak. A raszterútvonal vízszintes vagy függőleges irányban, több menetben is előállítható. A kitöltés egyelőre geometriai raszterútvonal, nem gépvezérlő-specifikus teljesítmény-/sebességmoduláció. A böngészős, mobilos és valós felhasználói elfogadási teszt még hátravan.

- `tests/laser-vector-model.test.js` – Node.js alatt futtatható regressziós tesztek a dokumentummigrációra, műveleti validációra, többmenetes vágásra, zárt kontúr kitöltésére és képraszter útvonalaira.
- `.github/workflows/laser-vector-checks.yml` – CI: a lézervektor-modulok és a böngészős regressziós script JavaScript-szintaxisellenőrzése, majd a vektoros és generátorteszt-csomag futtatása.


## Lézeres szerkesztő – 3. fejlesztési szakasz (első útvonaloptimalizáló réteg)
- `js/vector/routeOptimizer.js` – A gépfüggetlen útvonalak külön optimalizálási rétege. A gravírozási műveleteket a vágások elé sorolja, a zárt vágási kontúrok beágyazottsága alapján a belső kontúrokat előre veszi, majd a csoportokon belül legközelebbi következő útvonal alapján csökkenti a fej üresjárati mozgását.
- Pontos, irányfüggetlen geometriai útvonal-duplikátumok felismerése; a különböző sebességű/teljesítményű/frekvenciájú műveletek nem vonhatók össze.
- Munkaterület-ellenőrzés az objektumok befoglaló mérete és az előállított útvonalpontok alapján.
- Becsült megmunkálási idő: műveleti útvonalhossz és objektumsebesség, üresjárati távolság és konfigurálható gyorsjárati sebesség alapján. Ez becslés, nem gép- vagy gyorsulásmodell.
- `laser-vector.html` – Új Optimalizált útvonalterv előnézete gomb; a sorrend, a munka-/üresjárati távolság, időbecslés, duplikátumok és munkaterületen kívüli elemek összesítése megjeleníthető. Az export ugyanazt az optimalizált útvonaltervet menti JSON-ba.
- `tests/laser-vector-model.test.js` – Tesztek a belső kontúrok előresorolására, duplikátumok kiszűrésére, eltérő lézerparaméterek megőrzésére, határellenőrzésre és idő-/üresjárati becslésre.
- Korlát: ez továbbra is gépfüggetlen útvonal-optimalizálás. A sebességváltások, gyorsulás/jerk, kerf-kompenzáció, tabs/bridges, lead-in/lead-out és a gép firmware sajátosságai még nem részei; ezek a későbbi gépprofil/G-code réteg feladatai.


## Kulcstartó szerkesztési teljesítmény, Z-pozíció és közös előzmények
- `js/keychain.js` – A feliratok X/Y/Z pozíciója a már létrehozott 3D objektum transzformációjával frissül; a mozgatás nem építi újra a betűgeometriát.
- `js/keychain.js` – A furat X/Y/átmérő húzás közben könnyített kör-előnézetet használ, a tényleges alaptest-furat csak a beállítás rögzítésekor épül újra.
- `keychain.html` – Feliratonkénti Z-pozíció (mm) és Z-magasság (mm) vezérlők; a Z-pozíció a kulcstartó felső felületéhez viszonyított. A szöveg Z-magassága domború és sík elhelyezési módban is érvényes.
- `js/editorHistory.js` – Közös, 20 lépéses előzménykezelő a különálló szerkesztőoldalakhoz; visszavonás/újra, Ctrl+Z/Ctrl+Y, új kép betöltésekor előzmény-újrakezdés.
- `keychain.html` és `lito&dombor.html` – Közös előzményvezérlők; a Litofán/Dombormű oldal a generátor megfelelő újragenerálásával állítja vissza a beállításokat.
- `css/sharedStudioSkin.css` – A kulcstartós sötétkék/narancs színrendszer közös témája a Kulcstartó, Litofán és Dombormű oldalakon.
- [CI ELLENŐRZÉS] A GitHub Actions 3D generator regression tesztjei sikeresen lefutottak: generátorteszt-csomag és a megadott JavaScript-modulok szintaxisellenőrzése zöld. A különálló Litofán/Dombormű inline script szintaxisellenőrzése is bekerült a tesztparancsba.
- [ELLENŐRZÉS KORLÁTJA] A böngészős mobilos/asztali interakcióteszt, a 3D előnézet vizuális ellenőrzése, valamint a tényleges STL/3MF export és szeletelőpróba továbbra is szükséges.


## Közös 3D rácsnézet – mobilos navigáció
- `js/threeViewport.js` – A közös 3D munkaterület érintéses vezérlése: egy ujjal pásztázás (a nézet kézi mozgatása), két ujjal pásztázás és csippentéses nagyítás/kicsinyítés. Az asztali egérvezérlés változatlan.
- A WebGL vásznon a `touch-action: none` megakadályozza, hogy a böngésző saját görgetése/gesztuskezelése elvegye az interakciót.
- `js/appShell.js` és `index.html` – Modulverzió frissítve a böngészőcache biztos érvénytelenítéséhez.
- A GitHub Actions szintaxisellenőrzése most a `threeViewport.js` és `appShell.js` fájlokra is kiterjed.
- Mobilos valós eszközös elfogadási teszt még szükséges.


## Lézeres munkarács – mobilos érintéses navigáció
- [KÓDBAN MEGVALÓSÍTVA, ESZKÖZÖN MÉG ELLENŐRIZENDŐ] A `js/vector/editor.js` saját Pointer Events gesztuskezelést használ a lézeres munkarácson: két ujjal folyamatos pinch zoom és a kétujjas középpont követésével pásztázás.
- Kijelölés eszköznél az üres munkaterület egy ujjal is húzható; a meglévő objektumok egyujjas húzása továbbra is objektummozgatás marad. Rajzeszközöknél az egyujjas rajzolás megmarad, a kétujjas gesztus pedig megszakítja az aktuális rajzmozdulatot és navigál.
- `css/laserVector.css` – A munkarács és az SVG `touch-action: none` beállítást kapott, hogy a böngésző ne vegye át a pinch/pan gesztusokat.
- `laser-vector.html` – A CSS és az editor modul cache-verziója frissült.
- A desktop Space + húzás, középső egérgombos pásztázás, Ctrl/Meta + görgős nagyítás és a képernyőgombok változatlanul megmaradnak.
- [ELFOGADÁSI TESZT HÁTRA] Valós telefonon ellenőrizni kell a kétujjas nagyítást/pásztázást, az egyujjas üres területi mozgatást, valamint hogy a rajzolás és az objektummozgatás nem sérült.


## Lézeres munkarács – kétujjas navigáció finomítása
- [KÓDBAN MÓDOSÍTVA] Egyujjas érintés kizárólag a rajzoló/kijelölő/szerkesztő eszközöké; egy ujjal nincs munkarács-pásztázás és nincs érintéses zoom.
- Két ujjal a munkarács egyszerre pásztázható és pinch gesztussal nagyítható/kicsinyíthető. A pásztázás iránya a két ujj középpontjának mozgását követi: a munkarács a húzás irányába mozdul.
- Kétujjas gesztus kezdetekor az esetlegesen elindult egyujjas rajz/húzás megszakad, hogy ne keletkezzen véletlen objektum vagy elmozdítás.
- A rajzolás és objektummozgatás nagyított nézetben is egyujjas marad; a desktopos vezérlés változatlan.
- A CSS és editor modul cache-verziója frissítve.
- [ELLENŐRZÉS] Automatizált szintaxis- és modelltesztek futtatandók; telefonos elfogadási teszt szükséges a gesztusirány és a nagyított rajzolás megerősítésére.

- [KÓDBAN JAVÍTVA] Kétujjas gesztus kezdetekor a rajzolás/húzás megszakítása már nem hív teljes `refresh()`-t, mert az újrarajzolt SVG-elemek megszakíthatják a kijelölt alakzat pointer capture kapcsolatát, ami ugrálást okozhat. A folyamatban lévő előnézetet külön töröljük, az objektum aktuális helyzetét stabilan hagyjuk.
- `laser-vector.html` – az editor modul cache-verziója `laser-touch-2` értékre frissítve.

- [KÓDBAN JAVÍTVA] Kétujjas módba váltáskor a folyamatban lévő egyujjas rajzolás megszakad, a kijelölt objektum mozgatása pedig visszaáll a gesztus előtti pozícióra. A kétujjas navigáció alatt az SVG eredeti pointer-capture célpontját nem vesszük át a konténerrel; a `lostpointercapture` esemény nem törölheti tévesen az aktív ujjat. Ezzel megakadályozzuk, hogy a második ujj eseményei objektumszerkesztésként folytatódjanak.
- `laser-vector.html` – editor cache-verzió `laser-touch-3`.


## Lézeres szerkesztő – kijelölés és 3. szakasz finomítása (2026-12-10)
- `js/vector/renderer.js` + `laser-vector.html` – Külön, láthatatlan `hitLayer` került a rajzobjektumok fölé. A vonalas elemek 14 SVG-képpont széles, nem méreteződő kattintási/érintési célterületet kapnak; a zárt alakzatok, képek és szövegek belső területe is kijelölhető. A tényleges megjelenítés, a kijelölési fogantyúk és az SVG-export geometriája nem változik.
- `js/vector/routeOptimizer.js` – A zárt útvonal befejezési pontja most a kontúr kezdőpontja, mert a lézer a zárt kontúr végén oda tér vissza. A következő útvonal kiválasztása és az üresjárati távolság ennek megfelelően számol.
- `js/vector/routeOptimizer.js` – A zárt kontúrok kezdőpont- és irányválasztása javítva; a belső vágási kontúrok valamennyi menete megelőzi a külső kontúrok meneteit.
- `js/vector/routeOptimizer.js` – A duplikátumszűrés a műveleti iránybeállítást is figyelembe veszi; a nem véges koordinátájú útvonalszakaszok kihagyásra kerülnek, külön diagnosztikai számlálóval és figyelmeztetéssel.
- `tests/laser-vector-model.test.js` – Regressziós tesztek a zárt útvonal utáni útvonalválasztásra, a többmenetes belső/külső vágási sorrendre, az eltérő iránybeállítású útvonalak megőrzésére és a hibás koordináták kiszűrésére.
- [ELLENŐRZÉSI KORLÁT] A GitHub Actions automatikus tesztjei a kódlogikát ellenőrzik; a megnövelt kattintási/érintési célterület tényleges használhatóságát továbbra is asztali és mobil böngészőben kell elfogadási tesztelni.

- `js/vector/editor.js` – Az optimalizált útvonal-előnézet és JSON-export összesítője külön jelzi a nem véges koordináták miatt kihagyott útvonalakat is; a diagnosztikai adat az optimalizált JSON-ban is szerepel.


## Lézeres szerkesztő – asztali kijelölés és egérzoom (2026-12-10)
- `js/vector/editor.js` – Asztali egérrel a kurzor alatti összes kijelölhető objektumot összegyűjti; egymásra fedő alakzatoknál az azonos helyre történő ismételt kattintás sorban vált a találatok között. Érintéses kijelölés változatlan maradt.
- `js/vector/editor.js` – Az egérgörgő normál használata most a munkarácsot nagyítja/kicsinyíti, a kurzor pozícióját megtartva. A Ctrl/Meta+görgő is zoomol; az űrlapmezők görgetése érintetlen marad.


## Kulcstartó felirat-geometria javítás (2026-12-10)
- A felületi felirat külön, 0,2 mm-es vékony színrétegként kerül az alap felső síkjára; a domború mód megtartja a felhasználó által megadott Z-magasságot és a peremképzést.
- A süllyesztett mód felső fedőrétegének anyagszín-beállításában javítva a hibás DOM-azonosító lekérés (`#baseColor` helyett `baseColor`). Ez korábban kivételt okozott a felső réteg létrehozásakor, így csak a csökkentett vastagságú alsó alap maradt látható, a felirat pedig eltűnt.
- A teljes alapvastagság megtartása a süllyesztett geometriában: alsó alap + felső fedőréteg összege továbbra is az eredeti vastagság.

- Süllyesztett feliratnál a felső fedőréteg is megkapja a kulcskarikafurat kivágását; így a fedőréteg nem takarja el a furatot.


## 4. lézeres fejlesztési szakasz – M05 Image Pipeline
- `js/image/imagePipeline.js` – Közös, újrafelhasználható böngészős képfeldolgozó réteg: fájltípus-/méretellenőrzés, képdekódolás, kivágás, 90 fokos lépésekben történő forgatás, vízszintes/függőleges tükrözés, méretezés, tónuskorrekció, szürkeárnyalatos és színes feldolgozás, Floyd–Steinberg/Bayer/küszöbértékes dithering.
- `js/vector/rasterImage.js` – Kompatibilitási adapter; a régi importnevek változatlanul elérhetők, a tényleges feldolgozást a közös pipeline végzi.
- `js/vector/editor.js` – A lézeres szerkesztő közvetlenül a közös képfeldolgozó modult használja.
- `tests/laser-vector-model.test.js` – M05 opció-normalizálási, forgatott méret- és aránytartó elhelyezési tesztek.
- [MEGVALÓSÍTOTT] M05 első alaprétege: közös feldolgozó modul, korábbi API-kompatibilitás és tisztán tesztelhető geometriai segédfüggvények.
- [ELLENŐRZÉS KORLÁTJA] A böngészős canvas-feldolgozás és a mobil/asztali képfeltöltési folyamat még felhasználói tesztet igényel; a színmód és a transzformációk felületi vezérlői a következő UI-integrációs bejegyzésben szerepelnek.

- `laser-vector.html` – A Képgravírozás panelen színmód, 90°-os forgatás, vízszintes/függőleges tükrözés és százalékos kivágás állítható.
- `js/vector/document.js` – A 7-es dokumentumséma a rasztertranszformációkat és kivágási beállításokat is megőrzi, régi projektek biztonságos alapértékekkel migrálnak.
- `js/vector/editor.js` – A képfeldolgozó UI a közös Image Pipeline modult hívja; a forgatás a fizikai képarányt és a kép középpontját megőrzi.


## Generikus Export Manager és első mesh-exportok

- `js/exportManager.js` – közös formátumregiszter, képességvizsgálat, exporttervezés, adapter-regisztráció és egységes exportbelépési pont. Jelenleg OBJ és PLY adapter regisztrált.
- `js/objExporter.js` – Wavefront OBJ export több mesh-sel, transzformációkkal, normálokkal, UV-kkal és MTL kísérőfájllal.
- `js/plyExporter.js` – PLY ASCII és binary little-endian export, normálokkal és RGB/RGBA csúcsszínekkel.
- `js/genericAssetCore.js` – a generikus mesh-szerződés része a csúcsonkénti `vertexColors` attribútum.
- `tests/export-manager.test.js` – export-regiszter, képességvizsgálat, OBJ/MTL és ASCII/bináris PLY kimenet tesztjei.

**Státusz:** a két exportadapter kódban megvalósítva; alkalmazás UI-integráció és független külső fájlvalidáció még hátravan.


## Generikus export – glTF/GLB

- `js/gltfExporter.js` – függőséginjektált glTF/GLB scene-összeállítás és exportlogika; Node-környezetben is tesztelhető.
- `js/threeGltfAdapter.js` – böngészős híd a Three.js 0.169.0 hivatalos GLTFExporter moduljához; Export Manager regisztráció.
- `js/appShell.js` – glTF/GLB adapterek regisztrációja alkalmazásindításkor.
- `tests/gltf-exporter.test.js` – glTF JSON, GLB bináris fejléc, mesh-attribútumok, transzformációk és mm→m skála tesztje.
- `js/exportManager.js` – a glTF/GLB adapterek böngészős regisztráció után válnak elérhetővé; a Node tesztkörben továbbra is csak az OBJ/PLY adapterek alapértelmezettek.


## Közös művelet-visszajelzés

- `js/operationFeedback.js` – újrafelhasználható, nem modális folyamatállapot-vezérlő: indulás, futás, siker, hiba, opcionális valós százalékos előrehaladás.
- `css/layout.css` – állapotsáv és animált futásjelző stílusai.
- `tests/operation-feedback.test.js` – állapotátmenetek automatizált tesztjei.


## Közös interakciós alap – lézer és későbbi 3D szerkesztő
- `js/interaction/interactionCore.js` – koordinátarendszer- és renderer-független kijelölési/mozgatási/forgatási/méretezési vezérlő; adapteren keresztüli hit-test, képernyő–világ koordináta-konverzió és undo commit/cancel hook.
- `js/interaction/selectionHandles.js` – közös kijelölési fogantyú-geometria; a méretük képernyőpixelben állandó, a zoomhoz igazított világkoordinátákkal.
- `js/interaction/contextMenu.js` – közös, billentyűzettel és külső kattintással bezárható kontextusmenü; desktop jobbklikk és mobil műveletgomb ugyanazt a modult hívhatja.
- `js/interaction/adapters/laser.js` – lézeres dokumentumadapter, milliméteres világkoordinátákkal és vektorobjektum-műveletekkel.
- `js/interaction/adapters/3d.js` – a későbbi 3D adapter szerződésellenőrző hídja; nem tartalmaz Three.js-függőséget.
- `tests/interaction-core.test.js` – kijelölés, mozgatás, visszavonás, fogantyúméret és 3D adapter-szerződés tesztjei.
- `.github/workflows/laser-vector-checks.yml` – a közös interakciós modulok szintaxis- és egységtesztjei bekerültek a lézeres CI-be.
- **Integrációs státusz:** az általános motor és adapter-szerződés elkészült; a lézeres vászonra kötés, a jobbklikk/mobil menügomb, a tényleges resize/rotate fogantyúk és a 3D felületi bekötés még külön lépés. A 3D adapter jelenleg szerződéses híd, nem kész 3D integráció.


## Lézeres interakciós UI – első integrációs kör
- `laser-vector.html` – A mobilos „Objektumműveletek” gomb bekerült; ugyanazt a közös kontextusmenüt nyitja meg, mint a desktop jobbklikk.
- `js/vector/editor.js` – A jobbklikk kizárólag az SVG munkarácson nyit saját menüt; kijelölt objektumnál objektumműveletek, üres területen munkaterület-műveletek jelennek meg. Húzás/rajzolás/touch navigáció alatt a menü nem nyílik meg.
- `js/vector/editor.js` – A raszterbeállítások módosításakor 140 ms késleltetésű automatikus előnézet-frissítés fut; a régi aszinkron eredmények kérésazonosítóval eldobásra kerülnek.
- `css/laserVector.css` – A státuszsáv külön flex-sávként a nagyított SVG viewportján kívül marad; a menü és a mobil műveletgomb stílusai elkészültek.
- [KÓDBAN MEGVALÓSÍTOTT] A képfeldolgozás kézi gomb helyett automatikusan indul; a desktop és mobil kontextusmenü közös komponensre épül.
- [MÉG HÁTRAVAN] A kijelölési keret resize/rotate fogantyúi és a közvetlen vászontranszformációk bekötése; a státuszsáv tényleges zoom alatti vizuális ellenőrzése; mobil/desktop böngészős elfogadási teszt.


## Lézeres objektumtranszformációs fogantyúk
- `js/interaction/selectionHandles.js` – A forgatott objektumok kijelölési befoglaló dobozának számítása; a fogantyúk képernyőn állandó méretűek.
- `js/vector/renderer.js` – Egyetlen kijelölt objektum körül sarok/oldal méretező és külön forgató fogantyú jelenik meg; a node-szerkesztő mód ezeket elrejti. A rajzolt objektum és a hit-test réteg ugyanazt a forgatási transzformációt kapja.
- `js/vector/editor.js` – Közvetlen vászonhúzással méretezés és forgatás; a művelet a meglévő SnapshotHistory előzményrendszerbe kerül, kétujjas navigációra váltáskor az aktív transzformáció visszaáll.
- `js/vector/document.js`, `js/vector/objectModel.js` – Objektumforgatás mentése és visszatöltése; régi projektek 0°-os alapértéket kapnak.
- `tests/laser-vector-model.test.js` – Forgatás migrációs alapérték és elforgatott kijelölési doboz tesztje.


## Interakciós core tényleges lézeres bekötése
- `js/vector/editor.js` – A lézeres kijelölés, objektummozgatás, méretezés és forgatás most már a közös `InteractionCore` vezérlőn keresztül fut; a meglévő node-szerkesztés és rajzeszközök saját útvonala változatlan.
- `js/interaction/adapters/laser.js` – A lézer adapter dinamikusan az aktuális dokumentumot használja, mm-alapú world transzformációkat ad, és a közös core számára biztosítja a move/resize/rotate leképezést.
- `tests/interaction-core.test.js` – Külön teszteli a lézeradapter közös core-on keresztüli mozgatását, méretezését és forgatását.


## CI-hiba javítása és lézeres fejléc arculat
- `js/operationFeedback.js` – A DOM-renderelő réteg böngészőn kívül biztonságosan kihagyja a DOM-műveleteket; a folyamatállapot-kezelés Node.js tesztkörnyezetben is futtatható.
- `tests/operation-feedback.test.js` – Külön teszteli a futás/siker/ürítés állapotát DOM nélküli környezetben.
- `laser-vector.html` – A standard, balra rendezett „3D STL Stúdió” márkanév visszakerült a fejlécbe, és a főoldalra mutató Home linkként működik; a „Lézer” visszalépő link külön maradt.
- `css/laserVector.css` – A fejléc márkajelzése asztali és mobil nézetben a Studio arculathoz igazodik.


## Export Manager UI
- `js/exportManagerUI.js` – egységes export párbeszédablak, formátumlista, export előtti figyelmeztetések, STL/3MF legacy útvonal és OBJ/PLY/glTF/GLB generikus export indítása; közös folyamat-visszajelző használata.
- `index.html` – Exportálás eszköztárgomb és Export Manager párbeszédablak.
- `css/layout.css` – Export Manager reszponzív felületstílusai.
- `tests/export-manager-ui.test.js` – elérhető formátumlista alaptesztje.
- `js/appShell.js` – Export Manager UI inicializálása az editor shellben.

## Egységes Stúdió-fejléc
- Új közös stílus: `css/studioHeader.css`.
- A főoldal, kategória-, import-, kulcstartó-, litofán/dombormű-, lézeres vektorszerkesztő-, tesztlabor- és eszközoldal közös márkajelzést használ: hatszög ikon + „3D STL Stúdió”, balra igazítva, a főoldalra mutató hivatkozással.
- A szendvicsmenü kizárólag a főoldali navigációban maradt, ahol mobilon ténylegesen megnyitja a kategória- és fiókmenüt. A többi önálló szerkesztőoldal nem kapott funkció nélküli menügombot.
- A meglévő oldalspecifikus vissza, projektállapot, előzmény és műveleti vezérlők megmaradtak.
- A fejléc közös CSS-rétege egységesíti a sötét felületet, a logó tipográfiáját, méretét és mobil töréspontját.


## Közös Export Manager – STL, kulcstartó, import és ZIP

- `js/stlGenericExporter.js` – Generic Asset bináris STL export, mesh-transzformációkkal és számított háromszög-normálokkal.
- `js/zipPackager.js` – kísérő exportfájlok tömörítés nélküli ZIP-csomagolása.
- `js/exportManager.js` – STL/OBJ/PLY közös adapter-regisztráció és formátumkezelés; glTF/GLB a böngészős Three.js adapter regisztrációja után elérhető.
- `js/exportManagerUI.js` – közös Export Manager UI, amely asset-szolgáltatót is fogad; standalone oldalak számára `mountExportManagerDialog()`.
- `js/studioAssetAdapters.js` – `createAssetFromThreeObject()` a kulcstartó Three.js jelenetéhez; `createAssetFromImportedMesh()` az importált hálóhoz.
- `js/keychain.js`, `keychain.html` – kulcstartó exportkapcsolat és „További exportformátumok” gomb.
- `js/importWorkspace.js`, `import.html` – javított, visszaellenőrzött importált háló közös Export Manager exportja.
- `tests/export-packaging.test.js` – generikus STL, formátumlista és ZIP-csomagolás tesztje.
- `package.json`, `.github/workflows/3d-generator-regression.yml` – az új teszt és modulok CI-integrációja.

- `js/threeMFGenericExporter.js` – Generic Asset többmesh-es 3MF Core exportja, mm koordinátákkal és anyagszínekkel; `assembly` opcióval egyetlen, komponensekből álló összeállításként.

## Lézeres gyors képelőkészítő – varázsló első implementáció
- laser-image-wizard.html – önálló, mobilbarát, négy lépéses képelőkészítő felület: képimport, felhasználási mód, gép-/anyagadatok és finomhangolás, eredmény/PNG-export.
- css/laserImageWizard.css – a varázsló saját reszponzív stílusai.
- js/laserImageWizard.js – a varázsló állapot- és UI-vezérlése; a közös js/image/imagePipeline.js modult használja, nem tartalmaz külön képfeldolgozó algoritmust.
- tests/laser-image-wizard.test.js – a módfüggő dithering-javaslat, beállításleképezés és gépparaméter-tartományok egységtesztje.
- data/toolDirectory.json – a Lézer kategória Raszterkép-előkészítő eszköze a gyors képelőkészítő oldalra mutat, elérhető státusszal.
- .github/workflows/laser-vector-checks.yml – a varázsló JavaScript-szintaxisellenőrzése és egységtesztje bekerült a lézeres CI-be.
- Korlát: az első verzió PNG-t készít elő és exportál; nem generál gépspecifikus G-code-ot és nem vezérli közvetlenül a lézert. A sebesség/teljesítmény mezők jelenleg felhasználói jegyzetként/ellenőrzési adatként működnek, nem hitelesített gép-anyag presetként.


## Export validálás és regressziós fixture-ek

- `tests/export-validation-fixtures.js` – tényleges STL, 3MF, OBJ/MTL, bináris PLY és ASCII PLY exportfájlokat állít elő.
- `tests/validate-export-artifacts.py` – független ZIP/CRC, XML, STL, OBJ/MTL és PLY szerkezeti ellenőrzés Python standard library használatával.
- `tests/export-packaging.test.js` – Generic STL/3MF, ZIP-csomagolás és vegyes PLY színcsatorna regressziós tesztek.
- `package.json` – `validate:exports` parancs.
- `.github/workflows/3d-generator-regression.yml` – a generikus tesztek után a független exportfájl-validálást is futtatja.
\n\n## Univerzális Mesh Repair bővítés (2026-12-11)\n- [MEGVALÓSÍTOTT, REGRESSZIÓTESZT HOZZÁADVA] `js/meshImportAdapters.js`: OBJ, PLY, glTF és GLB adapterek; a meglévő STL/3MF import továbbra is a szigorú `meshImport.js` útvonalat használja.\n- [MEGVALÓSÍTOTT, REGRESSZIÓTESZT HOZZÁADVA] `js/meshRepair.js`: a háló tömörítésekor a vertex színek, UV-k, normálok és háromszög-anyagazonosítók összehangoltan megmaradnak.\n- [MEGVALÓSÍTOTT] `import.html` és `js/importWorkspace.js`: a javítófelület fogadja az új importformátumokat; OBJ/PLY és jelenetformátum esetén az általános Export Manager az export útvonala.\n- [TERVEZETT] AMF adapter; STEP/IGES csak CAD tesszellálási rétegen keresztül.\n- Tesztek: `tests/mesh-import-adapters.test.js`; a `test:export` script része.\n

## Intelligens Mesh Repair – új, önálló alrendszer (tervezett)
- `intelligens mesh repair.md` – A teljes alrendszer termék- és műszaki specifikációja: strukturált hibaminták, több javítási jelölt, kézi geometriai útmutatás, nem destruktív színkódolt preview, független visszaellenőrzés, kizárólag sikeres javításokból épülő tudásbázis és későbbi opcionális AI-integráció.
- `jövő cél.md` – Az Intelligens Mesh Repair részletes, függőségi sorrendbe rendezett fejlesztési ütemterve 0–11. szakaszig.
- Tervezett modulok (még nem tekintendők létrehozottnak): `js/meshPatternAnalyzer.js`, `js/meshRepairCandidates.js`, `js/meshGuidedRepair.js`, `js/meshRepairPreview.js`, `js/meshRepairLearning.js`, `js/meshRepairKnowledgeBase.js`, `js/meshRepairVerifier.js`, később `js/meshRepairAIAdapter.js`.
- Meglévő kapcsolódási pontok: `js/meshRepair.js`, `js/meshImportAdapters.js`, `js/importWorkspace.js`, `js/threeViewport.js`; integrációjuk csak fokozatosan, regressziótesztekkel történhet.
- Alapelv: AI nélküli, determinisztikus diagnosztika és mintafelismerés legyen az elsődleges. Az AI később csak ismeretlen/összetett esetekre és szabályrendszer-fejlesztésre szolgáljon.
- A tudásbázisba kizárólag függetlenül visszaellenőrzött, sikeres javítás kerülhet; a felhasználói elfogadás önmagában nem elég.
- Több jelöltet kell támogatni lapozható 1/N nézettel és külön viewer-előnézettel. A javítás csak külön felhasználói döntés és sikeres ellenőrzés után véglegesíthető.
- A kézi útmutatás pontokat/pontpárokat, vezetővonalat és zárt kontúrt támogat; a jelöléseket modellkoordinátában kell tárolni.
- A csonka 3MF fájlcsomag/XML-hibáját külön kell kezelni a visszanyerhető háló topológiai hibájától.
- **Státusz:** elfogadott terv, implementáció még nem történt.

## Intelligens Mesh Repair – különálló alrendszer
- `js/intelligentMeshRepair/README.md` – Az új alrendszer saját belépési/boundary dokumentuma. Rögzíti a felelősségi határokat, a legacy adapter elvet és a tervezett belső modulokat.
- `js/intelligentMeshRepair/phase-0-audit.md` – A 0. szakasz forráskód-auditja: meglévő import-, javító-, diagnosztikai és exportfolyamat, igazolt korlátok, CI-baseline és az 1. szakasz belépési pontja.
- A tényleges új javítási logika a `js/intelligentMeshRepair/` könyvtárban épül majd fel. A jelenlegi `meshRepair.js` és az import/export modulok közös legacy infrastruktúraként maradnak; az új alrendszer ezeket adapteren keresztül használja.
- [0. SZAKASZ – KÓDAUDIT ELKÉSZÜLT] A jelenlegi kódútvonalak és ismert korlátok dokumentálva; a branch head CI-baseline sikeres. Böngészős és szeletelőteszt nem történt.
- [KÖVETKEZŐ] 1. szakasz: Repair Session, forrásmesh-snapshot, független Repair Candidate és typed-array/metadata klónozás, regressziós tesztekkel.


## Mesh Repair – frissítés (2026-12-11)
- js/meshRepair.js: javítás előtti csúcs-/háromszögszám, index, koordináta és attribútum-hossz ellenőrzés.
- Síkbeli határhurok lezárásakor az új középcsúcs RGB/RGBA, UV és normál attribútumai a peremcsúcsokból interpolálódnak; a normál normalizált.
- Az új fedőlapok nem kapnak kitalált anyagot: 0xFFFFFFFF jelöli az ismeretlen háromszög-anyagindexet.
- A bemeneti mesh és typed array-k változatlanságát külön regresszióteszt ellenőrzi.
- Új tesztfájl: tests/mesh-repair.test.js; a test:export parancs része.


## Intelligens Mesh Repair – 1. szakasz core (2026-12-11)
- `js/intelligentMeshRepair/meshClone.js` – Mesh és metaadatok védett másolása. Typed array, ArrayBuffer, DataView, tömb és egyszerű objektum támogatott; host objektumok és osztálypéldányok elutasítva.
- `js/intelligentMeshRepair/repairSession.js` – Javítási munkamenet privát forrásmesh-snapshot-tal, védett getterekkel, alapdiagnosztika/metaadatokkal, jelöltregiszterrel és kizárólagos jelöltkiválasztással.
- `js/intelligentMeshRepair/repairCandidate.js` – Független javítási jelölt, stratégiaazonosító, diagnosztikai/metaadat-másolatok és ellenőrzött állapotgép. Alkalmazás csak sikeres, azonosított ellenőrzés után.
- `tests/intelligent-mesh-repair-core.test.js` – Forrás- és jelöltfüggetlenség, typed array/ArrayBuffer klónozás, attribútum- és anyagmegőrzés, hibás forrás és lifecycle tesztek.
- `package.json` – Az új core teszt a `test:export` csoport része.
- `js/intelligentMeshRepair/phase-1-core.md` – Az első implementációs kör API-szerződései, állapotai és korlátai.
- **Státusz:** az 1. szakasz adatmodelljének első magja kódban elkészült; a GitHub Actions visszaellenőrzése és a fennmaradó 1. szakasz feladatai még hátravannak.

- `js/intelligentMeshRepair/repairLifecycleAuthority.js` – Belső capability tokenek a munkamenet által vezérelt kiválasztáshoz, a verifier-eredmény elfogadásához és az alkalmazott állapot beállításához; nem publikus API.

- **CI-visszaellenőrzés (2026-12-11):** a 3D generator regression workflow sikeres a `e8deebee24d853a166e2fda86e40120d72f142d3` commiton; `npm test`, export artifact validálás és JavaScript-szintaxisellenőrzés rendben.


## Intelligens Mesh Repair – fingerprint és műveleti napló (2026-12-11)
- `js/intelligentMeshRepair/meshFingerprint.js` – kanonikus SHA-256 forrásmesh-fingerprint; objektumkulcs-sorrendtől független, a geometriát, topológiát, attribútumokat, anyag-hozzárendelést és mesh-metaadatot is figyelembe veszi.
- `js/intelligentMeshRepair/textEncoding.js` – platformfüggetlen UTF-8 encoder elérés.
- `js/intelligentMeshRepair/operationJournal.js` – append-only memóriabeli eseménynapló, hash-lánc lezárás és ellenőrzés.
- `js/intelligentMeshRepair/repairSession.js` – `RepairSession.create()` fingerprintet számít a védett forrásmásolatból; a session naplózza a forrásazonosítást és a jelölt-életciklus eseményeit.
- `js/intelligentMeshRepair/repairCandidate.js` – a jelölt geometriája hitelesítés után nem módosítható; az előnézeti és életciklus események bekerülnek a naplóba.
- `tests/intelligent-mesh-repair-provenance.test.js` – fingerprint, hash-lánc, manipulációészlelés, session események és verified candidate lock tesztek.
- `js/intelligentMeshRepair/phase-1-provenance.md` – részletes provenance szerződés és korlátok.
- `package.json` – a provenance teszt a `test:export` része.


## Parametrikus 3D Studio – első alapmodulok (2026-12-11)
- `docs/parametric-3d-studio.md` – A külön Parametrikus 3D Studio célja, MVP-határai, architektúrája és fejlesztési szakaszai.
- `js/parametric3d/sceneDocument.js` – Verziózott, Three.js-független jelenetdokumentum; objektumok és paraméterek validálása, hozzáadás/frissítés/törlés.
- `js/parametric3d/primitiveGeometry.js` – Téglatest, henger, gömb és kúp determinisztikus indexelt hálóépítése mm-ben.
- `tests/parametric-3d-studio.test.js` – A jelenetmodell és a primitív geometria automatizált tesztjei.
- [KORLÁT] A vizuális Studio UI, viewport adapter és Export Manager bekötés még nem készült el.

## Intelligens Mesh Repair – Undo/Redo, session restore és mintafelismerés (2026-12-11)

- `js/intelligentMeshRepair/undoRedoHistory.js` – bounded snapshot-alapú candidate Undo/Redo előzmény, redo-ág kezelése és snapshot restore.
- `js/intelligentMeshRepair/sessionSerialization.js` – verziózott, typed-array-aware Repair Session bundle encode/decode, közös dekódolt byte/node limit és candidate/history integritás-checkpoint.
- `js/intelligentMeshRepair/repairSession.js` – Undo/Redo, bundle export, fingerprint- és journal-ellenőrzött restore.
- `js/intelligentMeshRepair/repairCandidate.js` – tranzakciós mesh-csere és session által engedélyezett history restore.
- `js/intelligentMeshRepair/repairLifecycleAuthority.js` – belső history capability.
- `js/intelligentMeshRepair/phase-1-undo-redo-restore.md` – Undo/Redo és session restore szerződés, korlátok és API.
- `tests/intelligent-mesh-repair-undo-restore.test.js` – undo/redo, forrásvédelem, branch törlés, typed-array round-trip, fingerprint/journal manipuláció és lifecycle reset tesztek.
- `js/intelligentMeshRepair/meshPatternAnalyzer.js` – determinisztikus geometriai/topológiai hibaminta-elemzés és régióstatisztikák.
- `js/intelligentMeshRepair/meshPatternMatcher.js` – verziózott szabályregiszter és stratégiajavaslatok; nem javít és nem alkalmaz mesh-t.
- `js/intelligentMeshRepair/phase-2-pattern-recognition.md` – a mintafelismerés specifikációja és korlátai.
- `tests/intelligent-mesh-repair-patterns.test.js` – normalizálás, topológiai hibacsaládok, komponensek, matcher és bemeneti validáció tesztjei.
- A két új tesztfájl a `npm run test:export` csoport része.
- **CI:** [48710379842](https://github.com/zsopro/stl_generators/actions/runs/48710379842) – a `test:export` csoport 60/60 tesztje és a `test:image-analysis` 15/15 tesztje sikeres; a teljes `npm test` egy külön Parametric 3D Studio teszthiba miatt piros (`tests/parametric-studio-controller.test.js:18`, 24 helyett undefined). A laser workflow zöld: [48710380000](https://github.com/zsopro/stl_generators/actions/runs/48710380000). Az export artifact validálás és a végső syntax check a korábbi teszthiba miatt kimaradt.

## M06 – Image Analysis
- `.github/workflows/m06-image-analysis.yml` – önálló M06 CI: a képelemző motor, M05 adapter, mentés, több-régiós vektorimport, compound path, geometriai validáció, átadási híd és E2E tesztek külön futtatása.
- `js/imageAnalysis.js` – M06 képelemző motor: tónus, küszöbölés, színrégiók, topológiai kontúrok és lyukak.
- `js/imageAnalysis.js` – M06 képelemző motor: tónus, küszöbölés, színrégiók, topológiai kontúrok és lyukak.
- `js/imageAnalysisAdapter.js` – M05 előkészített RGBA raszterének izolált átadása az M06 motorhoz.
- `js/imageAnalysisWorker.js` és `js/imageAnalysisWorkerClient.js` – elkülönített Worker-feldolgozás, valódi megszakítás és teljesítménymérés.
- `js/imageAnalysisPersistence.js` – verziózott elemzési eredmény szerializálása és visszaállítása.
- `js/imageAnalysisVectorAdapter.js` – M06 régiók és gyűrűk átalakítása a Vector Document milliméteres, szerkeszthető compoundPath objektumaivá, provenance metaadatokkal; egy vagy több régió szűrt importja.
- `js/vector/document.js` és `js/vector/objectModel.js` – Vector Document v9, compoundPath gyűrűk és M06 analysisSource metaadatok megőrzése.
- `tests/m06-m05-fixtures.js` és `tests/image-analysis-m05-regression.test.js` – determinisztikus M05-kimeneti regressziós fixture-ök; valódi nyers forrásfotó még nincs a tesztanyagban.
- `tests/image-analysis-vector-adapter.test.js` – Vector Document adapter, skálázás, lyukkapcsolat és projekt round-trip tesztjei.

## M06.10 – Vector Editor átadás

- `js/vector/m06ImportBridge.js` – egyszer használatos, lejáró sessionStorage átadási szerződés az M06 és a Vector Editor között.
- `js/imageAnalysisUI.js` – M06 vektoros import előnézet és jóváhagyás.
- `js/vector/editor.js` – M06 objektumok régiónként külön rétegre importálása, a meglévő SnapshotHistory használatával; a teljes import egyetlen Undo/Redo lépés.
- `tests/m06-vector-import-bridge.test.js` – átadási payload és lejárat regressziós tesztjei.
- `css/layout.css` – M06 vektoros előnézeti párbeszédablak stílusai.
- `M06 Image Analysis.md` – az M06.2–M06.14 megvalósítás, lezárási ellenőrzőlista és hatókörhatár.

- M06.11: `js/imageAnalysisUI.js` több régió egyidejű kijelölését és import-előnézetét támogatja; a Vector Editor a régióazonosítók alapján külön rétegeket hoz létre. A hiányzó régióazonosítók elutasítását teszt ellenőrzi.

## M06.12–M06.13 – Compound path és geometriai validáció

- `js/vector/compoundPathValidator.js` – compound path gyűrűtopológia és gyártási geometria ellenőrzése, egyedi ID-k, degenerate élek, teljes lyukbefoglalás és térbeli előszűrés.
- `js/vector/document.js` – Vector Document schema v9, compoundPath gyűrűstruktúrával.
- `js/vector/renderer.js` – even-odd compound path SVG-megjelenítés.
- `js/vector/toolpathGenerator.js` – külön külső/lyuk vonalútvonalak és even-odd kitöltés.
- `js/imageAnalysisVectorAdapter.js` – régiónkénti compound path létrehozás és import előtti validálás.
- `tests/m06-compound-path.test.js`, `tests/m06-compound-path-validator.test.js` – compound path és validáció regressziók.

## M06.14 – Végponttól végpontig regresszió

- `tests/m06-end-to-end.test.js` – M05 raszter → M06 elemzés → compoundPath → projekt round-trip → lézeres vonal/kitöltési útvonal regresszió.


## Közös felületi rendszer
- css/studioHeader.css – Közös márka-/fejlécstruktúra, eszközmód-címke és opcionális fejlécműveletek.
- css/studioTheme.css – Közös navy–narancs Studio design tokenek és jövőbeli eszközoldalak alapstílusai.
- docs/studio-ui-design-system.md – Fejléc-, témázási, panel-, mobilmunkaterület- és lézeres navigációs szabályok.
- css/parametric3d/studio.css – Parametrikus Studio munkaterület, panelek és reszponzív szerkesztőelrendezés.
- css/keychain.css – Kulcstartó készítő paneljei, rögzített 3D előnézete és kompakt mobilbeállításai.
- css/laserVector.css – Lézeres vektorszerkesztő, rács, eszköztár, mobil görgetés és kontextusmenü megjelenítése.
- js/vector/editor.js – Vektoros szerkesztő interakciói, egér- és érintéses rajzolás, kétujjas rácsnavigáció, kontextusmenü és mobil panelkapcsolók.


- `docs/platform-design-system.md` – a teljes platform kötelező, közös vizuális Design Systemje; globális márkaelemek, komponensek, szabályozott kategóriaszínek, reszponzív alapelvek és munkafolyamat-sablonok.


## 2026-12-11 – Platform Design System első négy szakasza
- `css/design-tokens.css` – közös globális szín-, tipográfia-, térköz-, méret-, lekerekítés-, árnyék- és rétegzési tokenek; kategóriahangsúlyok; legacy kompatibilitási aliasok.
- `css/ui-components.css` – opt-in, újrahasználható alapkomponensek (gombok, mezők, kártyák, panelek, státuszjelvények, layout segédosztályok).
- `css/platform-shell.css` – közös Platform Shell fejléc-, navigációs és mobil drawer szabályok.
- `js/platformShell.js` – főoldali mobil navigációs fiók hozzáférhető vezérlése, Escape bezárás, fókuszkezelés.
- `docs/design-system-audit.md` – a jelenlegi közös UI- és navigációs réteg forráskód-auditja és elfogadási feltételei.

Hatókör: a közös platformréteg és a főoldali shell. A Generátorok kategória oldalai, generátorlogikája és párhuzamos átalakítása nem módosult.


## Univerzális Generátor Studio – eszközsávos szerkesztőfelület
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] A Litofán/Dombormű szerkesztőnézetben a régi bal oldali katalóguspanel vizuálisan kikerült a munkafelületből; a katalógus DOM- és adatlogikája megmarad kompatibilitási okból.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] A bal oldali panel korábbi feladatainak helyét kompakt, kategóriaikonos Studio-eszközsor veszi át: Kép, Beállítások, Mód, Geometria, Keret, Színek/Anyag és Ellenőrzés.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] Az eszközikonok a jobb oldali Inspector megfelelő paramétercsoportjait szűrik; a Beállítások az összes csoportot megjeleníti. A Kép eszköz közvetlenül a meglévő képfeltöltő vezérlőt nyitja meg.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] Az asztali munkaterület egyetlen fő oszlopra vált, a 3D Viewer és az Inspector közvetlenül egymás mellett kap helyet; mobilon az ikonsor vízszintesen görgethető.
- [KORLÁT] A geometria/mód és anyag kategóriák jelenlegi paraméterkártyái részben közös vezérlőket tartalmaznak; a teljesen finom szemcséjű kategóriaszétválasztás további Inspector-komponens bontást igényel.


## 3D Studio – 0–7. szakasz közös szerkesztői rendszer
- `index.html` – a Generátorok munkaterület közös fejlécét, eszköztárát, Viewerét és Inspectorát tartalmazza; a régi bal oldali katalóguspanel a szerkesztői DOM-ból kivezetve.
- `css/universalStudio.css` – univerzális 3D Studio shell és reszponzív desktop/mobil elrendezés.
- `js/studioNavigation.js` – Litofán/Dombormű szerkesztőváltás és nézetnavigáció.
- `js/inspectorRenderer.js` – generátorfüggő paraméterpanelek és alakzatválasztó.
- `js/inspectorController.js` – Inspector események és paraméterállapot-frissítés.
- `js/studioCore.js`, `js/generatorRegistry.js` – közös modell-adat és generátormodul-regisztráció.
- `js/projectRepository.js`, `js/undoManager.js` – helyi projektmentés és közös előzménykezelés.

- `js/studioWorkspace.js` – közös generátor Studio eszköztár, panelkategória-váltás és mobil vezérlők.
- `tests/studio-workspace.test.js` – Studio kategóriarendszer és panel-szűrés egységtesztje.

- `docs/studio-ui-design-system.md` – a Generátorok közös Studio felületének vizuális és működési alapelvei, 0–7. szakasz státuszával.


## 2026-12-12 – Platform Design System 5–10. szakasz

Új és frissített platformfelületi fájlok:
- `category.html` – közös márkafejléc, kategórianavigáció és mobil kategóriamenü.
- `css/categoryPage.css` – tokenalapú kategóriaoldali megjelenés, reszponzív csempék, fókusz- és státuszállapotok.
- `index.html` – tokenalapú főoldali kategóriacsempék és mobil/asztali dashboard töréspontok.
- `css/ui-components.css` – újrahasználható workflow elrendezési alapelemek.
- `js/categoryPage.js` – kategóriatéma beállítása és elérhető/tervezett állapot feliratozása.
- `import.html`, `laser-vector.html`, `laser-image-wizard.html`, `tool.html` – közös token- és shell-stílusok betöltése.
- `tests/platform-design-system.test.js` – statikus platform UI regressziós tesztek.
- `.github/workflows/platform-ui-regression.yml` – célágra érkező push/PR eseményeknél futó platform UI CI.

A Generátorok munkafelületei és belső logikája ebben a körben kizárva; a kategóriajegyzékben és főoldali navigációban való megjelenésük megmaradt.

- `css/universalStudio.css` – desktop/mobil Studio elrendezés, aktív kategória panelek, olvashatóbb beállítások és rögzített mobil Viewer.
- `js/studioWorkspace.js` – aktív beállítási kategória és hozzá tartozó Inspector-csoportok kezelése.


## 2026-12-12 – Projektkezelő látványterv szerinti felület

- `projects.html` – önálló projektkezelő oldal, desktop két-/háromoszlopos elrendezéssel és mobil projektlistával.
- `css/project-manager.css` – első látványterv szerinti asztali bal oldali projektmenü, középső kártyarács, jobb részletpanel és alsó állapotsáv; második látványterv szerinti mobil hamburgeres drawer, kártyalistás megjelenés és alsó navigáció.
- `js/projectManagerPage.js` – IndexedDB-projektek listázása, előnézete, szűrése, keresése, rendezése, kedvencek, törlés és fiókoldalak.
- `tests/project-manager-ui.test.js` – projektkezelő desktop/mobil és meglévő adattár-integráció regressziós teszt.
- `js/appShell.js` – kiválasztott helyi projekt megnyitásának minimális URL-átadási hídja a Studio felé.
- `projects.html` az önálló projektkezelő belépési pontja.

A projektkezelőben a felhőszinkron, fizetés és fiókhitelesítés nincs kész backendként feltüntetve; a felület ezt egyértelműen jelzi.

- `css/universalStudio.css` – kompakt műveleti sáv, generátorválasztó, mobil/desktop Studio elrendezés.
- `js/threeViewport.js` – megjelenítési orientáció: a síkmodellek álló helyzetben, a munkarácson jelennek meg.

- `css/universalStudio.css` – két soros mobil műveleti sáv, görgethető ikon-kategóriasor, egyértelmű ikonméretek és távolságok.
- `js/studioWorkspace.js` – a Kép kategória kizárólag képbeállításokat jelenít meg; a fájlmegnyitás külön művelet.

- `js/studioWorkspace.js` – célzott Studio-kategóriák, általános mindent mutató beállításfül nélkül.
- `css/universalStudio.css` – kategóriaspecifikus ikon-akcentusok és aktív állapot.


## 2026-12-12 – Nyilvános bemutatóoldal és fiókbelépési felület

- `index.html` – nyilvános STL Generators bemutatóoldal; logó, bejelentkezés/regisztráció, időzített hírtábla, katalógus-kategóriák, előfizetési tájékoztató és lábléc.
- `studio.html` – a korábbi Studio alkalmazás külön belépési pontja; a meglévő generátor munkafelület megőrzésével.
- `auth.html` – bejelentkezési/regisztrációs felület-előkészítés; hitelesítési backend nélkül nem hoz létre fiókot.
- `legal.html` – ÁSZF, előfizetés, licenc, adatvédelem, támogatás és kapcsolat tartalmi helyőrzői.
- `css/public-home.css` – nyilvános bemutatóoldal reszponzív stílusai.
- `js/publicHome.js` – közös `data/toolDirectory.json` katalógus betöltése, kategória-accordionok és automatikusan lapozó hírtábla.
- `tests/public-home.test.js` – nyilvános oldal és fiókbelépési felület regressziós tesztjei.

A katalógus képernyőképeit nem helyettesítjük kitalált programfotókkal: az első verzió felület-előnézeteket használ, amelyek ezt egyértelműen jelzik. A tényleges képernyőképek később, a valós eszközfelületekről kerülnek be.

- tests/regression.js – Böngészős regressziós futtató; tesztcsoport-besorolás, részletes eredmények és JSON-jelentés készítése.
- tests/test-center.test.js – A Tesztközpont csoportszűrőjének, részletes futtatójának és jelentés-exportjának Node.js regressziós ellenőrzése.

## Közös Műhely-navigáció
- docs/muhely-navigation-terv.md – A közös Műhely menü elfogadott koncepciója, kétszintű kategória/eszközválasztója, reszponzív és lokalizációs szabályai, migrációs üteme és elfogadási kritériumai.


## Műhely navigáció – megvalósított fájlok
- `docs/muhely-navigation-terv.md` – A Műhely kétszintű navigációjának koncepciója, W01–W06 megvalósítási naplója és tesztelési kritériumai.
- `js/workshopNavigation.js` – Közös, a `data/toolDirectory.json` katalógusból felépülő kategória- és almenü-navigáció.
- `css/workshop-navigation.css` – A Műhely panel közös megjelenése, mobil/desktop pozicionálása, szövegtördelése és fókuszállapotai.
- `projects.html` – Műhely integráció az asztali és mobil fő navigációban.
- `studio.html` – Műhely integráció a Studio fejlécében és mobil drawerében; kompatibilitási gombok a meglévő generátorműveletekhez.
- `category.html` – Közös Műhely navigáció a kategóriaoldalakon.
- `laser-vector.html`, `laser-image-wizard.html` – Közös Műhely navigáció a jelenleg elérhető lézeres munkafelületeken.
- `js/toolDirectory.js` – A régi kategóriamenü-renderelés nem írja felül a Műhely hostokat.


## 2026-12-13 – Műhely és diagnosztika célzott javításai
- `js/workshopNavigation.js` – A Műhely menü bezáró és visszalépő gombjainak DOM-lekérdezése javítva; a helper helyes root/selector paramétersorrendjét használják.
- `tests/session-diagnostics.html` – Naplótörlés siker-/hiba-visszajelzése, valamint üres napló állapotának megjelenítése.
- `projects.html` – Műhely modul cache-verziójának frissítése a böngészőben elavult JS betöltésének elkerülésére.


## 2026-12-13 – Reszponzív Műhely és Profil navigáció
- `js/workshopNavigation.js` – A hostonkénti inicializálási hibakezelés független; részletesebb query-root diagnosztika.
- `projects.html` – Műhely modul cache-verziója `workshop-16`; a desktop fiókgomb explicit Profil feliratot kapott.
- `css/project-manager.css` – A desktop profil/fiók gomb láthatósága és aktív állapota megerősítve.
- `css/workshop-navigation.css` – Desktop és mobil Műhely host breakpoint szerinti megjelenítése explicit szabályozva.


## 2026-12-13 – Moduláris architektúra audit és PlatformHeader
- `docs/modular-architecture-audit.md` – A teljes repó fájlleltárából induló, szakaszos architekturális audit és viselkedés-/megjelenésmegőrző refaktorálási terv. Az audit folyamatban van; a dokumentum nem állítja a teljes átállás befejezését.
- `js/core/ui/PlatformHeader.js` – Konfigurálható, közös fejléc-renderelő. A szövegeket, útvonalakat és meglévő CSS hookokat paraméterként kapja; nem definiál új vizuális stílust.
- `js/core/ui/headerConfigs.js` – Oldalankénti fejléckonfigurációk, a korábbi CSS class nevek és navigációs célok megőrzésével.
- `js/core/ui/headerBootstrap.js` – A közös fejléc inicializálási belépési pontja.
- A kategória, import, kulcstartó, lézeres képelőkészítő, lézeres vektorszerkesztő, parametrikus Studio, tesztlabor és dinamikus eszköz-előnézeti oldal a közös PlatformHeader komponenst használja.
- `tests/platform-header.test.js` – A komponens konfigurációját, CSS hookjait és oldal-integrációit ellenőrzi. A `test:platform-ui` csomag futtatja.
- A meglévő fejléc-CSS nem lett átformázva; a refaktor célja a markup/renderelés közösítése, nem a megjelenés megváltoztatása.


## M07.1–M07.2 – Vector Engine alap
- js/vector/engine.js – DOM-független, verziózott Vector Engine façade; meglévő dokumentum-, objektum-, réteg-, kijelölés-, transzformáció-, validálás-, előzmény-, projekt IO- és műveleti szolgáltatásokat fog össze, kompatibilitási exportokkal a fokozatos editor-átálláshoz.
- js/vector/editor.js – Core szolgáltatás-importjai a `engine.js` belépési ponton keresztül érkeznek; a UI és dokumentum-életciklus teljes Engine példányra migrálása későbbi szakasz.
- tests/vector-engine-facade.test.js – M07.1/M07.2 szerződés-, tranzakció-, objektum-, réteg-, transzformáció-, kijelölés-, compoundPath- és projekt round-trip regressziós tesztek.
- package.json – `test:vector-engine` önálló futtatási parancs, a fő `npm test` láncba bekötve.


## M07 CI
- .github/workflows/m07-vector-engine.yml – Önálló M07.1/M07.2 Node 22 regressziós workflow, amely szintaxisellenőrzést és `npm run test:vector-engine` futtatást végez.


## M07.3–M07.6 – Geometry Core és Vector Engine bővítés
- js/vector/geometry.js – DOM-független 2D geometriai primitívek, vektor-algebra, metszésvizsgálat, Bezier-lapítás és pontos görbe-bounds; skálafüggetlen toleranciakezelés.
- js/vector/compoundPathGeometry.js – M06 compoundPath validátorhoz kapcsolódó, nem módosító normalizáló és geometriai metrika adapter.
- js/vector/viewport.js – World/screen koordináta-transzformáció, pásztázás, anchor-alapú zoom és bounds-fit.
- js/vector/svgPath.js – DOM-mentes SVG path szerializálás és compound path path-data előállítás.
- js/vector/renderer.js – A DOM renderer az SVG path-data előállítását a tiszta svgPath.js modulra delegálja.
- js/vector/adapters/browserTextRasterizer.js – Böngésző Canvas-alapú szöveg raszterizálás, elkülönített adapterként.
- js/vector/toolpathGenerator.js – Injektálható szöveg-raszterizáló és adaptív Bezier-lapítás a gyártási útvonalak előállításában.
- js/interaction/adapters/vectorEngine.js – VectorEngine tranzakció- és Undo/Redo-kompatibilis pointer gesztus adapter.
- js/interaction/interactionCore.js – Opcionális beginGesture adapter hook a preview módosítás előtti pillanatkép rögzítéséhez.
- tests/vector-path-geometry.test.js, tests/vector-viewport.test.js, tests/vector-compound-path-geometry.test.js, tests/vector-svg-path.test.js, tests/vector-engine-interaction-adapter.test.js, tests/vector-toolpath-pipeline.test.js – M07.3–M07.6 új regressziós tesztek.
- package.json – A test:vector-engine script az új geometriai, viewport, SVG, interakciós és toolpath teszteket is futtatja.

- js/vector/adapters/m06Engine.js – M06 képelemzési eredményből validált VectorEngine példányt hoz létre, a meglévő M06 adapter és Vector Document v9 újrafelhasználásával.
- tests/vector-geometry-performance.test.js – 20 000 pontos útvonal- és 4096 pontos compound ring stressz/regressziós tesztek.
- tests/vector-m06-engine-adapter.test.js – M06 → VectorEngine integrációs és validációs tesztek.

- js/vector/toolpathMetrics.js – Gyártási útvonalak DOM-független validálása, megmunkálási hossz, utazási távolság, bounds és műveleti metrikák.
- tests/vector-toolpath-metrics.test.js – Toolpath validációs és metrikaszámítási regressziós tesztek.

- js/vector/svgDocument.js – Vector Document SVG string exportja DOM/XMLSerializer nélkül, rétegsorrenddel, XML escape-pel és compoundPath even-odd kitöltéssel.
- tests/vector-svg-document.test.js – DOM-független SVG dokumentumexport regressziós teszt.
- tests/vector-offset-preflight.test.js – Boolean operand elővizsgálat és egyszerű gyűrű miter/bevel offset tesztjei.

- js/vector/commands.js – Többobjektumos, tranzakciós VectorCommandBus beépített move/delete/duplicate/update műveletekkel és billentyűparancs-feloldással.
- tests/vector-command-bus.test.js – Command bus, többobjektumos Undo/Redo, shortcut és rollback regresszió.

- M08 Geometry Integration.md – M07 utáni, még jóváhagyásra váró 2D/3D Geometry Integration előkészítési javaslat; Vector Document v9, Parametric Scene v1 és Manifold 3D integráció.


## Meglévő képességek leltára és Universal Studio szerkesztőszintek
- docs/existing-capabilities-inventory-and-editor-levels.md – első forrásleltár, meglévő termékek és közös modulok, exportstátusz, S1/S2/S3 szerkesztőszintek, projektátadási követelmények és egyszerű szerkesztőkkel indítandó termékek. Az audit folytatandó: importgráf, alkalmazásonkénti mentés/export, valós böngészős elfogadási tesztek.

- M09 Unified Manufacturing Pipeline.md – A verziózott gyártási munkacsomag, gép-/anyagprofilok, közös validáció, becslés és adapteres export specifikációja.

- js/vector/polygonBoolean.js – DOM-független 2D Boolean adapter compoundPath ↔ GeoJSON MultiPolygon átalakítással; lazy polygon-clipping backend és M06 topológiai validálás.
- tests/vector-boolean-operations.test.js – M07.3.7 Boolean adapter-szerződés, lyukmegőrzés, többkomponensű/üres eredmény és hibás geometria regressziótesztjei.


## Architektúra és migráció
- docs/architecture/project-identity-and-host-migration.md – A két repository elkülönített fejlesztési határai, a saját tárhelyre költözés célarchitektúrája és a GitHub runtime-függőség nélküli telepítési elfogadási feltételek.


## 2026-12-15 – Generátormodulok és kulcstartó határainak pontosítása

### Litofán és Dombormű generátormodulok
- `js/generatorRegistry.js` – A beépített Litofán és Dombormű generátorok központi regisztere.
- `js/generators/lithophane/model.js`, `js/generators/lithophane/inspector.js` – Litofán-specifikus modellalgoritmus és Inspector.
- `js/generators/emboss/model.js`, `js/generators/emboss/inspector.js` – Dombormű-specifikus modellalgoritmus és Inspector.
- `tests/generator-modules.test.js`, `tests/lithophane-controls.test.js`, `tests/editor-inline-syntax.test.js` – A generátorregiszter, a modell- és Inspector-szétválasztás, valamint a Litofán vezérlők regressziói.
- A régi közös geometriai és UI-segédmodulok a fő fájltérkép korábbi szakaszaiban maradnak; az új generátormodulok nem másolják át ezeket.

### Kulcstartó modul
- `keychain.html`, `css/keychain.css`, `js/keychain.js` – Önálló kulcstartó szerkesztő és felülete.
- `js/fonts/fontCatalog.js`, `js/fonts/fontPicker.js`, `js/fonts/fontGeometry.js` – Közös betűkatalógus, választó és OpenType-alapú geometria.
- `tests/font-system.test.js` – A betűkatalógus és választó regressziós tesztjei.
- `js/keychain.js` a közös `EditorHistory`, `StudioAssetAdapters`, glTF adapter és Export Manager szolgáltatásokat használja; ezek nem kulcstartó-specifikus másolatok.

### Modulhatárok
- A Litofán és Dombormű generátorok külön modell- és Inspector-modulokat használnak a `generatorRegistry.js` regiszteren keresztül.
- A Kulcstartó önálló szerkesztőmodul, de a betű-, asset- és export-szolgáltatásokat közösen használja.
- A fájltérkép a fájlok szerepét rögzíti; a tényleges betöltési útvonalakat a statikus import- és HTML entrypoint audit külön igazolja.

- `js/vector/polygonBoolean.js` – 2D Boolean adapter, rögzített `polygon-clipping@0.15.7` backenddel.
- `tests/vector-boolean-operations.test.js` – adapter-szerződés és valós geometriai regressziók (union/intersection/subtract, lyukak, több komponens, érintkező élek, több kivágó).

- A `js/vector/polygonBoolean.js` egyedi eredmény- és gyűrűazonosítókat képez; az explicit `idPrefix` támogatott.

- `js/vector/svgPathParser.js` – DOM-független SVG path parser M/L/H/V/C/S/Q/T/Z parancsokra; quadratic → cubic Bezier konverzióval.
- `tests/vector-svg-path-parser.test.js` – SVG path parser regressziók.


## M10–M14 – Parametrikus profil- és gyártási lánc (2026-12-20)

- `js/vector/vectorToCompoundProfile.js` – M10 zárt Vector Document objektumok validált compoundPath profilokká konvertálása.
- `js/vector/engine.js` – verziózott dokumentum-események és `subscribe()` API; M11 élő profilkapcsolat.
- `js/parametric3d/profileMeshRegenerator.js` – M11 forrásprofilból zárt manifold mesh újragenerálása, frissesség és előzmény.
- `js/parametric3d/profileMeshBinding.js` – M11 VectorEngine→regenerator→ParametricScene élő kapcsolat.
- `js/parametric3d/compoundProfileEditor.js` – M11 több külső kontúros/furatos profil vizuális szerkesztése, szülőkontúr-választás és undo/redo.
- `js/parametric3d/sketchConstraints.js` – M12 Sketch v1 többkontúros CAD modell, méret- és geometriai kényszerek, megoldó és VectorEngine commit.
- `js/parametric3d/sketchEditor.js` – M12 CAD Sketch rajzeszközök, méretezhető téglalap/kör, furatok és kényszerlista.
- `js/parametric3d/m13Editors.js` – M13 vizuális Sweep útvonal és állomásonként külön Loft forrásprofil.
- `js/parametric3d/sweepLoft.js` – M13 sweep/loft háromszögháló és lyukakat támogató zárófelület-trianguláció.
- `js/parametric3d/vectorGeometryIntegration.js` – M13 Vector Document profilok Parametric Scene-be illesztése.
- `tests/profile-mesh-regenerator.test.js`, `tests/sketch-constraints.test.js`, `tests/sweep-loft.test.js` – M11–M13 regressziók.
- `tests/browser/m11-m14-acceptance.html/js/spec.js` – valós böngészős Manifold WASM és alkalmazás E2E elfogadás.
- `M10 Vector Profile Conversion.md` … `M14 Browser and Manufacturing Acceptance.md` – szakaszleírások és elfogadási kritériumok.


## Modellbontó és összeállító stúdió (specifikáció)
- `model-splitting-studio/README.md` – A `MOD-STLG-MODEL-SPLITTING` termék- és architektúraspecifikációja; algoritmuscsaládok, színalapú/geometriai bontás, illesztések, kalibráció, menühely.
- `model-splitting-studio/FEJLESZTESI_SZAKASZOK.md` – F0–F12 fejlesztési terv és elfogadási kapuk.
- `model-splitting-studio/FAJLMAP_ES_KAPCSOLATOK.md` – Tervezett könyvtárstruktúra, meglévő modulfüggőségek és fájlbesorolási szabályok.

**Státusz:** specifikációs; a fenti három dokumentum létezik, a tervezett forráskönyvtárak és algoritmusimplementációk még nem. A közös generikus asset, viewport, import/export, Mesh Repair, QAE és Manufacturing Pipeline szolgáltatásokat újra kell használni; duplikált Core nem készülhet.


## Modellbontó és összeállító

- `model-splitting-studio.html` / `model-splitting-studio.js`: két külön Háló-kategóriás belépési mód közös munkafelülettel.
- `model-splitting-studio/core/modelSplittingCore.js`: determinisztikus topológia, régiónövesztés, geometriai/szín szerinti régiók, manuális kijelölés, vágásisík-klippelés, kötésterv, kalibráció, exploded transzform, alkatrészkinyerés és assembly manifest.
- `js/meshLoopCaps.js`: közös kontúrkövetés és hézagmentes kontúrháromszögelés.
- `tests/helpers/xmlDomParser.js`: közös teszt-DOMParser a 3MF/XML validátorok Node-tesztjeihez.
- `js/regionSolidPartition.js`: közös, régióhatár menti zárt térfogati felosztás (átmenő vágás / betét).
- `tests/region-solid-partition.test.js`: a térfogati felosztás tesztjei.
- `model-splitting-studio/core/ModelSplittingController.js`: közös módvezérlés, brush, Undo/Redo, alkatrész- és összeállítási műveletek.
- `js/genericAssetAdapters.js`: importált hálók generikus adatmodellre alakítása.
- `js/threeViewport.js`: Generic Asset face-picking és nem destruktív kijelölési overlay.
- `tests/model-splitting-core.test.js`, `tests/model-splitting-controller.test.js`, `tests/browser/model-splitting-acceptance.spec.js`: algoritmus-, vezérlő- és böngészős tesztek.
- `.github/workflows/model-splitting-core.yml`: célzott algoritmusmag-CI.


## 3D eszközplatform – 2026-12-26 bővítés
- `docs/3d-tools-platform-architecture.md` – A közös 3D eszközplatform architektúrája, modulhatárok, technológiai irány és minőségi kapuk.
- `docs/3d-tools-roadmap.md` – T00–T08 fejlesztési szakaszok, ellenőrzőlisták és befejezési feltételek.
- `docs/3d-tools-file-map.md` – Az érintett meglévő fájlok, új célmodulok és újrahasznosítási jelölések.
- `docs/3d-tools-conversion-matrix.md` – Formátumcsaládok, konverziós veszteségek és adapter-képességszerződés.
- `data/toolDirectory.json` – [MÓDOSÍTOTT] Új 3D optimalizálás kategória; bővített Textúrák és Konvertálás bejegyzések; Origami/papermodellek tervezett menüpont.
- `js/toolDirectory.js` – [MÓDOSÍTOTT] Új kategória és modulok angol feliratai a közös katalógusmenühöz.
- `js/workshopNavigation.js` – [MÓDOSÍTOTT] 3D optimalizálás fő kategória angol neve és ikonja.
- `js/categoryPage.js` – [MÓDOSÍTOTT] Új kategória és modulok angol nevei/leírásai a kategóriaoldalhoz.
- `js/toolPage.js` – [MÓDOSÍTOTT] Új kategória és modulok angol nevei az eszköz-előnézeti oldalon.
- Meglévő újrahasználandó modulok: `js/keychain.js`, `js/generatorRegistry.js`, `js/generators/emboss/*`, `js/generators/lithophane/*`, `portrait-relief-studio/*`, `parametric-3d-studio/*`, `js/meshImportAdapters.js`, `js/meshRepair.js`, `js/threeMFExporter.js`, `js/threeMFValidator.js`, `js/threeViewport.js`.
- Új célmodulok csak az architektúra- és fájltérkép-dokumentum szerinti audit után hozhatók létre; a célútvonalak még nem létező fájlokat jelölnek.
\n- `tests/tool-directory.test.js` – [ÚJ] A 3D eszközkatalógus kategória-, egyediség-, státusz- és lokalizációs regressziós tesztje.\n- `package.json` – [MÓDOSÍTOTT] A `test:tool-directory` futtatása a platform UI tesztcsomag részeként.\n\n- `js/conversion/formatRegistry.js` – [ÚJ] Közös 3D hálóformátum-regiszter; import/export képességek, státuszok és ismert veszteségek.\n- `tests/conversion-format-registry.test.js` – [ÚJ] A közös formátum-regiszter egységtesztje.\n- `js/meshImportAdapters.js` – [MÓDOSÍTOTT] A korábbi lokális formátumlista helyett a közös regisztert használja.\n
- `js/vector/commands.js` – a tranzakciós VectorCommandBus objektum- és node-parancsai (move/delete/duplicate/update/addNode/deleteNode/setNodeMode/toggleClosed).
- `tests/vector-command-bus.test.js` – többobjektumos és node-parancs regressziók.
- `tests/laser-editor-engine-integration.test.js` – a lézeres editor CommandBus bekötésének szerződéses tesztje.

- `js/vector/renderAdapters.js` – közös Vector render adapter szerződés, Canvas 2D és injektált Three.js renderer.
- `tests/vector-render-adapters.test.js` – Canvas/Three.js render adapter és disposal regressziók.

- `js/manufacturing/manufacturingJobStore.js` – verziózott helyi Manufacturing Job archívum, JSON snapshot import/export.
- `tests/manufacturing-job-store.test.js` – mentés, frissítés, szűrés, korlátozás és snapshot regressziók.

- `js/manufacturing/slicerEstimateAdapter.js` – forrás-hashhez kötött külső slicer becslés JSON adapter.
- `tests/slicer-estimate-adapter.test.js` – schema, számérték, hash és import regressziók.


## M07–M09 közös geometriai és gyártási lánc – 2026-12-28 auditfrissítés

- `.github/workflows/m07-vector-engine.yml` – M07 Vector Engine célzott syntax/regressziós CI.
- `.github/workflows/m08-geometry-integration.yml` – [ÚJ] M08 Geometry Integration célzott syntax és `test:parametric` CI.
- `.github/workflows/m09-manufacturing.yml` – M09 Manufacturing Pipeline célzott contract/export CI.
- `js/vector/engine.js`, `js/vector/commands.js`, `js/vector/geometry.js`, `js/vector/renderAdapters.js`, `js/vector/polygonBoolean.js`, `js/vector/toolpathGenerator.js`, `js/vector/routeOptimizer.js` – közös vektoros mag, parancsok, geometria, render és útvonal.
- `js/parametric3d/vectorGeometryIntegration.js`, `manifoldKernel.js`, `profileMeshBinding.js`, `profileMeshRegenerator.js` – Vector Document → Manifold → Parametric Scene/Generic Asset integráció és élő forrásprofil-kapcsolat.
- `js/manufacturing/manufacturingJob.js`, `manufacturingProfiles.js`, `manufacturingValidation.js`, `manufacturingEstimates.js`, `manufacturingExport.js`, `manufacturingWorkflow.js`, `manufacturingJobStore.js`, `manufacturingPreflightGuard.js` – egységes gyártási job, profil, preflight, becslés, export és előzmény.
- A M07/M08/M09 nem vezet be párhuzamos geometriai adatmodellt vagy második Boolean/Manifold motort; a meglévő modulok adapterekkel kapcsolódnak.
- Automatizált browser acceptance: `tests/browser/m11-m14-acceptance.spec.js`, a külön M14 workflow-ban; kézi és fizikai gyártási elfogadás ettől elkülönül.


### M07/M09 útvonal-mérés
- `js/vector/toolpathMetrics.js` – közös toolpath validálás és geometriai/gyorsjárati metrikák; zárt kontúr után a gyorsjárat a kontúr kezdőpontjáról indul.
- `tests/vector-toolpath-metrics.test.js` – nyitott és zárt útvonalhossz, gyorsjárati távolság, bounds és mód szerinti összesítés regressziói.

### M09 gépprofil-ellenőrzés és szárazpróba
- `js/manufacturing/postprocessors/gcodeShared.js` – közös G-code alapok az adaptereknek, a visszaolvasónak és a szárazpróbának.
- `js/manufacturing/postprocessors/laserDryRun.js` – lézer nélküli keret- és útvonalpróba.
- `js/manufacturing/laserProfileReadiness.js` – gépprofil összevetése a GRBL `$$` beállításaival.
- `tests/laser-dry-run.test.js`, `tests/laser-profile-readiness.test.js` – a fentiek regressziói.

## 2026-12-31 – 3MF szeletelő-festés, M06 3D export, LOD és npm lockfile

- `js/slicerPaintEncoding.js` – [ÚJ] Bambu `paint_color` és PrusaSlicer `slic3rpe:mmu_segmentation` TriangleSelector-bitfolyam kódolása és visszafejtése, `Metadata/model_settings.config` írása és olvasása, `project_settings.config` filamentszín-olvasó, 16 filamentes összevonási terv.
- `js/zipStore.js` – [ÚJ] Közös, tömörítés nélküli (STORE) ZIP-író, a `threeMFExporter.js`-ből kiemelve.
- `js/imageAnalysisExtrusionBuilder.js` – [ÚJ] M06 régiókontúrokból közvetlenül (SVG-kerülőút nélkül) zárt, színhelyes, extrudált Generic Asset.
- `js/threeMFExporter.js` – [MÓDOSÍTOTT] A `target` / `slicerTarget` (`bambu` | `prusa` | `generic`) tényleges, szeletelőfüggő exportbeállítás a Studio- és az assembly-exportban.
- `js/threeMFGenericExporter.js` – [MÓDOSÍTOTT] `slicerTarget` opció (alapérték `generic`); összeillesztett (`assembly`) Bambu exportnál az alap-extruder 1, az eltérő filamentek explicit festést kapnak.
- `js/threeMFValidator.js` – [MÓDOSÍTOTT] A festési bitfolyam, a filamentkorlát és az anyag–filament egyezés ellenőrzése.
- `js/meshImport.js` – [MÓDOSÍTOTT] Filament-anyagok, háromszögenkénti filament-hozzárendelés, strukturált `recovery` adatvesztés-jelentés.
- `js/exportManagerUI.js`, `js/importWorkspace.js`, `model_assembly_inspector_selector/ui/assemblySelector.js`, `model-splitting-studio.js`, `model-splitting-studio.html` – [MÓDOSÍTOTT] Szeletelő-cél választó, illetve annak átadása az exportnak.
- `js/imageAnalysisUI.js`, `css/layout.css` – [MÓDOSÍTOTT] „Régiók 3D exportja (3MF)” vezérlők.
- `js/imageSvgExtrusionBuilder.js` – [MÓDOSÍTOTT] Kontúr-körüljárás normalizálása (külső CCW, lyuk CW) és kollineáris pontok szűrése; az ellentétes körüljárású lyuk korábban nyitott hálót adott.
- `js/meshLodRuntime.js`, `js/threeViewport.js` – [MÓDOSÍTOTT] LOD-váltási hiszterézis (`createLodHysteresis`); a képernyő-alapú távolságok csak viewport/fov/sugár változáskor számolódnak újra (`lodDistancesNeedRefresh`).
- `package-lock.json` – [ÚJ] Verziókezelt lockfile; `.github/workflows/npm-lockfile-bootstrap.yml` – [MÓDOSÍTOTT].
- Tesztek: `tests/slicer-paint-encoding.test.js`, `tests/three-mf-slicer-paint.test.js`, `tests/three-mf-recovery-report.test.js`, `tests/image-analysis-extrusion.test.js`, `tests/mesh-lod-runtime.test.js`, `tests/svg-contour-extrusion.test.js` (bővítve).
- `docs/slicer-and-print-acceptance-checklist.md` – [ÚJ] Kitöltendő szeletelő- és nyomtatási elfogadási jegyzőkönyv.
- `docs/C-G-T14-implementation-status-2026-12-31.md` – [ÚJ] Végrehajtási állapot és átadás.
