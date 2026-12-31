# Intelligens Mesh Repair
**Projekt:** stl_generators  
**Állapot:** elfogadott architekturális és termékterv; a dokumentumban szereplő új funkciók még nem tekintendők megvalósítottnak.  
**Cél:** megbízható, fokozatosan bővíthető, AI-takarékos hálójavító rendszer STL/3MF és később további hálóformátumok számára.

## 1. Alapvető termékvízió

Az Intelligens Mesh Repair ne egyszerű automatikus „lyukbetömő” legyen, hanem diagnosztikai, felhasználó által irányítható és ellenőrzött javítási környezet. A rendszer:
- felismeri és osztályozza a hálóhibákat;
- a javítható esetekre több, egymástól különböző javítási stratégiát képes előállítani;
- minden javaslatot külön, nem destruktív előnézetben mutat meg;
- lehetővé teszi, hogy a felhasználó a viewerben forgassa, nagyítsa, vizsgálja és összehasonlítsa a jelölt modelleket;
- pontokkal, vezetővonalakkal/útvonalakkal és zárt határvonalakkal kézzel segíthesse a javítást;
- csak a kiválasztott, ténylegesen ellenőrzött javítást alkalmazza;
- kizárólag függetlenül visszaellenőrzött sikeres javításokból építsen tudásbázist.

**Elsődleges architekturális elv:** a determinisztikus, strukturált mintafelismerés és szabályalapú javítás legyen az elsődleges motor. Az AI később kiegészítő szakértőként kapcsolódjon hozzá, ne váljon a teljes rendszer kötelező és költséges függőségévé.

## 2. A strukturált rendszer és az AI együttműködése

A rendszer több, egymásra épülő szintből álljon:

1. **Determinista alap:** topológiai diagnosztika, hibacsoportosítás, geometriai jellemzők, szabályalapú javítások és validáció.
2. **Mintafelismerő réteg:** ismert hibamintákhoz és ellenőrzött javítási receptekhez keres megfelelő megoldást.
3. **Bizonytalanságmérő réteg:** jelzi, ha nincs elég megbízható találat, vagy a lehetséges megoldások kockázatosak.
4. **AI-kiegészítő réteg (későbbi):** csak a szabályrendszer hiányosságainál, ismeretlen mintáknál vagy összetett javítási stratégiák kidolgozásánál kap szerepet.
5. **Visszacsatolás:** az AI által javasolt új szabály vagy recept csak tesztelés és független ellenőrzés után kerülhet a strukturált tudásbázisba.

A cél, hogy az ismétlődő és már megoldott problémákat később gyorsan, helyben, AI-hívás nélkül kezelje a program. Az AI ne legyen minden javítás futásidejű előfeltétele. A későbbi AI-modul cserélhető, kikapcsolható és költségkerethez köthető legyen.

## 3. Diagnosztika és hibaminták

A javítás előtt a rendszer rögzítse a bemeneti modell állapotát és a diagnosztika eredményét. A releváns jellemzők közé tartozhatnak:
- nyitott élek és határhurkok száma, hossza, kerülete és alakja;
- manifold / non-manifold élek és csúcsok;
- komponensek száma, összefüggősége és egymáshoz viszonyított helyzete;
- háromszögek iránya, normálok konzisztenciája;
- degenerált és duplikált lapok;
- önmetszések, egymást átfedő felületek, ha a vizsgálómodul képes megbízhatóan kimutatni;
- befoglaló méret, léptékfüggetlen arányok, lokális görbület és szomszédsági/topológiai leírók;
- fájlformátum- és importfigyelmeztetések, illetve az import során elveszett vagy nem támogatott adatok.

A mintaleírók lehetőleg méret- és orientációfüggetlenek legyenek, miközben a tényleges javításhoz a világkoordináták és a modell transzformációi pontosan megmaradnak. A diagnosztika különböztesse meg a geometriai hálóhibát a sérült fájlcsomagtól.

### Fontos 3MF-korlát

