# Modellbontó és összeállító – fejlesztési szakaszok

Kapcsolódó specifikáció: `model-splitting-studio/README.md`  
Modulazonosító: `MOD-STLG-MODEL-SPLITTING`  
Branch: `feature/multicolor-3mf`  
Állapot: F0 feltárás folyamatban; az elsődleges forrásaudit és a termékdöntés rögzítve. A futtatható tesztkörnyezet és a videóforrások teljes ellenőrzése még hátravan.

## F0 – Feltárás és szerződések

**Állapot: részben teljesített – statikus forrásaudit elvégezve; F0 még nincs lezárva.**

### Ellenőrzött meglévő alapok
- `js/genericAssetCore.js`: verziózott Generic Asset v1, mm egység, több mesh, indexelt háromszögek, material lista, triangle material indexek, vertex color, UV, normál, transzform és bounds validáció.
- `js/studioAssetAdapters.js`: generátor-, import- és Three.js Object3D-adapterek. A jelenlegi import adapter a Generic Asset felé nem továbbítja a vertex color, UV és normál mezőket; a Three.js adapter csak az első anyagot kezeli, a vertex color/UV/texture megőrzés nem igazolt. Ez F1 előtti kötelező adapterjavítás.
- `js/meshImport.js` és `js/meshImportAdapters.js`: STL/3MF/OBJ/PLY/GLTF/GLB elérhetőként jelölt; AMF, STEP és IGES tervezett. A tényleges támogatás formátumonkénti round-trip tesztet igényel.
- `js/threeViewport.js`: létezik Three.js-alapú viewer, és van `updateGenericAsset()` útvonal; a bontó UI ezt adapterrel használja, nem készít második renderert. A viewer általános interakciós/pick/brush API-ja külön auditálandó.
- `js/intelligentMeshRepair/` és `quality_assessment_engine/adapters/meshGeometryAdapter.js`: a QAE meglévő IMR `analyzeMeshPatterns()` elemzőt használ. A baseline topológiai diagnosztika többek között határéleket, non-manifold éleket, winding konfliktust, degenerált/duplikált lapokat és komponenseket jelez. Önmetszés, vékonyfal, falvastagság, túlnyúlás és nyomtató-kompatibilitás jelenleg explicit nem támogatott baseline területek.
- `js/manufacturing/manufacturingWorkflow.js`: létezik preflight/estimate/export workflow, QAE gyártási értékelési adapterrel; a bontó modul ezt hívja, nem épít új gyártási pipeline-t.
- `js/stlGenericExporter.js`, `js/threeMFGenericExporter.js`, `js/threeMFValidator.js`: meglévő generikus export- és 3MF-validációs belépési pontok. A bontási alkatrész/assembly round-trip és anyagmegőrzés még nem bizonyított.
- `model_assembly_inspector_selector/core/assemblyDataContract.js`: létezik verziózott Assembly Contract v2. A dokumentált koordinátaegysége forrás-egység, míg Generic Asset mm-t követel; ezért adapter és explicit egységkonverziós szerződés szükséges. Nem vezetünk be párhuzamos Assembly modellt.
- `js/undoManager.js`, `js/editorHistory.js`, `js/projectRepository.js`: meglévő history és projektmentési alapok; a bontási műveletek tranzakciós illesztése még szerződéses feladat.
- `data/toolDirectory.json`: a tényleges navigációs katalógus; a modellbontó egyetlen menüpontként szerepel a Modellek és előkészítés kategóriában, a geometriai és színalapú munkamód a munkafelületen választható. A `catalog.json` ettől külön, a generátor/alakzat oldali katalógus, nem a teljes eszközmenü.
- `locales/hu.json`, `locales/en.json`: HU/EN lokalizációs állományok megvannak; az új kulcsok az F10-ben kerülnek be.

