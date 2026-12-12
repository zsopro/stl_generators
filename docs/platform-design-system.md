# STL Generators – Platform Design System

Állapot: **ELFOGADOTT PLATFORMALAPELV – részletes UI-implementáció és kategória-audit követendő feladat.**
Dátum: 2026-12-11
Célág: `feature/multicolor-3mf`

## 1. Alapvető márkaelv

Az STL Generators egyetlen, egységesen felismerhető platform. A nyolc fő kategória nem nyolc külön alkalmazásdizájnt kap. A felhasználónak bármelyik eszközben ugyanazt a márkát, minőséget és kezelési logikát kell felismernie – akár 3D modellt szerkeszt, hálót javít, fájlt konvertál, nyomtatásra készít elő vagy lézeres munkát végez.

A felismerhetőségnek egy megosztott képernyőképen is működnie kell. A fejléc, logó, navigáció, tipográfia, komponensek és felületi stílus együtt alkotja a platform állandó vizuális aláírását.

**Kötelező szabály: egységes márka, szabályozott kategóriaszínek, munkafolyamatonként eltérő elrendezés.**

## 2. A globálisan állandó elemek

Minden kategória és minden eszköz ugyanazt a közös rendszert használja:

- fejléc, logó, márkajelzés és fő navigáció;
- profilmenü, értesítések és globális navigációs viselkedés;
- betűcsaládok, betűméretek, súlyok és tipográfiai hierarchia;
- ikoncsalád, ikonméretek és ikonhasználati szabályok;
- gombok, kapcsolók, beviteli mezők, legördülők, fülek és állapotjelzések;
- kártyák, panelek, csoportdobozok, dialógusok, popoverek és értesítések;
- szegélyek, lekerekítések, árnyékok, térközök és rétegzési szabályok;
- fókusz-, hover-, kijelölési, letiltott, betöltési, siker- és hibaállapotok;
- akadálymentességi, billentyűzetes és érintéses alapelvek;
- reszponzív töréspontok és mobilos navigációs konvenciók.

Egyetlen kategória sem hozhat létre saját, a közös fejléctől, logótól vagy navigációtól eltérő márkaelemet. Az eszközoldal címe, ikonja és műveletei változhatnak, de a fejléc szerkezete és vizuális nyelve nem.

## 3. Színrendszer és kategóriatémák

### 3.1. Közös alappaletta

A jelenlegi sötét navy/kék alap és a meglévő lila, türkiz/kék, illetve zöld kiemelések maradnak a platform közös arculatának alapjai. A meglévő oldalak jelenlegi vizuális alapját nem cseréljük le új, kategóriánként eltérő palettákra.

A globális háttérszínek, panelrétegek, szövegszínek, szegélyek és kontrasztértékek minden kategóriában közösek. A státuszszínek jelentése globálisan rögzített:

- sikeres művelet / mentés / naprakész állapot: zöld;
- hiba / veszélyes művelet: piros;
- figyelmeztetés / részleges vagy bizonytalan állapot: narancs vagy borostyán;
- információ / navigáció: kék vagy türkiz;
- aktív interakció: a közös platform kiemelőszíne, alapértelmezésben lila/ibolya.

A státuszszínek szemantikai jelentését kategóriaszín nem írhatja felül. Például a zöld nem válhat egy kategória általános márkaszínévé úgy, hogy közben a sikerjelzések elveszítik egyértelműségüket.

### 3.2. Kategóriánkénti hangsúlyszínek

A kategóriák kaphatnak saját hangsúlyárnyalatot, de csak a közös Design System által engedélyezett tokeneken keresztül. Ilyen felhasználás lehet az aktív kategóriajelölő, kisebb ikonkiemelés, kijelölt elem, fókuszkeret, kategóriacsempe részlete vagy egyes vizuális jelölők.

A kategóriaszín nem módosíthatja:
- a globális fejléc vagy logó szerkezetét;
- a teljes oldal háttérszínét vagy a panelrétegek alapszínét;
- a globális szövegszíneket és kontrasztrendszert;
- a közös komponensek alakját, méretét vagy elhelyezését;
- a siker/hiba/figyelmeztetés szemantikai színeit.

A nyolc kategória hangsúlyszíneinek pontos értékei későbbi kontraszt- és használhatósági ellenőrzéssel véglegesítendők. A lehetséges színirányok nem végleges tokenértékek:

