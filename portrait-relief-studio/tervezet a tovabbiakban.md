# Portré Relief Studio – fejlesztési terv

**Dátum:** 2026-12-15  
**Ág:** `feature/multicolor-3mf`  
**Aktuális állapot:** M1–M3 implementálva; M4 első rétegkezelő UI-integráció elkészült; friss CI-ellenőrzés szükséges; böngészős elfogadás hátravan

## Fejlesztési szabály

Minden mérföldkő külön implementációs és tesztelési egység. A következő szakasz csak az előző automatizált ellenőrzései után indulhat. A felhasználói elfogadási tesztet nem helyettesítjük unit teszttel. AI-integráció a jelenlegi roadmapen nem része a fejlesztésnek.

## M0 – Projektleválasztás és navigáció (elkészült)

- [x] Külön `feature/multicolor-3mf` ág létrehozása a meglévő fejlesztési ágból.
- [x] Saját projektmappa.
- [x] Három alap projektjegyzet.
- [x] Új almenü a Generátorok kategóriában, saját leírással és oldallal.
- [x] Közös platformfejléc használata.
- [ ] Böngészős navigációs smoke teszt.

## M1 – Képbetöltés és tónusalapú mélységtérkép (első prototípus)

- [x] Helyi képbetöltés.
- [x] Forráskép és mélységtérkép külön előnézete.
- [x] Luminancia-alapú, determinisztikus JS feldolgozás.
- [x] Fényerő, kontraszt, mélység és invertálás.
- [x] PNG mélységtérkép export.
- [ ] Tesztképek: portré, ellenfényes portré, homogén háttér, színes fotó.
- [x] 1024×768 képfeldolgozási teljesítmény-smoke teszt.
- [x] Worker-alapú feldolgozás és főszálas fallback bekötése.
- [ ] Kép EXIF-orientáció és hibás fájl tesztek.

**Elfogadás:** a bemeneti kép változatlan; azonos bemeneti kép és paraméterek azonos mélységtérképet adnak; az összes pixelérték véges és 0–255 tartományban marad.

## M2 – Kép-előkészítés és maszkolás

- [x] Szabad kivágás, 90 fokos forgatás, vízszintes/függőleges tükrözés és képarány-előbeállítások.
- [x] Hisztogram és árnyék/középtónus/csúcsfény tónusgörbe.
- [x] Lokális kontraszt és zajcsökkentés.
- [x] Kézi téglalap ROI és ROI-n kívüli háttérnullázás.
- [x] Kézi háttérmaszk festése és törlése.
- [x] Előkészített raszter átadása a mélységmotornak.
- [x] Kézi mélységkorrekció.
- [x] 20 lépéses Undo/Redo.
- [x] IndexedDB projektmentés és visszatöltés típusos tömbökkel.
- [x] M2 motor- és DOM-kapcsolati regressziós tesztek.
- [x] Dedikált GitHub Actions szintaxis- és regressziós futás.
- [ ] Böngészős elfogadási teszt desktopon és mobilon.

**M2 implementációs állapot:** a felsorolt funkciók kódja bekerült, a dedikált automatizált tesztcsomag sikeresen lefutott. A szakasz a böngészős elfogadási teszt után zárható le.

## M3 – Mélységmotor fejlesztése

- [x] Több determinisztikus mélységleképezés: lineáris, gamma, sigmoid, négyzetgyök, logaritmikus és hisztogram-kiegyenlítés.
- [x] Nemlineáris mélységgörbe és állítható gamma.
- [x] Lokális, élmegőrző bilateral simítás.
- [x] Lokális részletkiemelés, AI és arcfelismerés nélkül.
- [x] Mélységtérkép mérési metrikái: tartomány, átlag, szórás, hisztogram-lefedettség, maszklefedettség és levágott értékek aránya.
- [x] Worker és főszálas fallback ugyanazt az M3 motort használja.
- [x] Determinisztikus tesztek minden leképezési módra és minőségi metrikára.
- [ ] Valós portréfotókon vizuális összehasonlítás és felhasználói elfogadás.

**M3 állapot:** az első implementáció és automatizált tesztkapu elkészült; a vizuális portréteszt és a paraméterek felhasználói finomhangolása még hátravan.

## M3.5 – Portré testreszabási mérőadapter