### F0-ben rögzített termék- és architektúradöntések
- Egyetlen menüpont és egyetlen munkafelület, benne két választható felhasználói munkamóddal: geometriai modellbontás és színalapú modellbontás (AMS / No AMS).
- Közös Model Splitting Core és közös szerkesztőeszközök; nincs külön, előzetes bontástípus-beállítás.
- Kombinált bontás mindkét munkamódból elérhető.
- AI opcionális szemantikai segéd; a geometriai/színrégió-elemzés, vágás, illesztés és validáció determinisztikus alapfolyamat.

### Nyitott F0-feladatok / blokkolók
- A korábban hivatkozott referenciavideók tartalma nem része ennek a forrásauditnak; a követelményjegyzéket a videók ténylegesen hozzáférhető fájljaiból kell véglegesíteni.
- Futtatható helyi/CI környezetben a meglévő tesztek és releváns tesztparancsok végrehajtása, eredményük rögzítése.
- `data/toolDirectory.json` pontos kategória- és item-ID-k, HU/EN címek és státuszok végleges ellenőrzése; jelenleg a katalógus a tényleges forrás, a régi `catalog.json` nem alkalmas a főmenü meghatározására.
- Import/export adapterek szín-, UV-, normál-, textúra- és transform-megőrzésének célzott vizsgálata és tesztelése.
- Assembly Contract v2 és Generic Asset mm egység közötti konverziós és hierarchia-adapter szerződés.
- Jogtiszta fixture-készlet és reprodukálható referencia-eredmények létrehozása.

### F0 elfogadási kapu
F0 csak akkor zárható le, ha a fenti nyitott feladatokhoz bizonyíték (futtatott teszt, kódhivatkozás, fixture vagy elfogadott ADR) tartozik, és a fájlszintű függőségi térkép, kockázati jegyzék és adat-/műveleti szerződés egymással konzisztens.

## F1 – Mesh és szín import, diagnosztika
- STL/3MF/OBJ/GLB import adapterek; anyag-, vertex color-, textúra- és objektumadat megőrzése.
- Topológiai komponensek, héjak, nyitott/non-manifold élek, degenerált háromszögek.
- Mesh normalizálás és egységkezelés.
- Elfogadás: import/export round-trip fixture-eken, hibák érthető jelentése.

## F2 – Geometriai szerkezetelemzés
- Görbület, normálváltozás, élélesség, lokális vastagság, geometriai szűkület.
- Régió- és elágazási gráf, szimmetria/ismétlődés leírók.
- Bizonytalansági értékek és magyarázható jellemzők.
- Elfogadás: ismert geometriai fixture-eken mérhető és reprodukálható eredmények.

## F3 – Régiókijelölés és manuális eszközök
- Kör ecset, felületi pick, régiónövesztés, stop-határok.
- Sík-, vonal-, görbe- és felületkövető vágás.
- Szín-/anyaghatár kijelölés.
- Undo/Redo és nem destruktív preview.
- Elfogadás: kijelölés és tényleges vágás szétválasztott állapotgéppel, reprodukálható műveletek.

## F4 – Automatikus geometriai bontás
- Több algoritmus által generált bontási jelöltek.
- Jelöltpontozás: alkatrészszám, szilárdság, látható varrat, nyomtathatóság, szerelhetőség.
- Számozott/színezett alkatrész-javaslat, manuális korrekció, összevonás és további bontás.
- Elfogadás: nem emberi fixture-eken is működő, visszautasítható javaslatok.

## F5 – Színalapú és kombinált bontás
- Material ID, vertex color, textúra és 3MF szín-/komponensadat régiózása.
- Színrégiók közötti zárt vágási felületek generálása, ha a forrás nem külön objektum.
- Geometriai és színjelöltek együttes optimalizálása.
- Elfogadás: színmegőrzés és geometriai zártság igazolása szeletelőben.

## F6 – Illesztőmotor
- Hengeres/kulcsolt csap, kúp, nyelv-horony, fecskefarkú, pattintós és többpontos vezetők.
- Kötéstípus-javaslat a geometriából és szerelési követelményekből.
- Külön csap- és furatkompenzáció, szerelési irány, ragasztási opció.
- Elfogadás: minden kötéstípushoz parametrikus tesztfixture és terhelési/illesztési ellenőrzési terv.

