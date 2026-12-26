# Modellbontó és összeállító stúdió – projektalap és architektúra

**Modulazonosító:** `MOD-STLG-MODEL-SPLITTING`  
**Projekt:** `PRJ-STLG` – `zsopro/stl_generators`  
**Kijelölt ág:** `feature/multicolor-3mf`  
**Állapot:** specifikációs / tervezési szakasz; implementációt nem állítunk késznek.  
**Terméknév (munkanév):** Modellbontó és összeállító.

## 1. Termékcél

Univerzális, böngészőben használható 3D modell-előkészítő modul, amely meglévő 3D modelleket többféle algoritmussal bont nyomtatható, színezhető és összeszerelhető alkatrészekre. A rendszer ne egyetlen algoritmusra és ne egyetlen tárgytípusra épüljön. A geometriai/topológiai feldolgozás legyen elsődleges és determinisztikus; AI legfeljebb opcionális, későbbi szemantikai segítség lehet.

A célmodellek: figurák, állatok, rovarok, járművek, gépészeti elemek, épületek, organikus/absztrakt formák és tetszőleges felhasználói mesh-ek.

## 2. Főmenü és navigáció

A funkció egyetlen menüpontként jelenik meg a **Modellek és előkészítés** kategóriában:

- **Menüpont:** Modellbontó és összeállító.
- **Útvonal:** `model-splitting-studio.html`.
- **Munkamód-választás a munkafelületen:** Geometriai bontás vagy Színalapú bontás (AMS / No AMS).

A két munkamód nem külön menübejegyzés és nem külön eszközoldal. Ugyanazt a közös Model Splitting Core-t, viewportot, alkatrészlistát, kijelölőeszközöket, illesztéstervezést és validációs felületet használják. A felhasználó a munkafelületen belül válthat közöttük; a már betöltött projekt megmarad. A manuális ecsetes kijelölés közös szerkesztőeszköz, nem harmadik fő munkamód. Kombinált bontás később a két algoritmus együttes futtatásaként érhető el, nem külön menüpontként.

A funkció a meglévő **Modellek és előkészítés** kategóriához kapcsolódik; nem kerül a 3D generátorok közé, és nem hoz létre új főmenüt.
 
## 3. Bemenetek és közös adatmodell

- Elsődleges bemenet: verziózott generikus 3D asset, több mesh-sel, mm koordinátarendszerrel, anyag-/szín-hozzárendelésekkel és forrásmetaadattal.
- Formátumok: STL, 3MF, OBJ, GLB/GLTF; a tényleges támogatást formátumonkénti import/round-trip tesztek igazolják.
- STL esetén szín/anyag nincs garantálva; színalapú bontás csak valóban elérhető anyag-, vertex-color- vagy textúraadatból dolgozhat.
- 3MF/OBJ/GLTF esetén az anyagok, objektumok, textúrák és szín-hozzárendelések megőrzése külön adapterfeladat.
- Az eredeti asset változatlan, visszaállítható forrás marad; a bontási műveletek verziózott, Undo/Redo-képes tranzakciók.

## 4. Elemzőmotor – algoritmuscsaládok

A bontómotor több, egymással kombinálható algoritmust tartalmaz:

1. Topológiai komponensfelismerés: összefüggő komponensek, határélek, non-manifold élek, héjak és különálló héjak.
2. Geometriai elemzés: normálvektor-változás, görbület, élélesség, lokális vastagság, geometriai szűkület és felületi folytonosság.
3. Régiónövesztés (Region Growing): szomszédság, normál-/görbület-küszöb, anyag- és színhatár figyelembevételével.
4. Szerkezeti gráf: geometriai régiók és csatlakozási nyakak gráfja; elágazások és vékony részek felismerése.
5. Szimmetria és ismétlődés: páros/ismétlődő geometriai részek felismerése, csak javaslatként.
6. Vágási jelöltgenerálás: sík, görbe/felületkövető, lokális és felhasználó által rajzolt határok.
7. Szín-/anyag-régió elemzés: material ID, vertex color, textúra és 3MF komponens/anyag-adatok feldolgozása.
8. Gyárthatósági elemzés: nyomtató munkatér, orientáció, falvastagság, alátámasztási kockázat, alkatrészszám és összeszerelhetőség.
9. Döntés/optimalizálás: jelöltek rangsorolása több célfüggvénnyel; bizonytalanság és kompromisszumok megjelenítése.