| Kategória | Lehetséges hangsúlyirány | Megjegyzés |
|---|---|---|
| AI 3D | lila / ibolya | Kreatív, generatív eszközök |
| Generátorok | türkiz / kék | A jelenlegi Studio-vonalhoz illeszkedjen |
| Textúrák | kék | Anyag- és felületi eszközök |
| Háló | visszafogott narancs | Diagnosztika és javítás; a hiba piros marad |
| Nyomtatás | visszafogott zöld vagy türkiz | Gyártási állapotok zöld jelentését nem írhatja felül |
| Konvertálás | lila | Műveleti és formátumváltási hangsúly |
| Nézegetők | acélkék | Megtekintési és elemzési eszközök |
| Lézer | sötét narancs / borostyán | A jelenlegi lézeres eszközök vizuális vonalához igazítandó |

A fenti táblázat irány, nem kész színpaletta. A végleges színeket a közös háttéren, világos/sötét állapotokon, fókuszon és mobil kijelzőn is ellenőrizni kell.

## 4. Közös komponenskészlet

A közös komponenseket egyszer kell megtervezni és karbantartani. Kategóriák nem másolhatják le és nem alakíthatják át önállóan ugyanazokat az alapelemeket.

Közös komponenscsaládok:

1. **Navigáció:** globális fejléc, főmenü, hamburgerfiók, mobil alsó navigáció, profilmenü, visszalépés.
2. **Műveletek:** elsődleges/másodlagos gomb, ikon-gomb, menü, megerősítő dialógus.
3. **Adatbevitel:** szövegmező, számmező, legördülő, kereső, kapcsoló, jelölőnégyzet, csúszka, színválasztó.
4. **Tartalom:** kártya, panel, csoportdoboz, lista, táblázat, fülek, összecsukható szekció.
5. **Állapotok:** folyamatjelző, üres állapot, betöltés, siker, figyelmeztetés, hiba, offline, mentés és szinkronállapot.
6. **Fájlműveletek:** fájlbehúzó, fájllista, import-állapot, exportkezelő és letöltési eredmény.
7. **Megjelenítők környezete:** közös keret, eszköztár-elhelyezés, nézetvezérlők és panelkapcsolatok. A konkrét Viewer-motor és eszközök munkafolyamat-specifikusak maradnak.

A közös komponensek vizuális és interakciós állapota minden kategóriában azonos. Kategóriatéma csak az engedélyezett színtokeneket módosíthatja.

## 5. Munkafolyamat-sablonok – eltérő elrendezés, azonos arculat

A kategóriák nem kötelesek azonos képernyőfelépítést használni. Az elrendezést a feladat határozza meg, a közös Design System keretein belül.

### 5.1. Studio / projektalapú szerkesztő

Használat: Generátorok, parametrikus 3D Studio, szerkeszthető Textúra-munkafolyamatok és Lézer Studio.

- központi Viewer vagy munkavászon;
- objektum-/réteglista és eszközpanel;
- Inspector a kiválasztott objektumhoz vagy művelethez;
- mentési állapot, undo/redo és projektműveletek;
- szükség szerint verziók és projekt-előzmények.

### 5.2. AI-asszisztált létrehozás

Használat: AI 3D.

- prompt, kép vagy más bemenet;
- generálási beállítások és folyamatállapot;
- eredményváltozatok és nagy előnézet;
- kiválasztás, újragenerálás és átadás Studio-projektbe.

### 5.3. Feldolgozó / diagnosztikai felület

Használat: Háló/Mesh Repair és hasonló javítóeszközök.

- fájlimport és munkamenet-lista;
- központi modellnézet;
- tételes diagnosztika és hibajegyzék;
- javítási műveletek, napló és független visszaellenőrzés;
- eredményletöltés.

### 5.4. Kötegelt konverter

Használat: Konvertálás.

- többfájlos behúzás;
- bemeneti/kimeneti formátum és konverziós beállítások;
- kötegelt feldolgozási sor, fájlonkénti állapot és hiba;
- egyedi és csoportos letöltés.

### 5.5. Elemző / Viewer

Használat: Nézegetők, 3D modellnézegető, SVG/DXF és G-code nézetek.

- domináns megjelenítő;
- nézet-, metszet- és mérőeszközök;
- metaadatok, rétegek, alkatrészek és vizsgálati eredmények;
- opcionális jelentés- vagy adat-export.

### 5.6. Gyártás-előkészítő

Használat: Nyomtatás, lézeres gyártás-előkészítés.