## F7 – Anyag-, gép- és illesztéskalibráció
- Nyomtató- és filamentprofil, XY/Z méreteltérés, furat- és külső méretkorrekció.
- Kalibrációs próbatest több hézaggal és csap/furat párral.
- Mért értékek mentése és visszahívása.
- Elfogadás: valós nyomtatási mérések dokumentálása; nincs univerzális, bizonyítatlan hézagérték.

## F8 – Assembly és Exploded View
- Alkatrészgráf, stabil ID-k, BOM, szerelési sorrend.
- 0–100% széthúzási csúszka, alkatrészenkénti vektor és távolság.
- Ütközésvizsgálat, illesztési metszet és összeállítási ellenőrzés.
- Elfogadás: exploded transzformáció nem módosítja a gyártási geometriát; BOM/assembly round-trip.

## F9 – Gyárthatósági optimalizálás és minőség
- Munkatér, orientáció, falvastagság, vékony rész, alátámasztási kockázat.
- Alkatrészszám, filamentcsere, ragasztás, összeszerelési hozzáférés többcélú optimalizálása.
- Alkatrészenkénti és összeállítási diagnosztika.
- Elfogadás: ismert hibák és kockázatok helyes osztályozása.

## F10 – UI, katalógus és platformintegráció
- Egyetlen „Modellbontó és összeállító” menüpont a „Modellek és előkészítés” kategóriában; a geometriai és színalapú mód csak a munkafelületen választható.
- Saját eszközoldal, mobil-első vezérlés, alkatrészlista, színkódok és viewer.
- Közös asset, viewport, project store, history, diagnostics és export használata.
- HU/EN fordítások és hozzáférhetőségi ellenőrzés.
- Elfogadás: nincs duplikált Core/viewer/export szolgáltatás, katalógus és menü teszt zöld.

## F11 – Export és külső gyártási elfogadás
- Külön STL-k, színhelyes 3MF assembly, alkatrészlista és szerelési útmutató.
- Bambu Studio és legalább egy további slicer teszt.
- Valós nyomtatás különböző anyagokkal, illesztési próba és összeszerelés.
- Desktop, Android és mobil böngésző tesztek.
- Elfogadás: minden kritikus teszt dokumentált, ismert korlátok nyilvánosak.

## F12 – Stabilizálás és kiadás
- Teljes unit/contract/integration/E2E és teljesítményteszt.
- Nagy mesh, megszakítás, memória, undo/redo és hosszú munkamenet.
- Régi projektkompatibilitás és visszaállítás.
- Biztonságos licencelt tesztadatok és dokumentáció.
- Elfogadás: minden kötelező kapu teljesült; specifikáció vagy prototípus nem elegendő.

## Függőségi szabály
F0 után F1–F3 részben párhuzamosítható. F4 az F2/F3-ra épül; F5 az F1/F3-ra; F6 az F1/F4/F5 eredményeire; F7 az F6-ra; F8 az F4/F6-ra; F9 az F1/F6/F7/F8-ra; F10 az adat- és műveleti szerződések stabilizálása után; F11 az összes gyártási funkció után; F12 a teljes tesztmátrix lezárásakor.

## Kiadási kapuk
- Determinisztikus, AI-független geometriai alappipeline.
- Színadatok helyes megőrzése.
- Külön csap/furat kompenzáció és valós kalibráció.
- Minden vágás/manuális korrekció Undo/Redo-képes.
- Hibás alkatrész nem exportálható csendben; diagnosztika kötelező.
- Slicer és valós nyomtatási eredmény dokumentált.


### F0 – meglévő CI-alapállapot (2026-12-26)

A forráság HEAD-jén (commit `d39de5ca174296ce666fbc4d5b7f6f407ce3d150`) a GitHub Actions ellenőrzéskor az alábbi, a modellbontó implementációtól független regressziós munkafolyamatok sikeresek voltak:

- Platform UI regression – sikeres.
- 3D generator regression tests – sikeres.
- M06 image analysis regression – sikeres.
- M09 Manufacturing Pipeline – sikeres.