A geometriai leírók alakot és szerkezetet tudnak osztályozni (pl. hosszúkás, gömbszerű, lapos, gyűrűs, elágazó), de önmagukban nem bizonyítják a szemantikai objektumnevet. A rendszer ne állítsa, hogy biztosan tudja, mit ábrázol a modell.

## 5. Bontási módok

- **Geometriai automata bontás:** topológiai/geometriai régiók és gyárthatósági célok alapján.
- **Színalapú automata bontás:** szín-/anyaghatárok mentén; ha egy színrégiók közötti határ nem zárt vagy nem alkot közvetlenül szétválasztható testeket, a rendszer vágási felületet generál, és jelzi a bizonytalanságot.
- **Kombinált bontás:** szín- és geometriai jelöltek közös optimalizálása.
- **Meglévő komponensek bontása:** már külön objektumok/héjak felismerése, újravágás nélkül.
- **Manuális bontás:** sík, vonal, görbe, felületkövető vágás, ecsetes kijelölés.
- **Intelligens ecset:** képernyőn kör alakú ecsettel festett kijelölés, amely a mesh szomszédsági gráfján régiónövesztéssel terjed; állítható szög-/görbület-/színküszöb és stop-határ. A kijelölés nem azonos a tényleges mesh-vágással.
- **Korrekció:** alkatrészek összevonása, további bontása, határ kézi módosítása, alkatrész kizárása/visszaállítása.
- Minden automatikus eredmény számozott, stabil ID-val és jól megkülönböztethető színnel jelenik meg; a felhasználó elfogadhatja vagy szerkesztheti.

## 6. Illesztési és csapolási motor

Külön alrendszer a vágástól függetlenül. Támogatandó illesztéscsaládok:

- hengeres csap/furat;
- téglalap, ovális és sokszögű kulcsolt csap;
- kúp/csonkakúp;
- nyelv-horony;
- fecskefarkú / csúszó kötés;
- pattintós/reteszelős kötés;
- többpontos vezető- és pozicionálóelemek;
- opcionális mágnesfészek vagy csavaros kötés későbbi bővítésként.

A kötéstípus kiválasztása vegye figyelembe a csatlakozási felület méretét, falvastagságot, terhelési irányt, elfordulásgátlást, nyomtatási orientációt, anyagot, szerelési irányt és azt, hogy bontható vagy végleges kapcsolat szükséges.

Az illesztőelem ne legyen automatikusan kör alakú: a kör alakú csap akkor megfelelő, ha az elfordulás megengedett vagy több csap/egyéb geometria biztosítja a pozicionálást. Aszimmetrikus kulcsolás szükséges, ha az alkatrész csak egy irányban szerelhető össze vagy elfordulást kell gátolni.

## 7. Méretkompenzáció, zsugorodás és kalibráció

Nem használunk univerzális, minden nyomtatóra érvényes hézagértéket. A rendszer gép-, anyag- és folyamatprofilhoz kötött kompenzációt alkalmaz.

- Külön kezelendő az XY és Z méreteltérés, a külső méret és a furat eltérése, valamint az anyag zsugorodása.
- Profilmezők: nyomtató/technológia, filament/anyag, fúvóka, rétegmagasság, orientáció, mért XY/Z skálaeltérés, furat- és csapkorrekció, ajánlott szerelési hézag, kalibráció dátuma és bizonyítéka.
- A névleges zsugorodási százalék nem helyettesíti a tényleges próbamérést.
- Kalibrációs tesztgenerátor több csap/furat méretpárt és hézagot állít elő; a felhasználó kiválasztja a megfelelő illeszkedést, a profil elmenthető.
- Külön illesztési módok: szoros/préselt, csúszó, ragasztott, pattintós, szabadon szerelhető. A tényleges értékeket profilból és tesztből kell meghatározni.
- A furat és csap kompenzációja külön paraméter, nem pusztán egyetlen közös „hézag” szám.
- A ragasztóréteg helyigénye és a ragasztott kötésnél szükséges felület is figyelembe vehető.

## 8. Exploded View és összeállítás

- Globális széthúzási csúszka 0–100% között, animálható átmenettel.
- Alkatrészenkénti eltolás, irányvektor, sorrend és távolság felülbírálható.
- A széthúzás csak megjelenítési transzformáció; nem módosíthatja az eredeti gyártási geometriát.
- Összeszerelési sorrend, alkatrészlista, számozás, csatlakozási párok és robbantott ábra exportálható.
- Illesztések előnézete, metszetnézet és ütközésvizsgálat szükséges.

