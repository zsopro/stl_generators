# Portré Relief Studio – projektleírás

**Projekt:** Portré dombormű készítő (Portrait Relief Studio)  
**Repository:** `zsopro/stl_generators`  
**Fejlesztési ág:** `feature/multicolor-3mf`  
**Állapot:** M1–M7 első implementációja elkészült; automatizált regresszió és integrációs ellenőrzés fut; böngészős, mobilos és sliceres elfogadási teszt még hátravan  
**Dátum:** 2026-12-15

## 1. Cél és hatókör

Önálló generátor, amely portréfotóból nyomtatható, réteges domborművet készít. A feldolgozás elsődlegesen böngészőben, JavaScript segítségével történik. Az első kiadás nem használ AI-t, külső AI-szolgáltatást vagy kötelező hálózati feldolgozást.

A projekt különálló marad a meglévő Dombormű és Litofán generátoroktól. A közös platformszolgáltatásokat és bizonyítottan újrahasznosítható motorokat adaptereken keresztül használja.

## 2. Rögzített termékdöntések

- Új almenü a **Generátorok** kategóriában: **Portré dombormű készítő**.
- Önálló szerkesztőoldal és saját projektmappa.
- A közös platformfejléc, arculati elemek és navigáció újrafelhasználása.
- AI most nincs implementálva; később opcionális, leválasztható feldolgozási adapter csatlakozhat.
- A portré képfeldolgozása, mélységtérképe, rétegképzése, kerete és geometriai előállítása JS-alapú.
- Az export csak sikeres geometriai és hálóellenőrzés után jelölhető késznek.

## 3. Fő felhasználói munkafolyamat

1. Portréfotó betöltése.
2. Kép előkészítése: kivágás, forgatás, fényerő, kontraszt és tónus.
3. Mélységtérkép előállítása és kézi korrekciója.
4. Rétegek és részletek kezelése.
5. Dombormű méretezése, alapvastagság és reliefmagasság beállítása.
6. Parametrikus keret kiválasztása és méretezése.
7. 3D előnézet és minőségellenőrzés.
8. STL / 3MF export.

## 4. Újrahasznosítható meglévő komponensek

| Meglévő komponens | Tervezett felhasználás | Korlát |
|---|---|---|
| `js/imageAnalysis.js` | Luminancia, tónus- és régióelemzés | A portré mélységbecslése külön algoritmus |
| `js/imageAnalysisWorker.js`, `js/imageAnalysisWorkerClient.js` | Nagy képek háttérszálas feldolgozása | Worker üzenetszerződéshez adapter szükséges |
| `js/preview2D.js` | Kép-előkészítési és maszkolási minták | A portré saját munkafolyamatot kap |
| `js/threeViewport.js` | 3D nézet, kamera, OrbitControls, mobil gesztusok | A portré saját mesh-adaptert igényel |
| `js/studioCore.js`, `js/solidGeometryBuilder.js` | Közös geometriai és validációs szerződés vizsgálata | Nem szabad a meglévő litofán/dombor modelleket közvetlenül összekeverni |
| `js/stlExporter.js`, `js/threeMFExporter.js` | STL és 3MF export | Külön portré mesh-adapter és export-contract teszt szükséges |
| `js/exportDiagnostics.js`, `js/threeMFValidator.js` | Export előtti/utáni ellenőrzés | A portré saját hálóvalidációs tesztjei szükségesek |
| `js/undoManager.js` | Közös Undo/Redo megoldás mintája | A portré állapotához adapter kell |
| `js/core/ui/headerBootstrap.js` | Egységes Parametric Studio fejléc | A `parametric3d` konfigurációt használja |

## 5. Saját modulhatárok

