# PHR 2.0-02 – Algoritmus-SDK, plugin-szerződés és algoritmusregiszter

Állapot: IMPLEMENTÁLVA – SDK mag és első központi leltár; a meglévő algoritmusok végrehajtható adapterré alakítása algoritmusonként következő integrációs munka.

## Új modulok
- `core/algorithmSdk.js`: verziózott algoritmusszerződés, bemeneti és paramétervalidálás, képesség-/előfeltétel-/ellenjavallat-leírás, CPU/Worker/GPU metadata, erőforrásbecslés, események, végrehajtó.
- `core/algorithmRegistry.js`: központi, duplikációt tiltó regiszter, kereshető leltár és coverage összesítő.
- `tests/photo-restoration-algorithm-sdk.test.js`: konformancia, regiszter, paraméterhatárok, dry-run, végrehajtás, QA elutasítás, cancel és hibakezelés.

## SDK futtatási életciklus
1. algoritmusazonosító feloldása;
2. bemeneti színtér/bitmélység/MIME, előfeltétel és ellenjavallat ellenőrzése;
3. paraméterséma és biztonságos tartomány ellenőrzése;
4. opcionális prepare és estimate;
5. dry-run vagy végrehajtás;
6. megszakítás ellenőrzése;
7. algoritmus-specifikus QA, elfogadás vagy elutasítás;
8. progress/event stream és strukturált eredmény.

A futtató nem aktivál automatikusan eredményt: a QA hiánya csak `contract-only` figyelmeztetést ad, nem állít minőségi igazolást. A tranzakciós commit a 2.0-03 feladata.

## Leltár
A központi leltár 31 képességterületet rögzít. A bejegyzések állapota:
- `implemented`: van forrásmodul és alapfunkció;
- `partial`: a modul létezik, de a teljes algoritmuscsalád vagy validáció hiányos;
- `planned`: nincs implementáció; látható, konkrét hiányként szerepel.
A leltár nem állítja, hogy minden bejegyzés már SDK-adapterrel futtatható. Jelenleg a nyilvántartott végrehajtható adapterek száma nulla; a meglévő implementációk adapterezése külön feladat.

## Korlátok
- A worker/GPU képesség deklarációs metadata, nem hardverdetektálás és nem automatikus offload.
- Resume/dispose és parameter sweep/candidate comparison magasabb szintű orchestrációs szerződés; az alap futtató dry-run, execute, cancel és event stream műveleteket ad.
- A registry leltárelemei nem futtathatók addig, amíg konkrét adapter nincs regisztrálva.
- A minőségi elfogadás algoritmusspecifikus validator nélkül nem bizonyított.

## Teszt és kilépési feltétel
A célteszt a PHR tesztparancs része. A 2.0-02 SDK-konformancia alapját igazolja; a teljes algoritmusleltár állapotát és hiányait programból lekérdezhetővé teszi. A teljes adapter-konformancia és minden algoritmus 100%-os végrehajtható lefedése még nem állítható.
