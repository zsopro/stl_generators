# Parametrikus 3D Studio – jövőbeli fejlesztési terv

**Ág:** `feature/multicolor-3mf`  
**Dátum:** 2026-12-11  
**Státusz:** elfogadott termékirány; a szakaszok végrehajtása fokozatos.

## 1. Termékvízió

Egy modern, könnyen tanulható, de pontos 3D tervezőeszközt építünk. Az alapélmény közvetlen és vizuális: alakzatok elhelyezése, kijelölése, mozgatása és alakítása. A komolyabb képességet a pontos paraméterezés, a hierarchia, a reprodukálható objektumok és a gyártásorientált export adja.

A cél nem egy Tinkercad-klón és nem is egy teljes, professzionális CAD-rendszer az első kiadásban. Egy saját, bővíthető 3D Studio készül, amely a platform többi generátorának is közös tervezési alapot adhat.

## 2. Felületi koncepció

### Desktop

- Bal oldalt: kereső, primitívek, alakzatok, később komponens- és sablonkönyvtár.
- Középen: nagy 3D viewport, munkasík, rács, tengelyek, kamera-nézetkocka.
- Jobb oldalt: objektum Inspector, paraméterek, transzformáció, megjelenés.
- Felső eszközsáv: kijelölés, move/rotate/scale, align, group, duplicate, delete, undo/redo, mentés és export.
- Objektumhierarchia: név, típus, láthatóság, zárolás, csoportok.

### Mobil

- A viewport maradjon a fő munkaterület.
- Az alakzatkatalógus és Inspector külön, összecsukható/felnyitható panelekben működjön.
- A gesztusok ne ütközzenek: egyujjas kijelölés/objektumművelet és kétujjas kamera-navigáció világosan elkülönüljön.
- A numerikus beállítások kényelmesen szerkeszthetők legyenek mobilon is.

### Arculat

A felhasználó által megadott referencia elrendezését kombináljuk a projekt jelenlegi alapértelmezett stílusával. A színkiemelések, kártyák, gombok, árnyékok, sarkok, tipográfia és fejléc a közös Studio arculathoz igazodjanak. A referencia elrendezési inspiráció, nem márka- vagy kódmásolási alap.

## 3. Fejlesztési szakaszok

### 0. szakasz – Architektúra és határok
**Státusz: elkészült.**

- Külön parametrikus jelenetdokumentum.
- Forrásigazság és származtatott mesh szétválasztása.
- mm és Z-up koordinátarendszer rögzítése.
- A közös Generic Asset, ThreeViewport és Export Manager kapcsolódási pontjainak kijelölése.
- Meglévő generátorok védelme.

### 1. szakasz – Jelenetmodell és primitív geometria
**Státusz: alapimplementáció elkészült.**

- Verziózott jelenetdokumentum.
- Téglatest, henger, gömb, kúp.
- Paramétervalidáció és objektumműveletek.
- Determinisztikus, indexelt primitív hálók.
- Automatizált tesztek.

### 2. szakasz – Önálló Studio UI
**Következő fejlesztési szakasz.**

- Önálló Studio oldal vagy elkülönített workspace-belépési pont.
- Bal oldali primitívkatalógus keresővel.
- Középső viewport panel.
- Jobb oldali Inspector.
- Objektumhierarchia.
- Reszponzív desktop/mobil elrendezés.
- Közös arculat és HU/EN lokalizáció.

### 3. szakasz – Kijelölés és közvetlen szerkesztés

- Kijelölés viewportból és hierarchiából.
- Move, rotate, scale gizmo.
- Pontos numerikus transzformációs mezők.
- Tengelyenkénti zárolás és méretarány-megtartás.
- Snap/rácsillesztés.
- Kamera nézetek és munkasík.
- Billentyűparancsok, kontextusmenü.

### 4. szakasz – Parametrikus Inspector