## 9. Minőség- és gyárthatósági ellenőrzés

Minden alkatrészt külön és az összeállítást együtt is vizsgálni kell: zárt/manifold háló, normálok, önmetszés, degenerált háromszögek, falvastagság, túl vékony részletek, munkatér, tájolás, illesztési hézag, csap/furat méretek, ütközések, összeszerelési hozzáférés. A rendszer különítse el a bizonyított hibát, a kockázati figyelmeztetést és a nem ellenőrzött tulajdonságot.

## 10. Export

- Külön alkatrészek STL exportja.
- Szín- és anyagmegőrző 3MF export, komponens-/objektumstruktúrával.
- Opcionális szerelési csomag: alkatrészfájlok, összeállítási metaadat, BOM/alkatrészlista és robbantott nézet.
- Szeletelő-ellenőrzés: legalább Bambu Studio és egy másik célprogram valós megnyitási próbája; a sikerességet nem szabad pusztán fájlgenerálásból levezetni.

## 11. AI-politika

Alapértelmezésben nincs szükség AI-ra. Az elsődleges feldolgozás determinisztikus geometriai, topológiai, szín- és gyárthatósági algoritmusokkal történik. Később opcionális AI csak szemantikai bizonytalanság esetén adhat javaslatot; a geometriai vágást, illesztést, méretkompenzációt és validációt továbbra is ellenőrizhető algoritmusok végzik.

## 12. Nem funkcionális követelmények

- Moduláris, adapteralapú felépítés; a generikus asset-szerződéshez csatlakozzon.
- A nehéz mesh-műveletek megszakíthatók és háttérszálon/Web Workerben futtathatók, ahol a könyvtár és a böngésző engedi.
- Determinisztikus eredmény azonos bemenet és beállítás mellett.
- Undo/Redo, tranzakciós műveletek, automatikus mentési pontok.
- Mobilon használható felület, desktopon részletes vezérlés.
- Nagy mesh-eknél LOD/előnézeti gyorsítás, de végleges export mindig teljes felbontásból.

## 13. Tesztmodell-készlet

A tesztkészlet nem egyetlen emberi figurára épül. Kötelező osztályok:
1. egyetlen zárt, egyszerű primitív;
2. több különálló komponens egy fájlban;
3. összeérő, de topológiailag nem kapcsolt héjak;
4. vékony, elágazó rovar/ág/szárny modell;
5. szimmetrikus mechanikai alkatrész furatokkal;
6. többszínű, egyetlen összefüggő mesh;
7. anyag-ID-s és textúrázott modell;
8. nagy, nyomtató munkateret meghaladó szobor;
9. vékony falú/üreges modell;
10. hibás, non-manifold és nyitott mesh;
11. sok apró, egymáshoz közeli részlet;
12. eltérő anyagú, ragasztott vagy pattintós összeállítás.

Minden fixture-hez elvárt eredmény, hibakategória, teljesítménymérés és manuális javítási útvonal tartozik.

## 14. Fájl- és modulhatárok

A tervezett saját könyvtár: `model-splitting-studio/`. A tényleges forrásfájlok csak a megfelelő szakaszban jönnek létre. Tervezett határok:

- `core/`: közös session, dokumentum, tranzakció, alkatrész- és bontási adatmodell.
- `analysis/`: topológiai, görbület-, vastagság-, szimmetria- és gráfelemzés.
- `segmentation/`: régiónövesztés, színrégió, ecset és manuális kijelölés.
- `cutting/`: sík-, görbe- és felületkövető mesh-vágás.
- `planning/`: jelöltgenerálás, pontozás és kombinált optimalizálás.
- `joints/`: kötésgeometriák, csapok/furatok, pattintás és hézagkompenzáció.
- `calibration/`: gép-/anyagprofilok és próbatestek.
- `assembly/`: alkatrészgráf, BOM, szerelési sorrend és Exploded View.
- `validation/`: mesh-, illesztés- és gyárthatósági validáció.
- `io/`: import/export adapterek.
- `ui/`: viewer, ecset, vágásvezérlés, alkatrészlista és beállítások.
- `tests/fixtures/`: licencelt és saját tesztmodellek, elvárt eredmények.

A fenti útvonalak tervezett felelősségi határok, nem már létező forrásfájlok.

## 15. Függőségek és újrafelhasználás

