# Quality Assessment Engine (QAE) – projektleírás

**Projektazonosító:** `quality_assessment_engine`  
**Elhelyezés:** `zsopro/stl_generators/quality_assessment_engine/`  
**Cél:** egységes, újrafelhasználható minőségértékelő rendszer a teljes STL Generators platform számára.  
**Státusz:** specifikáció + első determinisztikus Mesh Geometry QA vertical slice implementálva; a teljes QAE továbbra sem tekinthető platformszinten késznek.  
**Munk branch:** `feature/multicolor-3mf`

---

## 1. A projekt célja

A Quality Assessment Engine (QAE) a platform közös minőségértékelési rétege. Feladata, hogy a különböző modulok által létrehozott vagy feldolgozott bemeneteket és eredményeket egységes szempontok szerint megvizsgálja, értékelje, és érthető, végrehajtható visszajelzést adjon.

A QAE többek között az alábbi területeket értékeli:

- **Image QA:** képek minősége, felbontása, részletessége, kontrasztja, zajossága, tónus- és kontúrviszonyai, valamint a célfeladathoz való alkalmassága.
- **Geometry QA:** 2D kontúrok, vektoros alakzatok, topológia, 3D hálók, zárt testek, normálok, önmetszések, hibás vagy degenerált elemek és geometriai konzisztencia.
- **Manufacturing QA:** a modell, a geometria, az anyag- és gépprofil, valamint a gyártási paraméterek kompatibilitása; nyomtathatósági és gyárthatósági kockázatok.
- **Workflow QA:** az egymásra épülő feldolgozási lépések, exportok és modulok közötti adatátadás ellenőrzése.

A QAE nem pusztán hibakereső. A cél a minőség mérhető, összehasonlítható, magyarázható és idővel kalibrálható értékelése.

## 2. Alapvető működési elv

A QAE két egymást kiegészítő rétegre épül:

1. **Deterministikus mérés:** szabályok, geometriai algoritmusok, statisztikák, validátorok és tesztelhető metrikák állapítják meg a mérhető tényeket.
2. **AI-alapú értelmezés:** az AI a mért eredményeket és – ahol rendelkezésre áll – vizuális bizonyítékokat értelmezi, összefüggéseket magyaráz, kockázatokat fogalmaz meg és javítási javaslatokat készít.

Az AI nem helyettesítheti a geometriai vagy numerikus mérést. Nem állíthat bizonyosságot olyan tulajdonságról, amelyet a rendszer nem vizsgált meg. Ha az adatok hiányosak vagy az eredmény bizonytalan, ezt kifejezetten jeleznie kell.

## 3. Egységes értékelési eredmény

Minden értékelés egységes, verziózott eredményobjektumot adjon. A tervezett mezők:

- értékelés azonosítója és időbélyege;
- vizsgált objektum vagy munkafolyamat hivatkozása;
- értékelési profil és annak verziója;
- vizsgálati terület és lefuttatott ellenőrzések;
- összesített pontszám és részpontszámok;
- hibák, figyelmeztetések és kockázatok súlyossággal;
- mért bizonyítékok és metrikák;
- bizonytalansági / konfidencia információ;
- magyarázat és indoklás;
- javítási javaslatok, azok várható hatása és kockázata;
- újraértékelési és előzményhivatkozások.

A pontszám önmagában soha nem fedheti el a kritikus hibát. A kritikus hibák külön blokkoló státuszt eredményezhetnek akkor is, ha az átlagos pontszám magas.

## 4. Tervezett architektúra

### 4.1. Quality Assessment API
Egységes belépési pontot biztosít az értékelést kérő moduloknak. Meghatározza a bemeneti szerződést, az értékelési profilt, a futtatási módot és az eredményformátumot.

### 4.2. Assessment Core
Az értékelési folyamat vezérlése: feladatok indítása, ellenőrzések ütemezése, részfeladatok összegyűjtése, hibakezelés és eredmény-összeállítás.

### 4.3. Profile Manager
A különböző célokhoz tartozó értékelési profilokat kezeli. Példák: kép litofánhoz, kép lézergravírozáshoz, 2D kontúr vágáshoz, 3D modell FDM nyomtatáshoz, többszínű 3MF export.

A profilok verziózottak legyenek; a pontozási küszöbök és súlyok ne legyenek szétszórva az egyes modulok kódjában.

