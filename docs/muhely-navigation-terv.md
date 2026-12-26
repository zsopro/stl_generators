# Műhely – egységes eszköz-navigációs terv

**Állapot:** elfogadott koncepció, megvalósításra előkészítve  
**Célág:** `feature/multicolor-3mf`  
**Érintett felületek:** Projektkezelő, Studio belépőoldal, kategóriaoldalak, lézeres munkafelületek és a közös platformnavigáció.

## 1. Alapvető döntés

A „Generátorok” nem önálló fő navigációs pont. A generálás a platform egyik eszközcsoportja, a felhasználó pedig ugyanabból a közös eszközválasztóból érje el a 3D-s, képi, AI-os, hálókezelési, nyomtatási és lézeres munkafolyamatokat.

A korábbi „Studio” főmenüpont új neve **Műhely**. Ez a platform közös eszközindítója, nem egyetlen 3D szerkesztő neve. A már megnyitott szerkesztő saját címe és munkaterülete ettől függetlenül megmarad.

## 2. Fő navigáció

A fő navigáció egységes sorrendje:

1. **Kezdőlap** – nyilvános bemutató / belépés utáni kezdő útvonal a jelenlegi jogosultsági szabályok szerint.
2. **Műhely** – eszközkategóriák és azok almenüi.
3. **Projektek** – helyi projektek és később a szinkronizált projektek kezelése.
4. **Profil** – fiók, beállítások, tárhely, előfizetés és fejlesztői funkciók.

A „Generátorok” fő navigációs elem minden érintett navigációból kikerül, de a kategória és a benne lévő eszközök megmaradnak a Műhelyen belül. A lézer nem külön fő navigációs elem: ugyanúgy a Műhely egyik fő kategóriája, mint az AI vagy a 3D nyomtatás.

## 3. Kétlépcsős Műhely-menü

### 3.1. Első szint – fő kategóriák

A Műhely gomb megnyomásakor a gombhoz igazított, önálló lenyíló panel jelenik meg. A panel szélessége a Műhely navigációs elemének szélességéhez igazodik; a tartalom függőlegesen görgethető, nem nyújtja szét a teljes fejlécet.

A kategóriák ikon + felirat formában, egy oszlopban jelennek meg:

| Kategória | Tartalom |
|---|---|
| AI | AI 3D modellkészítés és modell-előkészítés |
| Generátorok | Parametrikus és képalapú 3D generátorok |
| Textúrák | Anyagok, színezés, UV és felületi minták |
| Háló és modellek | Import, hálójavítás, hálóvizsgálat |
| 3D nyomtatás | Nyomtatási előkészítés, kalibrálás, szeletelés |
| Konvertálás | 3D, raszter és vektor formátumok |
| Nézegetők | 3D, vektor, útvonal és G-code nézetek |
| Lézer | Lézeres képelőkészítés, vektor, műveletek és export |

A kategóriák a központi `data/toolDirectory.json` katalógus sorrendjét, címét és ikonját használják. A menü nem tartalmazhat külön, kézzel karbantartott kategórialistát.

### 3.2. Második szint – kategória eszközei

Kategória kiválasztásakor a panel tartalma ugyanazon a helyen almenüre vált. Az almenü tetején vissza gomb és a kategória ikonja/neve látható, alatta a kategória eszközei.

Példa a Lézer almenüre:
- Lézeres munkatér
- Vektoros rajzoló és szerkesztő
- Gyors képelőkészítés
- Kontúrkövetés és vektorizálás
- Szöveg és felirat
- Réteg- és műveletkezelő
- Lézerparaméterek
- Anyagkönyvtár és tesztmátrix
- Elrendezés és anyagkihasználás
- Kerf és illesztés kompenzáció
- Útvonal-előnézet és szimuláció
- Gépkimenet és G-code export
- Lézervágási generátorok

A lista elemei a katalógusban megadott státuszt és útvonalat használják. Elérhető eszköz közvetlenül megnyitható; tervezett eszköz a meglévő egységes előnézeti/státuszoldalra vezet. A menü nem ígérhet működő funkciót pusztán attól, hogy az szerepel a katalógusban.

## 4. Interakciós szabályok

