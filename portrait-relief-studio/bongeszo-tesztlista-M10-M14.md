# Portrait Relief Studio – M10–M14 böngészős tesztlista

**Cél:** kézi elfogadási teszt Chrome/Edge/Firefox böngészőben, asztali és mobil nézetben.  
**Tesztelt ág:** `feature/multicolor-3mf`  
**Fontos:** a lista végrehajtása előtt rögzítsd a commit SHA-t, böngészőverziót, operációs rendszert és a tesztképek azonosítóját. A kipipálás csak tényleges végrehajtás után megengedett.

## 0. Előkészítés
- [ ] Frissítsd a `feature/multicolor-3mf` ágat, és jegyezd fel a HEAD SHA-t.
- [ ] Nyisd meg a Portrait Relief Studio oldalt bejelentkezett és kijelentkezett állapotban is; ellenőrizd az alkalmazás elérhetőségét.
- [ ] Készíts tesztkészletet: színes portré, szürkeárnyalatos portré, alacsony kontrasztú kép, zajos kép, ellenfényes kép, átlátszó PNG, hibás és túl nagy fájl.
- [ ] Nyisd meg a DevTools Console és Network panelt; a teszt alatt ne maradjon kezeletlen JavaScript-hiba vagy sikertelen, szükséges erőforráskérés.
- [ ] Futtasd a CI-ben a Portrait Relief Studio unit és Playwright böngészős tesztjeit.

## 1. M10 – Portréminőség és kézi korrekció
- [ ] Színes és szürkeárnyalatos portré betöltése; a méret, képarány és előnézet helyes.
- [ ] Automatikus referencia-minőség profil futtatása; a javasolt értékek végesek és a megengedett tartományban maradnak.
- [ ] Ugyanazon kép kétszeri elemzése azonos beállításokat ad (determinista eredmény).
- [ ] Alacsony dinamikatartományú és kiégett képnél figyelmeztetés jelenik meg.
- [ ] Képi részletvédelem csúszka 0–100% között állítható; 0%-nál nincs védelem, növeléskor az élvédő térkép hatása látható.
- [ ] Részletvédő térkép újraszámolása kivágás, forgatás és tükrözés után; a térkép mérete egyezik az aktuális képpel.
- [ ] Kézi mélységfestő ecset mérete és festett értéke változtatható; húzáskor csak a kijelölt terület módosul.
- [ ] Háttérmaszk ecsettel hozzáadható és törölhető; a rétegmaszk és háttérmaszk nem írja felül egymást.
- [ ] Undo/Redo visszaállítja a mélységfestést, maszkot és beállításokat.
- [ ] Projekt mentése, oldalfrissítés, visszatöltés; a képadat, maszkok, mélységtérkép és paraméterek megmaradnak.
- [ ] Hibás képadat és méreteltérés biztonságos, érthető hibát ad.

### M10 – arcvonásfelismerés és adaptív simítás – külön elfogadási kapu
- [ ] Szem, orr és száj landmarkok automatikus felismerése többféle arcpozíción és fényviszony mellett.
- [ ] Landmarkok kézi áthelyezése, hozzáadása és törlése; az arcgeometria és mélységtérkép frissül.
- [ ] Arc-/bőrterület maszkolása és adaptív simítása; szem, szemöldök, orrkontúr, ajak és haj részletei nem mosódnak el.
- [ ] Landmark nélküli, profilból készült, részben takart és többarcú képeknél az algoritmus bizonytalanságot jelez, nem talál ki anatómiai pontokat.
- [ ] Referenciakép és feldolgozott kép összehasonlítása mérőszámokkal; az eredmény reprodukálható.
- [ ] Kézi részletvédő ecset mérete és erőssége állítható; védő/törlő mód, lokális maszk, Undo/Redo és projektmentés ellenőrzése.
- [ ] Arcpont-becslés futtatása színes és szürkeárnyalatos, frontális és profilképeken; a bizonytalan eredmény visszautasítása.
- [ ] Kézi landmark-korrekció: bal szem, jobb szem, orr és száj pontjainak áthelyezése kattintással; Undo/Redo és projektmentés.
- [ ] Bőrmaszk és adaptív simítás erősségének változtatása; kézi és automatikus élvédelmi maszk mellett is ellenőrizd a részletek megőrzését.
- [ ] Eredeti/feldolgozott kép összehasonlító mérőszámai: kontraszt, Sobel-él, finomrészlet, RMSE; nulla változásnál 100%-os megőrzés.
- [ ] Golden Corpus eset létrehozása, próbálkozás mentése sikeres/sikertelen/nem ellenőrzött státusszal, JSON export/import és legjobb sikeres beállítás visszakeresése.

**M10 státusz megjegyzés:** az M10.3 jelenlegi arcjelölt- és landmarkbecslése klasszikus bőrszín/geometria/kontraszt heurisztika, nem teljes értékű, minden arctípuson validált arcfelismerő. A kézi landmark funkció jelenleg a négy alap-pont áthelyezését támogatja, nem pont hozzáadását/törlését. Az M10.7–M10.8 Golden Corpus infrastruktúra elkészült, de hiteles referencia-kép párok és kalibrációs eredmények még szükségesek. Az M10 teljes lezárásához ezek a korlátok és a kézi tesztpontok rendezendők.