- munkaterület vagy gépágy;
- gép-, anyag- és technológiai profilok;
- műveleti sorrend és előnézet/szimuláció;
- becsült idő és anyagfelhasználás;
- export előtti validálás.

### 5.7. 2D szerkesztő

Használat: Lézeres vektoros szerkesztő és kapcsolódó grafikai eszközök.

- koordinátás munkavászon, rács és vonalzók;
- rajzeszközök és csomópontkezelés;
- objektum-/réteglista és tulajdonságpanel;
- műveleti beállítások és export/gyártás-előkészítés.

Ezek a sablonok nem külön témák. Mindegyik ugyanazt a fejlécet, logót, navigációt, tipográfiát, komponenskészletet és vizuális állapotnyelvet használja.

## 6. Kategóriák és elsődleges munkafolyamatuk

| Kategória | Elsődleges sablon | Alapvető adat-életciklus |
|---|---|---|
| AI 3D | AI-asszisztált létrehozás | Munkamenet és generálási változatok; kiválasztás után opcionális projekt |
| Generátorok | Studio | Helyi projektmentés, opcionális felhőszinkron |
| Textúrák | Studio / vizuális szerkesztő | Szerkeszthető projekt és újrahasználható anyagkönyvtár |
| Háló | Feldolgozó / diagnosztikai | Ideiglenes munkamenet, letölthető eredmény; mentés opcionális |
| Nyomtatás | Gyártás-előkészítő | Gyártási feladat és gép-/anyagprofil; projektmentés a feladat szerint |
| Konvertálás | Kötegelt konverter | Ideiglenes köteg és letöltések; nem kötelező projekt |
| Nézegetők | Elemző / Viewer | Ideiglenes megtekintési munkamenet; jelentés opcionálisan menthető |
| Lézer | 2D szerkesztő / Gyártás-előkészítő / varázsló | Szerkeszthető lézerprojekt, vagy egyszerű képelőkészítő munkamenet a választott eszköztől függően |

A közös fiók- és tárhelyszolgáltatás nem jelenti azt, hogy minden kategória tartós projektet hoz létre. A mentési modellt az adott eszköz felhasználói értéke és munkafolyamata határozza meg.

## 7. Reszponzív és mobil alapelvek

- A globális fejléc és márkajelzés minden kategóriában azonos marad; a rendelkezésre álló szélességhez igazodó megjelenítése lehet adaptív.
- Mobilon a közös hamburgeres navigáció és az elfogadott platformos mobilnavigáció használatos; kategória nem vezethet be külön, saját navigációs rendszert.
- A munkaterület elrendezése mobilon a feladat szerint változhat: a Studio Viewer, a diagnosztikai eredmények, a konverziós sor vagy a lézeres vászon más-más prioritást kaphat.
- A mobilos eszközpanelek lehetnek lapozhatók, összecsukhatók vagy külön nézetbe helyezhetők, de azonos komponens- és interakciós szabályokat kell követniük.
- A vászon-/Viewer-gesztusok nem akadályozhatják a navigációt és az oldal görgetését; az eszközspecifikus gesztusokat külön kell dokumentálni.
- A megosztható képernyőképen lehetőség szerint maradjanak láthatók a platform márkaelemei és a kategória azonosítója.

## 8. Akadálymentesség és használhatóság

- A szín önmagában soha nem lehet az egyetlen állapotjelző; ikon vagy szöveges címke is szükséges.
- A szöveg és interaktív elemek kontrasztja minden kategóriatémában ellenőrzendő.
- A fókuszjelzés, billentyűzetes navigáció, érintési célpontok és hibavisszajelzések közösek.
- A kategóriaszín nem ronthatja a kijelölt, fókuszált vagy letiltott állapotok felismerhetőségét.
- A hibaüzenetek legyenek konkrétak, és ahol lehetséges, adjanak további részleteket vagy javítási lehetőséget.

## 9. Új kategória vagy eszköz hozzáadásának szabályai

Új eszköz csak akkor kapcsolható a platformhoz, ha:

1. a közös fejlécet, navigációt és Design Systemet használja;
2. a meglévő komponenseket újrahasználja, nem készít párhuzamos változatokat;
3. besorolja magát egy munkafolyamat-sablonba, vagy indokolja egy új sablon szükségességét;
4. dokumentálja az adat-életciklust (projekt, ideiglenes munkamenet, köteg vagy gyártási feladat);
5. megadja a kategória hangsúlyszínét kizárólag a megengedett tokenekhez;
6. desktop/tablet/mobil nézetben ellenőrzött;
7. a képernyőképeken is felismerhető marad a platform közös arculata.