- **Image Input:** fájlbetöltés, dekódolás, orientáció és forrásmetaadat.
- **Image Preparation:** kivágás, tónus, kontraszt és előkészített raszter.
- **Depth Engine:** determinisztikus JS mélységbecslés és mélységtérkép.
- **Layer Engine:** rétegek, maszkok, részletek és rétegközi átmenetek.
- **Relief Geometry:** zárt, manifold domborműháló előállítása.
- **Frame Engine:** parametrikus külső keret és illesztés.
- **Quality Adapter:** közös minőségértékelő motorhoz illesztés.
- **Export Adapter:** validált mesh átadása STL/3MF exportnak.
- **AI Adapter Interface:** későbbi opcionális bővítési pont, jelenleg üres szerződés; nincs AI-kód vagy hálózati hívás.

## 6. M1 stabilizálás és M2 képfeldolgozás állapota

A munkafelület külön oldalon elérhető a Generátorok menüből. A jelenlegi implementáció:
- képfájl betöltése;
- eredeti kép és szürkeárnyalatos mélységtérkép előnézete;
- JS luminancia-alapú mélységképzés;
- fényerő, kontraszt, mélység és invertálás állítása;
- mélységtérkép PNG-ként exportálása;
- 90 fokos forgatás és vízszintes/függőleges tükrözés;
- szabad kivágás és gyakori képarány-előbeállítások (1:1, 4:3, 3:2, 16:9, 2:3, 3:4);
- százalékos kivágás és aránykorlát;
- fényerő, kontraszt, gamma, helyi kontraszt, árnyék/középtónus/csúcsfény tónusgörbe és zajcsökkentés;
- hisztogram;
- kézi háttérmaszk festése és törlése;
- kézi téglalap ROI kijelölés, opcionális ROI-n kívüli háttérnullázás;
- kézi mélységfestés;
- 20 lépéses Undo/Redo;
- IndexedDB projektmentés, Blob forrásképpel és típushelyes maszkadatokkal;
- 30 MB fájlméret- és 2048 px feldolgozási oldal-limit.

**Nem kész még:** automatikus szemantikus arcfelismerés, QAE-integráció, Boolean mesh-unió, STL/3MF export és teljes export-round-trip. A kézi ROI nem arcfelismerés. Az M5–M7 első geometriai és viewport-integrációja elkészült; a böngészős, mobilos és sliceres elfogadási teszt még hátravan.

## 7. Minőségi alapelvek

- A forrásfotó változatlan marad; minden feldolgozás új kimeneti puffert készít.
- A feldolgozás determinisztikus és AI-mentes.
- A képfeldolgozás Web Workerben fut, Worker-hiány vagy indítási hiba esetén determinisztikus főszálas fallbackkel.
- A mélységtérkép becslés, nem valódi 3D arcrekonstrukció; a felhasználó számára ennek egyértelműnek kell lennie.
- A generált háló csak zárt, véges koordinátájú, konzisztens geometriával exportálható.
- A meglévő generátorok kódját csak indokolt, külön tesztelt közös adapteren keresztül módosítjuk.

## 8. M4 rétegkompozíció – jelenlegi integráció\n\nA rétegkompozitor a forrás mélységtérképet alaprétegként kezeli: a 0–255 raszterértékeket a megadott mm-tartományra képezi, majd a látható, maszkolt rétegek lokális Z-eltolását és reliefmagasságát adja hozzá. Az alapmélység puffere változatlan marad. A rétegpanel lehetővé teszi az üres rétegek létrehozását/törlését, sorrendcseréjét, láthatóságát, opacity-, Z-offset- és reliefmagasság-állítását, valamint a kiválasztott réteg maszkjának kézi festését a forrásképen. A kompozit mélység külön előnézetben látható. A `state.layerStack` a meglévő IndexedDB projektállapot része, ezért a típusos maszkok a meglévő szerializálóval menthetők. Automatikus szegmentálás és 3D mesh-integráció továbbra sincs.\n\n## 9. Későbbi AI-bővítés

Az AI csak egy opcionális szolgáltatóadapter lehet, amely strukturált mélység-, maszk- vagy rétegjavaslatot ad vissza. A core nem függhet tőle. AI-hiba, hiányzó kapcsolat vagy kikapcsolt AI esetén a JS pipeline teljesen használható marad.


