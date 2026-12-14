# Személyre szabható gyorselérés

## Cél
A felhasználó egyetlen kiemelt navigációs helyet saját munkafolyamatához igazíthat. Ugyanaz a kiválasztás jelenik meg a Projektkezelő asztali fejlécében és a mobil alsó navigációjának harmadik helyén.

## Első megvalósítás
- A Profil/Fiók menüben a Profilom és a fiókoldalak továbbra is elérhetők.
- A gyorselérés külön gomb, nem helyettesíti a fiók menüt.
- A felhasználó a Profil menü „Gyorselérés beállítása” oldalán választhat.
- Az első verzió helyi localStorage mentést használ (stl-studio-quick-access-v1).
- Alapértelmezett cél: Kedvencek.
- További választható célok a Műhely, Projektek, Profilom és az eszközkatalógusban aktív, közvetlen hivatkozással rendelkező eszközök.
- Az eszközlista a data/toolDirectory.json fájlból épül, ezért az új, aktív eszközök külön kézi navigációs lista karbantartása nélkül felvehetők.

## Navigációs szabályok
- Kedvencek: a projektkezelő meglévő kedvenc-projekt szűrőjét nyitja meg.
- Műhely és Projektek: a projektkezelő megfelelő főnézetét nyitja meg.
- Profilom: a meglévő fiókoldalt nyitja meg.
- Szerkesztők: a katalógusban szereplő aktív útvonalra navigálnak.
- Az AI 3D Studio a studio.html?open=ai útvonalat használja. Az AI nézet inicializálását a Studio UI modulban a query-paraméter alapján is el kell végezni, mert a shell korábban a modul eseménykezelőinek csatlakoztatása előtt próbálta aktiválni a gombot.

## Későbbi bővítés
- Felhasználói fiókhoz kötött szerveroldali beállítás és eszközök közötti szinkron.
- Több gyorselérési hely és sorrendezhető kedvencek.
- Egyéni ikon és rövid megjelenítési név, kizárólag engedélyezett platformcélokra.
- A beállítások migrációja és verziózása, ha a gyorselérés konfigurációs sémája bővül.

## Korlát
A jelenlegi első verzió csak az adott böngészőben/eszközön ment. Fiókhoz kötött szinkronhoz hitelesített backend szükséges.