## 10. Kapcsolódó specifikációk

- Projektkezelő konkrét reszponzív terve: `docs/project-manager-responsive-design.md`.
- Fiók, projektformátum, helyi mentés, felhőszinkron és tárhely: `docs/user-account-project-storage-plan.md`.
- A kategóriák és eszközök aktuális jegyzéke: `data/toolDirectory.json`.

A Projektkezelő specifikációja egy konkrét projektalapú felületet ír le; nem írhatja felül ezt a platformszintű Design Systemet, és nem kötelezheti a konvertert, diagnosztikai eszközt vagy Viewer-t Studio-elrendezésre.

## 11. Megvalósítási és ellenőrzési státusz

A dokumentum elfogadott tervezési szabályokat rögzít. Nem jelenti azt, hogy a teljes platform már egységesítve vagy minden kategória megvalósítva van.

A tényleges bevezetés során:
- fel kell mérni az aktív oldalak eltérő fejléc-, logó-, navigáció-, betű- és komponensmegoldásait;
- a közös design tokeneket és komponenseket kell forrásként használni;
- kategóriánként csak a megengedett hangsúlyszín-tokeneket szabad beállítani;
- a munkafolyamat-elrendezéseket a közös komponenskészletből kell összeállítani;
- minden aktív oldalt desktopon és mobilon vizuálisan ellenőrizni kell.

Státuszjelölések a kapcsolódó dokumentumokban: **TERVEZETT** = elfogadott terv, implementáció nincs; **MEGVALÓSÍTOTT** = kód bekerült, működés nem feltétlenül tesztelt; **ELLENŐRZÖTT** = konkrét teszttel igazolt működés.


## 8. Első négy fejlesztési szakasz – megvalósítási állapot (2026-12-11)

### 1. szakasz – Állapotfelmérés
- [ELLENŐRZÖTT FORRÁSKÓD-AUDIT] A jelenlegi közös stílus-, téma-, főoldali navigációs és shell-fájlok áttekintve.
- Rögzített problémák: széttagolt színváltozók, duplikált fejlécstílusok, hiányzó önálló komponensréteg, valamint a globális és szemantikai színek összemosódásának veszélye.
- A Generátorok kategória és a folyamatban lévő generátorátalakítás nem része ennek a migrációnak.

### 2. szakasz – Design Token alap
- [MEGVALÓSÍTOTT] Létrejött a `css/design-tokens.css` közös szín-, tipográfia-, térköz-, lekerekítés-, vezérlőmagasság-, árnyék- és rétegzési tokenekkel.
- A meglévő `--studio-*` változók kompatibilitási aliasokat kaptak; a régi oldalstílusok teljes átnevezése nem követelmény ebben a körben.
- A kategóriahangsúly-tokenek külön vannak választva a globális siker/hiba/figyelmeztetés/információ státuszszínektől.

### 3. szakasz – Közös UI-komponensek
- [MEGVALÓSÍTOTT] Létrejött a `css/ui-components.css` opt-in komponensréteg gombokhoz, ikon-gombokhoz, beviteli mezőkhöz, kártyákhoz, panelekhez, jelvényekhez és alapvető elrendezési segédosztályokhoz.
- A komponensek nem írják át automatikusan a régi eszközoldalak elemeit; az új osztályok fokozatos migrációt tesznek lehetővé.

### 4. szakasz – Platform Shell és navigáció
- [MEGVALÓSÍTOTT] Létrejött a `css/platform-shell.css` közös shell-szabályréteg.
- [MEGVALÓSÍTOTT] A főoldali shell a `js/platformShell.js` modullal kezeli a mobil drawer nyitását/zárását, Escape bezárást, fókusz-visszaállítást és fókuszcsapdát.
- [MEGVALÓSÍTOTT] Az `index.html` beköti a token-, komponens- és shell-stílusokat; a meglévő asztali kategórianavigáció és mobil kategóriafiók közös kategóriaforrását megtartottuk.
- [BÖNGÉSZŐBEN ELLENŐRIZENDŐ] A billentyűzetes fókuszviselkedés, a mobil overlay és az asztali töréspont valós böngészős ellenőrzése.