## 2. M11 – Forrásprofil és 3D mesh kapcsolat
- [ ] Vektorprofil átadása a Parametric 3D Studio számára; forrásdokumentum- és objektumazonosító megmarad.
- [ ] Több külső kontúrból és furatból álló profil szerkesztése.
- [ ] Pont hozzáadása, mozgatása, koordináta-módosítása, gyűrű hozzáadása és törlése.
- [ ] Furat szülőkontúrjának módosítása; érvénytelen vagy önmetsző kontúr mentése blokkolt.
- [ ] Forrásprofil módosítása után a mesh elavult állapotba kerül.
- [ ] 3D újragenerálás ugyanazt a jelenetobjektumot frissíti, nem hoz létre duplikátumot.
- [ ] Undo/Redo és dokumentumcsere után a forrás–mesh kapcsolat helyes marad.
- [ ] Friss mesh QAE/topológiai ellenőrzése sikeres; export előtt elavult mesh nem fogadható el.

## 3. M12 – Sketch és geometriai kényszerek
- [ ] Új Sketch létrehozása és mm koordináták ellenőrzése.
- [ ] Pontfelvétel, pontmozgatás, ponttörlés, téglalap és kör létrehozása.
- [ ] Több külső kontúr és explicit szülőhöz rendelt furat létrehozása.
- [ ] Egybeeső, vízszintes, függőleges, rögzített, távolság, sugár/átmérő, ΔX, ΔY, szög, felezőpont, kollinearitás, koncentrikus, érintő, egyenlő, párhuzamos, merőleges és szimmetria kényszerek próbája.
- [ ] Kényszer hozzáadása, szerkesztése és törlése; a megoldó frissíti a geometriát.
- [ ] Szabadságfok és maradékhiba kijelzése; alul- és teljesen kényszerezett állapot elkülönül.
- [ ] Ellentmondó kényszerrendszer commitja és extrudálása blokkolt.
- [ ] Zárt Sketch Manifold WASM extrudálása; a furatok nyitva maradnak.
- [ ] Nyitott polivonal nem extrudálható tömörtestként.

## 4. M13 – Sweep és Loft
- [ ] Sweep legalább két útvonalponttal; X/Y/Z pontkoordináták módosítása.
- [ ] Degenerált, ismétlődő vagy nem véges útvonalpont elutasítása.
- [ ] Sweep keresztmetszet furatainak és több külső régiójának megőrzése.
- [ ] Loft legalább két állomással; állomásonként külön forrásprofil kiválasztása.
- [ ] Állomásonkénti Z, XY méretarány és elfordulás módosítása.
- [ ] Eltérő pontszámú, azonos gyűrűtopológiájú profilok újramintavételezése.
- [ ] Hiányzó/eltérő gyűrűazonosító, szerep vagy furat-szülőkapcsolat elutasítása.
- [ ] Azonos Z pozíciójú állomások elutasítása; sorrendezés Z szerint.
- [ ] Loft/Sweep kimenet zárt manifold validációja és pozitív térfogata.
- [ ] Korábbi regressziós esetek futtatása; a számított térfogat és topológia a rögzített referenciaértékekkel egyezik.

## 5. M14 – Böngésző, export és gyártási elfogadás
- [ ] Asztali Chromium, Firefox és WebKit böngészőben megnyitás; nincs konzolhiba.
- [ ] Mobil viewport: 390×844, 430×932; a vezérlők nem lógnak ki, a canvas használható.
- [ ] Tablet viewport: 768×1024; a panelek és előnézet átrendeződése helyes.
- [ ] Képbetöltés, szerkesztés, projektmentés és visszatöltés teljes folyamatban.
- [ ] 3D nézet forgatás, zoom, pan, home nézet és újragenerálás.
- [ ] STL export: fájl letöltődik, bináris méret és háromszögek száma érvényes, mesh zárt.
- [ ] 3MF export: ZIP konténer olvasható, modell XML érvényes, objektumok és egységek megmaradnak.
- [ ] Exportált STL és 3MF visszaimportálása; geometriai bounds és térfogat összehasonlítása tolerancián belül.
- [ ] Bambu Studio import és próbaszeletelés; nincs nem-manifold, lebegő vagy hiányzó geometria.
- [ ] Szeletelőben rétegelőnézet, falak, alap, furatok és keret ellenőrzése.
- [ ] Próba 3D nyomtatás; méret, felület, részlet, vetemedés és keretilleszkedés fizikai ellenőrzése.
- [ ] Teljes regressziós csomag lefut; az összes workflow és teszt végállapota dokumentált.
- [ ] Kézi hibajegyzék, tesztképek, exportfájlok, böngésző- és eszközadatok archiválása.

## 6. Hibajegy sablon
Minden sikertelen ponthoz rögzítsd:
- Tesztazonosító és dátum:
- Commit SHA:
- Böngésző/verzió, OS, eszköz és viewport:
- Bemeneti fájl / fixture:
- Elvárt eredmény:
- Tényleges eredmény:
- Konzolhiba / hálózati hiba:
- Képernyőkép vagy trace:
- Súlyosság és reprodukciós lépések:

## 7. Lezárási feltételek
- M10–M13 unit és integrációs tesztek zöldek.
- M14 Playwright tesztek minden támogatott böngészőben zöldek.
- STL/3MF automatikus validáció zöld.
- Bambu Studio próbaszeletelés dokumentáltan sikeres.
- Legalább egy valós nyomtatási próba dokumentáltan sikeres.
- Nincs nyitott blokkoló vagy kritikus hiba.
- A projektleírás, fájltérkép, teszteredmény és ismert korlátok frissítve.
