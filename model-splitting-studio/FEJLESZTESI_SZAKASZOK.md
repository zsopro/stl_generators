# Modellbontó és összeállító – fejlesztési szakaszok

Kapcsolódó specifikáció: `model-splitting-studio/README.md`  
Modulazonosító: `MOD-STLG-MODEL-SPLITTING`  
Branch: `feature/multicolor-3mf`  
Állapot: terv; egyik szakasz sem tekinthető megvalósítottnak.

## F0 – Feltárás és szerződések
- Generikus asset, viewport, import/export, mesh repair, QAE és Manufacturing Job API-k élő kódauditja.
- Referenciavideók funkcióinak és kötéstípusainak követelményjegyzéke.
- Tesztmodellek jogtiszta fixture készlete.
- Pontos menüazonosító, katalógus és HU/EN lokalizáció feltérképezése.
- Elfogadás: fájlszintű függőségi térkép, ADR-ek, kockázati jegyzék.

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
- Beillesztés a Háló és nyomtatás-előkészítés kategóriába.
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
