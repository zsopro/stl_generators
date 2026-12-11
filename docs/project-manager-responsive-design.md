# Projektkezelő – reszponzív felületi és UX-specifikáció

Állapot: **ELFOGADOTT TERMÉK- ÉS VIZUÁLIS IRÁNY**
Dátum: 2026-12-11
Kapcsolódó terv: `docs/user-account-project-storage-plan.md`
Célág: `feature/multicolor-3mf`

## 1. Cél

A Projektkezelő az STL Generators platform közös projektközpontja. Egy helyen kezeli a 3D nyomtatási, lézeres és későbbi Studio-projekteket. Nem egyszerű fájllista: a szerkeszthető projekt, annak előnézete, mentési állapota és verziói köré szervezett munkafelület.

A felületnek desktopon, tableten és telefonon is ugyanazt a vizuális nyelvet kell használnia, de nem ugyanazt az elrendezést kell minden kijelzőre összezsugorítania.

## 2. Vizuális arculat – megőrzendő

- Megmarad a jelenlegi sötét navy/kék alap.
- A fő interakciós kiemelés lila/ibolya, finom fényudvarral és visszafogott gradienssel.
- A türkiz/kék ikonok és a zöld siker-/szinkronjelzések kiegészítő színek.
- A kártyák sötét, enyhén kiemelt felületet, finom szegélyt és jól elkülönülő rétegeket kapnak.
- Nem vezetünk be új, a meglévő arculattal versengő színpalettát.
- A színek jelentése legyen következetes: lila = aktív/kiválasztott/művelet; zöld = sikeres mentés vagy naprakész szinkron; piros = hiba vagy veszélyes művelet; kék/türkiz = navigációs vagy információs elem.

## 3. Desktop elrendezés

- Felső fő navigáció: Kezdőlap, Generátorok, Studio, Projektek, Közösség, Tudásbázis; értesítések és profil.
- Bal oldali projekt-navigáció: Új projekt, Saját projektek, Legutóbbiak, Kedvencek, Megosztott velem, Sablonok, Kuka.
- A bal oldali sáv alján tárhelyhasználat és szinkronállapot.
- Középen a projektlista rácsos/kártyás nézete, keresővel, rendezéssel és típus szerinti szűrőkkel.
- A kiválasztott projekt részletei jobb oldali panelen jelenhetnek meg: nagy előnézet, megnyitás, letöltés, megosztás, információk és verziók.
- Az alsó összefoglaló sáv kiemelheti az automatikus mentést, felhőszinkront, verziókezelést, közös projektformátumot és biztonságos tárhelyet.
- A desktop felület többpaneles; a projekt részletező panel nem kényszeríthető rá a telefonos nézetre.

## 4. Tablet elrendezés

- A desktop oldalsáv összevonható vagy keskenyített navigációvá alakul.
- A projektkártyák adaptív rácsban jelennek meg.
- A projekt részletei külön panelként vagy a lista fölé/alá rendezett részletezőként jelenhetnek meg, a rendelkezésre álló szélesség szerint.
- A keresés, szűrés, projektműveletek és érintési célpontok maradjanak könnyen elérhetők.

## 5. Mobil elrendezés – elfogadott standard

A mobilos referencia a 2026-12-11-én jóváhagyott, vízszintes projektkártyás telefonos látványterv.

- Felső fejléc: hamburger menü, STL Generators Studio logó, értesítések és profilkép.
- A Projektkezelő cím mellett külön keresés- és szűrőgomb.
- A projekt-típus szűrők vízszintesen görgethető chipek.
- **A projektlista teljes szélességű, függőlegesen egymás alá rendezett vízszintes kártyákat használ.**
- Minden kártyán bal oldalon jól látható, kellő méretű előnézeti kép; jobb oldalon a projekt neve, típusa/formátuma és módosítási ideje.
- A kedvencek csillagja és a mentési/szinkronállapot ikonja jól elkülönítve, könnyen felismerhető helyen jelenjen meg.
- A kártyák magasságát és a szöveg méretét nem szabad annyira csökkenteni, hogy romoljon az áttekinthetőség. Inkább legyen hosszabb a görgethető lista.
- Új projekt indítása lebegő, lila pluszgombbal is elérhető.
- Állandó alsó navigáció: Kezdőlap, Generátorok, Studio, Projektek, Profil.
- A bal oldali projektmenü mobilon becsúszó hamburgerfiók legyen.
- A kiválasztott projekt külön részletező oldalra nyíljon meg, jól látható vissza gombbal; a desktop jobb oldali részletező paneljét nem kell mobilra összenyomni.
- A tárhely- és szinkronrészletek külön, görgethető oldalra kerüljenek.

