# Jövő cél – Intelligens Mesh Repair fejlesztési ütemterv
**Projekt:** stl_generators  
**Kapcsolódó specifikáció:** `intelligens mesh repair.md`  
**Célág:** `feature/multicolor-3mf`  
**Státusz:** elfogadott fejlesztési terv; a szakaszok nem jelentenek megvalósított funkciót.

## Fejlesztési stratégia

A legoptimálisabb sorrend nem az AI-val kezdődik. Először a megbízható adatmodell, diagnosztika, nem destruktív jelöltkezelés és független ellenőrzés készül el. Erre épül a kézi útmutatás és a több-jelöltes viewer. A tudásbázis csak a teljes ellenőrzési lánc után következik. Az AI adapter az utolsó réteg, és csak ott kap szerepet, ahol a szabályalapú megoldásnak valóban hiányossága van.

## 0. szakasz – Meglévő javító- és importútvonal felmérése
<badge color="success">Kódaudit elkészült</badge>

**Cél:** a jelenlegi kód és tesztelhetőség pontos állapotának rögzítése, hogy az új rendszer ne bontsa meg a működő importot és exportot.

Elvégzett feladatok:
- `meshRepair.js`, `meshImport.js`, `meshImportAdapters.js`, `importWorkspace.js`, `threeViewport.js`, diagnosztikai és exportmodulok forráskódjának áttekintése.
- A közös mesh-adatmodell, attribútumok, anyag-hozzárendelések és importfigyelmeztetések felmérése.
- A jelenlegi javítási algoritmus határainak és a nagy hálóknál kihagyott topológiai vizsgálatnak dokumentálása.
- A fájlkonténer/XML-hiba, részleges import és topológiai hálóhiba külön kezelésének szükségessége rögzítve.
- A branch head CI-baseline ellenőrizve: a 3D generator regression és a laser vector editor workflow is sikeres.

Fő auditmegállapítások:
- A jelenlegi `meshRepair.js` csak konzervatív, kis, közel síkbeli határhurkokat zár le; nem általános felület-rekonstruktor.
- A javítási UI, a viewer és az exportfolyamat az `importWorkspace.js` modulban szorosan összekapcsolódik.
- A részletes topológiai diagnosztika 250 000 háromszög felett kihagyásra kerül; ez nem tekinthető sikeres validációnak.
- Az újonnan létrehozott cap-csúcsok vertex attribútumainak interpolációja és az új lapok anyagindex-sentinelje további célzott tesztet igényel.
- Az importadaptereknél az OBJ MTL/textúra, glTF textúra/animáció és a PLY további mezőinek megőrzése korlátozott.
- Nincs még Repair Session, izolált candidate modell, többjavaslatos folyamat, kézi útmutatás vagy ellenőrzött recepttár.

**Korlát:** böngészős, mobilos és Bambu Studio/szeletelő elfogadási teszt ebben a szakaszban nem történt. A CI csak a commiton futó automatizált ellenőrzések sikerét igazolja.

**Részletes audit:** `js/intelligentMeshRepair/phase-0-audit.md`. Az új alrendszer határa: `js/intelligentMeshRepair/README.md`.

**Készültség:** a kódaudit és CI-baseline teljesült; a kézi böngészős/szeletelő baseline későbbi integrációs kapu marad. Az 1. szakasz izolált core adatmodellje biztonságosan elkezdhető.

## 1. szakasz – Közös javítási adatmodell és nem destruktív munkamenet
**Cél:** a forrásmesh, a javítási jelöltek és a javított példány szigorú szétválasztása.

Feladatok:
- Egységes Repair Session és Repair Candidate adatstruktúra.
- Forrásmodell azonosító/fingerprint, koordinátarendszer, transzformációk és attribútumok megőrzése.
- Minden jelölt a forrásmesh másolatából készüljön.
- Javítási műveletek és diagnosztikai eredmények naplózása.
- Visszavonás, jelölt eldobása és munkamenet visszaállítása.
- Memória- és méretkorlátok meghatározása.

