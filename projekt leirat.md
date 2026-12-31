# Projektleírás – 3D Litofán és Dombor STL Stúdió

## 1. Projektcél
A stl_generators egy böngészőben futó, képből 3D nyomtatható litofán- és domborműmodelleket előállító alkalmazás. A jelenlegi kódban két fő mód szerepel: emboss (Dombor) és lithophane (Litofán). A cél a paraméterezés, 2D/3D előnézet, valamint STL- és fejlesztés alatt álló színes 3MF-export.

## 2. Aktív belépési pont és architektúra
- A nyilvános `index.html` a bemutatóoldal; a korábbi Studio alkalmazás belépési pontja `studio.html`, amely ES-modulként tölti be a `js/appShell.js` fájlt.
- Az appShell.js összeköti a katalógust, a beállítási felületet, a 2D előnézetet, a modellépítést, a Three.js nézetet és az exportálókat.
- A Three.js 0.169.0 importmapen keresztül érkezik; az OrbitControls kezeli a nézet mozgatását.
- A modelBuilder.js a képből magasságrácsokat és RGB színadatokat is előállít.
- A solidGeometryBuilder.js közös háló-adatot ad a 3D nézet és az exportálók számára.

## 3. A kódban megtalálható funkciók
- Kép feltöltése és demókép használata.
- Litofán és Dombor mód, alakzatválasztás, méret- és képfeldolgozási paraméterek.
- Keretparaméterek és kétoldalas dombormű-paraméterek.
- 2D előnézet és Three.js alapú 3D megjelenítés, WebGL nélküli fallback ággal.
- Bináris STL export.
- Kísérleti 3MF export, BaseMaterials színpalettával és háromszög-szintű anyagindexekkel.
- Felületi színmód-választó: fekete-fehér, színes, színes fehér háttérrel.
- RGB-rács használata a 3D nézet színezéséhez és a 3MF export színképzéséhez.
- Magyar/angol fordítási fájlok.

## 4. 3MF és színes nyomtatás – pontos státusz
**[MEGVALÓSÍTOTT, DE NEM ELLENŐRZÖTT]** A js/threeMFExporter.js böngészőoldali ZIP/3MF csomagot állít elő. A forráskód alapján színes anyagpalettát és háromszög-szintű szín-hozzárendelést készít; szürkeárnyalatos módot is kezel.

**[MEGVALÓSÍTOTT, DE NEM ELLENŐRZÖTT]** Az appShell.js a kiválasztott színmódot átadja a 3MF exportálónak, a Three.js nézet pedig RGB vertex színeket használ.

**[NEM IGAZOLT]** Nincs dokumentált tényleges Bambu Studio / OrcaSlicer / PrusaSlicer próba, amely igazolná a 3MF megnyitását, a színek helyességét vagy a filament-hozzárendelést. A 3MF export ezért még nem nevezhető slicer-kompatibilisnek vagy késznek.

**[TISZTÁZANDÓ]** A „színes, fehér háttérrel” elnevezés mögötti pontos nyomtatási koncepció. A jelenlegi menüpont önmagában nem bizonyítja, hogy külön fehér hordozótest, fehér filamentréteg vagy 2D háttérnyomat készül.

**[MEGVALÓSÍTOTT, AUTOMATIZÁLTAN TESZTELT, SZELETELŐBEN NEM ELLENŐRZÖTT]** (2026-12-31) A 3MF export a választott cél szerint Bambu `paint_color` festést és `Metadata/model_settings.config` objektum-extrudert, illetve PrusaSlicer `mmu_segmentation` festést ír; az import ezeket filament-anyagokká olvassa vissza. Részletek és korlátok: `docs/C-G-T14-implementation-status-2026-12-31.md`; elfogadási jegyzőkönyv: `docs/slicer-and-print-acceptance-checklist.md`.

## 5. Ismert technikai korlátok és ellenőrzési feladatok
1. A 3MF ZIP/XML szerkezetét validálni kell, majd legalább egy cél-szeletelőben megnyitni.
2. Ellenőrizni kell, hogy a háromszög-szintű anyagindexek a kívánt felületekre kerülnek-e, és a filamentek hozzárendelése megmarad-e.
3. **(Frissítve: 2026-12-31)** A threeMFExporter.js `target` paramétere valódi, szeletelőfüggő exportbeállítás (`bambu` | `prusa` | `generic`). A külső szeletelős ellenőrzés továbbra is hiányzik.
4. A 3D viewer színmódjainak és a geometria vertex-sorrendjére tett feltételezéseinek böngészős tesztje szükséges.
5. A korábbi modulok egy része a repóban maradt, de nem feltétlenül része az aktív appShell.js betöltési láncnak.

## 6. Kötelező státuszjelölések
- TERVEZETT: megbeszélt ötlet vagy elfogadott terv; nincs kész implementáció.
- MEGVALÓSÍTOTT: a kód bekerült a fejlesztési ágba; működése még nem feltétlenül tesztelt.
- ELLENŐRZÖTT: konkrét teszttel vagy reprodukálható ellenőrzéssel igazolt működés.
Dokumentáció nem állíthat ELLENŐRZÖTT-nek olyat, amit csak kódolvasással feltételezünk.

## 7. Fejlesztési és verziókezelési keretek
- Aktuális fejlesztési ág: feature/multicolor-3mf.
- A main ágat csak külön, kifejezett döntés alapján módosítjuk.
- A különálló litofan_es_dombor repó érintetlen marad.
- Minden érdemi forráskód- és dokumentációmódosítás Git-commitban követhető.
- Fájlszerkezet: fajlterkep.md; ötletek és feladatok: tervezet a tovabbiakban.md.

## 8. Dokumentációs munkafolyamat
A három dokumentum külön szerepet tölt be:
- tervezet a tovabbiakban.md: ötletek, döntések, nyitott kérdések, következő feladatok.
- fajlterkep.md: aktuális fájlszerkezet, modulfelelősségek, kapcsolatok.
- projekt leirat.md: a tényleges kódállapot és az igazolt működés leírása.
A dokumentációt minden érdemi fejlesztési döntés vagy fájlszerkezeti változás után frissíteni kell. Beszélgetésből származó ötlet csak tervként kerülhet be; megvalósultnak csak tényleges kódváltozás után, ellenőrzöttnek csak teszt után jelölhető.