- Primitívenkénti méretparaméterek.
- Szegmensszám és minőségi beállítások.
- Numerikus mező és slider szinkronizálása.
- Objektumnév, láthatóság, zárolás.
- Szín/anyag és átlátszóság.
- Paraméterváltozásra determinisztikus mesh-újraépítés.
- Érvénytelen paraméterek érthető visszajelzése.

### 5. szakasz – Műveleti előzmények és dokumentumkezelés

- Undo/redo, kezdetben legalább 20 műveleti lépéssel.
- Tranzakciós objektummódosítások: egy húzás egy előzménylépés.
- Mentés, betöltés, verziózott dokumentummigráció.
- Automatikus helyi munkamenet-helyreállítás.
- Importált mesh és parametrikus objektum eltérő szerkesztési státusza.

### 6. szakasz – Közös Core és export integráció

- Parametrikus jelenetből Generic Asset adapter.
- Több objektum, transzformáció, anyag és vertex color helyes átadása.
- Közös ThreeViewport használata.
- Export Manager bekötése.
- STL/3MF/OBJ/PLY/glTF/GLB képességek és veszteségjelentés.
- Export előtti és utáni validáció.
- Külső slicerben végzett elfogadási tesztek.

### 7. szakasz – Geometriai műveletek és kernel

- Boolean union/difference/intersection.
- Hole/üregesítés.
- Fillet és chamfer.
- Geometriai kernel kiválasztása és összehasonlítása.
- Degenerált, nem-manifold és numerikusan instabil esetek kezelése.
- Minden művelethez regressziós geometriai teszt és független validáció.

**Fontos:** ez a szakasz nem kezdődhet pusztán látványos UI-gombokkal. Előbb a kernel képességeit és licencét kell igazolni. A felület csak a ténylegesen támogatott műveleteket engedélyezheti.

### 8. szakasz – Csoportok, komponensek és újrafelhasználható paraméteres elemek

- Hierarchikus csoportok.
- Saját paraméteres komponens mentése.
- Komponens újrafelhasználása más projektekben.
- Paraméterkapcsolatok és függőségi gráf.
- Első mintaprojekt: csavartartó vagy rugalmas tartó, méret-, furat- és falvastagság-paraméterekkel.
- Komponensverziózás és kompatibilitás.

### 9. szakasz – Haladó modellezési eszközök

- Egyszerű 2D vázlat és kihúzás.
- Revolve és sweep – csak megfelelő geometriai alappal.
- Tükör, mintázat, tömbösítés.
- Referenciasíkok és tengelyek.
- Méret- és geometriai kényszerek későbbi, külön tervezett solverrel.

### 8–9. szakasz – 2026-12-19 állapot

- M08 deklaratív komponensdefiníció és paraméterezett példányosítás elkészült; a menthető vizuális könyvtár és kompatibilitás-migráció még nyitott.
- M09 lineáris/radiális mintázás és síkra tükrözés controller-szinten elkészült. A sketch szerkesztő, kényszerrendszer, sweep és revolve továbbra is külön fejlesztési feladat.

### 10. szakasz – Gyártásorientált munkafolyamat

- Falvastagság- és méretellenőrzés.
- Nyomtathatósági figyelmeztetések.
- Tájolási és alátámasztási előkészítés későbbi modulokkal.
- Anyag- és színkezelés.
- Több objektumos 3MF összeállítás.
- Szeletelőben történő megnyitás és gyakorlati ellenőrzés.

### 5–6. szakasz – első integrációs iteráció (2026-12-11)

**Első implementáció elkészült, automatizált és böngészős ellenőrzésre vár.**

- Helyi IndexedDB projektmentés a közös ProjectRepository használatával.
- Mentett Parametrikus 3D Studio projektek listázása, betöltése és törlése.
- Betöltéskor jelenetvalidálás, kijelölés és undo/redo előzmények alaphelyzetbe állítása.
- Közös Export Manager felület bekötése.
- Exporthoz parametrikus jelenet → Generic Asset átalakítás.
- A formátumlista a ténylegesen regisztrált exportadapterek alapján jelenik meg.