A sérült vagy csonka 3MF két eltérő problémát takarhat:
- **A csomag/XML részben olvasható, a háló részben visszanyerhető:** a toleráns importból kinyert geometria topológiai javítása lehetséges lehet.
- **A modell XML vagy a szükséges geometriai adatok hiányoznak/értelmezhetetlenek:** a viewerben nincs elegendő adat a hiányzó részek rekonstruálásához. Ezt a rendszernek világosan jeleznie kell, és nem szabad úgy tennie, mintha a háló javítható lenne.

A sikeres részleges import nem jelent veszteségmentes 3MF-helyreállítást. Az elveszett objektum-, transzformáció-, anyag-, szín- vagy textúraadatokat külön jelenteni kell.

## 4. Több javítási javaslat – lapozható jelöltek

A rendszer ne csak egyetlen „legjobb” javítást kínáljon. Ha több érvényes stratégia létezik, külön javítási jelölteket készítsen.

Példa felületi visszajelzés:
- „5 lehetséges javítási javaslatot találtunk.”
- navigáció: **1/5**, **2/5**, … **5/5**;
- minden jelölt külön előnézetként jelenik meg ugyanabban a viewerben;
- a felhasználó forgathatja, nagyíthatja és közelről megvizsgálhatja a javított területet;
- jelöltenként jelenjen meg a módszer neve, a módosított terület, a várható előny, a kockázat, a diagnosztikai eredmény és a bizalmi szint;
- lehessen a jelölteket egymás után megtekinteni, majd egyet kiválasztani, vagy elutasítani az összeset.

A jelöltek sorrendjét ne pusztán egy AI-bizalmi pontszám határozza meg. Elsődleges rangsorolási szempontok:
1. topológiai érvényesség;
2. a javítandó régióhoz való illeszkedés;
3. a megváltoztatott geometria mennyisége és a forrástól való eltérés;
4. geometriai folytonosság és lokális felületi minőség;
5. nyomtatási alkalmasság;
6. számítási költség és futási idő.

A rendszer ne állítsa, hogy egy jelölt nyomtatásra alkalmas, amíg az ehhez szükséges ellenőrzések nem futottak le.

## 5. Kézi útmutatás a felhasználótól

A felhasználó a viewerben nagyíthasson a sérült részre, és adhasson geometriai útmutatást. A kézi jelölések első verzióban:

### 5.1 Pontpár / pontjelölés
- Két vagy több pont kijelölése a háló felületén vagy határán.
- A pontok lehetnek kapcsolódási célok, referenciák vagy javítási korlátok.
- A pontokat raycast/picking útján a modell felületéhez kell kötni, nem képernyőpixelekként tárolni.

### 5.2 Vezetővonal / útvonal
- A felhasználó vonalat vagy több pontból álló útvonalat rajzol a hiányzó felület kívánt lefutásának megadására.
- A rendszer ezt geometriai korlátként használja, és a szomszédos meglévő felületekhez illeszti.

### 5.3 Zárt határvonal / felületi régió
- A felhasználó körberajzolhatja a javítandó nyílást vagy területet.
- A rendszer ellenőrzi a zártságot, a pontok sorrendjét és a hálóhoz illeszthetőséget.
- A zárt kontúr felületi kitöltés, trianguláció vagy összetettebb felület-rekonstrukció alapja lehet.

### 5.4 Interakciós szabályok
- A jelölések a modell lokális vagy világkoordinátáihoz, valamint az érintett topológiai elemekhez kapcsolódjanak; ne csak képernyőkoordinátát tároljanak.
- Kamera forgatása/nagyítása és rajzolás ne ütközzön: a szerkesztési mód legyen egyértelműen aktiválható és kikapcsolható.
- A kézi jelölés nem módosíthatja az eredeti hálót.
- A jelölés visszavonható és újrarajzolható legyen.
- A felhasználói útmutatás csak egy javítási jelölt bemenete; nem automatikusan elfogadott javítás.

## 6. Nem destruktív javítási előnézet és színkódok

