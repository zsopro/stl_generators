# Közös Studio felületi rendszer

## Cél
Minden jelenlegi és új eszközoldal ugyanazt a sötét, navy–narancs vizuális nyelvet és közös fejlécet használja. Az egyes szerkesztők csak a saját műveleteikhez szükséges vezérlőket jelenítik meg.

## Vizuális alap
- Alap háttér: mély navy (#0b1220).
- Panelek: navy-kék (#172337, #1b2a40), finom kékesszürke keretek (#34445b).
- Szöveg: világos (#edf2fa), másodlagos (#a9b6c8).
- Akcentus: meleg narancs (#f08a45), korall-narancs hover/kiemelés (#e66c46).
- Kártyák: visszafogott színátmenet, lekerekített sarkok, finom árnyék; kerülendő a túlzott keretezés és a felesleges üres hely.

## Közös fejléc
- Márkajel és „3D STL Stúdió” bal oldalon.
- Eszköz/mód címke rövid, narancsos kapszulában.
- Kategóriába visszalépés, ha releváns.
- Jobb oldalon kizárólag az adott eszközben ténylegesen létező műveletek (pl. undo/redo, mentés, megnyitás, export).
- Nem kell minden oldalra minden gombot beépíteni; a közös fejléc a struktúrát és megjelenést adja, nem kényszerít azonos funkciókat.

## Munkaterület és beállítások
- A 3D Viewer / lézeres rács a legnagyobb és elsődleges munkaterület.
- Beállítások logikai csoportokban, kompakt térközökkel, önállóan görgethető panelben jelenjenek meg.
- Mobilon a ritkán használt beállítások összecsukható panelbe kerüljenek; a munkaterület ne szoruljon kis előnézeti ablakba.
- A vezérlősávok legyenek tömörek, vízszintesen görgethetők, és ne törjék szét a munkaterületet.
- Ahol van undo/redo vagy export, annak állapota és elérhetősége maradjon egyértelmű.

## Lézeres rács – navigáció és visszaállítás
- Egy ujj: rajzolás/szerkesztés.
- Két ujj: nagyítás és pásztázás; a kétujjas navigáció után a megmaradó ujj nem kezdhet véletlen rajzolást.
- A rács saját nagyítása a vászon belső görgethető területén működjön.
- A weboldal függőleges görgetése maradjon elérhető; a fejléc és a fő eszközsáv mobilon sticky.
- A „Teljes vászon” és zoom-visszaállítás művelet maradjon elérhető a vászon nagyítása után is.
- A beállítási panel külön gombbal nyitható/zárható; bezárása nem törölhet dokumentumadatot.
- Jobb kattintásos objektumműveletek és a mobilon elérhető megfelelő gomb ugyanazt a kontextusművelet-készletet használja.

## Új oldalak kötelező szabálya
1. A css/studioHeader.css és css/studioTheme.css betöltése.
2. A studio-site-header, studio-brand és szükség esetén studio-mode-pill elemek használata.
3. Csak létező, működő eszközműveletek jelenhetnek meg a fejlécben.
4. Mobilon a munkaterület, a vezérlők és a beállítások külön scroll/touch felelősséget kapjanak.
5. A zoom/pan nem zárhatja el a felhasználót a fejléc, a visszalépés, az eszköztár vagy a mentés elérésétől.

## Aktuális bevezetési állapot
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] Közös témafájl és fejlécstílus létrehozva.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] Index, kategóriaoldal, általános eszköz-előnézet, Kulcstartó, Parametrikus Studio, Litofán/Dombor alternatív oldal, hálóimport, tesztlabor, Lézer Studio és képelőkészítő bekötve.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] Lézeres mobil eszköztár- és beállításkapcsoló.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] Lézeres mobil oldalgörgetés és kétujjas navigáció utáni véletlen rajzolás elleni védelem.
- [TESZTELENDŐ] Android Chrome normál és asztali webhely nézetben; böngészőoldal-nagyítás + vászonnagyítás kombináció; jobb kattintás; objektum kijelölés és undo/redo; beállítás panel nyitás/zárás; export és mentés.


## 3D Generátor Studio – 0–7. szakasz megvalósítási célállapota