## 6. 3MF export – automatikus ellenőrzés
- **[MEGVALÓSÍTOTT, MÉG NEM KÜLSŐLEG VALIDÁLT]** A 3MF exportálás letöltés előtt lefuttatja a ZIP/CRC/XML/háló- és anyagindex-ellenőrzést a `js/threeMFValidator.js` modulon keresztül.
- **[NEM IGAZOLT]** A validátor még nem rendelkezik külön automatizált tesztfuttatással, és a Bambu Studio / OrcaSlicer / PrusaSlicer kompatibilitás továbbra sincs igazolva.

## Keret-, előnézet- és mobilfelület-javítások
- [MEGVALÓSÍTOTT, MÉG NEM BÖNGÉSZŐBEN ELLENŐRZÖTT] A keret felső felülete külön színindexet kap; a 3D előnézetben és 3MF-ben a kiválasztott alapanyag-preset színe jelenik meg, a kép színmintája a belső alakzatra korlátozódik.
- [MEGVALÓSÍTOTT, MÉG NEM KÜLSŐLEG VALIDÁLT] A 3MF ZIP központi könyvtárának fejlécében egy felesleges 2 bájtos mező eltávolítva; a korábbi exportok központi könyvtár mezőeltolódása javítva.
- [MEGVALÓSÍTOTT] A böngészőoldali 3MF-validátor már a ZIP központi könyvtárát, az EOCD rekordot, a bejegyzésszámot, a méreteket, az eltolásokat és a helyi fejlécekkel való egyezést is ellenőrzi.
- [MEGVALÓSÍTOTT] Az alapminta középső jelölése eltávolítva, így kép nélküli induláskor nem jelenik meg kicsinyített alakzat a modell közepén.
- [MEGVALÓSÍTOTT] A félreérthető „Belső margó + alakzat maszk” második előnézeti kártya eltávolítva; a mobil elrendezés tömörebb és a paramétermezők könnyebben kezelhetők.

- [MEGVALÓSÍTOTT, MOBILON MÉG ELLENŐRIZENDŐ] A mobil 3D előnézet kisebb, 26–28dvh közötti magasságot kapott, hogy a modell folyamatosan látható maradjon, miközben több beállítás férjen a képernyőre.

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
## 9. Projektkezelési alap – első adattárolási réteg
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM TESZTELT] Új `js/projectRepository.js` modul IndexedDB-alapú helyi adattárat biztosít a projektek mentéséhez, listázásához, betöltéséhez és törléséhez.
- [MEGVALÓSÍTOTT] A projektrekord verziózott (`schemaVersion`), azonosítót, nevet, generátormódot, szerializált Studio-beállításokat, létrehozási és módosítási időbélyeget tárol.
- [MEGVALÓSÍTOTT] A forráskép opcionális Blob/File-ként az IndexedDB rekord része lehet. A generált mesh és az exportfájlok nem kerülnek eltárolásra; ezek a forrásképből és beállításokból újraépítendők.
- [MEGVALÓSÍTOTT] A projekt neve kötelező, legfeljebb 100 karakteres; a beállítások JSON-szerializálhatósága és a forrásfájl képtípusa ellenőrzött a mentési határon.
- [TERVEZETT] A `navProjectsBtn` jelenlegi letiltott állapotának feloldása, projektek listázó/kezelő felület, új projekt mentése, projekt megnyitása és törlése.
- [TERVEZETT] Az appShell integráció során a kép Blob-ba alakítása, visszatöltéskor biztonságos képdekódolás és a korábbi munkamenet felülírása előtti felhasználói megerősítés.
- [TERVEZETT] Későbbi szerveroldali fiókhoz kötésnél ugyanennek a projekt-adatmodellnek külön remote repository adaptere; a kliensoldali IndexedDB nem tekintendő felhasználói fiókhoz kötött vagy szinkronizált tárhelynek.
- [ELLENŐRZÉS KORLÁTJA] A modul GitHubra került, de böngészős IndexedDB CRUD-próba, újratöltés utáni visszaolvasás, nagyobb képfájlokkal végzett próba és automatizált teszt még nem történt.
## 10. Projektkezelő felület integrációja
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM TESZTELT] A felső Projektek navigáció és a mobil eszköztár gombja megnyitja a projektkezelő párbeszédablakot.
- [MEGVALÓSÍTOTT] A felületen projekt menthető az aktuális azonosító frissítésével, illetve külön új projektpéldányként is. A projektlista megjeleníti a nevet, generátormódot, módosítási időt és a forráskép meglétét.
- [MEGVALÓSÍTOTT] A mentés az aktuális Studio-állapotot és a forrásképet PNG Blobként tárolja az IndexedDB adattárban. A képfájl mentése a projektrekord mentése előtt történik.
- [MEGVALÓSÍTOTT] Projektmegnyitáskor a rekord és a forráskép betöltése/dekódolása az aktuális állapot cseréje előtt történik. Hiányzó projekt vagy dekódolási hiba esetén az aktuális szerkesztési munkamenet nem kerül lecserélésre.
- [MEGVALÓSÍTOTT] Projekt törlése előtt a felhasználó megerősítést ad; a törölt projekt az aktív projektazonosítóból is kikerül, ha éppen az volt megnyitva.
- [MEGVALÓSÍTOTT] A felület magyar és angol fordításokat használ, és mobilon is elérhető a Projektek művelet.
- [ELLENŐRZÉS KORLÁTJA] A GitHub-forráskód visszaolvasása és az integrációs hivatkozások ellenőrzése megtörtént. Valós böngészős IndexedDB mentés/betöltés/törlés, újratöltés utáni tartósság, mobilos használat és hibaszimuláció még nem történt.
## Böngészős regressziós tesztkörnyezet – első verzió
- [MEGVALÓSÍTOTT, MÉG NEM BÖNGÉSZŐBEN FUTTATOTT] A `tests/regression.html` önálló tesztoldalként betölti a `tests/regression.js` tesztfuttatót.
- [MEGVALÓSÍTOTT] A tesztfuttató szintetikus modellekkel ellenőrzi a Studio Core modelladat-szerződését, a Litofán keret nélküli és keretes hálóját, az egy- és kétoldalas Dombormű hálóját, a degenerált háromszögek hiányát, valamint hibás rácsméret elutasítását. A keretes Litofán hálón minden él két, ellentétes irányú használatát is ellenőrzi.
- [ELLENŐRZÉS KORLÁTJA] A fájlok GitHubra kerültek, de a böngészős futtatás még nem történt meg. Ezért a tesztkörnyezet nem kapott ELLENŐRZÖTT státuszt.
- [TERVEZETT] A következő bővítés az STL bináris fájlszerkezetének és a 3MF ZIP/XML/anyag-hozzárendelésének tesztelése, majd a letöltés előtti automatikus export-validálás.
- [TERVEZETT] A validálás rétegei különüljenek el: fájlszerkezeti/formátumellenőrzés, geometriai ellenőrzés, majd külső szeletelőkkel végzett kompatibilitási próba. A fájlvalidálás önmagában nem jelent nyomtathatósági garanciát.
- [TERVEZETT] További exportformátumok – első körben STL és 3MF után OBJ és GLB/glTF – közös belső mesh-adatból, külön formátumadapterekkel készüljenek. A szín- és anyagadatok megőrzését minden formátumnál külön kell ellenőrizni.