Az eredeti modell változatlanul maradjon meg, a jelöltek pedig különálló, ideiglenes geometriaként vagy overlay-ként jelenjenek meg.

Javasolt vizuális jelölés:
- eredeti, változatlan háló: semleges szürke;
- felismert hibás régió: piros;
- automatikusan javasolt új felület: cián/türkiz;
- felhasználói útmutatás alapján létrehozott rész: lila;
- bizonytalan vagy további ellenőrzést igénylő rész: sárga.

A színek ne legyenek kizárólagos információhordozók: felirat, jelmagyarázat és szükség esetén mintázat is segítse a megkülönböztetést.

A preview motor:
- különálló candidate mesheket kezeljen;
- ne írja át az eredeti BufferGeometry-t vagy attribútumokat;
- képes legyen az eredeti és a javított régió összehasonlítására;
- jelenítse meg, mely csúcsok/lapok újonnan létrehozottak vagy módosítottak;
- adjon lehetőséget az előnézet eldobására és újragenerálására.

## 7. Elfogadás, véglegesítés és visszaellenőrzés

A felhasználó csak a kiválasztott jelöltet véglegesíthesse. A „Javítás alkalmazása” művelet előtt és után is történjen ellenőrzés.

Kötelező folyamat:
1. Eredeti háló és diagnosztikai eredmény rögzítése.
2. Jelölt javítás előállítása az eredeti háló másolatán.
3. Jelölt előzetes validálása.
4. Előnézet és felhasználói kiválasztás.
5. A kiválasztott jelölt alkalmazása külön javított munkapéldányra.
6. Teljes diagnosztika ismételt futtatása.
7. Az eredeti hiba célzott ellenőrzése: például a kijelölt határhurkok megszűntek-e.
8. Nem kívánt mellékhatások vizsgálata: új nyitott élek, non-manifold elemek, degenerált/duplikált háromszögek, inkonzisztens normálok és egyéb támogatott hibák.
9. Fájlba exportálás után visszaolvasás és formátumspecifikus ellenőrzés.
10. Csak sikeres ellenőrzés után jelölhető a javítás „ellenőrzött sikeresnek”, és csak ekkor válhat tudásbázis-bejegyzés alapjává.

A felhasználói „elfogadom” nem azonos a technikai sikerrel. Ha a validáció sikertelen, a rendszer ne tegye a javítást tudásbázisba, és ne mutassa sikeresként.

## 8. Ellenőrzött javítási tudásbázis és tanulás

**Szigorú szabály: kizárólag visszaellenőrzött, sikeres javítási eset kerülhet a tudásbázisba.**

Nem kerülhet be:
- pusztán felhasználó által elfogadott, de nem validált javítás;
- elutasított javaslat;
- sikertelen vagy részlegesen sikeres javítás;
- olyan javítás, amely új hibát vezetett be;
- bizonytalan eredmény, amelynél nem futott le a szükséges ellenőrzés.

Egy jóváhagyható tudásbázis-recept tartalmazza:
- hibacsalád és normalizált geometriai/topológiai leírók;
- a forrásmodell formátum- és importmetaadatai;
- a javítási stratégia és paraméterei;
- a kézi útmutatások típusa és normalizált geometriai kapcsolatai, ha voltak;
- a javítás előtti és utáni diagnosztikai összegzés;
- az ellenőrzési profil és eredményei;
- receptverzió, kompatibilitási tartomány és megbízhatósági statisztika;
- a javított régióra vonatkozó, új modellre illeszthető stratégia, nem pedig vakon újrahasznált régi koordináták.

A tudásbázisban tárolt receptet új modellen újra kell illeszteni és validálni. A korábbi siker nem garancia az új modell sikerére.

A sikertelen vagy elutasított próbálkozás megmaradhat az aktuális munkamenet diagnosztikai naplójában, de nem válhat jóváhagyott javítási tudássá. A későbbi tanítóadatokhoz csak elkülönített, ellenőrzött és megfelelően anonimizált adatok használhatók; nyers felhasználói modell feltöltése vagy megosztása nem lehet alapértelmezés.