- A Műhely gomb első aktiválása megnyitja a kategórialistát.
- A már nyitott Műhely gomb ismételt aktiválása bezárja a panelt.
- Kategória kiválasztása almenüre vált, nem navigál el azonnal.
- Az almenü vissza gombja visszatér a kategórialistához.
- Egy eszköz kiválasztása elindítja a katalógusban meghatározott útvonalat/műveletet, majd bezárja a menüt.
- A panelen kívüli kattintás/érintés, az Escape billentyű és az ismételt Műhely-aktiválás bezárja a panelt.
- Új fő navigációs pont kiválasztásakor a Műhely-panel bezárul.
- A panel nyitott/zárt állapotát az `aria-expanded` és `aria-controls` attribútumok tükrözik.
- Billentyűzettel is használható: Tab, Enter/Space, Escape; a fókusz nem veszhet el a bezáráskor.
- A menü nem akadályozhatja a böngésző vissza funkcióját, és nem írhatja felül az aktuális eszköz útvonalát.

## 5. Reszponzív viselkedés

### Mobil
- A Műhely a meglévő alsó fő navigáció egyik eleme marad.
- Aktiváláskor a menü az alsó navigáció fölött, ahhoz vizuálisan kapcsolódva nyílik meg.
- A panel szélessége a Műhely gomb szélességéhez igazodik; a képernyő széléhez közel a panel biztonságos margót tart.
- A kategória- és eszközlista egy oszlopos, érintésbarát sorokból áll.
- A hosszú kategória- és eszköznevek több sorba törhetnek; nem vághatják le és nem tolhatják ki a panelt.
- A panel maximális magassága a látható viewporthoz igazodik, belül görgethető.
- Figyelembe kell venni a safe-area inset értékeket és a mobil böngésző címsorának változását.

### Tablet
- A navigáció elrendezése a rendelkezésre álló szélességhez igazodik.
- A menü panelje nem fedheti el használhatatlanul a teljes munkaterületet; szükség esetén lebegő panelként jelenik meg.

### Asztali
- A Műhely a felső vagy az adott oldalhoz tartozó közös fő navigációban jelenik meg.
- A panel a Műhely gombhoz igazítva nyílik le, nem teljes szélességű mega-menu.
- A panel szélessége és belső tördelése stabil marad nagyobb betűméret és hosszabb magyar fordítás esetén is.

## 6. Lokalizáció és tartalomvédelem

- Minden látható szöveg fordítási kulcsból jön; a menü nem tartalmazhat csak magyarul beégetett feliratokat.
- A magyar és angol fordítás különböző szöveghosszával is tesztelni kell.
- A feliratokhoz `min-width: 0`, `max-width: 100%`, `overflow-wrap: anywhere` vagy megfelelő `word-break` szabály szükséges ott, ahol a hosszú szavak különben kilógnának.
- A szövegtartalom növekedése nem változtathatja meg a kategória ikonok méretét vagy a panel szélességét.
- Ikonok fix, nem zsugorodó helyet kapnak; a szöveg külön rugalmas oszlopban törik.
- Nem szabad rögzített kártyamagasságot használni olyan elemnél, amely fordítási szöveget tartalmazhat.
- A fordítás hiányát látható kulcs vagy üres cím helyett biztonságos fallback kezelje, és diagnosztizálható legyen.

## 7. Központi katalógus és architektúra

A `data/toolDirectory.json` marad az eszközök egyetlen tartalmi forrása:
- kategória azonosító, cím, ikon és sorrend;
- eszköz azonosító, cím, leírás, státusz;
- útvonal vagy művelet;
- opcionális jogosultsági/hozzáférési metaadat későbbi bővítéshez.

Javasolt közös modulok:
- `js/workshopNavigation.js` – menü állapotgép, nyitás/zárás, kategória- és almenüváltás, billentyűzetes vezérlés.
- `js/workshopMenuRenderer.js` – katalógusadatból előállított kategória- és eszközlista.
- `css/workshop-navigation.css` – panel, sorok, tördelés, reszponzív állapotok.
- közös navigációs adapter / platform shell integráció – az egyes oldalak csak a közös modult inicializálják, nem másolják le a menülogikát.