## Studio Diagnostics – export-visszaellenőrzés első implementációja
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM FUTTATOTT] A `js/exportDiagnostics.js` a memóriabeli Studio hálón megszámolja a csúcsokat és háromszögeket, ellenőrzi az indexhatárokat, a véges koordinátákat, a degenerált háromszögeket, valamint a nyitott/túlhasznált/irányhibás éleket.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM FUTTATOTT] STL export után a validátor visszaolvassa a tényleges Blobot, ellenőrzi a bináris STL fejléc szerinti fájlméretet, háromszögszámot, koordinátákat és degenerált háromszögeket.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM FUTTATOTT] 3MF export után a meglévő ZIP/CRC/XML/háló/anyagindex-validátor visszaolvassa a Blobot; a diagnosztika megjeleníti a visszaolvasott csúcs-, háromszög- és anyagszámot.
- [MEGVALÓSÍTOTT] Az STL és 3MF exportmotorok támogatják a Blob előállítását azonnali letöltés nélkül. A diagnosztikai UI a fájlt csak a visszaellenőrzés után tölti le; blokkoló hiba esetén a letöltés elmarad.
- [MEGVALÓSÍTOTT] Új `js/exportDiagnosticsUI.js` felugró ablakban soronként mutatja a vizsgálat nevét, állapotát és számszerű eredményét.
- [KORLÁT] A nyitott háló diagnosztikai figyelmeztetés, nem automatikus blokkolás, mert egyes jelenlegi keret nélküli módok ilyen geometriát eredményezhetnek. A 3MF validátor saját zártsági ellenőrzése változatlan.
- [ELLENŐRZÉS KORLÁTJA] A GitHub-forráskód commitolva és visszaolvasva; böngészős futtatás, STL/3MF tényleges export, mobilos megjelenés és szeletelőkompatibilitás még nincs igazolva. ELLENŐRZÖTT státusz nem adható.


## Studio Diagnostics – reszponzív ablak finomítása
- [MEGVALÓSÍTOTT, MÉG NEM BÖNGÉSZŐBEN ELLENŐRZÖTT] A felhasználói képernyőképek alapján a desktop ablakot a globális `.modal-dialog` 440 px-es maximális szélessége korlátozta, miközben a belső kártya 760 px szélesnek volt beállítva. Ezt a méretütközést megszüntettük.
- [MEGVALÓSÍTOTT] Desktopon legfeljebb 980 px-es, kétoszlopos eredménylista, külön görgethető tartalom, rögzített fejléc és jól látható bezárógomb. Mobilon kisebb margók/térközök és egyoszlopos, tömörebb vizsgálati sorok.
- [ELLENŐRZÉS KORLÁTJA] A CSS/DOM módosítás GitHubra került, de a desktop és mobil böngészős ellenőrzés még hátravan.


## Generátorspecifikus modulok leválasztása – első implementáció
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] A Litofán és Dombormű saját magasságmező-számítása külön modulba került: `js/generators/lithophane/model.js`, illetve `js/generators/emboss/model.js`.
- [MEGVALÓSÍTOTT] A Litofán és Dombormű Inspector-beállításkártyái külön renderelőmodulokba kerültek: `js/generators/lithophane/inspector.js` és `js/generators/emboss/inspector.js`.
- [MEGVALÓSÍTOTT] A `js/generatorRegistry.js` már a generátorazonosító, képességek és asset-adapter mellett a saját magasságadat-építőt és Inspector-renderelőt is regisztrálja.
- [MEGVALÓSÍTOTT] A közös `js/modelBuilder.js` a regiszterből kéri le a generátor saját magasságépítőjét. A képmintavételezés, RGB/fényességrács, simítás, keretadatok és közös kimeneti szerződés változatlan közös réteg maradt.
- [MEGVALÓSÍTOTT] A közös `js/inspectorRenderer.js` a generátorspecifikus beállításkártyát a regisztrált rendererrel készítteti el; a közös méret-, keret-, képtranszformációs, paletta- és exportbeállítások nem duplikálódtak.
- [MEGVALÓSÍTOTT] A `tests/regression.js` két célzott tesztet kapott a Litofán vastagságleképezésére/inverz módjára, valamint a Dombormű egy-/kétoldalas és tükrözött magasságaira.
- [MEGVALÓSÍTOTT] Létrejött a `tests/generator-modules.test.js` Node beépített tesztfuttatóval, a `package.json` tesztparanccsal és a `.github/workflows/3d-generator-regression.yml` GitHub Actions munkafolyamattal.
- [ELLENŐRZÉS] A generátormodulok matematikai logikáját helyi, izolált Node-ellenőrzéssel 5 tesztcsoportban sikeresen lefuttattuk. A GitHub Actions futásának eredménye ebben a munkamenetben még nem volt visszaolvasható; a teljes böngészős regressziós lista, a Studio interakciók és a tényleges STL/3MF szeletelőpróba még hátravan.