A M07 Vector Engine, M14 browser/manufacturing acceptance és Laser vector editor munkafolyamatok az ellenőrzés pillanatában még futottak. Ezek eredménye nem tekinthető sikeresnek vagy sikertelennek, amíg le nem zárulnak.

Ezek a zöld CI-futások a meglévő platform regressziós alapállapotát igazolják, nem a modellbontó funkcióit. A modellbontóhoz tartozó célzott unit/contract/integration tesztek még nem léteznek, ezért F0 ettől még nem zárható le.


## F0 adapterjavítási napló



### F0 – adapterjavítások és CI-validáció (2026-12-26)

**Kódban elvégzett javítások:**

1. `js/studioAssetAdapters.js:createAssetFromImportedMesh()` már átadja a normál-, UV- és vertex-color puffereket a Generic Asset v1-nek. Megőrzi a háromszög-anyagindexeket, az import figyelmeztetéseit, textúra-referenciáit, az assembly-part metaadatokat és a forrás koordinátarendszer leíróit.
2. A 0..1 közötti normalizált színcsatornákat a Generic Asset által megkövetelt 0..255 byte-tartományra alakítja; a már 0..255 tartományú csatornákat változatlanul hagyja.
3. Az ismert forrásegységeket mm-re konvertálja (m, cm, inch, ft és mm). Ismeretlen egységnél a numerikus értéket mm-ként kezeli, de explicit figyelmeztetést és `unitAssumed` metaadatot ad. Gyártási folyamatban ezt a figyelmeztetést a felhasználó felé kötelező megjeleníteni; későbbi UI-feladat az egység megerősítése/importkorrekció.
4. `createAssetFromThreeObject()` már megőrzi a Three.js normál-, UV- és csúcsszín-attribútumait, a többanyagú geometry group hozzárendeléseket és a group metaadatokat. A normálokat a világtranszformáció inverz-transzponált 3×3 mátrixával transzformálja; szinguláris mátrixnál hibával leáll.
5. A `data/toolDirectory.json` katalógusban a két külön munkamód átkerült az AI 3D kategóriából a Háló kategóriába. A meglévő item ID-k változatlanok maradtak a hivatkozások kompatibilitása érdekében; a címek a tényleges feladatot nevezik meg, az AI csak opcionális segédként szerepel.

**Új tesztlefedettség:**
- Generic Asset import: normál/UV/szín/anyag/textúra-metaadat megőrzése.
- Byte-színcsatornák változatlan megőrzése.
- Three.js attribútum- és többanyagú group megőrzés.
- m → mm egységkonverzió és assembly metaadat megőrzése.
- Ismeretlen egységhez figyelmeztetés.

A célzott tesztmátrix és a teljes 3D regressziós futás a GitHub Actions alatt fut. Amíg minden releváns job nem sikeres, F0 nem zárható le.

**Nyitott F0-feladatok:** a valós, többobjektumos fixture-fájlok round-trip tesztje; az importált assembly hierarchiájának első osztályú Generic Asset/Assembly adaptere (jelenleg a forrás metaadat megőrződik, de nem válik automatikusan szerkeszthető közös assembly dokumentummá); viewer picking/brush API audit; a forrásvideók tényleges követelményfeldolgozása; CI hibák elhárítása.



### F0 – adapterfüggőségek szétválasztása

A CI-ben igazolt tesztelhetőségi hiba miatt a generikus mesh adapterek külön `js/genericAssetAdapters.js` modulba kerültek. Ez a fájl kizárólag a Generic Asset Core-tól függ, nem tölti be a Generator Studio Core-t vagy annak Three.js buildláncát. A `js/studioAssetAdapters.js` megtartja a generátor-specifikus `createAssetFromStudioModel()` funkciót, és kompatibilitási re-exportot ad a generikus adapterekhez. Az import/javító munkaterület közvetlenül a független adaptert használja. Ez csökkenti a modulcsatolást és lehetővé teszi a mesh import/adapter tesztek futtatását a generátor Three.js függősége nélkül.

