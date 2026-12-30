# QAE / M06–M14 – lezáró tesztelői lista

**Tesztág:** `feature/multicolor-3mf`  
**Cél:** a fejlesztői előkészítés után a valós böngészős, referencia-adatos és gyártási elfogadás elvégzése.  
**Fontos:** a tesztelő csak az elvégzett lépést jelölje sikeresnek. A hiányzó szerverbeállítás, referenciaadat vagy tesztfájl eredménye „Nem tesztelhető”, ne „Sikeres”.

## A. Automatizált CI és regresszió

Ezeket a GitHub Actions feladatokat ellenőrizd a legutóbbi feature branch commiton:

- [ ] **QAE Mesh Quality** – zöld befejezés, különösen `npm run test:qae`.
- [ ] **3D generator regression tests** – zöld befejezés.
- [ ] **M14 browser and manufacturing acceptance** – zöld befejezés.
- [ ] **M06 image analysis regression** – zöld befejezés.
- [ ] **M07 Vector Engine regression** – zöld befejezés.
- [ ] **M09 Manufacturing Pipeline** – zöld befejezés.
- [ ] **Exportvalidáció** – a QAE workflow `npm run validate:exports` lépése zöld.
- [ ] Egyik futás se maradjon queued, in_progress vagy cancelled állapotban.

Helyi checkoutban futtatható ellenőrző parancsok:

```bash
npm run test:qae
npm run test:parametric
npm run test:manufacturing
npm run test:image-analysis
npm run test:vector-engine
npm test
npm run validate:exports
npx playwright test tests/browser/m11-m14-acceptance.spec.js
```

A `npm test` már tartalmazza a célzott csomagok többségét; a külön parancsok segítenek a hiba pontos behatárolásában.

## B. M13 Loft regresszió

Használj külön tesztprojektet, amelyben több, eltérő méretű és elfordulású zárt profil szerepel.

- [ ] Egyetlen loft állomással a művelet szabályosan visszautasított vagy dokumentáltan kezelhető.
- [ ] Két állomásból érvényes loft készül.
- [ ] Három vagy több állomásnál a csatlakozó kontúrok sorrendje és csúcsindexei érvényesek.
- [ ] Eltérő csúcspontszámú, de kompatibilis profiloknál a normalizálás stabil.
- [ ] Nem kompatibilis profilnál nincs hibás vagy részlegesen exportálható mesh.
- [ ] A loft után a forrásprofilok szerkeszthetők és a 3D mesh újragenerálható.
- [ ] Undo/redo után a profilkapcsolat és a geometria együtt áll helyre.
- [ ] STL export után a fájl újra beolvasható, a háromszögindexek érvényesek.

A korábbi három regresszió célzott újraellenőrzése:
- [ ] `tests/sweep-loft.test.js` – korábbi invalid vertex index 16 hiba nem tér vissza.
- [ ] `tests/sweep-loft.test.js` – korábbi station contour IDs/counts differencia nem tér vissza.
- [ ] `tests/sweep-loft.test.js` – korábbi invalid vertex index 32 hiba nem tér vissza.

### B/2 – M13 Sweep centerline biztonsági eset

- [ ] Adj meg legalább öt pontból álló, önmagát nem keresztező útvonalat; a Sweep készítsen érvényes, zárt testet.
- [ ] Adj meg olyan útvonalat, ahol két nem szomszédos szakasz keresztezi vagy érinti egymást; a Sweep utasítsa vissza.
- [ ] Ellenőrizd, hogy az elutasított művelet nem hagy részleges mesh objektumot a Parametric Scene-ben.
- [ ] Undo/redo és export után se maradjon hibás vagy részleges geometria.

## C. M06–M09 tényleges modulintegráció

Mindegyik tesztet a valódi modulból származó bemenettel végezd, ne csak kézzel gyártott QAE objektummal.