## Kulcstartó szerkesztési teljesítmény, Z-pozíció és közös előzmények
- `js/keychain.js` – A feliratok X/Y/Z pozíciója a már létrehozott 3D objektum transzformációjával frissül; a mozgatás nem építi újra a betűgeometriát.
- `js/keychain.js` – A furat X/Y/átmérő húzás közben könnyített kör-előnézetet használ, a tényleges alaptest-furat csak a beállítás rögzítésekor épül újra.
- `keychain.html` – Feliratonkénti Z-pozíció (mm) és Z-magasság (mm) vezérlők; a Z-pozíció a kulcstartó felső felületéhez viszonyított. A szöveg Z-magassága domború és sík elhelyezési módban is érvényes.
- `js/editorHistory.js` – Közös, 20 lépéses előzménykezelő a különálló szerkesztőoldalakhoz; visszavonás/újra, Ctrl+Z/Ctrl+Y, új kép betöltésekor előzmény-újrakezdés.
- `keychain.html` és `lito&dombor.html` – Közös előzményvezérlők; a Litofán/Dombormű oldal a generátor megfelelő újragenerálásával állítja vissza a beállításokat.
- `css/sharedStudioSkin.css` – A kulcstartós sötétkék/narancs színrendszer közös témája a Kulcstartó, Litofán és Dombormű oldalakon.
- [CI ELLENŐRZÉS] A GitHub Actions 3D generator regression tesztjei sikeresen lefutottak: generátorteszt-csomag és a megadott JavaScript-modulok szintaxisellenőrzése zöld. A különálló Litofán/Dombormű inline script szintaxisellenőrzése is bekerült a tesztparancsba.
- [ELLENŐRZÉS KORLÁTJA] A böngészős mobilos/asztali interakcióteszt, a 3D előnézet vizuális ellenőrzése, valamint a tényleges STL/3MF export és szeletelőpróba továbbra is szükséges.


## Lézeres szerkesztő – 4. szakasz, M05 Image Pipeline
- [MEGVALÓSÍTOTT] Létrejött a közös `js/image/imagePipeline.js` modul, amely nem kötődik a lézeres szerkesztő dokumentummodelljéhez, így más generátorok is felhasználhatják.
- [MEGVALÓSÍTOTT] A pipeline ellenőrzi a támogatott képtípust és a 20 MB-os feltöltési korlátot; dekódoláskor ellenőrzi a tényleges képméreteket is.
- [MEGVALÓSÍTOTT] Képkivágás normalizált koordinátákkal, 90°-os lépésekben forgatás, vízszintes/függőleges tükrözés és maximális oldalméret szerinti méretezés.
- [MEGVALÓSÍTOTT] Fényerő-, kontraszt- és gamma-korrekció; szürkeárnyalatos vagy színes kimenet; szürkeárnyalatos módban Floyd–Steinberg, Bayer 4×4 és küszöbértékes dithering.
- [MEGVALÓSÍTOTT] A korábbi `js/vector/rasterImage.js` API kompatibilitási adapterként megmaradt, ezért a meglévő képfeldolgozási hívások nem törnek el.
- [MEGVALÓSÍTOTT] A lézeres szerkesztő közvetlenül az új közös modult importálja.
- [TESZTEKKEL LEFEDETT] Az opciók biztonságos normalizálása, a 90°/180°/270° forgatási méretek és az aránytartó elhelyezés tiszta Node-teszteket kapott.
- [ELLENŐRZÉS KORLÁTJA] A canvas-alapú böngészős képfeldolgozás, a valódi PNG/JPG mintafájlokkal végzett ellenőrzés, valamint a telefonos és asztali felület tesztelése még hátravan. A színes feldolgozás jelenleg API-szinten érhető el, a felületi vezérlő későbbi M05 lépés.


## Lézeres szerkesztő – M05 képfeldolgozás UI-integráció
- [MEGVALÓSÍTOTT, CI-SIKERES] A Képgravírozás panel színmód-választót, 90°-os forgatást, két tengelyes tükrözést és százalékos X/Y/szélesség/magasság kivágást kapott.
- [MEGVALÓSÍTOTT] Színes módban a szürkeárnyalatos dithering és küszöbérték vezérlő letiltott; szürkeárnyalatos módban továbbra is használható.
- [MEGVALÓSÍTOTT] A rasztertranszformációk a dokumentumba mentődnek. A dokumentumséma 7-es verzióra frissült; régi projektek alapértelmezett transzformációs beállításokkal tölthetők be.
- [MEGVALÓSÍTOTT] A forgatás a fizikai képarányt és a kép középpontját megőrzi; a feldolgozás nem nyújtja szét a rasztert.
- [ELLENŐRZÉS KORLÁTJA] A GitHub Actions lézeres szerkesztő ellenőrzése és a 3D generátor regressziós munkafolyamat sikeres. A böngészős canvas-feldolgozás, valódi képállományok, mobil/asztali vezérlés és lézeres útvonal-előnézet továbbra is felhasználói tesztet igényel.


## Közös interakciós rendszer – első alapréteg
- [MEGVALÓSÍTOTT, MODULSZINTEN] Elkészült a renderer- és koordinátarendszer-független `InteractionCore`: kijelölés, mozgatás, forgatás, méretezés, adapteres világkoordináta-konverzió és commit/cancel hook.
- [MEGVALÓSÍTOTT, MODULSZINTEN] Elkészült a zoomfüggetlen kijelölési fogantyú-geometria és az újrafelhasználható, külső kattintásra/Escape-re bezáródó kontextusmenü.
- [MEGVALÓSÍTOTT, ALAPADAPTER] A lézer adapter a dokumentummodell milliméteres koordinátáit használja; a 3D adapter egy Three.js-től független szerződéses híd.
- [CI-BE KÖTVE] Az interakciós modulok szintaxisellenőrzése és egységtesztje bekerült a lézeres GitHub Actions munkafolyamatba.
- [MÉG NEM INTEGRÁLT] A lézeres SVG pointer-eseményekhez való bekötés, a transzformációs fogantyúk tényleges megjelenítése, a desktop jobbklikk menü és a mobil „Objektumműveletek” gomb még nincs kész. A meglévő egyujjas szerkesztés és kétujjas pan/pinch viselkedést az integráció során változatlanul meg kell őrizni.
- [KÉSŐBBI LÉPÉS] A 3D Studio ugyanazt a core/context menu modult használja majd saját 3D adapterrel; a 3D felület jelenleg nem módosult.

**Következő integrációs sorrend:** (1) lézeres adapter bekötése és move/resize/rotate handle kezelés, (2) közös kontextusmenü desktopon és dedikált mobil gombbal, (3) státuszsáv zoomfüggetlen layoutja, (4) képfeldolgozás automatikus, késleltetett frissítése. A böngészős mobil/desktop ellenőrzés továbbra is külön felhasználói teszt.