## F0–F12 végrehajtási állapot – 2026-12-26

- **F0:** statikus forrásaudit és adat-/adapterhatárok rögzítve; Generic Asset importadapter függetlenítése és regressziós CI hozzáadva. Teljes külső fixture round-trip és CI zöld eredmény még ellenőrzendő.
- **F1:** a közös mesh-validáció, attribútumkezelés és mm Generic Asset csatlakozási alap rendelkezésre áll; a teljes formátumonkénti import/round-trip mátrix még nincs lezárva.
- **F2:** topológiai gráf, komponensek, határ/non-manifold élek, felület és bounds implementálva.
- **F3:** geometriai élkoordináták alapján is összekapcsolt face szomszédság, seed-alapú geodetikus region growing, állítható sugár, anyag- és vertex-color határ, add/subtract/replace/intersect, Undo/Redo controller, ThreeViewport raycasting és nem destruktív face overlay implementálva. A képernyőn húzott folyamatos ecsetfestés és nagy hálós worker-feldolgozás még hiányzik.
- **F4:** normálküszöb-alapú geometriai régiójavaslat, vágásisík-jelöltek és tényleges háromszög-félterű klippelés implementálva. A vágófelület lezárása/cap triangulation és watertight bizonyítás még hiányzik.
- **F5:** material ID és vertex color régiók, geometriai élkulcsos szomszédság, színérzékeny region growing és geometry/color/combined munkamód logika implementálva. Textúra atlasz UV mintavételezés és tényleges színréteg-kiértékelés még hiányzik.
- **F6:** round/keyed/dovetail/tongue-groove/snap/sliding kötéstípus paraméterezési szerződése, radiális hézag és külön csap-/furatkompenzációs méretpár számítása implementálva; kötésgeometria generálása és mesh-be illesztése még hiányzik.
- **F7:** lineáris méretkalibrációs illesztés és korrekciós modell implementálva; nyomtató/anyagprofil tárolása és tesztkupon-workflow integráció még hiányzik.
- **F8:** 0–100%-os Exploded View transzformáció és munkafelületi geometriai széthúzás implementálva; az assembly manifest validálása is elérhető. Kötések tényleges geometriai beültetése, összeszerelési sorrend és ütközésvizsgálat még hiányzik.
- **F9:** topológiai előellenőrzés implementálva; lokális falvastagság, támasz, orientáció, anyagfelhasználás és valós gyárthatósági pontozás még hiányzik.
- **F10:** két külön Háló-kategóriás menübejegyzés aktív, közös munkafelületre vezetnek külön geometry/color móddal; import, viewer picking, overlay, régiólista, brush, vágás, kalibráció és minőségpanel bekötve. Folyamatos ecsetgesztus és mobil interakciós elfogadási teszt még hiányzik.
- **F11:** Generic Asset részmesh kinyerés és különálló STL/3MF alkatrészletöltés bekötve, nyitott/non-manifold alkatrészek exportja blokkolva. A síkvágás mindkét fele lezárt és topológiailag validált; integrált round_pin csap/vakfurat STL/3MF exportálható. A szín-/textúrarégiók általános térfogati lezárása és a teljes külső szeletelő round-trip még hiányzik.
- **F12:** dedikált core CI 29/29 teszttel zöld, a modellbontó browser acceptance 2/2 teszttel zöld. A 3D generátor regresszió a mértékegység-assumption metaadat javítása után zöld. Nagy mesh/performance, mobil és külső nyomtatási elfogadási tesztek még hiányoznak.

A fenti jelölés szándékosan különbözteti meg a működő algoritmusokat a még csak tervezett integrációktól. Egyik fázis sem jelölhető teljesnek pusztán dokumentáció vagy stub alapján.


## Legfrissebb tesztkapu – 2026-12-26

