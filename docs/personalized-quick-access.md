# Személyre szabható fő navigáció és Beállítások központ

## Navigációs elv
A Projektkezelő fő navigációja három, egymás mellett elhelyezett gombból áll:
1. Műhely
2. Projektek
3. Saját gyorselérés – a felhasználó által beállított cél megnevezésével és ikonjával.

A harmadik gomb nem külön fejléc-akció és nem a Profil menü része. Asztali nézetben a Műhely és a Projektek mellett, a közös felső navigációban jelenik meg. Mobilon ugyanennek a navigációnak a harmadik helyét foglalja el az alsó navigációs sávban.

Egyszerre csak egy fő navigációs gomb lehet aktív. A gyorselérés Kedvencek célja a meglévő kedvenc-projekt szűrőt nyitja meg; a katalógusból választott aktív eszköz a hozzá tartozó szerkesztőoldalra navigál.

A gyorselérés célja alapértelmezésben Kedvencek. További választható célok az eszközkatalógusban aktív, közvetlen hivatkozással rendelkező eszközök. A lista a data/toolDirectory.json fájlból épül, így új aktív eszközök a katalógus bővítésével jelenhetnek meg.

A beállítás kulcsa: stl-studio-quick-access-v1. Az első változat helyi böngészőtárat használ; több eszköz közötti szinkronhoz hitelesített backend és fiókhoz kötött beállításmentés szükséges.

## Profilmenü
A profilmenü meglévő megjelenése megmarad. A látható „Fiók” felirat eltávolítva, az avatar és a lefelé mutató nyíl mind asztali, mind mobil nézetben megmarad.

## Beállítások központ
A Profil menü Beállítások pontja GitHub-szerű, központi beállítási modált nyit.

### Asztali nézet
- Bal oldalon kategorizált beállítási navigáció.
- Jobb oldalon a kiválasztott kategória nagyobb tartalmi területe.
- A párbeszédablak bezárható a bezáró gombbal, a háttérre kattintva vagy Escape billentyűvel.

### Mobil nézet
- A kategóriák függőleges listában jelennek meg.
- Egy kategória kiválasztásakor a hozzá tartozó tartalom közvetlenül a kategória alatt nyílik ki.
- A beállítási ablak a teljes mobil képernyőterületet használja.

### Első kategóriák
- Megjelenés
- Navigáció
- Gyorselérés
- Nyelv
- Munkakörnyezet
- Adatok és mentés

Első körben a Gyorselérés kategória működik: a felhasználó kiválaszthatja, mit nyisson meg a harmadik navigációs gomb. A többi kategória szerkezete elkészült, a hozzájuk tartozó konkrét beállítások későbbi fejlesztési lépésekben kerülnek be.

## Bővítési irány
- Fiókhoz kötött, eszközök között szinkronizált preferenciák.
- Több gyorselérési hely és sorrendezhető célok.
- Kategóriánként további beállítások, közös mentési és migrációs sémával.