A konkrét modulnevek az aktuális kódszerkezethez igazíthatók, de a megjelenítés és az interakció felelősségét szét kell választani. A Műhely menü nem módosíthatja a generátorok belső állapotát, és nem töltheti újra az eszköztárat a már megnyitott munkaterületen.

## 8. Érintett oldalak és migráció

1. **Projektkezelő (`projects.html`)** – a jelenlegi „Generátorok” és „Studio” navigációs elemek összevonása egyetlen „Műhely” menüponttá; a Projektek és Profil marad.
2. **Studio belépő (`studio.html`)** – a külön kategória- és mobil drawer navigáció közös Műhely komponensre cserélése; a dashboard tartalma és a meglévő generátorok nem változnak ebben a lépésben.
3. **Kategóriaoldal (`category.html`)** – a külön kategória-gyorsnavigáció lecserélése a közös Műhely menüre; az oldal tartalma továbbra is a kiválasztott kategóriát mutatja.
4. **Lézeres oldalak** – ugyanaz a közös fő navigáció; a lézeres munkafelület saját eszköztára és rácsnézete változatlan marad.
5. **Kezdőlap és további védett oldalak** – az egységes navigáció fokozatos bevezetése, az oldal-specifikus funkciók és a session-kezelés megőrzésével.

A projektkezelő, a Studio dashboard és a kategóriaoldalak meglévő üzleti/logikai működését nem szabad a navigációs refaktor részeként átírni. A meglévő eszköz-útvonalakat változatlanul kell tartani, kivéve, ha egy célzott kompatibilitási javítás szükséges.

## 9. Megvalósítási szakaszok

### W01 – Katalógus és navigációs szerződés
- A katalógus adatainak és a meglévő eszköz-útvonalaknak az auditja.
- Egységes menüállapotok és események rögzítése.
- Fordítási kulcsok és hozzáférhetőségi követelmények meghatározása.

### W02 – Közös Műhely komponens
- Renderer és vezérlő modul elkészítése.
- Kategória → almenü → eszköz útvonal működtetése.
- Egér, érintés és billentyűzet támogatása.

### W03 – Projektkezelő integráció
- Fő navigáció átalakítása.
- Mobil alsó navigáció és panel összekapcsolása.
- Régi Generátorok és Studio linkek eltávolítása a fő navigációból.

### W04 – Studio és kategóriaoldal integráció
- Studio belépő és kategóriaoldal közös navigációra állítása.
- Régi, duplikált navigációs kód eltávolítása csak használat ellenőrzése után.
- Meglévő generátor- és lézerútvonalak visszaellenőrzése.

### W05 – Lokalizáció és reszponzív finomítás
- Magyar/angol szöveghossz teszt.
- 320 px-től széles desktopig ellenőrzés.
- Hosszú kategória- és eszköznevek, nagyított betűméret, safe-area és belső görgetés ellenőrzése.

### W06 – Regresszió és dokumentáció
- Minden fő navigációs cél tesztelése.
- Session-kezelés, vissza gomb, logó, közvetlen URL és böngésző-vissza ellenőrzése.
- Mobil, tablet és desktop regresszió.
- Fájltérkép, projektleírás és fejlesztési terv frissítése.

## 10. Elfogadási kritériumok

- Nincs külön „Generátorok” fő navigációs elem.
- A „Studio” fő navigációs címke helyett „Műhely” szerepel.
- A nyolc fő kategória a katalógusból jelenik meg.
- Kategóriaválasztáskor ugyanazon panelen nyílik az almenü.
- A panel a Műhely gombhoz igazodik, nem válik teljes szélességű menüvé.
- Minden elérhető eszköz a korábbi, helyes munkafelületére vezet.
- A tervezett eszközök státusza egyértelmű.
- A menü magyarul és angolul sem csúszik szét.
- A menü teljesen kezelhető érintéssel és billentyűzettel.
- A Projektkezelő, a generátorok, a lézeres munkafelületek és a session-kezelés regresszió nélkül működnek.

## 11. Tudatosan nem része ennek a munkának

- A generátorok belső működésének átírása.
- A lézeres szerkesztő eszköztárának áttervezése.
- A még nem létező kategóriafunkciók megvalósítása.
- Új jogosultsági vagy fizetési rendszer.
- A helyi projektmentés és a felhőszinkron módosítása.