**Kész, ha:** több jelölt egymástól és az eredeti hálótól függetlenül létezhet; egyetlen próba sem módosítja a forrást.

## 2. szakasz – Hibaminta-elemző és strukturált mintafelismerés
**Cél:** AI nélkül felismerni és leírni a tipikus javítható hálóhibákat.

Feladatok:
- Nyitott határhurkok, non-manifold elemek, degenerált/duplikált háromszögek, normálirány-problémák és komponensek vizsgálata.
- Határhurkok geometriai/topológiai leírói: elemszám, hossz, kerület, alak, lokális normálok, görbület, szomszédság.
- Méret- és orientációfüggetlen normalizálás.
- Hibacsaládok és bizonytalansági értékek.
- Különbségtétel a hálóhibák és a vissza nem nyerhető fájl-/csomaghibák között.
- Tesztadatbázis szintetikus és valós, engedélyezetten használható hibás hálókból.

**Kész, ha:** ugyanaz a hibaminta reprodukálhatóan azonos vagy közeli leírást kap különböző léptékek és transzformációk mellett.

## 3. szakasz – Javítási jelöltmotor és rangsorolás
**Cél:** egy hiba több, külön értékelhető javítási módját előállítani.

Feladatok:
- A jelenlegi konzervatív javítási algoritmus adapterezése jelöltként.
- Határhurok-kitöltés, síkbeli lezárás, lokális trianguláció és más biztonságos stratégiák külön jelöltként.
- Javítási stratégia és paraméterváltozatok elkülönítése.
- Előzetes validáció minden jelölt után.
- Rangsorolás topológiai érvényesség, geometriai eltérés, felületminőség, nyomtatási kockázat és számítási költség alapján.
- Nincs automatikus véglegesítés.

**Kész, ha:** egy teszthibára több alternatíva is előállítható, és a hibás jelöltek kiszűrhetők vagy egyértelműen kockázatosként jelölhetők.

## 4. szakasz – Nem destruktív, színkódolt viewer-előnézet
**Cél:** a felhasználó a javítás tényleges geometriáját lássa, ne csak szöveges eredményt.

Feladatok:
- Eredeti mesh és jelölt mesh külön renderelése.
- Hibás régió, új felület és bizonytalan terület színkódolása.
- Eredeti/javított állapot összehasonlítása.
- Több jelölt lapozása: „N lehetséges javítás”, 1/N, 2/N stb.
- Jelöltenkénti módszer, változtatás, kockázat, ellenőrzési eredmény és bizalmi érték megjelenítése.
- Mobil- és desktop viewer interakció tesztelése.

**Kész, ha:** legalább két különböző jelölt valós geometriája ugyanabban a viewerben lapozható, és a forrásmodell közben változatlan marad.

## 5. szakasz – Javítás előtti és utáni független ellenőrzés
**Cél:** csak technikailag igazolt javítás legyen alkalmazható és sikeresnek jelölhető.

Feladatok:
- Teljes diagnosztika a jelölt előtt és után.
- Célzott ellenőrzés az eredetileg hibás régióra.
- Új nyitott/non-manifold élek, degenerált vagy duplikált háromszögek és normálhibák vizsgálata.
- Geometriai eltérés- és komponensvizsgálat.
- Export utáni visszaolvasás és fájlszintű validáció.
- Állapotok: javasolt, előnézet, kiválasztott, alkalmazott, ellenőrzött sikeres, sikertelen.

**Kész, ha:** a felhasználói elfogadás nem írhatja felül a sikertelen validációt; sikertelen javítás nem exportálható ellenőrzött javításként és nem tanulható.

## 6. szakasz – Kézi geometriai útmutatás
**Cél:** a felhasználó a viewerben pontosan megmutathassa, hogyan képzeli el a hiányzó felületet.