A Litofán és Dombormű egyetlen közös szerkesztői shellt használ. A régi bal oldali alakzatkatalógus nem jelenhet meg a szerkesztési nézetben; az alakzatválasztás a Geometria paramétercsoportban érhető el. A felső eszközsor kategóriái a jobb oldali Inspector megfelelő csoportjait vezérlik. A fejlécben történik a Litofán/Dombormű váltás, mentés, projektek és export elérése.

A 0–7. szakasz elfogadási kapui: (0) meglévő generátorlogika és vezérlők leltára; (1) egységes shell desktop/mobil elrendezéssel; (2) közös állapot- és modulhatárok; (3) működő, kontextusfüggő eszköztár; (4) csoportosított, generátorspecifikus Inspector; (5) mindkét generátor régi algoritmusának bekötése; (6) közös Viewer/Export Manager és validált export; (7) helyi projektmentés, helyreállítás és váltás közbeni állapotmegőrzés.

**Fontos:** a felületi váz és az első kategóriaszűrés korábbi commitokban bekerült, de nem jelent teljes 0–7. szakasz készültséget. A böngészős elfogadási teszt és a teljes helyreállítási folyamat külön igazolandó.


## 0–7. szakasz – Generátor Studio átépítés (2026-12-12)

**Cél:** a Litofán és Dombormű újra használhatóvá tétele közös, moduláris szerkesztői keretben. A két generátor meglévő magasságtérkép- és hálóépítő algoritmusa változatlanul a saját moduljában marad.

### 0. szakasz – Felmérés és stabilizálás
- A Litofán/Dombormű belépési útvonal, közös index workspace, régi katalóguspanel és Inspector kapcsolatainak feltérképezése.
- A korábbi módosításokban maradt, nem létező DOM-elemekre hivatkozó navigációs kód eltávolítása.
- A régi bal oldali katalóguspanel eltávolítása a generátor szerkesztői DOM-ból; a katalógus nem jelenhet meg szerkesztés közben.
- A működő generátormotorok és exportútvonalak megőrzése.

### 1. szakasz – Közös Studio shell
- Egységes generátorfejléc, aktuális szerkesztő címével és Litofán/Dombormű választóval.
- Közös fejlécműveletek: visszalépés, mentés, projektek, export.
- Központi Viewer és jobb oldali Inspector; a bal oldali katalógus megszűnik.
- Kompakt, vízszintesen görgethető eszköztár és mobilra külön méretezés.

### 2. szakasz – Studio Core és modulhatárok
- A `studioCore.js` marad a közös modell-adat és mesh-validáció belépési pontja.
- A `generatorRegistry.js` regisztrálja a Litofán és Dombormű saját modell- és Inspector-adaptereit.
- A közös shell kezeli az alkalmazásállapotot, a Viewer és export adaptert; a generátor saját algoritmusa nem kerül a felületi komponensekbe.

### 3. szakasz – Kontextusfüggő eszköztár
- Kép, Beállítások, Mód, Geometria, Keret, Színek/Anyag és Ellenőrzés kategóriák.
- A kategóriagombok a jobb oldali Inspector megfelelő csoportjait jelenítik meg.
- A Kép eszköz a meglévő képfeltöltőt indítja.
- A Nézet eszköz a Viewer modellhez illesztését indítja; nem jelenít meg nem támogatott Move/Rotate műveleteket.

### 4. szakasz – Inspector és paraméterek
- A generátormód, alakzat, méret és belső margó a Mód/Geometria csoportban.
- A keret külön csoport.
- A Litofán/Dombormű saját paraméterei a registry által kiválasztott Inspector-renderelőből jönnek.
- Kép-előkészítés, paletta, anyag és export/ellenőrzés a megfelelő csoportokban marad.
- Az alakzatválasztó a régi katalóguspaneltől függetlenül, a Geometria csoportból érhető el.

### 5. szakasz – Generátorok bekötése
- A Litofán és Dombormű ugyanazt a Studio shellt használja.
- A módváltás frissíti a címet, a paraméter-Inspector-t, a modellszámítást és az Undo/Redo előzményt.
- A közös állapotban a módonkénti beállítások külön mezőkben maradnak; a váltás nem nullázza a másik mód paramétereit.