**Végső elv:** a Műhely egyetlen, minden platformoldalon közös bejárat az összes alkotóeszközhöz. A kategóriák és eszközök a központi katalógusból származnak; a navigáció egyszerű marad, miközben a platform új modulokkal bővíthető.

## Megvalósítási napló

### W01 – Katalógus és navigációs szerződés
- [MEGVALÓSÍTOTT] A `data/toolDirectory.json` maradt az egyetlen kategória- és eszközforrás.
- [MEGVALÓSÍTOTT] A közös navigáció a kategóriák címét, ikonját, eszközeit és státuszát ebből tölti be.
- [MEGVALÓSÍTOTT] Az ismert AI, Dombormű és Litofán műveletek a Studio meglévő belső vezérlőgombjaira vannak visszakötve.
- [ELLENŐRIZENDŐ] A katalógus minden további élő elemének célútvonala kézi böngészős tesztet igényel.

### W02 – Közös Műhely komponens
- [MEGVALÓSÍTOTT] Létrejött a `js/workshopNavigation.js` kétlépcsős kategória/eszközválasztóval.
- [MEGVALÓSÍTOTT] Létrejött a `css/workshop-navigation.css` közös, reszponzív stílusréteggel.
- [MEGVALÓSÍTOTT] Kategóriaválasztás után ugyanazon panelen jelenik meg az almenü; van visszalépés, bezárás, Escape és panelen kívüli kattintás.
- [MEGVALÓSÍTOTT] A menü nyelvét a meglévő `studio_3d_lang_v1` beállítás alapján választja ki, és a Studio nyelvválasztójára frissül.

### W03 – Projektkezelő integráció
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] A külön Generátorok és Studio fő navigációs elemek helyére a Műhely került.
- [MEGVALÓSÍTOTT] A mobil alsó navigáció négy elemes lett: Kezdőlap, Műhely, Projektek, Profil.
- [MEGVALÓSÍTOTT] A Műhely panel a mobil alsó navigáció fölött nyílik meg.

### W04 – Studio és kategóriaoldal integráció
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] A Studio desktop fejlécében és mobil drawerében a közös Műhely jelenik meg. A korábbi katalógus-renderelő nem írja felül az új hostokat.
- [MEGVALÓSÍTOTT] A Studio rejtett kompatibilitási vezérlői megtartják az AI, Dombormű és Litofán meglévő belső navigációs műveleteit.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] A kategóriaoldal korábbi nyolc külön navigációs linkje és külön mobil kategórialistája helyett a közös Műhely jelenik meg.

### W05 – Lokalizáció és reszponzív finomítás
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] A menü magyar/angol kategóriacímkéket, sortörést, rugalmas szövegterületet és korlátozott ikonméretet használ.
- [MEGVALÓSÍTOTT] A mobil panel maximális magassága korlátozott és belső görgetést használ; a projektkezelő mobil menüje az alsó navigáció fölött jelenik meg.
- [ELLENŐRIZENDŐ] 320 px, 360 px, 394 px, tablet, desktop, nagyított betűméret és hosszú magyar szavak tényleges böngészős ellenőrzése szükséges.

### W06 – Regresszió és dokumentáció
- [MEGVALÓSÍTOTT] A Projektkezelő, Studio, kategóriaoldal, Lézer vektoros szerkesztő és gyors képelőkészítő oldal bekötése elkészült.
- [MEGVALÓSÍTOTT] A fájltérkép és a hosszú távú fejlesztési terv frissítendő/nyomon követendő.
- [AUTOMATIZÁLT CI SIKERES] A Platform UI regression, 3D generator regression tests, Laser vector editor checks és M06 image analysis regression futások sikeresen lezárultak a navigációs és tesztelési frissítések után.\n- [FELHASZNÁLÓI TESZT MÉG SZÜKSÉGES] A menü egérrel, érintéssel, billentyűzettel, nyelvváltással és minden élő eszközútvonallal történő valós böngészős regressziótesztje.
- [KORLÁT] A GitHub forrásmódosítások elkészültek, de a jelen munkamenetben nem történt tényleges Chrome/Android/desktop vizuális futtatás. A W03–W06 ezért a forráskód szintjén elkészült, a végleges lezárás a felhasználói teszt után lehetséges.