- Bemeneti szerződés: a meglévő generikus asset core és adapterek; a pontos export/import API-kat implementáció előtt ellenőrizni kell.
- Közös viewport: meglévő ThreeViewport/3D viewer adapter; a bontó UI ne készítsen második, párhuzamos viewer motort.
- Mesh-diagnosztika és javítás: a meglévő Mesh Repair és Quality Assessment képességek szerződéseit újra kell használni, nem lemásolni.
- Export: meglévő STL/3MF export adapterek, új alkatrész- és assembly metaadat adapterrel.
- Manufacturing Job / gép- és anyagprofil: a meglévő gyártási pipeline szerződésével összehangolandó.
- A tényleges fájlszintű import- és reuse-kapcsolatokat a központi projekt-nyilvántartásban csak forrásvizsgálat után szabad verified státuszra emelni.

## 16. Navigációs és modulazonosítási szerződés

- Fő kategória: `mesh_print_prep` / felhasználói címke: **Háló és nyomtatás-előkészítés** (a tényleges katalógus-ID-t a meglévő katalógusból kell megerősíteni).
- Eszköz ID javaslat: `model-splitting-studio`.
- Modulazonosító: `MOD-STLG-MODEL-SPLITTING`.
- A menübe kerülés nem jelenti azt, hogy a funkció implementált; csak az UI-integrációs szakaszban jelenhet meg aktív eszközként.

## 17. Készültségi szabály

A modul csak akkor jelölhető késznek, ha a motor, UI, import/export, minőségellenőrzés, tesztmodell-mátrix, mobil/desktop ellenőrzés és valós szeletelő-/nyomtatási próba is dokumentált. A specifikáció elkészülte önmagában nem implementációs teljesítés.


## 18. Két munkamód, közös eszköztár – kötelező termékdöntés

A geometriai és a színalapú bontás külön felhasználói belépési pont, nem két külön motor. A felhasználó a feladatának megfelelő nézetet nyitja meg; a rendszer nem kér külön bontástípus-választást.

**Geometriai munkamód:** az automatikus javaslatok elsődleges forrása a topológia, a geometria, a szerkezeti gráf és a gyárthatósági elemzés.

**Színalapú munkamód (AMS / No AMS):** az automatikus javaslatok elsődleges forrása a material ID, vertex color, textúra és importált objektum-/komponensstruktúra. A felhasználó megadott AMS-képességeihez igazított filament- és alkatrészstratégiát kap.

**Mindkét munkamódban közös:** intelligens ecset és régiónövesztés; manuális kijelölés; sík/görbe/felületkövető vágás; alkatrészszínezés és -számozás; alkatrészek összevonása/további bontása; kötés- és csapolástervezés; méretkompenzáció; Exploded View; Undo/Redo; minőségellenőrzés; export.

A „kombinált bontás” nem harmadik, külön beállítási képernyő: a másik munkamódba átvihető projektművelet, amely a geometriai és színalapú elemzések jelöltjeit közösen értékeli. Az eszközök közös API-k, nem UI-másolatok.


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

## Determinisztikus motor – első implementált mag

A futtatható algoritmusmag a `core/modelSplittingCore.js` fájlban található; a közös munkamenet-vezérlő a `core/ModelSplittingController.js`. Nincs AI- vagy Three.js-függőségük.

Jelenleg implementált API-k:
- mesh-buffer és indexvalidáció, topológiai szomszédsági gráf;
- komponens-, határél-, nem-manifold él-, felület- és bounds-elemzés;
- geometriai régióképzés normálkülönbség alapján;
- material ID és vertex color alapú színrégiók;
- közös régiónövesztés, geodetikus távolságkorlát és anyaghatár-érzékenység;
- manuális add/subtract/replace/intersect kijelölés;
- részmesh kinyerés Generic Asset formában;
- számozott/színezett split terv;
- kötésterv paraméterezése külön csap- és furatmérettel;
- lineáris méretkalibráció mintákból;
- Exploded View transzformációk;
- alap gyárthatósági/topológiai előellenőrzés;
- közös Controller módváltással, ecsettel, kijelöléssel, Undo/Redo-val és alkatrészkinyeréssel.

Fontos korlát: ez az első algoritmikus motor, nem teljes késztermék. A síkvágás a háromszögeket ténylegesen kettévágja, a vágási kontúrokat követi, majd az earcut triangulátorral lezárja a vágófelületeket. Az eredmény csak akkor fogadható el, ha mindkét fél határél-, non-manifold- és degenerált-háromszög ellenőrzésen átmegy. A round_pin kötés a vágási síkba integrált csapot és vakfuratot generál, külön csap-/furatkompenzációval. A többi kötéstípus egyelőre csak méretezési tervként érhető el. A falvastagság tényleges lokális mérése még nincs. A szöveges UI-kártyák még planned állapotúak.