## Lézeres vászon – közös menü és automatikus képelőnézet
- [MEGVALÓSÍTOTT, KÓDSZINTEN] Desktopon a saját kontextusmenü kizárólag a lézeres SVG munkarácson nyílik meg. Kijelölt objektumnál másolás/törlés/csoportműveletek, üres területen nézet- és rácsműveletek érhetők el.
- [MEGVALÓSÍTOTT, KÓDSZINTEN] Mobilon a kijelölés mellett megjelenő „Objektumműveletek” gomb ugyanazt a kontextusmenüt nyitja meg.
- [MEGVALÓSÍTOTT, KÓDSZINTEN] A képfeldolgozó panelen a beállítások 140 ms-os késleltetett automatikus frissítést indítanak. A kérésazonosító megakadályozza, hogy egy korábbi, lassabban lefutó feldolgozás felülírja az újabb beállítás eredményét.
- [MEGVALÓSÍTOTT, KÓDSZINTEN] A státuszsáv a munkarács flex-layoutjának külön, nem nagyítható elemévé vált; a nagyított SVG belső görgetése nem része a státuszsávnak.
- [MÉG HÁTRAVAN] A resize/rotate fogantyúk tényleges megjelenítése és pointeres vezérlése. A desktop jobbklikk, mobil gomb, státuszsáv zoom alatti megjelenése és élő képfeldolgozás böngészős tesztelése külön szükséges; a kódszintű megvalósítás önmagában nem igazolja a valós eszközön való hibátlan működést.


## Lézeres objektumtranszformáció – közvetlen fogantyúk
- [MEGVALÓSÍTOTT, CI-SIKERES] Egyetlen kijelölt objektumnál a vásznon nyolc méretező fogantyú és egy külön forgató fogantyú jelenik meg. A fogantyúk képernyőmérete a zoom változásától független.
- [MEGVALÓSÍTOTT] A méretezés és forgatás közvetlen pointerhúzással működik; a művelet előtti állapot bekerül a SnapshotHistory előzménybe.
- [MEGVALÓSÍTOTT] A forgatási szög a dokumentummodellben megmarad, és a vászon renderelése, hit-test rétege és SVG exportja is figyelembe veszi.
- [MEGVALÓSÍTOTT] A csomópont-szerkesztő módban a transzformációs fogantyúk nem jelennek meg, így nem keverednek a Bézier- és csomópontfogantyúkkal.
- [ELLENŐRZÉS] A lézeres GitHub Actions ellenőrzés sikeres, beleértve a lézeres modell- és új interakciós teszteket. A valós böngészős egér/touch teszt még hátravan.
- [CI-MEGJEGYZÉS] A külön 3D generátor regressziós workflow ezen a branch-en már a korábbi, a fogantyú-integrációt megelőző commitokon is hibával zárult; ez nem a lézeres CI eredménye. A hiba részletes naplója a GitHub connectoron keresztül nem volt elérhető, ezért az okát nem állítom biztosan.


## Interakciós core – lézeres bekötés
- [MEGVALÓSÍTOTT, CI-SIKERES] A lézeres vászon kijelölési/mozgatási és transzformációs műveletei a közös `InteractionCore`-t használják a `createLaserInteractionAdapter` adapteren keresztül; így a lézer nem külön, párhuzamos drag-motort kapott.
- [MEGVALÓSÍTOTT] Az adapter a dokumentum mindenkori aktuális példányát követi, ezért az undo/redo utáni dokumentumcsere sem hagy elavult referenciát.
- [TESZTELT] Az interakciós teszt a közös core-on keresztül ellenőrzi a milliméteres mozgatást, a sarokfogantyús méretezést és a forgatást.
- [KÉSŐBBI 3D LÉPÉS] A 3D adapter jelenleg szerződéses híd; a 3D editorba való bekötést csak a lézeres mobil/desktop elfogadási tesztek után végezzük.


## 3D regressziós CI – DOM nélküli tesztkörnyezet javítása
- [HIBA AZONOSÍTVA] A 3D regressziós workflow a `tests/operation-feedback.test.js` tesztnél bukott el: `ReferenceError: document is not defined`. A `js/operationFeedback.js` a tesztben közvetlenül DOM-ot próbált létrehozni, noha a Node.js tesztfutásnak csak a folyamatállapot-gépet kellett ellenőriznie.
- [JAVÍTVA] Az `ensureHost()` most ellenőrzi, hogy létezik-e böngészős `document`; Node.js alatt a DOM-megjelenítés kimarad, az állapotgép működik tovább.
- [TESZT BŐVÍTVE] Új teszt ellenőrzi a folyamatállapotokat DOM nélküli környezetben.
- [FONTOS] Ez a hiba már a lézeres interakciós változtatások előtt is jelen volt; nem 3D geometriai regresszió, hanem a megosztott folyamat-visszajelző tesztjének környezeti hibája.

## Lézeres fejléc – közös Studio Home
- [MEGVALÓSÍTOTT] A lézeres vektorszerkesztő fejlécébe visszakerült a balra igazított „3D STL Stúdió” márkajelzés. A márkanév a főoldalra navigáló Home link; a „Lézer” visszalépő link külön, mellette maradt.
- [MEGVALÓSÍTOTT] A fejléc a Studio szín- és márkajelzéseit követi, mobilon pedig kompakt méretre vált.

## Egységes Stúdió-fejléc
- Új közös stílus: `css/studioHeader.css`.
- A főoldal, kategória-, import-, kulcstartó-, litofán/dombormű-, lézeres vektorszerkesztő-, tesztlabor- és eszközoldal közös márkajelzést használ: hatszög ikon + „3D STL Stúdió”, balra igazítva, a főoldalra mutató hivatkozással.
- A szendvicsmenü kizárólag a főoldali navigációban maradt, ahol mobilon ténylegesen megnyitja a kategória- és fiókmenüt. A többi önálló szerkesztőoldal nem kapott funkció nélküli menügombot.
- A meglévő oldalspecifikus vissza, projektállapot, előzmény és műveleti vezérlők megmaradtak.
- A fejléc közös CSS-rétege egységesíti a sötét felületet, a logó tipográfiáját, méretét és mobil töréspontját.