Feladatok:
- Felületi pontok és pontpárok kijelölése.
- Többpontos vezetővonal/útvonal rajzolása.
- Zárt kontúr kijelölése és felületkitöltési tartomány meghatározása.
- Raycast-alapú felületi picking és stabil modellkoordinátás tárolás.
- Egyértelmű rajzolási mód, kamera-gesztusok és rajzolás szétválasztása.
- Jelölések módosítása, törlése, visszavonása.
- Kézi útmutatásból származó javítások külön színnel történő megjelenítése.
- Az útmutatásból több jelölt generálása, majd ugyanazon validációs folyamat.

**Kész, ha:** legalább egy pontpár-, egy útvonal- és egy zárt kontúr-alapú javítási eset végigfut az előnézettől az ellenőrzött eredményig.

## 7. szakasz – Ellenőrzött javítási tudásbázis és receptformátum
**Cél:** a sikeresen megoldott hibák később AI nélkül is újra felhasználhatók legyenek.

Feladatok:
- Verziózott, strukturált javítási recept séma.
- Hibaminta-leírók, javítási stratégia, paraméterek és kompatibilitási feltételek mentése.
- Csak teljesen visszaellenőrzött sikeres javításból lehessen receptet létrehozni.
- Elutasított, sikertelen vagy nem validált esetek kizárása a tudásbázisból.
- Recepttár helyi, verziózott tárolása első lépésben.
- Recept integritásának és kompatibilitásának ellenőrzése betöltéskor.
- Felhasználói modelladatok megosztása vagy felhőbe küldése ne legyen alapértelmezett.

**Kész, ha:** automatizált teszt bizonyítja, hogy csak sikeresen validált eset kerülhet a recepttárba, és hibás recept nem tölthető be.

## 8. szakasz – Hasonló hibák keresése és korábbi javítás felajánlása
**Cél:** ismert minták esetén a rendszer önállóan, AI nélkül tudjon használható javaslatot adni.

Feladatok:
- Normalizált hibaleírók keresése a tudásbázisban.
- Hasonlósági pontozás és küszöbértékek.
- Recept új geometriára illesztése; régi koordináták vak másolásának tiltása.
- Alacsony egyezésnél ne ajánljon félrevezető megoldást.
- A felhasználó lássa, hogy korábbi ellenőrzött recept alapján készült a javaslat.
- Az új modellen minden javaslat ismételt preview- és validációs folyamaton menjen át.

**Kész, ha:** ismert mintánál találatot ajánl, eltérő mintánál nem erőltet találatot, és az új modellen is ellenőrzi a javítást.

## 9. szakasz – Teljesítmény, nagy hálók és háttérfeldolgozás
**Cél:** a rendszer nagy modelleken is használható legyen.

Feladatok:
- Diagnosztika és jelöltgenerálás Web Workerbe szervezése.
- Megszakítható és állapotjelzéssel ellátott műveletek.
- Lokális térbeli indexek és határhurkok cache-elése.
- Memória- és időkorlátok, részleges eredménykezelés.
- Nagy hálós stressztesztek mobil és desktop környezetre.

**Kész, ha:** a nagy háló feldolgozása nem blokkolja tartósan a felületet, és megszakítás után a forrásadatok épek maradnak.

## 10. szakasz – Opcionális AI adapter és szabályrendszer-bővítés
**Cél:** az AI csak a strukturált rendszer hiányosságait pótolja, és új szabályok fejlesztését segítse.

Feladatok:
- Szabványos bemeneti szerződés: diagnosztikai összefoglaló, geometriai leírók, releváns régió és korlátok.
- AI csak akkor hívódjon, ha nincs megfelelő recept vagy alacsony a strukturált rendszer bizonyossága.
- AI javasolhat új stratégiát vagy receptparamétert, de nem írhat közvetlenül a jóváhagyott tudásbázisba.
- AI-javaslatok izolált tesztkörnyezetben futnak.
- Független validáció, regressziós teszt és szükség esetén emberi jóváhagyás után válhat belőlük determinisztikus szabály/recept.
- AI-költségkeret, hívásszám-korlát, cache és teljes kikapcsolhatóság.
- AI-szolgáltató cserélhető adapteren keresztül.