## Kipróbálható munkafelület

A két katalógusbejegyzés külön módban ugyanazt a munkafelületet nyitja:
- Geometriai mód: `model-splitting-studio.html?mode=geometry`
- Színalapú mód: `model-splitting-studio.html?mode=color`

A munkafelület az import adaptert, a közös ThreeViewportot és a ModelSplittingControllert használja. A támogatott importok: STL, 3MF, OBJ, PLY, glTF és GLB (az import adapter által jelzett korlátozásokkal). A nézetben a raycast face-picking és a nem destruktív kijelölési overlay aktív. Az automatikus javaslat, manuális ecset, add/subtract/intersect/replace API, Undo/Redo, sík menti háromszög-klippelés, alkatrész STL/3MF export, illesztésszámítás, kalibráció és topológiai előellenőrzés elérhető.

Gyártási biztonság: a munkafelület export előtt ellenőrzi az alkatrész határ- és nem-manifold éleit. Nyitott alkatrész nem exportálható a jelenlegi UI-ból. A síkvágás két lezárt, topológiailag ellenőrzött alkatrészt állít elő; ezek külön STL/3MF fájlként exportálhatók. A generált kör csap/furat szintén része a hálónak. A lokális falvastagság-mérés, ütközésvizsgálat és valós printer-profile persistence még nincs implementálva.

### Ecset- és színhatár-kezelés

A topológiai szomszédság a geometriai élkoordinátákból is felépül, ezért az eltérő vertex indexű, de azonos térbeli él mentén csatlakozó háromszögek is szomszédok maradnak. Ez fontos a vertex color seam-ek és importált, duplikált csúcsú modellek esetén. Színmódban az intelligens ecset a face vertex-színeinek átlagát is összeveti, és a színváltásnál meg tud állni. Az ecset geodetikus sugara mm-ben állítható; a kijelölési művelet hozzáadás, kivonás, csere vagy metszet lehet.

A kötéstervben a névleges hézag mellett külön állítható a csap méretkorrekciója és a furat méretkorrekciója; a két kompenzáció külön mezőben jelenik meg, és a rendszer elutasítja a nem pozitív eredő átmérőt.


### Zárt síkvágás és integrált kör csap/furat – 2026-12-26

A síkvágás a két félhálót levágja, a vágási szegmensekből zárt kontúrhurkokat épít, a kontúrok esetleges belső hurkait felismeri, majd az earcut triangulátorral mindkét oldalon zárófelületet készít. A nem zárt vagy elágazó kontúr esetén a művelet hibával leáll; nem állít elő gyárthatónak látszó nyitott alkatrészt. A normálvektor nem egységnyi hossza esetén az offset is normalizálódik.

A vágás opcionális joint paraméterrel integrált round_pin csap/vakfurat párt generál. A csap és a furat külön méretű, a csap a pozitív félből, a vakfurat a negatív félbe nyúlik. A kör alakú kivágás a zárófelület triangulációjában belső hurokként jelenik meg, a palást és a zárófenék pedig tényleges háromszöghálóként épül be. A rendszer ellenőrzi, hogy a kötés elfér-e a vágófelületen; ha nem, a vágást visszautasítja.

Korlátozás: a jelenlegi integrált geometriai kötés a kör csap/furat. A keyed/dovetail/tongue-groove/snap/sliding típusok méretezési szerződése megvan, de a tényleges geometriai beültetésük még fejlesztendő. A síkvágás és a round-pin illesztés 29/29 core teszttel igazolt, és a dedikált böngészős elfogadási teszt 2/2 sikeres.


## Színalapú alkatrészek – exportbiztonság

A színrégiók felületi osztályozása nem egyenértékű a zárt térfogati alkatrészekkel. A modellbontó ezért színmódban export előtt ellenőrzi a határéleket, non-manifold éleket és degenerált háromszögeket. Csak zárt, érvényes héj exportálható; nyitott régió esetén a művelet blokkolt. A különálló, már zárt, egyszínű héjak támogatottak. Egyetlen több színű, összefüggő héj belső színhatár-felületeinek automatikus létrehozása még fejlesztendő.