### M06 – Image Analysis
- [ ] Tölts be valós, licencelt tesztképet.
- [ ] Futtasd az M06 elemzést, majd a QAE `m06.image-quality` adapterét.
- [ ] Profilküszöb nélkül az eredmény ne legyen hamis `pass`; a score maradjon nem számított.
- [ ] Küszöb alatti felbontás/kontraszt külön findingként jelenjen meg.
- [ ] Teljesen átlátszó vagy hibás bemenetnél az eredmény `incomplete` legyen.

### M07 – Vector Engine
- [ ] Tölts be külső kontúrt és lyukat tartalmazó valódi Vector Documentet.
- [ ] Futtasd a QAE `m07.vector-geometry` adapterét.
- [ ] Az outer/hole szerepek és a parent kapcsolat helyes legyen.
- [ ] Nyitott vagy önmetsző kontúr ne kapjon pozitív zárt-régió minősítést.
- [ ] A forrás Vector Document a vizsgálat után maradjon változatlan.

### M08 – Parametric 3D
- [ ] Készíts primitívekből és meshből álló jelenetet.
- [ ] Futtasd a QAE `m08.parametric-scene` adaptert.
- [ ] Ellenőrizd a mesh-, vertex-, triangle- és topológiai metrikákat.
- [ ] Üres/hibás jelenetnél az eredmény `incomplete` legyen.
- [ ] A QAE futtatás ne módosítsa a jelenetet.

### M09 – Manufacturing Pipeline
- [ ] Készíts tényleges 3D nyomtatási jobot gép- és anyagprofillal.
- [ ] Készíts tényleges lézeres jobot a támogatott toolpath-adatokkal.
- [ ] Futtasd a preflight/validációs folyamatot, majd a QAE `m09.manufacturing-readiness` adapterét.
- [ ] Hiányzó gép-/anyagprofil vagy becslés esetén ne legyen `pass`.
- [ ] Hibás preflight esetén a gyártási exportblokkolás maradjon érvényben.
- [ ] A QAE eredmény ne írja felül az M09 vagy a független verifier döntését.

## D. Dashboard, monitoring és visszajelzés – böngésző

**Megőrzési korlát:** alapértelmezésben legfeljebb 5000 assessment event és 5000 feedback rekord marad meg IndexedDB-ben. A régebbi rekordok automatikusan törlődnek. A teszt során ezt ne tekintsd szerveroldali backupnak vagy központi monitoringnak.

A Parametric 3D Studio oldalon:

- [ ] Nyisd meg a **Minőségvizsgálat · QAE** panelt.
- [ ] Futtasd a vizsgálatot egy egyszerű modellen.
- [ ] Ellenőrizd a státuszt, lefedettséget, metrikákat és findingokat.
- [ ] Hasonlítsd össze a jelenet JSON-ját vizsgálat előtt és után; egyezzen.
- [ ] Futtass hiányos/hibás bemenettel vizsgálatot; jelenjen meg a figyelmeztetés.
- [ ] Ellenőrizd, hogy az esemény a böngésző IndexedDB `stl-generators-qae` adatbázisának `assessment-events` tárolójába kerül.
- [ ] Frissítsd az oldalt; a korábbi események maradjanak meg.
- [ ] Teszteld, hogy a megőrzési limit feletti új eseményeknél a legrégebbi rekordok törlődnek, és az új esemény megmarad.
- [ ] Ellenőrizd, hogy a feedback store saját limitje független az event store limitjétől.
- [ ] Nyomj AI értelmezést konfigurált szerveren; csak valódi választ tekints sikernek.
- [ ] Próbáld ki az **Elfogadom**, **Módosítást igényel**, **Elutasítom** visszajelzéseket.
- [ ] Ellenőrizd az IndexedDB `assessment-feedback` tárolóját, a döntést, a megjegyzést és az assessment azonosítót.
- [ ] IndexedDB tiltás vagy privát böngészőmód esetén a felület jelezze, hogy tartós mentés nem érhető el.
- [ ] Blocked/incomplete eredménynél jelenjen meg a figyelmeztetés; pass eredménynél ne legyen téves riasztás.
- [ ] A monitoring panelen helyes legyen a munkamenet PASS/warning/blocked/incomplete számláló.
- [ ] Az utolsó öt tartós esemény időpontja, státusza, domainje és assessment ID-ja helyesen jelenjen meg.
- [ ] IndexedDB olvasási hiba esetén a panel jelezze a problémát, és ne jelenítsen meg kitalált eseményt.

