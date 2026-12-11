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