## 9. Hasonló hiba felismerése és javaslattétel

Új modell importjakor a rendszer:
1. diagnosztizálja a hibát;
2. létrehozza a normalizált hibaleírást;
3. megkeresi a hasonló, ellenőrzött recepteket;
4. összeveti a geometriai/topológiai feltételeket;
5. becsüli a recept alkalmazhatóságát;
6. megfelelő egyezés esetén felajánlja a javítási stratégiát;
7. a receptet az új modell geometriájára illeszti;
8. külön preview-jelöltet generál;
9. csak újabb ellenőrzés és felhasználói döntés után alkalmazza.

A javaslat mindig ajánlat legyen, soha ne automatikus, visszafordíthatatlan javítás. A felület közölje, hogy a javaslat korábbi ellenőrzött mintán alapul, és mennyire hasonló a mostani hiba.

## 10. Javasolt moduláris felépítés

A pontos fájlnevek a tényleges integráció során véglegesítendők; a felelősségi körök:

| Tervezett modul | Felelősség |
|---|---|
| `js/meshPatternAnalyzer.js` | Geometriai/topológiai jellemzők és hibaminták leírása |
| `js/meshRepairCandidates.js` | Több javítási stratégia előállítása és rangsorolása |
| `js/meshGuidedRepair.js` | Pont-, útvonal- és zárt kontúr alapú felhasználói útmutatás |
| `js/meshRepairPreview.js` | Nem destruktív jelöltgeometria és színkódolt előnézet |
| `js/meshRepairLearning.js` | Ellenőrzött sikeres javításból receptjelölt képzése |
| `js/meshRepairKnowledgeBase.js` | Verziózott, ellenőrzött recepttár és keresés |
| `js/meshRepairVerifier.js` | Javítás előtti/utáni és célzott topológiai ellenőrzés |
| `js/meshRepairAIAdapter.js` | Későbbi, opcionális AI-integráció; szabályos adat- és eredményszerződéssel |

Az alaprendszer a meglévő `js/meshRepair.js`, `js/meshImportAdapters.js`, `js/importWorkspace.js` és `js/threeViewport.js` modulokhoz adaptereken keresztül kapcsolódjon. A jelenlegi import/export útvonalakat fokozatosan kell bővíteni; a stabil működő útvonalakat nem szabad egyszerre lecserélni.

## 11. Minőségi, biztonsági és teljesítményelvek

- Az eredeti feltöltött fájl és az eredeti mesh soha nem módosulhat helyben.
- Minden javítás külön munkapéldányon fusson, legyen visszavonható.
- Nagy hálóknál a diagnosztika és a jelöltgenerálás később Web Workerbe szervezhető.
- Legyenek memória-, csúcs-, lap-, idő- és jelöltszám-korlátok.
- A drága önmetszés- és felületi rekonstrukciós tesztek csak indokolt esetben fussanak.
- A tudásbázis-verzió és receptverzió legyen követhető és migrálható.
- A javítási algoritmusok determinisztikusak és reprodukálhatók legyenek, ahol ez lehetséges.
- A UI ne ígérjen 100%-os javíthatóságot, nyomtatási alkalmasságot vagy formátumhű helyreállítást, ha ezt nem ellenőrizte.
- A bizonytalanságot és az ismert korlátokat a felhasználó számára érthetően jelezze.
- Az AI adapter később kapcsolható legyen, és az alapfunkciók AI nélkül is működjenek.

## 12. Elfogadási kritériumok

Egy fejlesztési szakasz csak akkor tekinthető késznek, ha:
- automatizált teszt fedi a normál és hibás eseteket;
- az eredeti háló változatlansága igazolt;
- a javított mesh önálló validációja megtörtént;
- a sikertelen eset nem szennyezi a tudásbázist;
- a felhasználói felület a valós állapotot mutatja;
- a korábbi import/export funkciók regressziótesztjei továbbra is sikeresek.