**Korlát:** a mentés jelenleg az adott böngésző helyi IndexedDB tárhelyére szól, nem felhőbe. A böngészős letöltések, valódi STL/3MF/OBJ/PLY kimenetek és Bambu Studio megnyitás kézi elfogadási tesztje még szükséges.

## 4. Első MVP elfogadási kritériumai

Az első használható verzió akkor tekinthető MVP-nek, ha:

1. A felhasználó létrehozhatja a négy alapprimitívet.
2. A viewportban kijelölheti, mozgathatja, forgathatja és méretezheti őket.
3. A hierarchia és a viewport kijelölése mindig szinkronban van.
4. A jobb oldali Inspectorban a méretek és transzformációk pontosan megadhatók.
5. A paraméter módosítása újraépíti a geometriát, nem veszíti el a forrásparamétereket.
6. A láthatóság, zárolás, átnevezés, duplikálás és törlés működik.
7. Az undo/redo a dokumentumműveleteket helyesen állítja vissza.
8. A jelenet menthető és visszatölthető.
9. A modell a közös Export Manageren keresztül exportálható.
10. A meglévő Litofán/Dombormű/Kulcstartó funkciók regressziómentesek maradnak.

## 5. Tudatosan kerülendő hibák

- Ne építsünk egyetlen nagy, mindent kezelő UI-controller fájlt.
- Ne tároljuk a Three.js objektumokat a jelenetdokumentumban.
- Ne a generált mesh legyen az egyetlen szerkeszthető forrás.
- Ne ígérjünk CAD-műveletet olyan kernel nélkül, amely azt ténylegesen elvégzi.
- Ne keverjük a mesh-exportot a natív parametrikus CAD-exporttal.
- Ne tegyük a mobil UI-t a desktop felület egyszerű lekicsinyített másolatává.
- Ne nevezzünk egy funkciót késznek csak azért, mert a gomb vagy a panel megjelent.

## 6. Következő konkrét feladat

A 2. szakasz indítása előtt a meglévő ThreeViewport és az alkalmazásoldali stílusok kapcsolódási pontjait kell ellenőrizni. Ezután létrehozható az önálló Studio UI váz, a viewport tényleges megjelenítése nélkül is tesztelhető UI-állapottal és adapterhatárokkal. A következő iterációban a viewportot kell bekötni, majd a kijelölés és az Inspector következik.

## Frissítés – 2. és 3. szakasz

**2. szakasz – első implementáció elkészült, böngészős ellenőrzésre vár.**
- Önálló `parametric-3d-studio.html` belépőpont és főoldali dashboard hivatkozás.
- Hárompaneles UI: primitívkatalógus/hierarchia, 3D viewport, Inspector.
- Közös arculatot használó, reszponzív desktop/mobil stílus.
- Geometriai paraméterek, név, láthatóság, zárolás szerkesztése.

**3. szakasz – első interakciós implementáció elkészült, böngészős ellenőrzésre vár.**
- Viewport és hierarchia alapú kijelölés.
- Move/Rotate/Scale gizmo.
- Pontos transzformációs mezők.
- Mozgatási rácsillesztés, kamera alapnézet/felülnézet és fókusz.
- Billentyűparancsok és 20 lépéses undo/redo.
- Jelenet → Generic Asset adapter és tesztek.

**Még nem része a 2–3. szakasz lezárásának:** közös Export Manager bekötés, tartós projektmentés/betöltés, boolean/fillet/chamfer, csoportosítás, tengelyzárolás és egyenletes skálázás. Ezek külön szakaszok vagy további iterációk.


## Frissítés – geometriai műveletek

**1. Geometriai alapok stabilizálása – első implementáció**
- Csoportok és csoporttagság megőrzése klónozáskor, mentéskor és betöltéskor.
- Zárolt objektumok módosításának/törlésének tiltása.
- X/Y/Z igazítás transzformált világkoordinátás bounding box alapján.
- Egyenletes numerikus méretezés arányos skálafaktorral.
- Korlát: a csoportok egyelőre hierarchikus szervezési egységek; több objektum együttes gizmo-transzformációja még nincs befejezve.