## Lézeres gyors képelőkészítő – első megvalósítás
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN] Elkészült az önálló laser-image-wizard.html oldal négy lépéssel: képimport, fénykép/grafika mód, gép- és anyagadatok, finomhangolás, eredmény és PNG-export.
- [KÖZÖS MOTOR] A varázsló a meglévő js/image/imagePipeline.js modult használja. A fénykép mód alapértelmezett Floyd–Steinberg ditheringet, a grafikai mód küszöbértékes javaslatot ad; a felhasználó a ditheringet kézzel is módosíthatja.
- [MEGVALÓSÍTOTT] Eredeti és feldolgozott kép közötti váltás, felbontás, fényerő, kontraszt és gamma finomhangolás, előnézeti méretadatok és feldolgozott PNG-letöltés.
- [NAVIGÁCIÓ] A Lézer kategória Raszterkép-előkészítő csempéje a gyors képelőkészítő oldalra mutat, elérhetőként jelölve.
- [TESZT] Új Node tesztek ellenőrzik a módfüggő javaslatokat és a sebesség/teljesítmény mezők tartományvalidálását; a tesztek bekerültek a lézeres GitHub Actions workflow-ba.
- [FONTOS KORLÁT] Ez az első verzió képelőkészítő és PNG-exportáló eszköz. Nem készít gépspecifikus G-code-ot, nem hitelesít gép/anyag beállításokat, és nem indít lézert. A valós géphez illesztett presetek, anyagkönyvtár, M06 képelemzés és a későbbi gépkimenet külön fejlesztési feladatok.
- [ELLENŐRZÉS KORLÁTJA] A kód és az egységtesztek CI-be kerültek; a böngészős, mobil/asztali, valós képállományos és fizikai lézeres elfogadási tesztet még el kell végezni.


## Közös Studio UI és mobil munkaterület
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM ELLENŐRZÖTT] Létrejött a css/studioTheme.css közös navy–narancs témaváltozó-készlet, és a css/studioHeader.css egységes fejlécstílusa.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM ELLENŐRZÖTT] A közös téma a főoldalra, kategóriaoldalra, Kulcstartó készítőre, Parametrikus Studio oldalra, Litofán/Dombor alternatív oldalra, hálóimport oldalra, tesztlaborra és lézeres oldalakra bekötve.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM ELLENŐRZÖTT] A Parametrikus Studio és a Kulcstartó készítő fejléc-/színvilága közös irányba került; a funkcióspecifikus fejlécgombok nem kerültek át olyan oldalakra, ahol nincs mögöttük művelet.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM ELLENŐRZÖTT] A lézeres vektorszerkesztő külön Eszköztár és Beállítások kapcsolót kapott, a visszavonás/újra a közös fejlécbe került.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM ELLENŐRZÖTT] A lézeres mobil oldalelrendezés visszaengedi a weboldal görgetését, miközben a fejléc és az eszközsáv sticky marad; a beállítások külön panelként nyithatók.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM ELLENŐRZÖTT] A kétujjas rácsnavigáció aktív állapota az utolsó ujj felemeléséig fennmarad, így a második ujj elengedése után a megmaradó ujj nem indít véletlen rajzolást.
- A teljes UI-szabályrendszer a docs/studio-ui-design-system.md fájlban található.
- [TESZTELENDŐ] Android Chrome normál/asztali nézet, böngészőzoom + rácszoom, eszköztár ki/be, beállítás panel ki/be, jobb kattintás és mentési/export munkafolyamatok.


## Felhasználói fiók és projektkezelő – elfogadott fejlesztési irány (2026-12-11)

- [ELFOGADOTT] A projektmentési motor a generátorok teljes Studio Core-integrációja előtt készül el, hogy az univerzális Studio már a közös mentési szolgáltatásra épüljön.
- [ELFOGADOTT] A fejlesztési munkacsomag hat szakasza: (1) felhasználói fiók és adatmodell, (2) közös verziózott projektformátum, (3) helyi automatikus mentési motor, (4) projektkezelő felület, (5) profil és beállítások, (6) felhőszinkron és tárhelykezelés.
- [ELFOGADOTT] Az előfizetési és fizetési rendszer külön, későbbi 7. szakasz; a jelenlegi munkacsomag nem valósítja meg.
- [MEGLÉVŐ ALAP] A `js/projectRepository.js` IndexedDB-alapú helyi repository már létezik. A fejlesztés első lépése ennek és a jelenlegi projektműveleteknek az auditja, majd a közös projektformátumhoz igazított továbbfejlesztése; párhuzamos adattár nem készül.
- [ELFOGADOTT UX] Desktopon többpaneles projektkezelő, tableten adaptív elrendezés, mobilon függőleges listába rendezett, teljes szélességű vízszintes projektkártyák.
- [ELFOGADOTT MOBILKÁRTYA] Bal oldalon nagy, jól látható előnézeti kép; jobb oldalon név, típus/formátum és módosítási idő; külön kedvenc- és mentési/szinkronállapot-jelzés. A kártyák méretét és olvashatóságát nem szabad több projekt egyidejű megjelenítése érdekében feláldozni.
- [ELFOGADOTT ARCULAT] A jelenlegi sötét navy/kék alap, lila kiemelés, türkiz/kék ikonok és zöld sikerjelzések maradnak; új, versengő színpaletta nem kerül be.
- Részletes műszaki terv: `docs/user-account-project-storage-plan.md`.
- Részletes reszponzív UI-specifikáció: `docs/project-manager-responsive-design.md`.


## Platformszintű Design System – egységes márka, eltérő munkafolyamatok

**Állapot: ELFOGADOTT ALAPELV / a részletes specifikáció rögzítve a `docs/platform-design-system.md` dokumentumban.**

- A platform minden kategóriája ugyanazt a felismerhető vizuális identitást használja. Nem készül kategóriánként külön alkalmazásdizájn.
- Kötelezően egységes a fejléc, logó, navigáció, tipográfia, ikonrendszer, gombok, kapcsolók, kártyák, ablakok, értesítések, térközök, szegélyek, lekerekítések és a mobilos navigáció alapelve.
- A kategóriák között csak szabályozott színtéma-eltérés engedélyezett. A hangsúlyszín változhat, de a globális háttér, felületi rétegek, kontraszt és márkaelemek nem.
- A munkafolyamatok képernyő-elrendezése eltérhet: Studio, feldolgozó, konverter, elemző/Viewer, gyártás-előkészítő és 2D szerkesztő sablonok használhatók. Ez nem jelent eltérő vizuális márkát.
- A Projektkezelő reszponzív terve csak a projektalapú munkafolyamatra érvényes; nem általános képernyősablon minden kategóriához.
- A mentési életciklus a munkafolyamathoz igazodik: projektalapú, ideiglenes munkamenet, kötegelt feldolgozás vagy gyártási feladat. A projektmentés nem kötelező minden eszköz számára.