**Kész, ha:** a teljes alapfolyamat AI nélkül működik; az AI csak bizonyítottan nehéz eseteknél kapcsolódik be, és egyetlen AI-javaslat sem kerül automatikusan éles tudásbázisba.

## 11. szakasz – Stabil kiadás és elfogadási tesztek
**Cél:** a teljes alrendszer üzembiztos lezárása.

Feladatok:
- STL/3MF valós és szintetikus hibás minták tesztmátrixa.
- Csonka 3MF, sérült XML, részlegesen importálható mesh és teljesen vissza nem nyerhető csomag tesztjei.
- Több javítási jelölt, kézi útmutatás, elfogadás/elutasítás, visszavonás és tudásbázis-próbák.
- Független export-visszaolvasás.
- Bambu Studio és más releváns szeletelő kézi elfogadási tesztje.
- Mobil és desktop használhatósági teszt.
- Dokumentáció, hibakódok és felhasználói súgó.

**Kész, ha:** a javítási folyamat teljesen reprodukálható, a tudásbázis kizárólag ellenőrzött sikeres eseteket tartalmaz, és a meglévő generátor/export funkciók regressziómentesek.

## Függőségi sorrend és miért így

`0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11`

- A kézi rajzolás csak stabil koordináta- és jelöltmodell után épüljön.
- A tudásbázis csak a független validátor után jöhet, különben hibás javításokat tanulhatnánk meg.
- A hasonló hibák keresése csak verziózott receptformátummal megbízható.
- Az AI adaptert csak a strukturált rendszer valós hiányosságainak ismeretében érdemes megépíteni.
- A nagy hálós optimalizálás részben párhuzamosítható a 4–8. szakaszokkal, de a végleges Worker-integrációt stabil algoritmusokra kell alapozni.

## Első konkrét munkacsomag

A következő fejlesztési ciklusban kizárólag a 0–1. szakasz induljon el:
1. jelenlegi javító/import kód felülvizsgálata;
2. Repair Session és Candidate adatmodell;
3. nem destruktív jelöltmásolat és állapotkezelés;
4. tesztek az eredeti mesh változatlanságára, attribútummegőrzésre, visszavonásra;
5. dokumentáció és fájltérkép frissítése.

Ezzel stabil alapot hozunk létre anélkül, hogy túl korán bonyolult UI-t, AI-t vagy tanulási rendszert építenénk.


## 1. szakasz – első implementációs kör (2026-12-11)

**Státusz: részben megvalósítva; a CI-visszaellenőrzés még hátravan.**

Elkészült kódban:
- `js/intelligentMeshRepair/meshClone.js` – védett másolatkészítés typed array, ArrayBuffer, DataView, tömb és egyszerű objektum metaadatok számára; a közös bufferrel rendelkező nézetek kapcsolata a másolatban is megmarad.
- `js/intelligentMeshRepair/repairSession.js` – privát forrásmesh-snapshot, másolatot visszaadó getterek, forrásmesh szerkezeti ellenőrzése, jelöltregiszter és egyszerre egy aktív jelölt kiválasztása.
- `js/intelligentMeshRepair/repairCandidate.js` – független mesh-példány, stratégiaazonosító, metaadat/diagnosztika másolat, valamint korlátozott állapotgép.
- `tests/intelligent-mesh-repair-core.test.js` – klónozás, forrásvédelem, jelöltek függetlensége, attribútum- és anyagmegőrzés, hibás bemenet és állapotátmenetek tesztjei.
- A core teszt bekerült a `test:export` futtatási csoportba, így a teljes `npm test` részeként is lefut.