- [x] Portré-specifikus beállításváltozások és aktív testreszabási kategóriák mérése.
- [x] Háttérmaszk-, ROI- és kézi mélységkorrekció-lefedettség mérése.
- [x] A mélységtérkép statisztikáinak újrafelhasználása a portraitDepthEngine.js modulból.
- [x] A mérési adatok megjelenítése a szerkesztőben.
- [x] QAE-kompatibilis, pontozásmentes mérési adatcsomag és regressziós tesztek.
- [ ] Későbbi bekötés a közös QAE Metrics Engine / Assessment API elkészültekor.

**Megjegyzés:** ez kizárólag portré-domain adapter; nem hoz létre saját általános pontozó-, profil- vagy eredménykezelő motort.

## M4 – Réteges portrékompozíció

- [x] DOM-független réteg-adatmodell és verziózott stack-séma.
- [x] Háttér- és főportré-réteg alapértelmezett létrehozása; automatikus szegmentálás nélkül.
- [x] Rétegenkénti Z-offset, reliefmagasság, láthatóság és opacity.
- [x] Maszkfestés a meglévő közös paintMask() újrafelhasználásával.
- [x] Determinisztikus mélységi kompozíció, réteg-hozzárendelés és átfedési diagnosztika.
- [x] Rétegazonosító-, méret- és paramétervalidációs tesztek.
- [x] Rétegpanel UI, rétegek létrehozása/törlése/átrendezése.
- [x] Rétegenkénti kézi maszkfestés és külön kompozíciós előnézet integrációja.
- [x] Maszkperem-lágyítás és átfedő rétegek súlyozott átmenetkompozíciója.
- [x] Kompakt kompozíciós mód az előnézet és mesh-generálás ideiglenes memóriaigényének csökkentésére.
- [x] Kompozíciós lefedettségi/átfedési diagnosztika; a zárt mesh topológiai ellenőrzése az M5 motorban történik.
- [x] Rétegstack projektmentése és visszaállítása a meglévő IndexedDB projektállapotban; a típusos rétegmaszkok szerializációja regressziós teszttel ellenőrizve.

**M4 állapot:** a rétegmodell, alapmélység-megőrző és súlyozott kompozíció, maszkperem-lágyítás, UI, mentés és Undo/Redo integráció elkészült. A vizuális böngészős elfogadás hátravan.

## M5 – Dombormű-geometria

- [x] XY mm koordináták és explicit Z-magasságok.
- [x] Alaplap, felső relieffelület és oldalfalak zárt hálóvá kapcsolása.
- [x] Háttér-/ROI-kivágások és a kivágások körüli zárt oldalfalak.
- [x] Normálok, UV-k, véges koordináták, indexek, degenerált háromszögek, nyitott és nem-manifold élek, valamint kifelé mutató normálirány/signed volume ellenőrzése.
- [x] DOM-független mesh builder és nagy képeknél 384 mintás alapértelmezett felbontáskorlát.
- [x] Unit, geometriai invariáns és regressziós tesztek.

**M5 állapot:** az első zárt reliefmesh motor elkészült; a mesh külön topológiai validáción megy át. A böngészős vizuális ellenőrzés még hátravan.

## M6 – Parametrikus keretgenerátor

- [x] Téglalap, lekerekített, ovális és egyedi sokszögkontúr.
- [x] Külső méret, belső nyílás, peremszélesség, vastagság és saroklekerekítés.
- [x] Opcionális, különálló és kikapcsolható kiemelt díszítőprofil-mesh.
- [x] Keret és relief illesztési hézag/átfedés diagnosztika.
- [x] Zárt manifold keret- és profilgeometria tesztek.

**M6 állapot:** a keret és a díszítőprofil külön zárt mesh-ként generálható. A relief és keret Boolean-uniója nem része ennek a szakasznak; az illesztés jelenleg diagnosztizált, nem összeolvasztott.

## M7 – 3D nézet és szerkesztőintegráció

- [x] Meglévő Three.js viewport adapteres használata, lusta betöltéssel.
- [x] Meglévő OrbitControls: kamera orbit, zoom, pan és mobil egy-/kétujjas gesztusok újrafelhasználása.
- [x] Relief, keret és opcionális díszítőprofil külön mesh-ként megjelenítése a közös mm-alapú Generic Asset szerződésen keresztül.
- [x] Paraméterváltozás utáni validált és biztonságos újragenerálás.
- [x] Geometriai beállítások, rétegstack, Undo/Redo és projekt-visszaállítás integrációja.

**M7 állapot:** a szerkesztő 3D adaptere és interaktív viewport bekötése elkészült. A tényleges WebGL-böngészős és mobilos elfogadási teszt még hátravan.