### 6. szakasz – Viewer és export
- A meglévő ThreeViewport marad a közös megjelenítő.
- ResizeObserver kezeli a panelméret-változásokat; a Viewer fit műveletet kapott.
- Az STL/3MF export a meglévő Export Manager és diagnosztikai útvonalon fut.
- A felület nem kínál olyan transzformációs eszközt, amelyet az image-based generátor nem támogat.

### 7. szakasz – Projektállapot és helyi helyreállítás
- A névvel mentett projektek továbbra is az IndexedDB ProjectRepository-ba kerülnek.
- A módosított, felhasználói képpel rendelkező munkamenet külön, rejtett helyi recovery rekordba automatikusan mentődik.
- A recovery rekord nem jelenik meg a felhasználói projektlistában, és nem ír felül névvel mentett projektet.
- Új munkamenet indításakor a felhasználó dönthet a félbehagyott munka visszaállításáról.
- Sikeres kézi projektmentés vagy projektbetöltés után a recovery rekord törlődik.
- A Litofán/Dombormű módváltás a közös állapot megőrzésével történik.

### Státusz és korlátok
- A fenti kódmódosítások a fejlesztői ágra kerültek; a 0–7. szakasz funkcionális alapjai vannak bekötve.
- Automatizáltan tesztelhető a Studio kategóriarendszer és a panelcsoport-szűrés.
- **Még nem igazolt:** teljes npm tesztfuttatás, tényleges Android/desktop böngészős elfogadási teszt, IndexedDB recovery próba valós böngészőben, STL/3MF export gyakorlati ellenőrzése.
- Ezért a teljes 0–7. szakasz nem minősíthető véglegesnek addig, amíg ezek a tesztek nem futnak le.


## Használhatósági javítások – kategóriapanelek, Viewer és indulás
- A panelcsoportok rejtett állapotát kényszerített `display:none!important` szabály védi, így a komponens saját display stílusa nem írhatja felül a kiválasztott kategóriát.
- A beállítási csoportok nagyobb kontrasztot, térközt, címsor-elválasztást és legalább 39 px-es beviteli mezőket kaptak.
- Desktop/tablet módban a Viewer+Inspector sor explicit módon kitölti a Studio elérhető magasságát.
- Mobilon a Viewer sticky pozícióban marad a felső Studio eszköztár alatt, miközben az Inspector normál oldalgörgetéssel használható.
- A közvetlen `?open=lithophane` / `?open=emboss` útvonalat korai bootstrap kezeli, így a kezdőlap nem villan fel a Studio inicializálása előtt. A generátorválasztás az URL-t is frissíti, így frissítés után ugyanaz a szerkesztő nyílik meg.
- Vizuális elfogadási teszt desktop és Android böngészőben továbbra is szükséges.


## Kompakt Studio műveleti sáv és álló modellnézet
- A platform fejléc alatt külön, keskeny műveleti sáv jelenik meg: vissza, generátorválasztó, képmegnyitás, mentés, visszavonás/újra és export.
- A Litofán/Dombormű dinamikus cím kikerül a Studio címsorából; a generátor típusát a választó egyértelműen jelzi.
- Az alatta lévő második eszközsor kizárólag a Viewerhez és a modell kategóriáihoz tartozó eszközöket tartalmazza.
- A munkatér Y-up koordinátarendszert használ: az XZ sík a vízszintes építőlap, az Y tengely a függőleges.
- A forrásból érkező, Z-up síkmodellek megjelenítési csoportja 90 fokkal Y tengely körül fordul, így a modell síkja függőleges lesz; az importált mesh-ek ugyanezt a megjelenítési orientációt kapják.
- A modell alsó határa a Y=0 építőlapra kerül. A forrásgeometria és az exportadatok változatlanok maradnak.
- A kamera kezdőpozíciója, fit nézete és a világítás iránya a Y-up koordinátarendszerhez igazodik. A főfény a modell elülső (+X) oldalát világítja, a külön hátsó fény (-X) irányból érkezik; a litofán háttérvilágítása külön intenzitást kap.