**2. Boolean kernel és műveletek – első implementáció**
- Manifold WASM, `manifold-3d@3.5.5`, Apache-2.0.
- Union, subtract, intersect.
- Két objektum Shift+kattintásos kijelölése; kivonásnál a kijelölési sorrend számít.
- A Boolean eredmény származtatott mesh objektum; a két operandust lecseréli, Undo visszaállítja őket.
- A nem manifold bemeneteket a kernel elutasítja.

**3. Fillet / Chamfer**
- A gombok helye előkészítve, de a funkciók letiltva.
- A Manifold normálalapú simítása nem helyettesíti a valódi él menti lekerekítést vagy letörést.
- További fejlesztés szükséges külön élkezelő/bevel algoritmussal és teszteléssel.

**4. Tesztelés**
- Új regressziós és adaptertesztek bekerültek a `test:parametric` csomagba.
- A CI szintaxisellenőrzése bővült.
- A valódi WASM böngészős futás, WebGL, mobil és Bambu Studio ellenőrzés még nyitott elfogadási teszt.


## Kiegészítés – téglatest élkezelés (2026-12-11)

- A korábban letiltott Lekerekítés és Letörés műveletek első, valós implementációja elkészült **téglatestek összes élére**.
- A Manifold WASM `levelSet` implicit felületépítője hozza létre a lekerekített vagy letört téglatest zárt hálóját; a felhasználó mm-ben adja meg a sugarat/méretet.
- A sugár/letörés méretét a rendszer a téglatest legkisebb félméretéhez viszonyítva korlátozza.
- A létrejövő eredmény származtatott mesh objektum lesz, amelynek metaadatai megőrzik a művelet típusát. A forrásprimitív helyére kerül, Undo-val visszaállítható.
- **Korlát:** ez nem tetszőleges háló bármelyik élének kijelölhető fillet/chamfer művelete. Jelenleg kizárólag parametrikus téglatest minden élére alkalmazható; a felületi felbontás az implicit felület mintavételezéséből ered, ezért a böngészős minőség/terhelés ellenőrzése szükséges.

## Felzárkóztatási állapot – 2026-12-11

A 4–6. szakasz első integrációs változata már a kódban van; a státusz nem „nincs meg”, hanem „első implementáció, felhasználói/böngészős elfogadási tesztre vár”. A 7. szakasz első változata is bekerült, de nem teljes CAD-kernelként kezeljük.

- **4. szakasz:** numerikus geometriai paraméterek, név/láthatóság/zárolás és objektumszín Inspector vezérlő; a szín átmegy az export anyag-adatába. Hátra van a slideres paraméterezés, fejlettebb anyagbeállítások és a UX-ellenőrzés.
- **5. szakasz:** 20 lépéses Undo/Redo, tranzakciós húzás, IndexedDB mentés/betöltés/törlés. Hátra van az automatikus helyreállítás és a dokumentummigrációs stratégia.
- **6. szakasz:** Generic Asset adapter és Export Manager bekötés. Hátra van a böngészős fájlexport és a Bambu Studio/szeletelő elfogadási teszt.
- **7. szakasz:** Manifold WASM Boolean union/subtract/intersect, téglatest összes élére fillet/chamfer első változat, valamint független zárt-háló ellenőrzés. Hátra van a valós WASM böngészős validáció, a geometriai minőség ellenőrzése és a kernel-alternatívák dokumentált összevetése.

**Fontos:** a csoportok jelenleg hierarchikus címkék, nem valódi közös transzformációs parentek. A fillet/chamfer csak téglatest minden élére vonatkozik. A mock teszt nem egyenértékű a valódi Manifold WASM futással. A szakaszok „elkészült” jelölését csak a kód-, automatikus és felhasználói ellenőrzési szintek külön feltüntetésével használjuk.

## Felzárkóztatás – 4–6. szakasz második iteráció (2026-12-13)