A cél, hogy a felhasználó egy képernyőképről vagy megosztott képről is felismerje az STL Generators platformot, függetlenül attól, hogy éppen 3D-t szerkeszt, hálót javít, fájlt konvertál vagy lézeres munkát készít elő.


## Platform Design System – első négy szakasz (2026-12-11)

- [ELLENŐRZÖTT FORRÁSKÓD-AUDIT] A közös CSS, téma- és főoldali navigációs réteg áttekintve; a megállapítások a `docs/design-system-audit.md` fájlban szerepelnek.
- [MEGVALÓSÍTOTT] Központi tokenréteg: `css/design-tokens.css`. A korábbi CSS-változónevek kompatibilisek maradtak.
- [MEGVALÓSÍTOTT] Közös opt-in komponenskészlet: `css/ui-components.css`.
- [MEGVALÓSÍTOTT] Platform Shell stílusok: `css/platform-shell.css`.
- [MEGVALÓSÍTOTT] A főoldali navigáció hozzáférhető vezérlőmodulja: `js/platformShell.js`; Escape bezárás, fókusz-visszaállítás és drawer-fókuszcsapda.
- [MEGVALÓSÍTOTT] Az `index.html` betölti a közös token-, komponens- és shell-fájlokat; az `appShell.js` a közös shell-modult használja.
- [BÖNGÉSZŐBEN ELLENŐRIZENDŐ] A változtatások valós desktop és mobil böngészőben történő vizuális és interakciós regressziótesztje.

**Kifejezett kizárás:** a Generátorok kategória és annak párhuzamos átalakítása nem lett módosítva. Nem történt generátoroldali HTML-, CSS- vagy JavaScript-migráció.


## Platform Design System – 5–10. szakasz (2026-12-12)

**MEGVALÓSÍTOTT – kódszintű állapot:** A főoldali dashboard a közös Design System tokenjeire épülő kategóriacsempéket kapott. A kategóriaoldal közös márkafejlécet, mind a nyolc kategóriát elérő asztali navigációt, mobil kategóriamenüt, kategóriaszín-tokeneket, reszponzív csempéket és egyértelmű elérhető/tervezett státuszfeliratokat használ.

**MEGVALÓSÍTOTT – közös workflow alap:** A UI-komponensréteg workflow-fejléc, munkaterület-rács, főpanel, oldalsó panel, eszköztár és állapotjelző alapelemekkel bővült. A Háló import/javítás, Lézer vektorszerkesztő, Lézer képelőkészítő és általános eszköz-előnézeti oldalak betöltik a közös token- és shell-CSS-t.

**GENERÁTOROK KIZÁRÁSA:** A Litofán, Dombormű, Kulcstartó, parametrikus Studio és a generátorok belső munkafelületei nem lettek módosítva. Csak a kategória navigációs megjelenítése maradt a főoldalon és a kategóriaoldalon.

