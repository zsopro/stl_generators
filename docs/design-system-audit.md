# Design System – első körös állapotfelmérés

Állapot: **ELKÉSZÜLT – a jelenlegi fejlesztési ág forráskódján alapuló audit**
Dátum: 2026-12-11
Célág: `feature/multicolor-3mf`

## Hatókör és kizárások

Az audit a platform közös rétegére, a főoldali navigációra, a globális témára és a megosztható UI-alapelemekre terjed ki. A Generátorok kategória és annak párhuzamos átalakítása kifejezetten kívül esik ezen a munkacsomagon: a generátoroldalak, generátorlogika, Studio munkafelület és azok saját stílusai nem módosíthatók ebben a körben.

## Meglévő alapok

- A főoldali Platform Shell már rendelkezik közös fejléccel, logóval, dinamikus asztali kategórianavigációval, mobil drawerrel, profilmenüvel és nyelvválasztóval.
- A `js/appShell.js` jelenleg összefogja a főoldali Studio működését, és kezeli a mobil navigációs fiók nyitását/zárását.
- A `css/layout.css` tartalmaz általános elrendezési és alapvezérlő-stílusokat.
- A `css/studioTheme.css` és `css/studioHeader.css` már létező közös vizuális alapok, de részben duplikált, oldalanként eltérő szabályokkal.
- A `js/themeSettings.js` három globális akcentustémát tárol, de nem különíti el elég világosan a márka-, kategória- és státuszszíneket.
- A kategóriaoldalak és a különálló eszközoldalak már több helyen használnak közös fejlécosztályokat, de a teljes komponens- és tokenrendszer nincs központilag definiálva.

## Megállapított problémák

1. **Tokenek széttagoltsága:** ugyanazok a színek több CSS-fájlban literálként vagy régi változóneveken szerepelnek.
2. **Fejlécstílus duplikáció:** a `studioHeader.css` több, egymásra rétegzett fejlécdefiníciót tartalmaz; a későbbi szabályok felülírják a korábbiakat.
3. **Komponensszabályok hiánya:** a gombok, mezők, kártyák, panelek és fókuszállapotok többnyire meglévő oldalspecifikus osztályokra épülnek, nincs önálló, stabil közös komponensréteg.
4. **Témák szemantikája:** a globális téma és a kategória hangsúlyszíne nincs elválasztva a siker/hiba/figyelmeztetés jelentésétől.
5. **Navigációs réteg:** a főoldali shell már működő alapot ad, ezért azt nem szabad párhuzamos új navigációs rendszerrel lecserélni. A közös szerkezetet és hozzáférhetőségi szabályokat kell megerősíteni.

## Megvalósítási döntések

- A meglévő CSS-változónevek kompatibilisek maradnak; az új Design Token réteg ezekre épül, nem kényszerít azonnali teljes átnevezést.
- Új közös token- és komponensfájl készül, és elsőként a Platform Shell használja.
- A globális háttér-, panel-, szöveg- és státusztokenek nem változnak kategóriánként.
- A kategória akcentusok kizárólag külön, engedélyezett tokeneken keresztül adhatók meg.
- A platform fejléc és navigáció egyetlen közös szerkezet marad; a munkafolyamatok eltérő elrendezése nem jelent eltérő márkát.
- A Generátorok kategória későbbi, külön auditot és migrációt kap, a párhuzamos átalakítás lezárulta után.

## Elfogadási feltételek

- A régi oldalstílusok változatlanul működnek az új tokenek mellett.
- Az új komponensosztályok nem igénylik a generátorok HTML-ének átírását.
- A főoldali desktop navigáció és mobil drawer ugyanazt a kategóriakészletet használja.
- A fókusz, billentyűzetes bezárás és mobil overlay állapotok egyértelműek.
- A változtatások nem érintik a Generátorok kategória oldalait vagy generátorlogikáját.

## Státusz

- [ELLENŐRZÖTT FORRÁSKÓD-AUDIT] Meglévő fájlok és felelősségek áttekintve.
- [MEGVALÓSÍTOTT] Központi token- és komponensréteg létrehozva.
- [MEGVALÓSÍTOTT] A főoldali Platform Shell bekötve a közös rétegekbe.
- [BÖNGÉSZŐBEN ELLENŐRIZENDŐ] Desktop és mobil vizuális regresszió, billentyűzetes navigáció és kontraszt.