A teljes alrendszer csak akkor tekinthető első stabil kiadásnak, ha a több-jelöltes viewer, a kézi útmutatás, a visszaellenőrzött elfogadás és az ellenőrzött recepttár együtt működik.

## 13. Kapcsolódó terv

A szakaszos, függőségeket és belépési feltételeket is tartalmazó ütemterv a `jövő cél.md` fájlban található. A fájltérképben az alrendszer és tervezett moduljai is szerepelnek.

## 14. 0. szakasz – meglévő rendszer auditjának eredménye

Az új alrendszer saját kódterülete: `js/intelligentMeshRepair/`. A meglévő import-, mesh-, diagnosztikai és exportmodulok egyelőre megosztott infrastruktúraként maradnak. Az új rendszer adapteren keresztül használhatja őket; a legacy modulok nem függhetnek az új alrendszertől.

A forráskód-audit részletes megállapításai a `js/intelligentMeshRepair/phase-0-audit.md` fájlban találhatók. Röviden:
- a jelenlegi javító csak korlátozott, kis és közel síkbeli nyílásokat zár;
- a jelenlegi importoldal egyetlen aktív modellt és egy javítási útvonalat kezel;
- nincs még candidate/session adatmodell, több javítási lehetőség, nem destruktív preview vagy kézi geometriai útmutatás;
- a részletes topológiai ellenőrzés nagy hálóknál kihagyható, ezért ezt a jövőbeli verifiernek explicit `unknown/skipped` állapotként kell kezelnie;
- az újonnan létrehozott javítócsúcsok attribútum-interpolációját és anyag-hozzárendelését külön ellenőrizni kell.

A vizsgált branch head automatizált CI-baseline-ja sikeres volt. Ez nem helyettesíti a böngészős és külső szeletelőben történő elfogadási tesztet.

**Következő lépés:** 1. szakasz – Repair Session és Repair Candidate adatmodell, független forrásmásolatokkal és az eredeti háló változatlanságát igazoló tesztekkel.

## 15. Megvalósítási állapot – 2026-12-11

### 1. szakasz – core, provenance, Undo/Redo és session restore
- A külön alrendszer `js/intelligentMeshRepair/` alatt elkészült a védett source snapshot, candidate lifecycle, SHA-256 source fingerprint és append-only hash-chain journal.
- Elkészült a candidate-local snapshot Undo/Redo. Az Undo/Redo új journal esemény, nem törli a korábbi naplóbejegyzéseket; új edit az Undo után törli a Redo ágat.
- Elkészült a verziózott Repair Session bundle export/import typed-array típusmegőrzéssel. Restore előtt source fingerprint és journal seal ellenőrzés fut.
- Restore után a candidate állapotok biztonsági okból `proposed` állapotba kerülnek; a korábbi verified/applied állapotot nem tekintjük hiteles bizonyítéknak.
- Részletes dokumentum: `js/intelligentMeshRepair/phase-1-undo-redo-restore.md`.

### 2. szakasz – determinisztikus mintafelismerés
- Elkészült a `meshPatternAnalyzer.js`: határhurkok, nyitott/elágazó határok, non-manifold élek, winding-konfliktusok, degenerált/duplikált lapok, nem használt csúcsok és összefüggő komponensek leírása.
- A határhurkok geometriai és statisztikai adatai megmaradnak: kerület, terület, centroid, normál, síkbeli eltérés, PCA-alapú alakarány, kompakt­ság, élhossz- és fordulási/görbületi statisztikák.
- Elkészült a `meshPatternMatcher.js`: verziózott, determinisztikus szabályregiszter és magyarázható stratégiajavaslatok. A pontszám szabályilleszkedés, nem valószínűség vagy javítási sikerígéret.
- A mintafelismerő jelenleg nem módosít mesh-t és nem hoz létre javítási jelöltet; az a 3. szakasz feladata.
- Részletes dokumentum: `js/intelligentMeshRepair/phase-2-pattern-recognition.md`.