### 4.4. Metrics Engine
A determinisztikus mérések és validációk közös motorja. A metrikák legyenek egységtesztelhetők, reprodukálhatók és forrásukkal együtt tárolhatók.

### 4.5. AI Interpreter
A determinisztikus eredmények és vizuális bizonyítékok értelmezése. Feladata a közérthető magyarázat, a valószínű okok elkülönítése, a bizonytalanság jelzése és a célhoz illeszkedő javaslatok megfogalmazása.

Az AI nem módosíthatja észrevétlenül az eredeti képet, modellt vagy projektet. Minden módosítás külön, jóváhagyható művelet legyen.

### 4.6. Recommendation Engine
A mérési eredmények alapján rangsorolja a lehetséges javításokat. Vegye figyelembe a várható minőségjavulást, a geometriai vagy gyártási kockázatot, a feldolgozási költséget és a felhasználó célját.

### 4.7. Result & History
Az értékelési eredmények, profilverziók és újraértékelések nyomon követése. Az előzményekből összehasonlítható legyen, hogy egy javítás milyen változást eredményezett.

### 4.8. Adapterek
A QAE ne építsen párhuzamos képelemző, geometriai vagy gyártási motort. Adaptereken keresztül kapcsolódjon a meglévő és később elkészülő modulokhoz:

- M06 Image Analysis;
- M07 2D geometriai / topológiai feldolgozás;
- M08 2D–3D geometriai integráció;
- M09 Unified Manufacturing Pipeline;
- 3D Core és hálóellenőrző/javító modulok;
- Lézeres képelőkészítő és gyártási modulok;
- generátorok és exportálók.

## 5. Kapcsolat az M06–M09 fejlesztésekkel

A QAE önálló, platformszintű alrendszer, de nem különálló, párhuzamos elemzőmotor.

- **M06** biztosítja a képelemzési alapokat és a képrégiókhoz kapcsolódó geometriai/statisztikai adatokat.
- **M07** adja a 2D geometriai és topológiai feldolgozás megbízható alapját.
- **M08** teremti meg a 2D és 3D geometria közötti integrációt.
- **M09** biztosítja az egységes gyártási munkafolyamatot és a gép-/anyagprofilokkal való kapcsolatot.

A QAE fejlesztési sorrendje ezek stabil alapjaira épül. A korábbi modulok feladatait nem veszi át, hanem egységes értékelési szerződésen keresztül használja fel az eredményeiket.

## 6. Pontozás és súlyozás

A pontozás célfüggő és profilvezérelt legyen. Ugyanaz a kép vagy modell eltérő értékelést kaphat attól függően, hogy litofánhoz, lézergravírozáshoz, FDM nyomtatáshoz vagy más célhoz készül.

Követelmények:

- minden pontszámhoz tartozzon magyarázható részpontszám;
- a súlyok és küszöbértékek profilverzióban legyenek tárolva;
- kritikus hibák ne tűnhessenek el átlagolás miatt;
- a hiányzó mérés ne legyen automatikusan jó eredmény;
- az ismeretlen vagy nem támogatott eset külön státuszt kapjon;
- az értékelés legyen reprodukálható azonos bemenet, motorverzió és profilverzió mellett.

## 7. Biztonság és adatkezelés

- Az eredeti bemenet változatlanul megőrzendő az értékelés során.
- Javítás csak külön, visszavonható és naplózott műveletként történhet.
- Az AI által javasolt beavatkozás nem hajtható végre automatikusan, ha geometriai, gyártási vagy adatvesztési kockázata van.
- A felhasználó számára látható legyen, mely megállapítás mért adat, mely algoritmikus következtetés, és mely AI-értelmezés.
- A hibás, hiányos vagy nem támogatott bemenet nem eredményezhet hamis „sikeres” minősítést.

## 8. Nem célok és határok

A QAE önmagában nem:

- képszerkesztő vagy 3D modellező;
- geometriai javítómotor;
- slicer vagy G-code generátor;
- lézervezérlő;
- általános célú, minden bemenetet automatikusan megértő AI.

Ezekhez a megfelelő platformmodulokat használja, és azok eredményeit értékeli.

## 9. Minőségi és elfogadási alapelvek

- Minden metrika rendelkezzen dokumentált definícióval és tesztesetekkel.
- A kritikus hibákhoz reprodukálható tesztminta tartozzon.
- A profilok változását verziózni kell.
- A pontszámok változását regressziós adathalmazon ellenőrizni kell.
- A bizonytalanságot a felhasználói felület is mutassa.
- A QAE ne adjon kategorikus „nyomtatható” vagy „hibátlan” állítást olyan vizsgálat alapján, amely nem fedi le az adott követelményt.