## M8 – Minőségértékelés és export

- [x] Determinisztikus QAE geometriai adapter a relief, keret és díszítőprofil külön vizsgálatára.
- [x] Közös, verziózott QAE eredményboríték használata.
- [x] Blokkoló topológiai hibák és különálló mesh-komponensek megkülönböztetése.
- [x] Kalibrálatlan 1–10 pontszám elhagyása; score=null marad.
- [x] QAE eredmény megjelenítése a szerkesztő UI-ban (státusz, findings, lefedettség és korlátok).
- [x] QAE geometriai adapter a közös, verziózott Assessment Result sémával; a meglévő portré mesh-validátort használja, nem duplikálja.
- [x] Nem véges koordináták, indexek, degenerált háromszögek, nyitott és nem-manifold élek, valamint normálirány ellenőrzése a meglévő mesh-validátorral.
- [x] STL/3MF export a közös Generic Asset és Export Manager útvonalon.
- [x] STL bináris round-trip szerkezeti ellenőrzés: mértékegység, háromszögszám, fájlméret, véges normál- és csúcskoordináták, első háromszög koordináta-visszaolvasása.
- [x] 3MF ZIP/XML round-trip ellenőrzés: kötelező csomagelemek, központi könyvtár/CRC/kapcsolatok, XML-struktúra, mértékegység, csúcs- és háromszögindexek, anyagindexek, degenerált háromszögek és zárt élhasználat.
- [x] A 3MF exportot a szerkesztő a közös validateThreeMFBlob() validátorral ellenőrzi letöltés előtt; sikertelen ellenőrzés esetén nem indul letöltés.
- [x] Kritikus topológiai hiba és keretütközés esetén nincs export és nincs „nyomtatható/kész” státusz.
- [ ] Kalibrált 1–10 portréminőségi pontszám – szándékosan inaktív, amíg nincs verziózott referenciaadat és szakértői kalibráció.
- [ ] Böngészős/WebGL, mobilos és külső szeletelőprogramos elfogadási teszt (M9/kiadási kapu).

**M8 állapot:** az adapter, UI és exportkód, valamint a determinisztikus STL/3MF round-trip teszt elkészült. A kalibrált pontozás és a valós böngészős/szeletelő elfogadás nem része a lezárt automatizált implementációs kapunak; ezeket külön, valós környezetben kell elvégezni.

## 2026-12-19 – 1–7. mérföldkövek auditja és pontozás-előkészítés

- M1–M7 fő motorjai és tesztjei a jelenlegi ágon már megtalálhatók; ezeket nem implementáljuk újra.
- Nyitott M1–M7 elfogadási feladatok: valós tesztképek, EXIF-orientáció és hibás képfájlok, desktop/mobil böngészős teszt, valós portréfotókon vizuális összehasonlítás, tényleges WebGL és slicer-elfogadás.
- A DOM–HTML ID regressziós teszt regexeit javítottuk: a korábbi minták literális backslash-karaktert kerestek, így a teszt üres találati halmazzal is sikeres lehetett.
- Új `core/portraitQualityScoringProfile.js`: előkészített 1–10 skála, 6 súlyozott dimenzió, aktiválási kapu és kalibrációs követelmények. A pontozás kikapcsolt állapotú; nincs becsült vagy kitalált minőségi pontszám.
- A Portrait workflow-t a következő kódváltozás után újra kell futtatni; a korábbi sikeres futás a `7038009` commitot ellenőrizte.

## 2026-12-19 – M8 UI és regresszió

A geometriai QAE eredmény megjelenik a szerkesztőben. A pontozási profil 1–10 skálára elő van készítve, hat súlyozott dimenzióval, de aktiválása tiltott a kalibrációs feltételek teljesüléséig. A DOM–HTML ID tesztet szigorítottuk, és a hiányzó 17 geometriai/keret UI-elemet pótoltuk. A Portrait regression sikeres a `ee25adf` commiton (run `50486534197`); a 3D generator regression ugyanazon a tesztkód-commiton szintén sikeres (run `50486529115`).

## M9 – Optimalizálás és kiadás

- Nagy felbontású képek és hálók memóriaoptimalizálása.
- Worker/async pipeline, megszakítás és progress.
- Mobil és desktop UI regresszió.
- Böngészős elfogadási tesztek és valós slicer-próba.
- Dokumentáció és verziózott kiadási jegyzőkönyv.