### Következő munkacsomag
Az ötödik szakasz a kategóriatémák és témakezelés teljes összehangolása. Ezt követheti a munkafolyamat-sablonok migrációja. A Generátorok kategória külön, későbbi áttekintést kap, miután a párhuzamos átalakítása lezárult.


## 12. Bevezetés – 5–10. szakasz (2026-12-12)

A második implementációs kör a Generátorok munkafelületeinek és generátorlogikájának módosítása nélkül készült. A főoldali Generátorok csempe és a kategóriajegyzék megmaradt, mert ezek a platform navigációs térképének részei; a generátorok belső Studio-felületeihez nem nyúltunk.

### 5. szakasz – Kategóriatémák
- [MEGVALÓSÍTOTT] A főoldali kategóriacsempék a közös kategória-tokenekből kapnak hangsúlyszínt.
- [MEGVALÓSÍTOTT] A kategóriaoldal a betöltött kategóriaazonosító alapján beállítja a `data-category` témát.
- [MEGVALÓSÍTOTT] A kategóriaszín csak az akcentusokat, jelölőket és fókuszállapotokat vezérli; a globális felületi és státuszszínek közösek.

### 6. szakasz – Munkafolyamat-sablonok
- [MEGVALÓSÍTOTT – ALAPRÉTEG] A közös UI-komponensréteg újrahasználható workflow-fejléc, munkaterület-rács, főpanel, oldalsó panel, eszköztár és szemantikus állapotjelző osztályokat kapott.
- [MEGVALÓSÍTOTT – INTEGRÁCIÓS ALAP] A Háló import/javítás, Lézer vektorszerkesztő, Lézer képelőkészítő és általános eszköz-előnézeti oldalak betöltik a közös token- és shell-stílusokat.
- [KORLÁTOZÁS] Ez a közös elrendezési alap nem állítja, hogy a még tervezett Konverter, Nyomtatás vagy Viewer funkciómotorjai elkészültek. Ezek a saját munkafolyamatuk szerint épülhetnek rá.

### 7. szakasz – Reszponzív és mobil rendszer
- [MEGVALÓSÍTOTT] A főoldali kártyarács mobilon egy oszlopra vált; a kártyák és fókuszállapotok a közös tokeneket használják.
- [MEGVALÓSÍTOTT] A kategóriaoldal asztali kategóriasávot és külön mobil kategóriamenüt használ; a mobil menü Escape-re és külső kattintásra bezár.
- [MEGVALÓSÍTOTT] A kategóriaoldali rács mobilon egyoszlopos, a munkafolyamat-panelek közös sablonja 820 px alatt egymás alá rendeződik.
- [BÖNGÉSZŐBEN ELLENŐRIZENDŐ] Valós eszközön a fókusz, görgetés, érintési célméret és különböző képernyőméretek.

### 8. szakasz – Kategóriák átvezetése
- [MEGVALÓSÍTOTT – NAVIGÁCIÓS RÉTEG] Mind a nyolc kategória a közös főoldali csempékről és kategóriaoldali navigációból elérhető.
- [MEGVALÓSÍTOTT – OLDALKERET] A Háló és Lézer aktív munkafelületei betöltik a közös design tokeneket és shell-szabályokat.
- [KIZÁRÁS] A Generátorok eszközoldalai, a 3D Studio, a Litofán, a Dombormű és a Kulcstartó belső működése nem módosult. A kategóriacsempe és a kategóriajegyzék csak navigációs szinten maradt elérhető.
- [TERVEZETT] A még nem létező Nyomtatás, Konvertálás, Nézegetők és Textúrák eszközmotorjai nem válnak működő funkcióvá pusztán a kategóriaoldal elkészültével.

### 9. szakasz – Keresztkategóriás integráció
- [MEGVALÓSÍTOTT] A főoldal és a kategóriaoldalak között egységes, közvetlen navigáció van; a kategóriaoldalak mind a nyolc kategóriát elérik.
- [MEGVALÓSÍTOTT] A kategóriacsempék és az eszközcsempék az elérhető/tervezett állapotot szövegesen is közlik; a szín önmagában nem jelzi a státuszt.
- [MEGVALÓSÍTOTT] A Háló és Lézer oldalak közös tokenforrást töltenek be, így a kategóriahangsúlyok és globális státuszszínek külön kezelhetők.