- Dedikált algoritmusmag-CI: **26/26 teszt sikeres, 0 hiba**. A lefedés tartalmazza a topológiát, szín- és geometriai régiókat, vertex-color seam-et, ecset/régiónövesztést, kijelölési műveleteket, részmesh-kinyerést, vágásisík-klippelést, kötés- és külön csap/furatkorrekciót, kalibrációt, exploded view-t, assembly manifestet és a controller Undo/Redo műveleteit.
- Dedikált browser acceptance: **sikeres**. Ellenőrizve a két külön munkamód belépése, modellimport, régiójavaslat és kijelölhető alkatrész UI.
- Ez az első működő, integrált prototípus tesztkapuja, nem az F0–F12 gyártási kiadás lezárása. A hiányzó funkciók a fázisleírásokban nyitottként maradnak.

## Kötelező további kiadási blokkolók

1. A síkvágás zárt térfogati felei már elkészülnek; a szín-/textúrarégióból történő általános, automatikus zárás és alkatrészképzés még hátravan.
2. UV-textúra mintavételezés, anyag-ID és vertex-color egységes régiógráfja.
3. Lokális falvastagság, vékony fal és gyárthatósági orientáció/támasz elemzés.
4. A kör csap/furat geometriája már integrált; a kulcsolt, fecskefarkú, nyelv-horony és pattintós kötésgeometria és mesh-integráció még hátravan.
5. XY/Z, nyomtató- és anyagspecifikus kalibrációs profilok mentése és alkalmazása.
6. Assembly ütközésvizsgálat, összeállítási sorrend és illeszkedési ellenőrzés.
7. Nagy hálók worker-alapú feldolgozása, teljes fixture-mátrix és Bambu Studio / külső szeletelő round-trip elfogadás.


## Zárt síkvágás és round-pin geometria – 2026-12-26

- A síkvágás mindkét oldalán zárófelület készül earcut triangulációval. A kontúrhurkok és beágyazott belső hurkok kezelése bekerült; nyitott/elágazó kontúr esetén a művelet fail-closed módon leáll.
- A két alkatrész csak akkor fogadható el, ha nincs határél, non-manifold él vagy degenerált háromszög.
- A round_pin kötés a vágófelület triangulációjába integrált kör alakú nyílást, csappalástot és csapvéget, illetve vakfurat-palástot és vakfurat-fenéket generál. Külön csap- és furatkompenzációt használ.
- A UI a kötéstervet eltárolja, és a következő síkvágáskor tényleges geometriaként generálja. A vágott felek külön STL/3MF exportja engedélyezett, ha a topológiai ellenőrzés sikeres.
- Dedikált core CI: 29/29 sikeres, 0 hiba a 81bc1c57 commiton. A dedikált browser acceptance: 2/2 sikeres a d451bbf3 commiton (import/régiójavaslat/kijelölés, illetve geometry/color módváltás). A legújabb UI/browser workflow még fut; a teljes gyártási elfogadás nem zárható le addig, amíg a textúraalapú régiók, falvastagság, további kötéstípusok, kalibrációs profilok és külső szeletelő round-trip tesztjei nem készülnek el.


## Kapcsolódó regressziós javítás – M13 Loft állomás forrásprofilja

2026-12-26: az M13 loft szerkesztő új állomás hozzáadásakor eddig az előző állomás forrásprofilját másolta, ezért a második állomás nem választotta ki automatikusan a következő elérhető profilt. Javítás: az új állomás alapértelmezett profilja a `profiles[stations.length]`, ha létezik; csak ezután esik vissza az előző vagy az első profilra. Ezzel az új állomás felvétele kiszámítható és a többforrású Loft munkafolyamat tesztelhető. A módosítás CI-ellenőrzése a commit után futtatandó.


### F10 – egységes menüpont és mobilfelület (2026-12-26)

- A két korábbi katalógusbejegyzés összevonva egyetlen `model-splitting-studio` azonosítójú, élő menüponttá.
- A két munkamód a munkafelületen belül marad: **Geometriai bontás** és **Színalapú bontás**.
- A stúdió fejlécét a közös platform-brand lockuphoz igazítottuk; a visszalépés célja a „Modellek és előkészítés” kategória.
- Mobilos túlcsordulás ellen globális border-box méretezés, min-width:0, rugalmas egyrácsos elrendezés és vezérlőszélesség-korlátozás került a stúdióra.
- A böngészős elfogadási teszt ellenőrzi a két módot, az egységes fejlécet és a 360 px-es nézet vízszintes túlcsordulásának hiányát.
- A tesztek CI-eredményét csak a GitHub Actions futás lezárulta után szabad sikeresnek tekinteni.