## M10 – Opcionális AI adapter (külön jóváhagyás után)

- Csak stabil, verziózott adapter-kontraktus.
- AI által adott maszk/mélység/layer javaslat validálása.
- Felhasználói jóváhagyás az AI-eredmény alkalmazása előtt.
- AI nélkül minden alapművelet továbbra is működik.
- Nincs kötelező AI-fiók, API-kulcs vagy hálózati hívás.

## Kiadási kapuk

- A core motorok determinisztikusak és DOM-függetlenek.
- A geometria mm-alapú, zárt és validált.
- A mentett projekt verziózott és visszaállítható.
- Az export round-trip tesztelt.
- A mobil/desktop böngészős teszt lezárt.
- A nyomtathatóságot csak validáció és slicer-próba után állítjuk.


## 2026-12-19 – M8 részfeladat frissítése

A QAE geometriai adapter első determinisztikus változata bekerült. A relief, a keret és a díszítőprofil külön validációját a meglévő portré mesh-validátor végzi; az eredmény a közös QAE eredménysémába kerül. Ez még nem vizuális minősítés, nem gyárthatósági tanúsítvány, és nem ad kalibrálatlan 1–10 pontszámot. A QAE UI és az STL/3MF export adapter bekötése továbbra is nyitott.


## 2026-12-19 – M08 exportintegráció

- A jelenlegi HEAD auditja során észleltük, hogy a fő szerkesztőfájl QAE hivatkozásokat tartalmazott, de az importok hiányoztak; az importokat helyreállítottuk.
- A portré export a közös `Generic Asset` és `Export Manager` útvonalat használja, külön STL és 3MF exportgombbal. Nem készült párhuzamos saját exporter.
- Az STL bináris milliméteres hálóként exportál; a 3MF a reliefet és a keretet külön mesh-ként, a meglévő közös 3MF exporterrel csomagolja.
- Kritikus topológiai hiba vagy keretütközés esetén az export tiltott. A QAE `coverage.complete` értéke false, mert a vizuális és gyárthatósági vizsgálatok továbbra sem támogatottak.
- A keret UI opcióértékeit a geometriai motor ténylegesen támogatott `rect` / `rounded-rect` értékeihez igazítottuk; a nem implementált díszítőprofil-módokat eltávolítottuk.
- Új regressziós tesztek ellenőrzik az STL bináris fejlécet és háromszögszámot, valamint a 3MF ZIP csomag fejlécét, komponensszámát és milliméteres egységét.
- A CI-ellenőrzés az új kódcommiton még futtatandó; a dokumentáció nem állítja, hogy a round-trip validáció már teljes.


### 2026-12-19 – export regressziós hibajavítás

Az első M08 exportteszt-futtatás 44/46 tesztnél megállt. A két új exportteszt feltárta, hogy az M5 mesh builder csak a 8 bites `depth` puffer jelenlétét fogadta el, miközben az M4 kompozitor `depthMm` milliméteres pufferét adja át a 3D generáláskor. Ez nem pusztán teszt-fixture hiba volt: a tényleges UI generálási útvonalat is érinthette. A builder validációját úgy javítottuk, hogy a `depthMm` puffer önálló bemenetként is elfogadható legyen, miközben a meglévő 0–255 `depth` bemenet kompatibilis marad. A javított commit CI-ellenőrzése folyamatban van.

## 2026-12-20 – M8 implementációs és round-trip kapu

- A Portré Relief Studio az STL exportnál visszaolvassa és ellenőrzi a bináris fájl méretét, háromszögszámát és véges lebegőpontos normál-/csúcsértékeit; a teszt az első exportált csúcsot a forrásmesh koordinátájával is összeveti.
- A 3MF regresszió a ZIP csomag elemeit kibontja, majd a közös validateThreeMFBlob() validátorral ellenőrzi a csomag és a modell topológiáját. A validátor a szerkesztőben a tényleges letöltés előtt is lefut.
- A 3MF csomag jelenlegi Generic Asset exportja a hálókomponensek háromszögeit egy modellobjektumba fűzi; a háromszögek anyag-hozzárendelése megmarad. Külön 3MF build-item/objektumhierarchia még nincs.
- A 1–10 pontozási profil továbbra is kikapcsolt, nincs kalibrálatlan pontszám.
- A böngészős, mobilos, WebGL és külső slicer elfogadás külön kiadási kapu marad; automatizált unit teszt nem helyettesíti.

## 2026-12-20 – M10 Vector Profile Conversion bővítés