## M3 – Fejlett mélységmotor (első implementáció)

Az M3 a meglévő portraitImageEngine.js alapműveleteit újrafelhasználva külön core/portraitDepthEngine.js modult kapott. Támogatott leképezések: lineáris, gamma, sigmoid, négyzetgyök, logaritmikus és hisztogram-kiegyenlítés. A motor állítható élmegőrző bilateral simítást és lokális részletkiemelést végez. Az analyzeDepthMapQuality() mérési adatokat ad (tartomány, átlag, szórás, hisztogram-lefedettség, maszklefedettség, levágott értékek aránya), de nem számít saját minőségi pontszámot; a későbbi közös QAE felelőssége marad a pontozás.

A Worker és a főszálas fallback ugyanazt a fejlett motort hívja. A megvalósítás determinisztikus JavaScript, nem tartalmaz AI-t vagy automatikus arcfelismerést. Egyetlen 2D fotóból továbbra sem állítható helyre bizonyosan a rejtett térbeli geometria.


## M3.5 – Portré testreszabási mérőadapter

A core/portraitCustomizationMetrics.js modul kizárólag a portré-specifikus testreszabási adatokat méri: megváltoztatott beállítások, aktív szerkesztési kategóriák, háttérmaszk- és kézi mélységkorrekció-lefedettség, ROI és transzformáció használata. A mélységtérkép statisztikáit a portraitDepthEngine.js analyzeDepthMapQuality() függvényéből veszi át. Nem számít általános minőségi pontszámot, nem duplikál QAE-profilkezelést vagy eredmény-összeállítást. A felületen mérési összefoglalót mutat, a későbbi közös QAE adapterezéshez verziózott adatcsomagot ad.


## M4 – Réteges kompozíció alapmotor

A core/portraitLayerComposer.js első M4 változata DOM-független rétegstack-sémát, háttér- és főportré-réteg alapot, rétegenkénti láthatóságot, opacity-t, Z-offsetet és reliefmagasságot biztosít. A rétegmaszk festése a meglévő portraitImageEngine.paintMask() függvényt használja. A kompozitor a legnagyobb Z-értékű látható réteget rendeli a pixelhez, és lefedettségi/átfedési diagnosztikát ad. Automatikus személy-, arc-, haj- vagy ruhafelismerés nincs benne. A rétegpanel első UI-integrációja elkészült: létrehozás/törlés, sorrendcsere, láthatóság, opacity, Z-offset, reliefmagasság, kézi maszkfestés és külön kompozíciós előnézet. A rétegstack a meglévő projektállapot részeként IndexedDB-be mentődik. A böngészős vizuális elfogadás és a 3D geometriai integráció még hátravan.


## 10. M5 – Zárt relief mesh

A `core/portraitReliefMeshBuilder.js` DOM-független, mm-alapú felső felületet, alapfelületet és oldalfalakat épít a kompozit mélységtérképből. A háttér- és ROI-maszk kivágásként is átadható; a kivágások peremén az oldalfalak lezárják a hálót. A builder normálokat, UV-koordinátákat, bounds adatokat és topológiai diagnosztikát készít. Ellenőrzi a véges koordinátákat, indexeket, degenerált háromszögeket, nyitott és nem-manifold éleket. Nagy képeknél 384 mintás alapértelmezett hálófelbontás-korlátot használ a memóriaigény kontrollálására.

## 11. M6 – Parametrikus keret

A `core/portraitFrameGeometry.js` téglalap, lekerekített téglalap, ovális és egyedi XY sokszögkontúrból zárt keretmesh-t készít. A keret külső mérete, peremszélessége, vastagsága, saroklekerekítése állítható. Az opcionális kiemelt díszítőprofil külön zárt mesh-ként jön létre. Az illesztésvizsgálat a relief és a keret belső nyílása közötti hézagot/átfedést jelzi. A keret és a relief külön mesh marad; Boolean összeolvasztás nem része az M6-nak.

## 12. M7 – 3D viewport adapter