### F5 – színrégiók topológiai szétválasztása (2026-12-26)

- A `segmentByMaterial()` most már nem egyetlen régióba gyűjti az azonos anyag-/színcímkéjű, de egymástól topológiailag elszigetelt felületeket.
- A felületek címkézése után a háló szomszédsági gráfján összefüggő komponenseket képez; azonos színű, de különálló szigetek külön régióazonosítót kapnak.
- A `colorTolerance` továbbra is determinisztikus színkvantálást vezérel.
- Új regressziós teszt ellenőrzi, hogy két térben és topológiában különálló, azonos piros színű háromszög két régió marad.
- **Korlát:** ez felületi régiószegmentálás, nem térfogati szétvágás. A kapott felületcsoport önmagában nem tekinthető zárt, nyomtatható alkatrésznek. A zárt színalkatrészekhez a színhatár mentén tényleges határfelület-generálás, peremzárás és watertight validáció szükséges; addig ilyen exportot nem szabad nyomtatható szilárdtestként ígérni.


### F5 – zárt színalkatrész-export védelme (2026-12-27)

- A színalapú bontás alkatrészkivonása most minden régióra topológiai minőségellenőrzést végez: határélek, non-manifold élek és degenerált háromszögek száma alapján.
- Színalapú módban csak zárt, két-manifold, degenerált lapoktól mentes régió kerülhet tovább az alkatrész-export felé.
- Nyitott színfelület esetén a kivonás egyértelmű hibával leáll; nem készül hamis STL/3MF szilárdtest, és a hiányzó szín-határfelületeket nem próbálja kitalálni.
- A validáció eredménye az alkatrész metadata és a visszaadott alkatrészrekord része.
- Új regressziós esetek: nyitott színrégió exportblokkolása és zárt, egyszínű kockahéj elfogadása.
- **Korlát:** ez a lépés a már különálló, zárt színes héjak biztonságos szétválasztását támogatja. Egyetlen összefüggő, több színű külső felületből még nem generál térfogati színválaszfalakat; ehhez a színhatár menti belső felületek robusztus generálása és önmetszés-ellenőrzés szükséges.


### F5 – színhatár menti belső felületek (2026-12-30)

- Egyetlen összefüggő, többszínű zárt héj színrégiói most külön zárt testekké bonthatók. A szomszédos testek ugyanazt a belső felületet kapják ellentétes körüljárással, ezért hézag és átfedés nélkül illeszkednek, és az össztérfogatuk egyezik a forráséval.
- **Átmenő vágás:** a régiópár határhurkait feszítő felület; egy síkban fekvő, egymásba ágyazott hurkoknál gyűrű alakú (pl. cső).
- **Betét:** a szín megadott mélységű test (alapérték 1,2 mm), az alaptest zsebet kap. Az alap összefüggő testenként a legnagyobb felületű szín. Sík felületre festett minta, görbült felület kis foltja és három szín találkozása is kezelhető.
- **Automatikus:** átvágás, ha érvényes, és minden alkatrész térfogat/színfelület aránya eléri a betétmélység felét; különben betét.
- **Ellenőrzés:** zártság, élirány, elfajult lapok, pozitív térfogat, az új lapok önmetszése (koplanáris és közös csúcsú párokkal), térfogategyezés. Hiba esetén az export blokkolt marad.
- **Közös kód:** `js/meshLoopCaps.js` (a síkvágásból kiemelve, a síkvágás is ezt használja), `js/regionSolidPartition.js`, `validateClosedTriangleMesh()`, a QAE önmetszés-adapter új `findFocusedIntersections()` függvénye.
- **Mellékjavítások:** az earcut elfajult vagy kihagyott kontúrpontjainak kezelése; `-0.00000` és `0.00000` azonos csúcs a zártságvizsgálatban; a széthúzott nézet hiányos (15 elemű) transzformációs mátrixa.
- **Korlátok:** az egyetlen csúcsban érintkező azonos színű foltok és a részletekhez képest túl nagy mélység hibaüzenettel leáll. Belső üregnél csak a betét használható, egyetlen külső testtel. A szín a háromszögekhez kötött: textúrán belüli színhatárt nem követ. A kivont testek UV-t és csúcsnormált nem visznek tovább. Szeletelős és nyomtatási elfogadás még nem történt.