### 10. szakasz – Vizuális és használhatósági végellenőrzés
- [MEGVALÓSÍTOTT] Létrejött a `.github/workflows/platform-ui-regression.yml` GitHub Actions workflow, amely a platform UI regressziós tesztet futtatja a célágra érkező push és pull request eseményeknél.
- [MEGVALÓSÍTOTT] Létrejött a `tests/platform-design-system.test.js` statikus regressziós teszt a tokenekre, a főoldali kategóriákra, a kategóriaoldali navigációra, a mobilstílusokra és a nem-generátor munkafelületek közös stílusbetöltésére.
- [MEGVALÓSÍTOTT] A teszt bekerült az `npm test` folyamatba `test:platform-ui` néven.
- [ELLENŐRZÖTT – CI] A GitHub Actions `Platform UI regression` workflow sikeresen lefutott a `feature/multicolor-3mf` ágon (run: https://github.com/zsopro/stl_generators/actions/runs/48897198123); a `platform-ui` job és a regressziós tesztlépés sikeres.
- [BÖNGÉSZŐBEN ELLENŐRIZENDŐ] Nem készült böngészős screenshot-ellenőrzés, és nem történt Android/desktop kézi használhatósági teszt. A vizuális és érintéses végellenőrzés ezért továbbra is nyitott.

### Végső hatókör
A 10 szakasz közös platformrétegének és navigációs/UI-alapjának implementációja elkészült. Ez nem jelenti azt, hogy minden felsorolt kategóriában már létezik teljes funkcionalitású eszköz. A kategóriajegyzékben a `planned` állapot továbbra is tervezett funkciót jelent. A Generátorok külön migrációja és belső felületének felülvizsgálata későbbi, önálló munkacsomag.


## 13. Projektkezelő – elfogadott referencia-elrendezés

A projektkezelő önálló munkafelület a felhasználó által jóváhagyott két referencia kombinációjával:
- Desktop/tablet széles nézet: első referencia – felső globális navigáció, bal oldali projektmenü, középső projektkártya-rács, jobb oldali kiválasztott projekt panel, alsó mentés/szinkron összefoglaló.
- Mobil: második referencia – hamburgeres oldalsó projektmenü, keresés/szűrés, egymás alatti projektkártyák, lebegő helyett egyszerűen elérhető új projekt belépés, alsó rögzített öt elemű navigáció.
- A profil menü külön tartalmazza a Profilom, Beállítások, Tárhely és szinkron, Előfizetés, Fiók és biztonság pontokat.

### Implementációs határ és adatvalóság
A projektkezelő a meglévő IndexedDB `projectRepository.js` adattárat használja. A projektlista, előnézeti forráskép, kedvencek (böngészőoldali preferencia), keresés, rendezés és helyi törlés működő kliensoldali funkció. A kiválasztott projekt Studio-ba történő átadása az app shell projektazonosító-paraméterén keresztül történik.

A felhőszinkron, többeszközös konfliktuskezelés, fizetés, megosztás, valós felhasználói hitelesítés, verziótörténet és tárhelykvóta-szolgáltatás nem létező backendként jelenik meg; a felület egyértelműen jelzi a hiányzó szolgáltatásokat. A projektkezelő UI nem hoz létre hamis szinkronállapotot vagy Pro jogosultságot.

A Generátorok munkafelületének és generátorlogikájának átalakítása továbbra sem része ennek a feladatnak. Az app shell csak a kiválasztott projekt visszaadásához szükséges minimális URL-hidat kapta meg.


## Nyilvános bemutatóoldal és bejelentkezési útvonal

- A nyilvános `index.html` csak bemutatófeladatot lát el: minimalista logó + bejelentkezés/regisztráció fejléc, időzített hírtábla, közös katalógusadatból felépülő kategória-accordionok, előfizetési tájékoztató és lábléc.
- A korábbi Studio belépőpont `studio.html` lett, hogy a nyilvános főoldal cseréje ne írja felül a meglévő generátor munkaterületet.
- A `auth.html` bejelentkezési/regisztrációs UI-előkészítés; a backend nincs bekötve. Valódi hitelesítés és hozzáférésvédelem csak külön auth-integráció után állítható késznek.
- A kategóriakártyákban jelenleg sematikus, jelölt felület-előnézet szerepel. Valódi eszköz-screenshotot csak ténylegesen rögzített képből szabad megjeleníteni.
- A lábléc jogi linkjei a `legal.html` jelölt helyőrző szekcióira mutatnak; a végleges jogi szövegek külön ellenőrzést igényelnek.