## E. AI Interpreter – csak telepített szerveren

A GitHub Pages önmagában nem futtatja az `/api/qae/interpret` végpontot. Ezt a részt csak Node/serverless telepítés után lehet tesztelni.

- [ ] A szerveroldali titkok között be van állítva az `OPENAI_API_KEY`.
- [ ] Be van állítva a fiókban elérhető Structured Outputs-kompatibilis `OPENAI_QAE_MODEL`.
- [ ] Az API-kulcs nem jelenik meg a böngésző forrásában, localStorage-ban vagy hálózati kérés törzsében.
- [ ] API-kulcs vagy modell nélkül a végpont 503 választ ad.
- [ ] Nem POST metódusra 405 válasz érkezik.
- [ ] Valós, konfigurált szolgáltatói hívás sikeres.
- [ ] A válasz finding ID-kra hivatkozik; ismeretlen ID-t a szerver elutasít.
- [ ] Hiányos coverage esetén az AI nem állít teljes megfelelést.
- [ ] Ellenőrizd a szolgáltatói költségkeretet, naplózást, rate limitet és hozzáférés-védelmet a host környezetében.

### E/2. AI végpont hozzáférés-védelme – telepítési blokkoló kapu

A forráskód jelenlegi `api/qae/interpret.js` végpontja a szerveroldali OpenAI-kulcsot védi, minimalizálja az átadott adatokat és validálja a válasz bizonyíték-hivatkozásait, de önmagában nem valósít meg felhasználói hitelesítést vagy rate limitet. A következő pontokat csak akkor lehet sikeresnek jelölni, ha a telepítési réteg ezt ténylegesen biztosítja:

- [ ] A végpont csak hitelesített alkalmazásmunkamenetből érhető el.
- [ ] A szerver ellenőrzi a jogosultságot (nem elég az Origin/Referer ellenőrzés).
- [ ] Szerveroldali, felhasználónkénti és IP-alapú rate limit működik.
- [ ] A kérés törzsmérete és a párhuzamos kérések száma korlátozott.
- [ ] A naplózás nem rögzít API-kulcsot, teljes képet, mesh-t vagy szükségtelen személyes adatot.
- [ ] A jogosulatlan kérés 401/403 választ kap; a limit túllépése 429 választ ad.
- [ ] A korlátozás több példányos/serverless telepítésben is érvényesül, nem csak folyamatmemóriában.

**Amíg ezek nincsenek bizonyítva, az AI végpont nem tekinthető éles, nyilvános használatra biztonságosan telepítettnek.**

## F. Valós kalibráció – emberi címkézés szükséges

- [ ] Profilonként külön referencia-korpusz készül.
- [ ] Legalább 30 független, tényleges M06–M09 minta rendelkezésre áll.
- [ ] A minták között tiszta, határesetű, hibás, hiányos és nem támogatott bemenet is van.
- [ ] Minden forráshoz rögzített a licenc/jogalap és a forrás SHA-256 lenyomata.
- [ ] Minden méréshez rögzített a QAE-verzió, runId és mérési időpont.
- [ ] Emberi reviewer ellenőrizte az expectedStatus, expectedCriticalFindingIds és expectedScore mezőket.
- [ ] A korpusz megfelel a `calibration/reference-corpus-template.md` szerkezetének.
- [ ] A `validateAssessmentReferenceDataset()` ellenőrzés sikeres.
- [ ] A korpusz SHA-256 lenyomata rögzítve van.
- [ ] A kalibrációs riport `candidate-pass` státuszú, minden küszöb teljesül.
- [ ] Felhatalmazott ember jóváhagyta a tanúsítványt.
- [ ] Csak a megfelelő profilverzióhoz kötött tanúsítvány után kapcsolódik be a score.
- [ ] Kalibráció nélkül továbbra is `score: null`, `scoreStatus: not-calculated`.