## Eszközsor visszajelzések utáni finomítás
- A felső műveleti sáv két jól elkülönülő részre tagolódik: generátorválasztó + export az első sorban, képmegnyitás/mentés/Undo/Redo a második sorban mobilon.
- A második, modellhez tartozó eszközsor vízszintesen görgethető; keskeny mobilnézetben ikon-only módra vált, így nem csúsznak össze a feliratok.
- A képmegnyitás egyetlen helyen, a felső műveleti sávban érhető el. A „Kép” kategória kizárólag a képhez tartozó Inspector-beállításokat mutatja, nem indít új fájlválasztót.
- A kategóriaikonos, egyenként szűrt Inspector-megjelenítés a közös Studio működésének alapelve marad.


## Kategóriaikon-család és célzott Inspector
- A generátor eszköztár kategóriái saját, következetes ikon-akcentust kaptak: Kép (türkiz), Mód (lila), Geometria (cián), Keret (narancs), Anyag (rózsaszín), Ellenőrzés (zöld).
- Az általános „Beállítások” / mindent megjelenítő kategória kikerült. A Studio induláskor a Mód kategóriát nyitja meg; a többi kategória kizárólag a saját hozzárendelt Inspector-szekcióit mutatja.
- A kategóriagombok feliratai és hozzáférhető nevei a feladatukat nevezik meg, nem csak díszítő rövidítések.


## Konfigurációvezérelt beállítási kategóriasáv

A közös stúdió eszköztárának kategóriasávja (`.studio-category-tools`) a
`js/studioWorkspace.js` fájlban definiált `STUDIO_CATEGORY_DEFINITIONS`
listából épül fel. Ez a lista a kategória azonosítóját, ikonját, fordítási
kulcsait és opcionális CSS-osztályát tartalmazza. A HTML csak a kategóriasáv
üres konténerét biztosítja; a gombokat a közös vezérlő hozza létre.

- Új kategória felvételekor a definícióhoz stabil azonosítót, ikont és
  fordítási kulcsokat kell megadni.
- A magyar és angol feliratokat a `js/i18n.js` fordítási szótárában kell
  felvenni; a gombok nyelvváltáskor az aktuális nyelv szerint frissülnek.
- A beállításcsoportok továbbra is a `data-studio-section` attribútummal
  kapcsolódnak a kategóriákhoz.
- A generátor saját beállítási logikája továbbra is a saját moduljában marad;
  a közös munkatér csak a navigációt és a megjelenítést hangolja össze.

Ez a megoldás a kategóriasáv felépítését és feliratozását központosítja.
Nem teszi automatikusan konfigurációvezéreltté a generátorok összes
beállításmezőjét vagy azok működését; ezek külön, későbbi modulárisítási
feladatok.


## Programprofil-alapú, újrahasznosítható beállítási architektúra (2026-12-14)

A kategória csak közös navigációs/tematikus csoport. Önmagában nem határozza meg,
hogy milyen mezők vagy funkciók jelenhetnek meg alatta. A tényleges tartalmat az
aktív szerkesztő programprofilja és az ahhoz rendelt beállítási modulok határozzák meg.

### Rétegek
1. **Kategóriatörzs:** stabil kategóriaazonosítók, ikonok és fordítási kulcsok.
2. **Programprofil:** programonként engedélyezett kategóriák és azok sorrendje.
3. **Beállításmodul-regiszter:** önálló, tulajdonossal és kategóriával rendelkező modulok.
4. **Megosztott működési réteg:** csak ténylegesen azonos viselkedésű mezők/logikák oszthatók meg.
5. **Programadapter:** az aktív program választja ki a saját Inspector- és modellépítő moduljait.

A Litofán és Dombormű jelenlegi Inspector-moduljai külön tulajdonúak. A közös
„Mód” kategória ezért két eltérő beállításmodult rendel hozzájuk; a Dombormű
egy-/kétoldalas domborítási beállítása nem kerülhet át a Litofán profiljába.

### Megvalósítási állapot
- A kategóriatörzs és a programprofilok külön exportált konfigurációvá váltak.
- Elkészült a programonkénti kategórialekérdezés és kategóriánkénti modul-hozzárendelés.
- A Studio aktív programváltáskor a profil alapján újrarajzolja a kategóriasávot.
- A modul-hozzárendelések és programtulajdonlásuk automatizált tesztekkel ellenőrzöttek.
- **Következő migrációs lépés:** a jelenlegi Inspector HTML-t programonkénti, kategóriával címkézett szekciókra bontani. Ekkor a „Tónus” külön kategóriaként felvehető úgy, hogy Litofán és Dombormű alatt eltérő, saját mezők jelenjenek meg. A jelenlegi Inspector még nem teljesen kategória/modul-alapú, ezért ezt a commit nem állítja késznek.