- A M10 konverter megőrzi a dokumentum-metaadatokat, az objektum nevét, rétegét, csoportját, láthatóságát és zároltságát; a forrásobjektum ID-je és a forrástípus is megmarad.
- A konvertált compoundPath megkapja a geometriai bounds mezőket (x, y, w, h, rotation, closed), így a VectorEngine dokumentumvalidációjával kompatibilis.
- A konverzió a publikus VectorEngine.convertToCompoundProfiles() tranzakciós API-ján keresztül is elérhető; az Undo/Redo egyetlen tranzakcióként kezeli.
- A zárolt vagy rejtett objektum/réteg konverziója tiltott; az eredeti dokumentum változatlan marad hiba esetén.
- Tesztek fedik a téglalap, lekerekített téglalap, ellipszis, sokszög, Bézier, meglévő compoundPath, lyuktopológia, forgatás, kijelölés, determinisztikusság, hibás geometriák, metadata-megőrzés és Engine Undo/Redo útvonalat.
### 2026-12-20 – M8 valós böngészős elfogadási teszt

- A Chromium/Playwright teszt valós PNG-fájlt tölt be a Portré Relief Studio felületére, lefuttatja a képfeldolgozást és a 3D relief/keret generálást.
- A böngészős teszt ellenőrzi a topológiai panelt, az export engedélyezését, majd a 3MF letöltési útvonalat. A 3MF validálás a letöltés előtt a tényleges böngészős DOMParserrel fut.
- A M14 browser workflow 50627746261 futásában az M08 Portré Relief Studio böngészős generálás + 3MF export teszt sikeres volt. Ugyanebben a teljes M11–M14 csomagban más, Manifold WASM runtime-hoz kötött tesztek hibáztak; ez nem az M08 teszt hibája.
- Az automatizált M8 kapu teljesült. A külső slicerben végzett, valós nyomtatási próba és a felhasználói mobilos elfogadás továbbra is kiadás előtti kézi ellenőrzés.

## 2026-12-21 – M9 stabilizálás és böngészős elfogadási kapu

- A képvezérlők input eseményei 70 ms-os összevonással indítják a feldolgozást, így a gyors csúszka-mozgatás nem indít minden köztes értékre külön Worker-feladatot.
- A 3D preview újragenerálása 220 ms-os debounce-ot kapott; a geometriai vezérlők módosítása 80 ms után frissít. A régi mesh azonnal érvénytelenedik, ezért a felhasználó nem tud korábbi kép-/geometriaállapotból exportálni.
- A párhuzamos 3D frissítések generációs tokennel védettek; egy későn befejeződő viewport-betöltés nem írhatja felül az újabb állapotot.
- A kritikus keretillesztési állapotok (invalid/interference) a minőségi blokkolás mellett az exportgombokat is letiltják.
- Új Node regresszió ellenőrzi a képsorok és a 3D Y-tengely irányának megfelelését, valamint a pozitív előjeles térfogatot.
- Új Playwright elfogadási csomag: mobil viewport vízszintes túlcsordulás, élő kép-előnézet frissülése, IndexedDB mentés/visszatöltés, 3D viewport, koordinátairány, STL és 3MF letöltés.
- A dedikált böngészős teszt külön konfigurációt és CI lépést kapott, így nem keveredik az M11–M14 más moduljainak tesztjeivel.

**Nyitott külső kapu:** Android fizikai készülékes érintéses ellenőrzés és külső szeletelőprogramban végzett próbaszeletelés. Ezeket a GitHub Actions Chromium-teszt nem tudja hitelesen helyettesíteni.


## 2026-12-21 – M9 Chromium elfogadás: sikeres

A dedikált Portré Relief Studio workflow a 92788ea kódállapoton sikeresen lefutott:
- JavaScript szintaktikai ellenőrzés: sikeres.
- Node regresszió: 47/47 teszt sikeres.
- Playwright/Chromium: 2/2 elfogadási teszt sikeres.
- Mobil 390×844 viewport: a dokumentum és a body vízszintes túlcsordulása megszűnt. A teszt által azonosított ok a body alapértelmezett 8 px margója volt; a javítás a .portrait-relief-app scope-on belül nullázza ezt, nem globális platformstílust ír felül.
- Élő előnézet: a fényerő állításakor a forráskép tényleges pixelértéke változik.
- IndexedDB mentés/visszatöltés: a beállítások visszaállnak.
- Koordinátairány: a képtérkép felső sora pozitív Y, alsó sora negatív Y; a mesh zárt és pozitív előjeles térfogatú.
- Chromium WebGL viewport: megjelenik.
- STL és 3MF: a böngészős letöltési útvonal sikeres.