**Ezt a szakaszt ne jelöld késznek addig, amíg a valós adatok és az emberi jóváhagyás ténylegesen nem állnak rendelkezésre.**

## G. M14 böngészős és gyártási elfogadás

- [ ] Futtasd a `tests/browser/m11-m14-acceptance.spec.js` Playwright tesztet.
- [ ] A Parametric Studio viewport betölt és a műveletek nem dobnak page errort.
- [ ] Sketch → kényszerek → extrudálás útvonal működik.
- [ ] M13 Loft létrehozás és újragenerálás működik.
- [ ] STL export letölthető és a fájl újra beolvasható.
- [ ] 3MF/GLB/egyéb érintett exportok megnyithatók a megfelelő ellenőrzőben.
- [ ] Manufacturing preflight hibánál az export tiltva marad.
- [ ] Valós szeletelőben ellenőrizd a méretet, orientációt, zártságot és anyagszétválasztást.
- [ ] Fizikai próbagyártásnál jegyezd fel az anyagot, gépet, szeletelőprofilt és eredményt.

## H. Visszajelzés – ezt töltsd ki a teszt után

Minden sorhoz: **Sikeres / Hibás / Nem tesztelhető**.

| Terület | Eredmény | Hiba / megjegyzés |
|---|---|---|
| CI – QAE |  |  |
| CI – teljes regresszió |  |  |
| Exportvalidáció |  |  |
| M13 Loft |  |  |
| M06 integráció |  |  |
| M07 integráció |  |  |
| M08 integráció |  |  |
| M09 integráció |  |  |
| Dashboard és IndexedDB |  |  |
| Feedback mentés |  |  |
| AI Interpreter |  |  |
| Valós kalibráció |  |  |
| M14 browser acceptance |  |  |
| Szeletelő / próbagyártás |  |  |

Tesztkörnyezet:
- Böngésző és verzió:
- Operációs rendszer / eszköz:
- Telepített commit:
- Tesztfájlok neve és forrása:
- Hiba reprodukálható?:
- Képernyőkép vagy pontos hibaüzenet:

**Lezárási feltétel:** a CI zöld, az exportvalidáció zöld, a kézi M06–M09/M13/M14 tesztek sikeresek, az AI csak telepített szerveren igazolt, a kalibráció pedig csak valós korpusz és emberi jóváhagyás után tekinthető lezártnak.

### G/2 – SVG extrudálás és többanyagú import regresszió

- [ ] Az M14 CI-ben a `F SVG vector extrusion creates closed multi-material meshes and preserves compound holes` teszt sikeres.
- [ ] Az SVG tesztben a piros külső kontúr és a belső lyuk, valamint a kék kör két külön színű, zárt mesh-ként jön létre.
- [ ] Ellenőrizd, hogy a piros kontúr belső lyuka valóban üres marad, nem töltődik be a 10 µm-es geometriai egyszerűsítés miatt.
- [ ] Az `F Parametric 3D Studio imports an SVG as separate colored closed meshes` tesztben az objektumszám 2, a színek `#FF0000` és `#0000FF`.
- [ ] Ellenőrizd a kis SVG részleteket és a szűk kontúrokat is: nem tűnhetnek el és nem olvadhatnak össze.
- [ ] A létrejött mesh-ek zártak, nem tartalmaznak degenerált vagy duplikált háromszöget; STL/3MF export és visszaimport után is érvényesek.

**CI környezet:** a QAE workflow Ubuntu 24.04-re van rögzítve a Playwright 1.56.1 Chromium telepítési kompatibilitása miatt. A javítás utáni zöld CI futást külön kell igazolni.
