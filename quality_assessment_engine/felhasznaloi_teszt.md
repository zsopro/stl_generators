# QAE / Mesh Quality – felhasználói elfogadási teszt

**Cél:** a Mesh Quality Assessment (M02–M05) tényleges böngészős működésének ellenőrzése a Mesh Repair munkafolyamatban.  
**Tesztág:** \`feature/multicolor-3mf\`  
**Automatizált előfeltétel:** a teljes projektregresszió és exportvalidáció zöld (446/446 teszt, 0 hiba).  
**Fontos:** ez elfogadási teszt, nem geometriai vagy gyártási tanúsítvány.

## 1. Előkészítés

1. A feature ág legfrissebb telepített/előnézeti változatát nyisd meg a Modell importálása és javítása oldalon.
2. Készíts másolatot a tesztfájlokról; eredeti vagy fontos modellt ne használj.
3. Készíts elő:
   - **A – tiszta háló:** zárt, egyszerű, normálisan orientált STL (pl. tesztkocka vagy tetraéder).
   - **B – nyitott háló:** egy egyszerű modell, amelyen egy síkbeli felület vagy határszakasz hiányzik.
   - **C – javítható hibás háló:** olyan STL, amelyen a Mesh Repair legalább egy javítási jelöltet tud generálni.
   - **D – nem javítható vagy verifier által elutasított jelölt:** ha a generátor ilyen jelöltet ad, ezt is használd.
4. Jegyezd fel a böngészőt, eszközt és a tesztfájlok nevét.

## 2. M01–M03: alap- és részletes hálóminőség

### Teszt 2.1 – tiszta zárt modell (A)
1. Töltsd be az A fájlt.
2. Indítsd el a **Háló ellenőrzése** műveletet.
3. Kérd a **Javítási lehetőségek keresése** műveletet is, ha a felület ezt engedi.

**Elvárt eredmény**
- A modell betöltődik és a 3D nézetben látható.
- A rendszer nem jelez kitalált hibát.
- Ha nincs javítandó hiba, nem kell javítási jelöltet létrehoznia.
- Nincs automatikusan megjelenített minőségi pontszám vagy „nyomtatható” garancia.

### Teszt 2.2 – nyitott felület (B)
1. Töltsd be a B fájlt, futtasd a hálóellenőrzést.
2. Generálj javítási jelölteket.
3. Nézd meg a jelöltek előnézetét.

**Elvárt eredmény**
- A nyitott határ / topológiai probléma felismerhető a diagnosztikában.
- A M02 részletes geometriai metrikák a javítás utáni QAE panelen jelennek meg.
- A M03 orientációs panel nyitott hálónál nem ad előjeles zárt térfogatot; a zárt héj jelzése hamis/nem alkalmazható.
- A rendszer nem nevezi automatikusan hibásnak a tervezett éles normálátmeneteket.

## 3. M05: javítási stratégiák összehasonlítása

1. A C fájlon indíts javításijelölt-generálást.
2. Nézd végig az összes jelöltet az **Előző/Következő** gombokkal.
3. Keresd meg a **Javítási stratégiák minőségi összehasonlítása** panelt.
4. Ellenőrzés előtt figyeld meg a jelöltek státuszát.
5. Válassz ki egy jelöltet, futtasd a **Független ellenőrzés** műveletet.
6. Ha az ellenőrzés sikeres, nézd meg újra a M05 panelt.
7. Ha van verifier által elutasított jelölt (D), ellenőrizd azt is.

**Elvárt eredmény**
- Minden jelölt külön sorban szerepel.
- A még nem ellenőrzött jelölt nem kap ajánlási helyezést.
- Csak teljes, azonos profilú értékelés és független verifier \`pass\` esetén jelenhet meg ajánlási helyezés.
- A romló vagy vegyes eredmény nem jelenhet meg javulásként.
- A rangsor tanácsadó jellegű; nem választ ki és nem alkalmaz automatikusan jelöltet.
- A független verifier sikertelensége esetén a jelölt nem alkalmazható.

## 4. M02–M03: javítás utáni értékelés

1. A verifier által sikeresnek minősített jelöltet alkalmazd a **Javítás alkalmazása** gombbal.
2. Ellenőrizd a **Mesh Quality Assessment** panelt.
3. Hasonlítsd össze a „Javítás előtt” és „Javítás után” részt.

**Elvárt eredmény**
- Megjelenik az alap geometriai, részletes M02 és orientációs M03 előtte/utána eredmény.
- A megszűnt, új, csökkent és növekedett hibák külön láthatók.
- A forrásmodell változatlan marad; a javítás külön munkapéldányra kerül.
- A pontszám mező „nem számított” marad, amíg nincs kalibrált profil.
- A QAE panel kifejezetten jelzi, hogy nem helyettesíti az IMR független verifiert és nem ad gyártási engedélyt.
- Ha a QAE diagnosztika hibát jelez, attól a sikeresen alkalmazott IMR-javítás állapota nem változhat sikertelenre.

## 5. Állapot-visszaállítás és export

1. Tölts be egy másik STL/3MF fájlt.
2. Ellenőrizd, hogy az előző modell QAE panelje eltűnt.
3. Sikeresen ellenőrzött és alkalmazott javított munkapéldányon próbáld ki az elérhető exportot.

**Elvárt eredmény**
- Az előző modell metrikái nem maradnak az új modell mellett.
- Export csak sikeresen ellenőrzött és alkalmazott javított munkapéldányból indul.
- A letöltött fájl megnyitható a használt szeletelőben; a geometriát és az orientációt ott is ellenőrizd.

## 6. Mobil és asztali megjelenítés

1. Ismételd meg a 3. és 4. tesztet keskeny mobilnézetben.
2. Ellenőrizd a M05 panelt és az előtte/utána QAE panelt is.

**Elvárt eredmény**
- A panelek nem lógnak ki a képernyőről.
- A kártyák mobilon egymás alatt jelennek meg.
- A szövegek, státuszok és gombok olvashatók és használhatók.
- Nézetváltáskor a munkamenet és a betöltött modell nem tűnik el váratlanul.

## 7. M04 – Manufacturing QA határ

Az M04 automatikusan a M09 \`manufacturingWorkflow.prepare()\` által már előállított validációt és becslést használja. A 3D nyomtatási és lézeres útvonal automatizált tesztje a \`tests/manufacturing-pipeline.test.js\` fájlban fut.

**Jelenlegi elfogadási korlát:** az M04 QAE eredmény belső preflight-eredményként csatolódik; külön, felhasználó által megnyitható Manufacturing QA dashboard jelenleg nincs. Ezért ebben a körben ne keress külön M04 panelt a Mesh Repair oldalon. A M09 exportblokkolásának ettől függetlenül érvényben kell maradnia.

## 8. Változatlan biztonsági döntés

A Mesh Repair 5. szakasz felhasználói visszaigazolását továbbra is elhalasztjuk. Ez a teszt nem kér és nem aktivál ilyen jóváhagyási lépést. A jelölt alkalmazását továbbra is az IMR független verifier szabályai védik.

## 9. Visszajelzési sablon

Minden tesztesetnél jelöld: **Sikeres / Hibás / Nem tesztelhető**.

- Eszköz és böngésző:
- Tesztfájl neve és típusa:
- Teszteset száma:
- Eredmény:
- Mit vártál:
- Mit tapasztaltál:
- Hibaüzenet (pontos szöveg vagy képernyőkép):
- A hiba megismételhető? (igen/nem)
- Egyéb észrevétel:

**Kérlek, a tesztfájlokat és képernyőképeket úgy válaszd meg, hogy ne tartalmazzanak személyes vagy bizalmas adatot.**

 
## 2026-12-26 – S0–S12 kiegészítő elfogadási ellenőrzések

### S2 – Image QA
1. Adj át egy nem átlátszó, kis felbontású, homogén szürke tesztképet.
2. Profilküszöb nélkül az eredmény `incomplete` legyen, ne `pass`; a mért tónusadatok látszódjanak.
3. Adj meg `minWidthPx` és `minContrastStdDev` küszöböt; a küszöb alatti értékek külön findingként jelenjenek meg.
4. Teljesen átlátszó képnél ne legyen pozitív minősítés.

### S3 – Vector Geometry QA
1. Adj át egy külső kontúrt és belső lyukat tartalmazó Vector Document v9 dokumentumot.
2. Ellenőrizd az outer/hole gyűrűszámot és a parent kapcsolat megőrzését.
3. Próbálj önmetsző vagy hiányos compound path profilt; az eredmény nem lehet `pass`.
4. A forrás Vector Document JSON-ja az értékelés után maradjon változatlan.

### S9 – Parametric Scene QA
1. Adj át egy zárt tetraéder mesh-t Parametric Scene v1 jelenetben; a közös Geometry QA adaptert használja.
2. Adj át üres jelenetet; az eredmény `incomplete` legyen.
3. Ellenőrizd, hogy a forrásjelenet az értékelés alatt nem módosul.

### S5/S8 – Pontozási kapu
1. Kalibrálatlan profillal a score `null`, `scoreStatus=not-calculated`.
2. Candidate-pass riport önmagában nem engedélyez pontozást.
3. Jóváhagyott tanúsítványhoz reviewer azonosító, jóváhagyási idő és a referencia-adathalmaz SHA-256 lenyomata szükséges.
4. Validált profillal, teljes értékelésen fut a pontozás; critical finding esetén a pontszám 0.
5. Unknown severity vagy null count mellett a pontszám maradjon nem számított.

### S6–S7 – Értelmezés és visszajelzés
1. Az értelmezés minden állítása hivatkozzon létező finding ID-ra.
2. Inference állítás tartalmazzon bizonytalansági megjegyzést.
3. A visszajelzés csak explicit accepted/rejected/modified döntést fogadjon el.
4. A persistence adapter csak injektált adattárral működjön; rejtett külső adatküldés nincs.

### S10–S12 – Dashboard, monitoring és bővítés
1. A dashboard külön mutassa a státuszt, lefedettséget, findingokat és pontozási állapotot.
2. A monitoring eseménylistája maradjon a beállított korláton belül.
3. Az adapterregiszter utasítsa el a duplikált verziót és a hibás domainű eredményt.

**Fontos:** ezek a kézi elfogadási lépések nem helyettesítik a GitHub Actions célzott QAE és teljes projekt-regressziós futását. A ténylegesen lefutott CI eredményt külön kell ellenőrizni.