## 6. Projektkártya tartalma és állapotai

Alapértelmezett megjelenítés:
- előnézeti kép vagy generált helyettesítő ikon;
- projekt neve;
- generátor-/munkatípus (például Litofán, Dombor, Kulcstartó, Lézer);
- releváns exportformátumok (például STL, 3MF, SVG);
- utolsó módosítás ideje;
- kedvenc állapot;
- helyi mentés és felhőszinkron állapota.

A felhőikon nem jelentheti automatikusan azt, hogy minden eszköz naprakész. Külön állapot szükséges legalább ezekre:
- csak helyben mentve;
- felhőszinkronra vár;
- szinkronizálás folyamatban;
- felhőben naprakész;
- szinkronhiba vagy konfliktus.

## 7. Projekt-részletező

- Nagyobb előnézeti kép.
- Projekt neve és típusa.
- Elsődleges művelet: Megnyitás a Studio-ban.
- Másodlagos műveletek: Letöltés/archiválás, megosztás (amikor támogatott), további műveletek.
- Információk: méret, fájlok/mellékletek, létrehozás és módosítás ideje, mentési/szinkronállapot.
- Külön verziók fül vagy szekció.
- Címkék és kedvencek.

## 8. Akadálymentesség és használhatóság

- Érintési célpontok legyenek kényelmes méretűek; a fontos ikonok ne kerüljenek túl közel egymáshoz.
- A projekt neve és állapota ne csak színnel legyen kódolva.
- Keresés, szűrés és rendezés billentyűzettel is használható legyen desktopon.
- A kártya teljes fő területe megnyithatja a projektet, de a csillag és a további műveletek külön interakciók legyenek.
- Üres lista, betöltés, offline állapot, hiba és kvótakimerülés kapjon külön, érthető állapotnézetet.

## 9. Nem része az első UI-verziónak

- Valós idejű többfelhasználós közös szerkesztés.
- Teljes közösségi megosztási és marketplace-funkció.
- Fizetési szolgáltató integráció és előfizetés-vásárlás.
- Olyan szinkronállapot vagy verzió-visszaállítás ígérete, amelyet a háttérmotor még nem támogat.

## 10. Elfogadási kritériumok

- Desktopon a többpaneles projektkezelő áttekinthető, a részletező panel nem takarja a projektlistát.
- Tableten a navigáció és a kártyarács a rendelkezésre álló szélességhez igazodik.
- Telefonon a projektkártyák függőleges listában, vízszintes elrendezésben jelennek meg, kellő méretű képpel és olvasható metaadatokkal.
- A mobilos alsó navigáció és hamburgerfiók nem takarja el a projektműveleteket.
- A színpaletta minden kijelzőméreten egységes marad.
- A helyi mentés és a felhőszinkron állapota nem keveredik.
- A valós projektadatokból hiányzó előnézet esetén is használható kártya jelenik meg.


## 11. Kapcsolat a platform közös Design Systemjével

A Projektkezelő nem önálló vizuális termék és nem külön alkalmazás. A felületnek minden részletében a platform közös arculatát kell használnia:

- A platform fejlécét, logóját, navigációját és profilmenüjét változtatás nélkül örökli.
- A globális tipográfia, ikonrendszer, gombok, kapcsolók, kártyák, párbeszédablakok, értesítések, szegélyek, lekerekítések, árnyékok és térközök közös komponensekből származnak.
- A Projektkezelő nem vezethet be saját, eltérő fejlécet, logóelhelyezést, navigációs rendszert vagy önálló vizuális nyelvet.
- A Projektkezelő a Generátorok/Studio projektalapú munkafolyamatának egyik felülete; a desktop/tablet/mobil elrendezése a munkafolyamathoz igazodik, de a márkaelemek minden méreten azonosak.
- A kategória színtémája csak szabályozott hangsúlyszíneket módosíthat (aktív navigáció, kijelölés, ikon, fókusz, kisebb kiemelések). A globális háttér, a felületek, a kontrasztrendszer és a márka fő színei nem változhatnak kategóriánként.

A Projektkezelő mobilkártyás és többpaneles elrendezése továbbra is erre az egy konkrét munkafolyamatra vonatkozó specifikáció; más kategóriák nem kötelesek ezt az elrendezést átvenni. A közös Design System kötelező szabályait a `docs/platform-design-system.md` határozza meg.