Az új generátoroknál a profilt és a modulokat kell regisztrálni; a közös Studio
shellt és a már létező, valóban megosztható modulokat nem kell lemásolni.


## Litofán Inspector – kategória szerinti első migráció (2026-12-14)

A Litofán programprofil kategóriasorrendje és az Inspector jelenlegi mezőinek
első szétosztása:

1. **Kép:** nagyítás, X/Y eltolás, vízszintes tükrözés, meglévő szél-/felületsimítás és 2D előnézet.
2. **Anyag:** meglévő színpaletta, palettaszám, dithering és nyomtatási színmód.
3. **Tónus:** kijelölt célmodul. Tónusgörbe, fényerő, kontraszt, gamma, zajszűrés,
   Gaussian Blur, Median, Smoothing, Sharpen és Unsharp Mask még fejlesztendő;
   működés nélküli kapcsolók helyett egyértelmű fejlesztési jelzés jelenik meg.
4. **Keret:** keret be/ki, külső és belső átmérő, külső/belső kiemelés,
   belső lekerekítés és élgörbület.
5. **Világítás:** meglévő hátulról megvilágítás kapcsoló.
6. **Polaritás / magasságképzés:** világos/sötét részek vastagságtartománya és invertálás.
7. **Geometria:** alakzat, szélesség, magasság, képarány és belső margó.
8. **Ellenőrzés:** M06 képelemzés, STL és 3MF export.

A meglévő működő beállítások a jelenlegi vezérlőazonosítóikat megtartották,
így az eseménykezelő és a modellépítés változatlanul újrahasznosul. A még
hiányzó függőleges tükrözés, forgatás, tónus- és zajszűrő eszközök nem kaptak
hamis, működés nélküli vezérlőt.

**Következő fejlesztési lépések:** képtranszformációk (függőleges tükrözés,
forgatás), tónusfeldolgozó pipeline, zajszűrő/élesítő modulok és a kategóriák
valódi önálló beállításmodulokra bontása. Az M06 panel a Kép kategóriából
jelenleg az Ellenőrzés kategóriába került.


## Litofán kategóriák – teljes funkcionalitási kör (2026-12-14)

A Litofán Inspector kategóriáihoz a következő vezérlők és feldolgozási műveletek tartoznak:

- **Kép:** nagyítás, X/Y pozicionálás, vízszintes és függőleges tükrözés, -180°…+180° forgatás, meglévő élsimítás és 2D előnézet. A transzformációk a 2D előnézet, az M05 előkészített raszter és a 3D magasságtérkép feldolgozásában azonos irányban érvényesülnek. Az M06 képelemző panel ebben a kategóriában érhető el.
- **Anyag:** alapszín/anyagpreset, filamentpaletta, palettaszám, dithering és nyomtatási színmód.
- **Tónus:** lineáris/lágy/erős kontrasztú/matt tónusgörbe, fényerő, kontraszt, gamma, medián alapú zajszűrés, elmosás/simítás és Unsharp Mask jellegű élesítés. Ezek a 3D magasságtérkép luminanciafeldolgozásában futnak.
- **Keret:** be/ki, külső/belső átmérő, külső/belső Z-kiemelés, belső lekerekítés és élgörbület.
- **Világítás:** háttérvilágítás szimulációja; kikapcsolva normál, elölről megvilágított nézet.
- **Polaritás:** világos/sötét vastagságtartomány és invertálás.
- **Geometria:** alakzat, szélesség, magasság, képarány és belső margó.
- **Ellenőrzés:** STL és 3MF export; az M06 elemző a Kép kategóriában jelenik meg.

A Dombormű saját Inspector-szekciói külön maradnak. A fenti vezérlők nem kerülnek automatikusan át a Dombormű programprofiljába. A tónusgörbe jelenlegi megvalósítása négy választható görbe-előbeállítás; szabadon szerkeszthető kontrollpont-görbe, lokális retusálás, fehéregyensúly és háttéreltávolítás későbbi, külön képfeldolgozó modul.
