# M09 – Egységes gyártás-előkészítési és exportfolyamat

**Státusz: fejlesztési specifikáció – implementáció csak az M08 stabil lezárása után indulhat.**
**Függőség: M07 Vector Engine és M08 2D/3D Geometry Integration.**

## 1. Cél és termékhatár

Az M09 a közös 2D és 3D geometriai alapokra épülő, gépfüggetlen gyártás-előkészítési réteg. A cél, hogy a felhasználó egy projektből ellenőrizhető, reprodukálható gyártási csomagot készíthessen 3D nyomtatáshoz vagy lézeres feldolgozáshoz.

Nem készítünk egyetlen, minden gépet vezérlő monolitikus slicert. A rendszer a geometriai előkészítést, validálást, becslést, profilkezelést és exportcsomagolást egységesíti; a gépspecifikus szeletelés, postprocesszor és hardverkommunikáció külön adapter marad.

## 2. Adat- és folyamatmodell

- Forrás: Vector Document v9, Parametric Scene v1, illetve validált mesh assetek.
- Kimenet: verziózott Manufacturing Job v1, amely a forrásazonosítókat, transzformációkat, anyag-/szerszámprofilt, műveleti sorrendet, validációs riportot és export-metaadatokat tárol.
- A Manufacturing Job nem helyettesíti a 2D vagy 3D szerkesztési dokumentumot; azokból reprodukálható munkacsomagot készít.
- Minden gyártási művelet a forrás hash-éhez és a használt profil verziójához kötött.
- A gépkommunikáció nem része az első M09 scope-nak.

## 3. M09 fejlesztési bontás

### M09.1 – Manufacturing Job szerződés
- Verziózott, validálható munkacsomag-séma.
- Forrás- és profilproveniencia, egységek, koordinátarendszer, exportcél és műveleti lista.
- Régi job-verziók migrációs szabályai.

### M09.2 – Gép- és anyagprofilok
- Lézeres gépprofil: munkaterület, sebesség/teljesítmény korlátok, fókusz- és raszterparaméterek.
- 3D nyomtatóprofil: munkatér, build plate, fúvóka, rétegmagasság és anyagkompatibilitás.
- Anyagprofilok: dokumentált, felhasználó által módosítható értékek; nincs automatikus, ellenőrizetlen gyártói feltételezés.

### M09.3 – Közös gyártási validáció
- Méret, munkaterület, koordináta-rendszer és transzformációk.
- Geometriai integritás: zárt háló, nemmanifold élek, normálok, önmetszés és minimális falvastagság, ahol értelmezhető.
- Lézeres útvonalak: nyitott/zárt pályák, lyukak, duplikációk, minimális távolság és teljesítmény-/sebességkorlát.
- Hibák és figyelmeztetések súlyossági szinttel, forrásobjektum-hivatkozással.

### M09.4 – Gyártási becslések
- Lézer: útvonalhossz, gyorsjárat, menetszám és profilfüggő becsült idő.
- 3D: geometriai térfogat és profilból származó becslési paraméterek; pontos nyomtatási időt csak slicer-adatból szabad állítani.
- Anyagfelhasználási becslésnél egyértelműen jelölni kell a becslés módszerét és pontosságát.

### M09.5 – Adapteres export
- Lézer: gépfüggetlen toolpath csomag, SVG és dokumentált postprocessor interfész.
- 3D: STL/3MF export és metaadat-ellenőrzés; szeletelőspecifikus profil/3MF integráció külön adapter.
- Export előtt kötelező validáció; hibás munkacsomag nem jelölhető gyártásra késznek.
- Export artefaktumok hash-e és verziója rögzítendő.

### M09.6 – Felület és projektmunkafolyamat
- Egységes gyártás-előkészítő nézet 2D és 3D projektekhez.
- Profilválasztás, validációs eredmény, becslés és exportállapot.
- Előnézet és hibára navigálás az eredeti objektumhoz.
- Progress, megszakítás, hibaállapot és biztonságos újrapróbálás.

### M09.7 – Regresszió és kiadási kapu
- Unit-, contract-, integration- és E2E tesztek.
- Régi projektek és Manufacturing Job round-trip.
- Több gép-/anyagprofil fixture.
- Exportált STL/3MF és lézeres útvonalak független validálása.
- Böngészős, mobil és desktop elfogadás; valós nyomtató- és lézerpróba.

## 4. Biztonsági és minőségi korlátok

- Érvénytelen geometria nem exportálható „kész” állapotként.
- A becsült gyártási idő és anyagfelhasználás nem jeleníthető meg mért adatként.
- Gép-/anyagprofil hiányában a rendszer nem találhat ki biztonságosnak látszó paramétereket.
- Hardvervezérlés csak későbbi, külön engedélyezett helyi bridge/agent projektben tárgyalható.
- A 3D slicer belső algoritmusainak újraírása nem M09 cél; a meglévő szeletelők adapteres integrációja az elsődleges.

## 5. M09 elfogadási feltételek

- A Manufacturing Job determinisztikusan menthető, visszatölthető és validálható.
- A forrás és a gyártási profil eredete visszakövethető.
- A 2D/3D validáció közös riportformátumot használ, de a domain-specifikus ellenőrzéseket nem mossa össze.
- Az export csak sikeres kötelező ellenőrzések után jelölhető késznek.
- A becslések módszere és bizonytalansága látható.
- Minden exportformátum külön regresszióval és független validátorral ellenőrzött.