## 2026-12-13 – Műhely inicializálási hiba és diagnosztikai naplótörlés javítása

- [JAVÍTVA] A `js/workshopNavigation.js` DOM-kereső segédfüggvénye `(root, selector)` paramétersorrendet vár. A bezáró és visszalépő gomb lekérdezése korábban fordítva adta át a paramétereket (`$(".workshop-close", panel)`, `$(".workshop-back", panel)`), ezért a modul `root.querySelector is not a function` hibával megszakadt. Mindkét hívás helyes sorrendre javítva.
- [JAVÍTVA] A `tests/session-diagnostics.html` naplótörlő gombja most külön, egyértelmű sikerüzenetet ad, ha a tárolóból való törlés sikerült; sikertelenség esetén hibaüzenetet mutat és újra kirajzolja a megmaradt eseményeket. A megerősítő párbeszéd megszakítása változatlanul nem töröl.
- [ELLENŐRIZENDŐ] A Műhely kategórialista, almenü, vissza, bezárás, panelen kívüli kattintás és Escape működése valós böngészőben, desktopon és mobilon.
- [ELLENŐRIZENDŐ] A diagnosztikai napló törlése után a felület üres naplót jelez; az ezt követően keletkező új események külön Frissítés után jelennek meg.


## 2026-12-13 – A visszatesztelés tanulságai és további stabilizálás

- A felhasználó által feltöltött legutóbbi diagnosztikai napló még `workshop-14` JS-t töltött be. Ez a napló a korábbi DOM-lekérdezési hibát igazolja, nem az utólag javított `workshop-15` kód futását.
- A modul cache-verziója `workshop-16` értékre emelve. A hostok inicializálása egymástól független hibakezelést kapott, így egy hibás desktop host nem akadályozhatja a mobil host megjelenítését, és fordítva.
- A DOM-lekérdező helper most célzott hibaüzenetet ad a hibás query root típusával.
- A Projektkezelő fejlécében a desktop fiókmenü explicit „Profil” feliratot kapott; a mobil alsó navigáció külön Profil pontja változatlan marad.
- Kötelező ellenőrzés: új naplóban `workshop-host-mounted` esemény desktop és mobil hostra; kategóriaválasztás után `workshop-category-select` és `workshop-submenu-render`; desktopon a Profil menü lenyitása.


## 2026-12-26 – 3D eszköztár kategóriabővítés

A közös Műhely katalógus új **3D optimalizálás** fő kategóriával bővült. Ide kerül az Impostor generátor, LOD, hálóegyszerűsítés, jelenetprofilozás és 3D eszközoptimalizálás. A Textúrák kategóriába kerül a baked lighting és a textúra-atlasz készítés; a Konvertálás kategória képi, CAD és kötegelt 3D konverzióval bővül.

A Generátorok alatt megjelent az **Origami és papermodellek** tervezett menüpont. Ez egyelőre csak katalógusbejegyzés, nem működő eszköz.

A menübejegyzések `planned` állapotúak mindaddig, amíg nincs kész feldolgozó modul, validált kimenet és elfogadási teszt. Részletes műszaki keret: `docs/3d-tools-platform-architecture.md`; végrehajtási sorrend: `docs/3d-tools-roadmap.md`.


## 2026-12-26 – Kategória-almenük és áttekinthetőség

A Műhely főmenü továbbra is csak a fő kategóriákat mutatja. A kategóriaoldalakon a hosszabb eszközlisták a központi katalógus group mezői alapján összecsukható almenücsoportokra tagolódnak. Így a főmenü nem válik túlzsúfolttá, a részletes funkciók pedig témánként áttekinthetők. Az első csoport alapértelmezetten nyitva, a többi összecsukva jelenik meg.

A csoportosítás a Generátorok, Textúrák, 3D optimalizálás, Modellek és előkészítés, Nyomtatás, Konvertálás, Nézegetők és Lézer kategóriákban készült el. A rövid AI és Kép kategória nem kapott szükségtelen almenüszintet.

A korábban külön menüpontként szereplő 3D Model Repair – hálójavítás eltávolítva, mert ugyanarra az import.html munkafelületre vezetett, mint a Modell importálása és javítása. A javítási funkció a közös import/javítás munkafolyamat része marad, nem duplikált menüelem.