**Szándékos korlátok ebben a körben:**
- Nincs még legacy javítóadapter, mintafelismerés, javítási algoritmus, viewer-előnézet vagy UI-integráció.
- Nincs még undo/redo és munkamenet-újraállítás; ezekhez a műveleti napló és a jelöltgenerálás szerződését előbb stabilizálni kell.
- A forrásazonosító jelenleg munkamenet-azonosító, nem tartalom-fingerprint. A fingerprintet a későbbi provenance-rétegben, stabil hash-stratégiával kell bevezetni.
- A `verified` állapot csak azonosított, sikeres verifier-eredménnyel érhető el; az `applied` állapot csak ezt követően engedélyezett.
- A CI sikeréről csak a GitHub Actions futás befejezése után számolunk be.


### 1. szakasz – CI-visszaellenőrzés (2026-12-11)
- [AUTOMATIZÁLT CI SIKERES] A 3D generator regression workflow a `e8deebee24d853a166e2fda86e40120d72f142d3` commiton sikeresen lefutott.
- `npm test`, a független exportfájl-validálás és a workflow által futtatott JavaScript-szintaxisellenőrzések sikeresek.
- Ez az 1. szakasz első core implementációját igazolja; a fingerprint, undo/redo, session restore, memória-/méretkorlátok és a legacy adapter továbbra is hátravan.
- Böngészős, mobilos és szeletelő elfogadási teszt nem történt.


## 1. szakasz – forrásazonosítás és műveleti napló (2026-12-11)

**Státusz: implementálva, célzott tesztekkel lefedve; teljes CI-ellenőrzés folyamatban.**

- `js/intelligentMeshRepair/meshFingerprint.js` – kanonikus, objektumkulcs-sorrendtől független SHA-256 fingerprint a teljes mesh-adatmodellre (geometria, topológia, csúcsattribútumok, anyag-hozzárendelések és plain metadata).
- `RepairSession.create()` – aszinkron munkamenet-létrehozó, amely a védett forrásmásolatról számítja a fingerprintet. Az örökölt szinkron konstruktor kompatibilitásból megmaradt, de nem készít fingerprintet.
- `js/intelligentMeshRepair/operationJournal.js` – append-only, memóriában tárolt eseménynapló; a napló lezárása SHA-256 hash-láncot ad, külön ellenőrző függvénnyel.
- A session és candidate események rögzítik a létrehozást, fingerprintet, jelölt létrehozását/módosítását, előnézetet, kiválasztást, állapotváltást, ellenőrzési eredményt, elutasítási/hibaokot és a munkamenet lezárását.
- A hitelesített jelölt hálója a hitelesítés után nem módosítható.
- `tests/intelligent-mesh-repair-provenance.test.js` – fingerprint-stabilitás és érzékenység, session snapshot, hash-lánc és manipulációészlelés, naplóesemények, hitelesített jelölt védelme.
- **Korlát:** a napló jelenleg memóriában él; tartós mentés/visszaállítás, külsőleg megbízható head-hash tárolás és undo/redo visszajátszás még nincs. A hash-lánc önmagában nem digitális aláírás.
- **Korlát:** a SHA-256 Web Crypto API-t igényel; a kanonikus bemenet alapértelmezett korlátja 256 MiB.
- Részletes szerződés: `js/intelligentMeshRepair/phase-1-provenance.md`.