### F11 – összeillesztett, többszínű 3MF export (2026-12-31)

- A bontott alkatrészek egyetlen 3MF-fájlba is exportálhatók: a közös `exportGenericAssetTo3MF()` új `assembly` opciója a hálókat 3MF Core komponensekként egyetlen build itembe fűzi. A szeletelő így egy modellt tölt be, amelynek alkatrészei egymáshoz képest helyükön maradnak, és mindegyik megtartja a saját színét.
- A komponenseket tartalmazó objektum a hivatkozott objektumok után kerül kiírásra, ahogy a 3MF Core megköveteli.
- A letöltés előtt a csomag visszaolvasásra kerül a meglévő `validateThreeMFBlob()` ellenőrzővel; hibás csomag nem tölthető le. Az ellenőrző mostantól a komponenshivatkozásokat is vizsgálja (létező, korábban definiált, nem önmagára mutató objektum; háló vagy komponens nélküli objektum tiltása), és `componentCount`/`assemblyObjectCount` értéket is ad vissza.
- A korábbi, alkatrészenként külön fájlt adó STL/3MF export változatlan marad; az alapértelmezett 3MF viselkedés (hálónként külön build item) sem változott.
- Közös kód: `createAssemblyAsset()` a bontómagban egyetlen Generic Assetbe fűzi az alkatrészeket, és ugyanezt használja a széthúzott nézet is (a korábbi, hiányos mátrixot építő UI-kód helyett).
- Teszt: `tests/export-manager.test.js` (komponensszerkezet, alapértelmezett viselkedés, hibás komponenshivatkozások), `tests/model-splitting-core.test.js` (összeállítás-asset és színbontás → összeillesztett 3MF visszaolvasással), `tests/browser/model-splitting-acceptance.spec.js` (letöltés és ellenőrzés a felületen). A Node-tesztek a közös `tests/helpers/xmlDomParser.js` segédmodult használják, amely a portré-stúdió tesztjéből lett kiemelve.
- **Korlát:** a szeletelős elfogadás továbbra is hátravan; a 3MF nem tartalmaz gyártói (Bambu/Orca) specifikus beállításokat, csak szabványos Core komponenseket és alapanyagszíneket.

### F11 – szeletelő-cél választó a 3MF exportban (2026-12-31)

Az előző F11 bejegyzés „nem tartalmaz gyártói (Bambu/Orca) specifikus beállításokat” korlátja az alábbiak szerint módosult.

- A stúdió „3MF szeletelő-festés” választója: **Bambu Studio / OrcaSlicer** (alapérték; `paint_color` + `Metadata/model_settings.config`), **PrusaSlicer** (`mmu_segmentation`), **Általános 3MF** (csak anyagszínek). Az összeillesztett és az alkatrészenkénti 3MF exportra is vonatkozik.
- Összeillesztett Bambu exportnál az alap-extruder minden alkatrésznél 1, és minden ettől eltérő háromszög explicit festést kap, mert a komponens-burkolón át hivatkozott objektum extrudere nem feltétlenül érvényesül.
- Automatizáltan tesztelve (helyben): `test:model-splitting` 47/0, `test:export` 152/0. A `test:browser` helyben blokkolt (Playwright nem telepíthető).
- **Manuálisan ellenőrzendő:** komponenseken lévő festés, filament-hozzárendelés és szeletelés valódi szeletelőben (`docs/slicer-and-print-acceptance-checklist.md`). Szeletelős elfogadás nem történt.