**ELLENŐRZÉS:** A `tests/platform-design-system.test.js` teszt elkészült és bekerült az `npm test` folyamatba. A GitHub Actions `Platform UI regression` workflow sikeresen lefutott (run: https://github.com/zsopro/stl_generators/actions/runs/48897198123). A böngészős vizuális és Android érintéses ellenőrzés még nem történt meg.


## Projektkezelő – látványterv szerinti implementáció (2026-12-12)

**MEGVALÓSÍTOTT:** Új, önálló `projects.html` projektkezelő oldal készült a felhasználó által pontosított referencia szerint. Desktopon az első kép elrendezése az irányadó (felső globális navigáció, bal oldali projektmenü, középső projektkártyák, jobb oldali részletező panel, alsó információs sáv). Mobilon a második kép elrendezése az irányadó (hamburgeres drawer, keresés/szűrés, egymás alatti projektkártyák, alsó öt elemű navigáció).

**MEGLÉVŐ ADATTÁR ÚJRAFELHASZNÁLÁSA:** A projektlista és a részletek a `js/projectRepository.js` IndexedDB adattárából érkeznek. Keresés, rendezés, 3D szűrés, kedvencek, előnézeti kép és helyi törlés elkészült. A kiválasztott projekt megnyitása minimális URL-azonosító átadással történik a meglévő Studio app shell felé.

**Fiókoldalak:** Profil, Beállítások, Tárhely és szinkron, Előfizetés és Fiók és biztonság navigációs felülete elkészült. A még nem létező backend funkciókat (hitelesítés, fizetés, felhőszinkron, kvóta, megosztás és verziótörténet) a UI nem állítja működőnek; a hiányuk látható.

**GENERÁTOROK HATÁRA:** A Litofán/Dombormű/Kulcstartó generátorlogika és belső Studio munkafelülete nem lett átalakítva. Az app shell csak a projektazonosító visszaadásához szükséges minimális hídmódosítást kapta.

**TESZTELÉS:** A projektkezelőhöz statikus regressziós teszt készült, a platform UI CI workflow futtatja. Böngészős vizuális/érintéses ellenőrzés még szükséges.


## Nyilvános bemutatóoldal – 2026-12-12

**MEGVALÓSÍTOTT:** A korábbi Studio belépőpont külön `studio.html` fájlba került, a `index.html` pedig nyilvános termékbemutató oldallá alakult. A bemutatóoldal minimális fejlécet, kézzel és időzítve lapozható hírtáblát, a közös `data/toolDirectory.json` forrásból felépülő nyolc kategóriát, kinyitható alkategória-listákat, előfizetési tájékoztatót és láblécet tartalmaz.

**MEGVALÓSÍTOTT:** A `auth.html` bejelentkezési és regisztrációs felület-előkészítést tartalmaz. A háttér-hitelesítés még nincs csatlakoztatva; az űrlap ezt egyértelműen közli, és nem küld adatot, nem hoz létre fiókot. A bejelentkezés utáni munkakörnyezet végleges védelme csak a valódi auth szolgáltatás integrációjával készülhet el.

**MEGVALÓSÍTOTT:** A `legal.html` létrehozza az ÁSZF, előfizetés, licenc, adatvédelem, támogatás és kapcsolat céloldalainak navigációs helyét. Ezek nem végleges jogi dokumentumok; a lap ezt jelzi.

**KÉPERNYŐKÉPEK:** A katalógusban jelenleg sematikus, egyértelműen „Felület-előnézet” címkéjű kártyák vannak, nem valós screenshotok. A tényleges képernyőképek rögzítése és beillesztése külön vizuális munkacsomag.

**GENERÁTOROK HATÁRA:** A korábbi Studio HTML és generátorlogika átkerült a `studio.html` belépőpont mögé; a Litofán/Dombormű belső DOM-ot és generátor működését nem terveztük át ebben a körben. A projektkezelőből a Studio külön fájlon keresztül nyitható.


## Tesztközpont – első vizuális verzió
- [MEGVALÓSÍTOTT] A `tests/regression.html` külön, mobilbarát Tesztközpont felületet kapott, a közös Design System tokenekkel.
- [MEGVALÓSÍTOTT] A böngészős 3D import/háló és lézeres dokumentum-/útvonaltesztek kézzel indíthatók, tételes siker/hiba sorokkal.
- [MEGVALÓSÍTOTT] A futás összesített siker/hiba számlálót és futási időt mutat.
- [MEGVALÓSÍTOTT] A felület lekéri és megjeleníti a `feature/multicolor-3mf` ág négy GitHub Actions workflow-jának legutóbbi státuszát. Ez csak olvasó nézet; szerveroldali futást nem indít a böngészőből.
- [ELLENŐRZÉSI KORLÁT] A Tesztközpont jelenlegi böngészős csomagja szintetikus teszteket futtat; nem helyettesíti a valódi mobil/desktop kézi ellenőrzést vagy a Bambu Studio/OrcaSlicer/PrusaSlicer validálást.
- [KÖVETKEZŐ BŐVÍTÉS] További modulonkénti tesztcsoportok, részletes tesztleírások, hibajelentés-export és később böngészős E2E tesztek.

## Tesztközpont – bővített tesztcsoportok és jelentések
- [MEGVALÓSÍTOTT] A böngészős tesztlista tesztcsoportokra szűrhető: 3D import/háló/javítás; 3D generálás/Studio Core; Lézer dokumentum/szerkesztés; Lézer útvonal/raszter; Lézer paraméterek.
- [MEGVALÓSÍTOTT] Minden teszt mellett megjelenik a rövid ellenőrzési cél és az érintett forrásmodul.
- [MEGVALÓSÍTOTT] A hibás tesztek részletes hibaüzenetet és stack trace-t jelenítenek meg.
- [MEGVALÓSÍTOTT] Egy teljes vagy szűrt tesztfutás eredménye JSON-jelentésként letölthető; a jelentés tartalmazza a futás idejét, összesített eredményeket, tesztcsoportokat, státuszokat és hibákat.
- [MEGVALÓSÍTOTT] A Tesztközpont integrációs tesztjei ellenőrzik a csoportszűrőt és a jelentés-export jelenlétét.
- [KORLÁT] A tesztcsoportok a már meglévő böngészős tesztkészletet rendszerezik; nem jelentenek még minden platformmodulra kiterjedő lefedettséget. A böngészős tesztcsomag nem indít GitHub Actions workflow-t, és nem helyettesíti a valós eszközös felhasználói tesztet.


## Átmeneti Studio-hozzáférés – elfogadott követelmény (2026-12-12)

- [TERVEZETT] A nyilvános oldalról a Studio-ba átmenetileg csak egyetlen, előre engedélyezett felhasználó léphessen be felhasználónév és jelszó megadásával.
- [TERVEZETT] A konkrét hitelesítő adatok nem kerülhetnek a GitHub-repóba vagy a böngészőben futó HTML/JavaScript kódba; azokat későbbi biztonságos megvalósításkor nem kliensoldali konfigurációban kell tárolni.
- [TERVEZETT] A belépési mezők támogassák a böngésző/jelszókezelő szabványos mentési ajánlatát.
- [TERVEZETT] A regisztráció egyelőre tiltott/inaktív marad. A későbbi regisztráció elfogadási feltétele a jelszóerősség ellenőrzése, az e-mail-cím validálása és az e-mailes visszaigazolás.
- [HALASZTVA] Cloudflare Worker vagy más új backend/adatbázis bevezetése; a felhasználó később adja meg a további architekturális szempontokat.
- [FONTOS STÁTUSZ] A jelenlegi `auth.html` továbbra is csak előkészített felület, nem hitelesít. A fenti döntés dokumentált követelmény, nem megvalósított hozzáférés-védelem.


## Átmeneti fejlesztői belépés – megvalósítva

- A nyilvános kezdőlap bejelentkezési útvonala az átmeneti, egyszemélyes fejlesztői belépőre vezet.
- Az azonosító mező kizárólag a korábban megadott pontos azonosítót fogadja el; a jelszó is pontos egyezést követel.
- A regisztrációs mód jelenleg nem használható.
- Sikeres belépés után a böngészőlap `sessionStorage` munkamenet-jelölést kap; a Studio, kategóriaoldalak és projektkezelő ezt ellenőrzi, és jelölés nélkül a belépőoldalra irányít.
- A jelszó és az azonosító SHA-256 lenyomata szerepel a kliensoldali kódban, a nyers értékek nem kerültek a repóba. Ez csak a véletlen közvetlen belépést akadályozó fejlesztői kényelmi kapu: a hash, a vezérlés és a munkamenet-jelölés a böngészőből megvizsgálható és megkerülhető.
- Ez nem hitelesítés, nem hozzáférés-védelem, és nem alkalmas bizalmas adatok védelmére. Később valódi szerveroldali hitelesítésre kell cserélni.
- A jelszómező `autocomplete="current-password"`, az azonosítómező `autocomplete="username"` értéket használ, hogy a böngésző jelszókezelője felajánlhassa a mentést.

---


## 16. Modellbontó és összeállító – kapcsolódó modul

A `model-splitting-studio/` önálló, a `PRJ-STLG` projekten belüli modul. A részletes termékcél, algoritmusok, kötéstípusok, kalibráció, színalapú bontás, tesztstratégia és függőségek a modul saját README-jében vannak. A modul a generikus asset, közös viewer, import workspace, mesh repair, quality assessment, manufacturing pipeline és export szolgáltatásokra épül. Nem másolja le ezeket.

A menüelhelyezés: **Háló és nyomtatás-előkészítés → Modellbontó és összeállító**. A navigációs almenük: Automatikus bontás, Színalapú bontás, Kombinált bontás, Manuális bontás, Alkatrészek kezelése, Illesztések és csapolások, Széthúzott nézet, Nyomtatási/összeszerelési ellenőrzés, Export.

A modul fejlesztési státusza: specifikációs/tervezési. A leírt forráskönyvtárak tervezettek, nem létező implementációk.