A `adapters/portraitViewportAdapter.js` a közös `ThreeViewport` és a verziózott, mm-alapú `Generic Asset` szerződés felé alakítja a reliefet, keretet és opcionális profilt. A Three.js viewport csak a 3D előnézet használatakor töltődik be, így betöltési hiba nem állítja le a 2D szerkesztőt. A meglévő OrbitControls biztosítja az orbit/zoom/pan és mobil gesztusvezérlést. A geometriai paraméterek a projektállapotban mentődnek, és az Undo/Redo visszaállításakor újragenerálódnak.

**Fontos korlát:** a M5/M6 hálók külön-külön zárt mesh-ek, de a keret és a relief között még nincs Boolean unió. Az M8 export és teljes export-round-trip külön mérföldkő.


## 2026-12-19 – M8 QAE adapter első implementációja

A `adapters/portraitQualityAssessmentAdapter.js` a meglévő `validatePortraitMesh()` és a közös QAE `createAssessmentResult()` felhasználásával értékeli a reliefet, keretet és opcionális díszítőprofilt. A hibás topológia blokkoló státuszt ad. A különálló, zárt alkatrészek nem minősülnek automatikusan hibásnak, de tájékoztató finding készül róluk. A QAE nem ad 1–10 pontszámot, mert a vizuális minőség és a tényleges nyomtathatóság még nincs kalibrálva. Az eredmény UI-integrációja és az STL/3MF export round-trip még hátravan.


## 2026-12-19 – M8 QAE UI és pontozás-előkészítés

A geometriai értékelő adapter most már a szerkesztő UI-jába is be van kötve. A felület megjeleníti az értékelés státuszát, a megállapításokat, az elvégzett és nem támogatott vizsgálatokat. A minőségi 1–10 pontozáshoz külön verziózott profil készült hat súlyozott dimenzióval: geometriai integritás (25%), portrérészlet (20%), mélységminőség (15%), rétegkompozíció (10%), keretilleszkedés (10%) és nyomtathatóság (20%). A pontozás jelenleg kikapcsolt; kalibrációs referenciaadatok és a közös QAE kalibrált scoring képessége nélkül nem adunk pontszámot. A regressziós DOM-teszt javítása feltárta és a HTML-ben pótolta a hiányzó 3D geometriai és keretvezérlőket. A Portrait regresszió sikeres a `ee25adf` commiton.


## 2026-12-19 – M08 közös exportintegráció

Az STL és 3MF export a közös Generic Asset Export Manageren keresztül működik. A relief és a keret külön mesh-ként kerül átadásra, így a 3MF több mesh komponensét a meglévő exporter csomagolja. Kritikus QAE topológiai hiba vagy keretütközés esetén az exportgombok tiltottak. Az új regressziós tesztek ellenőrzik az STL bináris méretét és háromszögszámát, valamint a 3MF ZIP-csomag szerkezetének kezdő aláírását és exportmetaadatait. A teljes független visszaolvasás és szeletelőpróba továbbra is nyitott.


## 2026-12-21 – M9 végrehajtási állapot

Az M9 stabilizálási körben a gyors képbeállítás-változtatások 70 ms-os összevonást kaptak; az előző Worker-feladat megszakad, és a régi eredmény tokenellenőrzéssel nem írhatja felül az újabb állapotot. A 3D előnézet frissítése külön késleltetett feladat, a párhuzamos frissítéseket generációs token védi. A kép vagy geometria módosításakor a korábbi exportálható mesh érvénytelenné válik, és az exportgombok letiltódnak az újragenerálásig. A keretütközés és invalid illesztés is tiltja az exportot.

A M9 dedikált Playwright csomagja mobilos túlcsordulást, élő előnézetet, IndexedDB mentés/visszatöltést, a pozitív Y irányú képkoordinátát, 3D viewportot és STL/3MF letöltést ellenőriz. A CI-futtatás eredményét a végrehajtás után kell rögzíteni. A fizikai Android-eszköz és a külső szeletelőprogram továbbra is kézi elfogadási kapu.