### Provenance CI-eredmény és független M06 eltérés (2026-12-11)
- [SIKERES] A 3D workflow `npm run test:export` csoportja 47/47 teszttel zöld; ezen belül mind a 9 fingerprint/journal provenance teszt sikeres.
- [KÜLÖNÁLLÓ M06 BLOKKOLÓ] A teljes `npm test` folyamat ezt követő `test:image-analysis` lépése hibázik: a `tests/image-analysis.test.js` még `m06.2` verziót vár, az aktuális elemző `m06.4` verziót ad vissza. Ez nem a provenance tesztcsoport hibája.
- A legutóbbi 3D workflow: [48704497062](https://github.com/zsopro/stl_generators/actions/runs/48704497062); a provenance és export tesztcsoport zöld, a teljes workflow a fenti M06 eltérés miatt piros.

## 1. szakasz – Undo/Redo és Repair Session visszaállítás (2026-12-11)

**Státusz: implementálva; a 3D workflow `test:export` csoportja 60/60 teszttel sikeres.**

- `js/intelligentMeshRepair/undoRedoHistory.js` – korlátozott, snapshot-alapú, jelöltenként izolált Undo/Redo; alapérték: 50 művelet és 128 MiB snapshot.
- `RepairSession.undo()` / `redo()` – a forrásmesh érintetlen marad; új szerkesztés Undo után törli a Redo ágat.
- A napló append-only marad; Undo és Redo külön eseményként kerül be.
- `sessionSerialization.js` – verziózott bundle, typed-array típusok megőrzésével.
- `RepairSession.exportBundle()` / `RepairSession.restore()` – forrás fingerprint és journal hash-lánc ellenőrzésével.
- Restore után a candidate állapotok `proposed` állapotba kerülnek, a kiválasztás törlődik; a korábbi verified/applied jelző nem tekinthető hitelesnek.
- Tesztek: `tests/intelligent-mesh-repair-undo-restore.test.js`.
- Részletes szerződés: `js/intelligentMeshRepair/phase-1-undo-redo-restore.md`.

## 2. szakasz – Determinisztikus mintafelismerés (2026-12-11)

**Státusz: első elemző és szabályalapú matcher implementálva; a `test:export` csoport 60/60 teszttel sikeres.**

- `meshPatternAnalyzer.js` – határhurkok, nyitott/elágazó határok, non-manifold élek, winding-konfliktusok, degenerált/duplikált lapok, nem használt csúcsok és összefüggő komponensek elemzése.
- A határhurkok geometriai és statisztikai leírókat őriznek meg: kerület, terület, centroid, normál, síkbeli eltérés, PCA-alapú alakarány, kompakt­ság, élhossz- és fordulási/görbületi statisztika.
- A normalizált jellemzők modellátlóhoz viszonyítottak; a cél a lépték- és orientációfüggetlen mintafelismerés.
- `meshPatternMatcher.js` – verziózott determinisztikus szabályregiszter; magyarázatokat, kockázatot és lehetséges stratégiaazonosítókat ad.
- A matcher pontszáma szabályilleszkedési erősség, nem valószínűség és nem javítási sikerígéret.
- Tesztek: `tests/intelligent-mesh-repair-patterns.test.js`.
- Részletes leírás: `js/intelligentMeshRepair/phase-2-pattern-recognition.md`.
- **Korlát:** ebben a szakaszban még nincs javítási jelöltgenerálás vagy automatikus javítás. Ez a 3. szakasz feladata.
- **CI:** [48710110944](https://github.com/zsopro/stl_generators/actions/runs/48710110944) – 60/60 `test:export` teszt és 14/14 image-analysis teszt sikeres; a teljes `npm test` egy külön Parametric 3D Studio teszthiba miatt piros (`parametric-studio-controller.test.js:18`, 24 helyett undefined). A laser workflow zöld: [48710110974](https://github.com/zsopro/stl_generators/actions/runs/48710110974).

## Következő: 3. szakasz – Javítási jelöltmotor és rangsorolás

A mintafelismerő szabályokból különálló RepairCandidate példányokat kell előállítani. Elsőként a meglévő konzervatív javítóadaptert kötjük be, majd a biztonságos, egymástól különböző stratégiákat és paraméterváltozatokat. Minden jelölt előzetes validációt és kockázati besorolást kap; véglegesítés továbbra sem történhet automatikusan.