- **4. Inspector:** numerikus geometriai mezők mellé szinkronizált tartománycsúszkák; a pontos számmező a csúszka tartományán kívüli értékeket is engedi. Objektumszín exporton át megőrződik.
- **5. Dokumentumkezelés:** 900 ms-os debounce-olt IndexedDB helyreállítási snapshot minden jelenetmódosítás után; indításkor visszaállítási kérdés; normál projektmentés/betöltés után a recovery snapshot törlődik. A jelenetdokumentum v1 sémaverzióját központi kapu ellenőrzi, ismeretlen verziót nem próbál csendben átértelmezni.
- **6. Core/export:** a többobjektumos export útvonal automatikus tesztje lefedi az objektumonkénti színt, világtranszformációt és a rejtett objektumok kizárását.

**Automatikus ellenőrzés:** a 2026-12-13-i 3D generator regression workflow sikeres: [GitHub Actions](https://github.com/zsopro/stl_generators/actions/runs/49052164041). A Parametric Studio-hoz kapcsolódó tesztcsoportok: 25/25, 9/9, 10/10; teljes generátor regresszió 93/93; export/import regresszió 44/44; további csomagok 25/25, 3/3, 9/9, 5/5, 5/5, 5/5. Minden felsorolt tesztcsoport hibamentes.

**Még nyitott a 4–6. szakasz elfogadásához:** valódi böngészős csúszka- és Inspector használat; IndexedDB helyreállítás tényleges böngészőben/újratöltés után; Export Manager fájlletöltés és Bambu Studio többobjektumos/színes 3MF ellenőrzés. Ezeket a 7. szakasz böngészős kerneltesztjével együtt később külön felhasználói tesztlistán ellenőrizzük.

- M09 bővítés: vektoros profilból forgástest létrehozása és csavart/kúpos extrudálás API-szinten elkészült; a grafikus profil-szerkesztővel való teljes interaktív összekötés, illetve a sweep és kényszerrendszer külön munkacsomag.


## Következő integrációs és CAD szakaszok

1. **Vector–3D átadás stabilizálása:** handoff tesztek, hibás/hiányzó adat kezelése, valódi böngészős Manifold WASM ellenőrzés és UX dialógus.
2. **Vektorprofil-konverzió:** polygon, rect, ellipse, zárt polyline/Bézier validált `compoundPath` formára alakítása, lyukak és több kontúr megőrzésével.
3. **Sketch és parametrikus szerkesztés:** 2D vázlatok, méretkényszerek, geometriai constraint solver, profilok módosítása és újragenerálása.
4. **További gyártási geometriák:** sweep és loft, útvonal/keresztmetszet validáció és hibajelentés.
5. **Komponenskönyvtár és paraméteres frissítés:** felhasználói komponensek mentése, verziózás és függőségi paraméterek.
6. **Böngészős elfogadási teszt:** mobil/desktop, profilátadás, extrude/revolve, undo, projektmentés, export és külső slicer megnyitás.


## M10 lezárása és további szakaszok

- **M10 – zárt alakzatok 3D profilkonverziója:** első változat elkészült; elfogadott típusok: rect, roundedRect, ellipse, polygon, star, zárt polyline/Bézier és compoundPath. Nyitott görbék és raszter/szövegobjektumok kizártak.
- **M11 – vektorprofil-szerkesztés és újragenerálás:** a 3D mesh eredetkapcsolatának megőrzése, paraméterváltoztatás utáni újraépítés, forrásverzió ellenőrzése.
- **M12 – Sketch/constraint alapok:** geometriai kényszerek, méretezés, vízszintes/függőleges, egybeesés, érintő és egyenlő kényszerek; solver külön tesztelve.
- **M13 – haladó geometriai műveletek:** sweep/loft, keresztmetszet- és útvonalvalidáció, teljesítménykorlátok.
- **M14 – böngészős és gyártási elfogadási tesztek:** valódi Manifold WASM runtime, desktop/mobil, exportfájlok független ellenőrzése, Bambu Studio megnyitás.