**CI-megjegyzés:** a [48710379842](https://github.com/zsopro/stl_generators/actions/runs/48710379842) futásban a teljes `test:export` csoport 60/60 tesztje és a `test:image-analysis` 15/15 tesztje sikeres, benne az Undo/Redo és mintafelismerési tesztekkel. A teljes `npm test` egy külön Parametric 3D Studio tesztben bukik (`tests/parametric-studio-controller.test.js:18`: 24 helyett undefined); ez nem Mesh Repair hiba. A laser workflow sikeres: [48710380000](https://github.com/zsopro/stl_generators/actions/runs/48710380000). Az export artifact validálás és a végső syntax check a korábbi parametric teszthiba miatt kimaradt. Böngészős, mobilos és szeletelő elfogadási teszt még nem történt.


## 16. Megvalósítási állapot – 3–6. szakasz frissítése

### Parametric Studio CI-hiba gyökérokának tisztázása
A korábban hibás teljes 3D workflow nem geometriai exporthibát jelzett. A `createGenericAssetFromParametricScene()` a Generic Asset mesh szerződésének megfelelően `positions` és `indices` tömböket adott vissza, a regressziós teszt viszont elavult `vertexCount` és `triangleCount` mezőket olvasott. A tesztet a tényleges szerződéshez igazították: `positions.length / 3` és `indices.length / 3`. A jelenlegi branch későbbi teljes 3D workflow-ja sikeres. Ez tesztelvárás-eltérés volt, nem bizonyított Parametric Studio geometriai hiba.

### 3. szakasz – javítási jelöltmotor és rangsorolás
- Elkészült a `repairCandidateGenerator.js`, amely a determinisztikus mintatalálatokból önálló jelölteket készít.
- A meglévő konzervatív javító két érdemi változata: biztonságos tisztítás, illetve tisztítás és korlátozott síkbeli lezárás.
- A geometriailag azonos vagy változatlan kimenetek nem jelennek meg külön jelöltként.
- A jelöltek saját mesh-másolatot, fingerprintet, stratégiaazonosítót, előzetes diagnosztikát és rangsorolási adatokat kapnak.
- A rangsorpont triázsérték, nem siker-valószínűség.

### 4. szakasz – független verifier és alkalmazási kapu
- Elkészült a `repairVerifier.js`: forrás- és jelölt-fingerprint, tömbök, indexek, attribútumok, topológia és a jelölt ellenőrzés közbeni stabilitása.
- Csak teljes, sikeres ellenőrzés emelhet egy kiválasztott jelöltet `verified` állapotba.
- A `RepairSession.applyCandidate()` csak a kiválasztott, igazoltan ellenőrzött jelöltet alkalmazza egy külön munkapéldányra. A forrásmodell változatlan marad.

### 5. szakasz – nem destruktív előnézet és kézi útmutatás
- Elkészült a `repairPreview.js`: jelöltek közötti navigáció, előnézet, kiválasztás és elutasítás.
- Az import munkafelület összekapcsolja a jelöltgenerálást, az előnézetet, a kiválasztást, a független ellenőrzést és a külön munkapéldányra történő alkalmazást. Export csak sikeres ellenőrzés és alkalmazás után engedélyezett.
- Elkészült a `repairGuidance.js`: forrásmeshhez kötött pont-, útvonal- és zárt kontúr-ankorok. Az ankorkoordináták a forrásmesh lokális geometriájához és fingerprintjéhez kötődnek; a képernyőpixelek önmagukban nem elfogadható geometriai útmutatások.
- Még hátravan a viewer raycast-alapú rajzolóeszköze, a kézi jelölések vizuális megjelenítése, az új/módosított felületek színkódolt overlay-e és a kézi útmutatást ténylegesen felhasználó javítási stratégia.

### 6. szakasz – ellenőrzött javítási tudásbázis
- Elkészült a `repairKnowledgeBase.js`: kizárólag teljes, függetlenül sikeres ellenőrzéssel rendelkező `verified` vagy `applied` jelöltből készülhet recept.
- A recept normalizált topológiai/geometriai leírókat, stratégiaazonosítót, ellenőrzési adatokat és fingerprint-hivatkozásokat tárol; nyers forrásmesh, jelöltmesh vagy koordinátatömb nem kerül a tudásbázisba.
- Elkészült az in-memory és az opcionálisan bekapcsolható IndexedDB store adapter.
- A hasonlósági keresés csak javaslatot ad. Nem választ, nem ellenőriz és nem alkalmaz automatikusan javítást.
- Az új modellen minden receptet újra kell illeszteni és függetlenül validálni.

### Új tesztcsomagok
- `tests/intelligent-mesh-repair-candidates-verifier.test.js`
- `tests/intelligent-mesh-repair-preview-guidance.test.js`
- `tests/intelligent-mesh-repair-knowledge-base.test.js`

Mindhárom csomag a `npm run test:export` része. A később felmerült, külön M06.8 színes fixture regressziót is rendezték. A legfrissebb teljes 3D workflow sikeres: 9/9 generátor-, 77/77 export-, 26/26 Image Analysis- és 10/10 Parametric Studio teszt; az export artifact validálás és a JavaScript szintaxisellenőrzés is sikeres. Futás: [48716016949](https://github.com/zsopro/stl_generators/actions/runs/48716016949). A Laser workflow szintén sikeres: [48716016868](https://github.com/zsopro/stl_generators/actions/runs/48716016868).


**Kiegészítő CI-javítás:** a Parametric Studio többkijelölési fejlesztése közben három fájlba (`sceneController.js`, `sceneDocument.js`, `studioBootstrap.js`) véletlenül szó szerinti `\\n` karakterpárok kerültek tényleges sortörés helyett; ezek szintaktikai hibát okoztak. A jelenséget a `node --check` és a teljes 3D workflow jelezte. A hibás sorokat valódi sortörésekre javítottuk. Az import workspace új jelöltkezelő változatában ugyanez a karakterezési hiba egyszer előfordult, azt is javítottuk. A jelenlegi 3D workflow már minden tesztet, export artifact ellenőrzést és syntax checket sikeresen teljesít.

## 17. 3MF adatvesztés-jelentés az importban (`recovery`), 2026-12-31

A 3. szakasz „Fontos 3MF-korlát” pontjához kapcsolódóan a `js/meshImport.js` a 3MF importhoz strukturált jelentést ad:

- `mode`: `complete`, `partial` vagy `salvaged-xml`;
- `lossless`: csak akkor igaz, ha nincs kihagyott elem, nem támogatott erőforrás vagy textúra, és `declaredObjectCount === recoveredObjectCount`;
- `declaredObjectCount`, `recoveredObjectCount`, `skippedVertices`, `skippedTriangles`;
- `lost`: tételes jelzők (objektumhierarchia, build-transzformációk, anyagok és színek, textúrák, szeletelő-festés), illetve `unsupportedResources`;
- `cause`: mentett (`salvaged-xml`) importnál az eredeti szerkezeti hiba üzenete.

Ha maga a mentés is sikertelen (jellemzően Production Extension csomagnál, ahol a gyökér modellben nincs mesh), az eredeti szerkezeti hiba jut a felhasználóhoz. Az import felület nem veszteségmentes importnál kiírja az összesítést; a `cause` mező a jelentésben elérhető, de a felület nem jeleníti meg.

Automatizált teszt: `tests/three-mf-recovery-report.test.js` (a `test:mais` része). Manuálisan ellenőrzendő: valós sérült és Production Extension 3MF fájlok böngészőben. A Node teszt-DOM (`tests/helpers/xmlDomParser.js`) az attribútumokat helyi név alapján is illeszti, a böngészős `DOMParser` nem; a validátor XML-jólformáltsági elutasítása ezért csak böngészőben érhető el, Node-tesztből nem.

A jelentés nem javít és nem rekonstruál hiányzó adatot.