## 10. Jelenlegi implementációs határ (2026-12-15)

- A core/assessmentResult.js adja a verziózott QAE eredményborítékot.
- Az adapters/meshGeometryAdapter.js a meglévő IMR analyzeMeshPatterns() elemzőt használja; nem duplikál topológiai algoritmust.
- Az adapters/meshRepairAssessmentAdapter.js a forrás- és candidate háló külön Geometry QA-ját futtatja, a results/assessmentComparison.js pedig azonos profilverzió mellett összeveti a findingokat és numerikus metrikákat.
- A baseline Geometry QA méri a csúcs-/háromszögszámot, határéleket, boundary loopokat, nem-manifold éleket, winding-konfliktusokat, degenerált és duplikált lapokat, nem használt csúcsokat és összefüggő komponenseket.
- A pontszám szándékosan null, mert nincs elfogadott és kalibrált súlyozási profil.
- Az adapters/meshRepairAssessmentAdapter.js külön értékeli a javítás előtti forrás- és az utáni jelölthálót; a results/assessmentComparison.js csak azonos profilverziójú, teljes értékeléseket hasonlít össze.
- A comparison státuszai: improved, regressed, mixed, unchanged, incomplete és incomparable. Ez nem helyettesíti az IMR független verifierét és nem engedélyezi a candidate alkalmazását.
- Kritikus nem-manifold megállapítás esetén az alapértékelés státusza blocked; ez a QAE baseline állapotjelzése, nem automatikus javítás.
- Ez nem nyomtathatósági vagy gyártási minősítés. Önmetszés, héjorientáció, falvastagság, túlnyúlás és gépprofil-kompatibilitás jelenleg nem vizsgált.
- A teljes QAE orchestráció, profilkezelés, UI és M06–M09 adapterek hátralévő feladatok.

## 11. Kapcsolódó dokumentumok

- `fajlterkep.md` – tervezett könyvtár- és fájlszerkezet.
- `tervezet a tovabbiakban.md` – fejlesztési szakaszok, sorrend és elfogadási kapuk.
- `modositasi_naplo.md` – a QAE dokumentáció és későbbi implementáció változásai.


## 12. Mesh Repair diagnosztikai integráció – 2026-12-19

A korábbi vertical slice továbbépült két célzott modullal:

- `core/meshRepairAssessmentWorkflow.js`: `applyCandidateWithAssessment()` a sikeresen, független IMR verifier által ellenőrzött jelöltet a session meglévő `applyCandidate()` metódusával alkalmazza, majd automatikusan lefuttatja a QAE előtte/utána értékelést. Sikertelen vagy nem ellenőrzött jelöltet nem alkalmaz.
- `ui/meshQualityDiagnosticPanel.js`: a javítás előtti és utáni státuszokat, metrikákat, hibamegállapításokat, változásokat és vizsgálati korlátokat jeleníti meg. A panel nem számít pontszámot, nem módosít geometriát és nem ad gyártási engedélyt.

A két modul elkészült, a hozzájuk tartozó tesztek és `npm run test:qae` CI-kapcsolat bekerült. A tényleges Mesh Repair felülethez történő bekötés még külön integrációs lépés; ezért a QAE panel jelenleg nem tekinthető a felhasználói alkalmazásban aktívnak. A Mesh Repair ötödik szakaszának felhasználói visszaigazolása változatlanul elhalasztott.

## 13. Tényleges Mesh Repair UI-integráció – 2026-12-19

A QAE utóértékelés most már az `import.html` modellimportáló/javító felületén is be van kötve. A felhasználó által kiválasztott, független IMR verifierrel sikeresen ellenőrzött javítás alkalmazása után a rendszer automatikusan értékeli a forrás- és javított munkapéldányt, majd megjeleníti az előtte/utána metrikákat, findingokat, változásokat és korlátokat. A panel új fájl betöltésekor, új hálódiagnosztikánál vagy új javítási jelöltek létrehozásakor törlődik. A QAE hibája nem írhatja felül a sikeres IMR alkalmazás állapotát.

A felületi bekötéshez tartozó regressziós teszt bekerült a QAE tesztparancsba és a GitHub Actions workflow-ba. A tényleges böngészős, Three.js-alapú interakciós tesztelés továbbra is külön manuális ellenőrzési feladat.