A M14 teljes, közös böngészős workflow ugyanebben a CI-környezetben egy külön M07 SVG-import teszten hibázott; a Portré Relief Studio saját, dedikált 2/2 böngészős elfogadása ettől függetlenül sikeres. A M07 hibát nem módosítottuk, mert nem tartozik a Portré Relief Studio feladatköréhez.

M9 státusz: az automatizált kód-, mobil viewport-, Chromium-, mentési és exportkapu teljesült. A teljes kiadás még nem zárható le: fizikai Android-eszközön végzett érintéses ellenőrzés és külső szeletelőprogramban végzett próbaszeletelés szükséges.

Tudatosan nyitva maradó korlátok:
- A 3MF a reliefet és a keretet külön mesh-komponensként tartalmazza; Boolean-unió nem történt.
- Az 1–10 portréminőségi pontszám kalibráció hiányában továbbra is kikapcsolt.
- A geometriai QAE nem jelent teljes gyárthatósági tanúsítványt.


M10 – Portré referencia-minőségű automatikus finomhangolás

- Új core: `core/portraitReferenceOptimizer.js`; determinisztikus mintavételezés színes és szürkeárnyalatos RGBA képeken.
- Elemzi a tónustartományt, mediánt, lokális élkülönbséget, nagyfrekvenciás maradékot, színtelítettséget és clipping arányt.
- Egyetlen „Referencia-minőségű portré készítése” gomb ajánlott tónus-, gamma-, zajcsökkentési, mélységleképezési, élmegőrzési és tüskeelnyomási értékeket alkalmaz.
- Új, alapértelmezésben kikapcsolt `spikeSuppression` szűrő csillapítja az izolált, kiugró mélységpixeleket; a szélesebb kontúrokat a lokális tartományfeltétel védi.
- A beállítás egyetlen Undo/Redo műveletként kerül a projektállapotba; a szokásos Worker-feldolgozás és élő 2D/3D előnézet használja.
- A módszer nem AI és nem arcfelismerés. A luminanciaalapú 2D mélységbecslésből önmagában nem garantálható a szemek/arc anatómiai pontossága vagy a referencia pontos másolata.
- Következő M10 alfeladat: arcpontok/arcmaszk alapú részletvédelem (szem, szemöldök, orr, száj), kézi korrekciós lehetőséggel és színes/szürke tesztkészlettel.
- A Vector Engine meglévő M10 profilkonverziós mérföldköve változatlan; ez a Portré Relief Studio saját M10 munkacsomagja.
\n\n### M10.2 – Képi részletvédelem\n\n- Új `buildPortraitFeatureProtectionMap()` Sobel-gradiens alapú, kompakt Uint8 részletvédő térképet készít a betöltött színes vagy szürkeárnyalatos képből.\n- A térkép a nagy kontrasztú éleknél csökkenti a mélységsimítást és védi a karakteres kontúrokat a tüskeszűrőtől. Ez általános élvédelem, nem szem-/száj-felismerés vagy anatómiai arcpont-detektálás.\n- Új „Képi részletek védelme” vezérlő; az automatikus referencia-profil 82%-os védelmi szintet alkalmaz.\n- A részletvédő térkép a projektállapotban menthető, Undo/Redo-kompatibilis; képforgatás/kivágás után a rendszer újraszámolja a képkivágásra.\n- Worker feldolgozás a meglévő pipeline-on keresztül, külön új feldolgozó motor nélkül.\n

## 2026-12-29 regressziós javítások
- A portré-részletmérő előbb ellenőrzi a referencia és feldolgozott kép dimenzióinak egyezését, és csak ezután a képpuffer pontos RGBA hosszát. Így a méreteltérés RangeError, a hibás puffer TypeError.
- A kézi védőmaszk radírja teljes erősségnél a teljes ecsetlenyomatot törli; részleges erősségnél az érintett védelmi értéket egyenletesen csökkenti. Az undo/redo delta-visszaállítás byte-pontos marad.
- A két regressziós esethez új automatizált tesztek kerültek a portrait-detail-metrics és portrait-manual-protection tesztcsomagba.
- A CI-futások a javítások után még várakoznak; zöld eredményig a javítások automatizált elfogadása függőben van.
