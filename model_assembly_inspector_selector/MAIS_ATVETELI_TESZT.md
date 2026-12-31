# MAIS – felhasználói átvételi kérdőív (M0–M9)

**Cél:** a Model Assembly Inspector Selector valós fájlokkal, böngészőben és Bambu Studio-ban történő ellenőrzése.

**Tesztelendő build:** `feature/multicolor-3mf` – a GitHub Actions MAIS futásának zöld eredménye után.
**Teszt dátuma:** ____________________
**Böngésző / verzió:** ____________________
**Operációs rendszer / eszköz:** ____________________
**Bambu Studio verzió:** ____________________

## 1. Tesztadatok előkészítése

Kérlek, készíts elő valós mintafájlokat:
- [ ] 3MF: legalább 3 különálló objektum, eltérő nevek, legalább két szín/anyag.
- [ ] GLB: több node/mesh, legalább egy transzformált alkatrész.
- [ ] OBJ + MTL: legalább két object/group, anyagnevek, UV-k és legalább egy textúrahivatkozás.
- [ ] STL: legalább két fizikailag különálló zárt héj.
- [ ] PLY: ASCII vagy binary, csúcsszínekkel, ha elérhető.
- [ ] Nagy modell: legalább 500 000 háromszög (ha rendelkezésre áll).

Mintafájlok nevei: ______________________________________________

## 2. Import és formátumfelismerés

Minden formátumnál jelöld az eredményt. OBJ esetén az OBJ-, MTL- és képfájlokat egyszerre jelöld ki a fájlválasztóban.

| Formátum | Import sikerült | Nevek/helyes darabszám | Geometria helyes | Megjegyzés |
|---|---|---|---|---|
| 3MF | [ ] igen [ ] nem | [ ] igen [ ] nem | [ ] igen [ ] nem | |
| GLB | [ ] igen [ ] nem | [ ] igen [ ] nem | [ ] igen [ ] nem | |
| OBJ | [ ] igen [ ] nem | [ ] igen [ ] nem | [ ] igen [ ] nem | |
| STL | [ ] igen [ ] nem | [ ] igen [ ] nem | [ ] igen [ ] nem | |
| PLY | [ ] igen [ ] nem | [ ] igen [ ] nem | [ ] igen [ ] nem | |

- [ ] A hibás kiterjesztésű vagy tartalmú fájlt a rendszer érthető hibaüzenettel elutasította.
- [ ] A nagy fájl importja nem fagyasztotta le tartósan a felületet.
- [ ] Megszakítható volt a folyamat, ha az import ezt felajánlotta.

## 3. Objektumlista, hierarchia és kijelölés

- [ ] A komponenskártyák nevei és darabszámai helyesek.
- [ ] A 3MF különálló objektumai külön kijelölhetők.
- [ ] A GLB node/mesh kapcsolatai értelmezhetők és a transzformációk helyesek.
- [ ] Az OBJ object/group részei külön megjelennek.
- [ ] Az STL különálló héjai külön választhatók.
- [ ] A PLY színei és geometriája helyes.
- [ ] A keresés és a típus-/anyag-/színszűrők működnek.
- [ ] Az összes kijelölése és a kijelölés megfordítása működik.
- [ ] Billentyűzettel is végig lehet járni és kijelölni a komponenseket.
- [ ] A kijelölt kártyák vizuálisan egyértelműen megkülönböztethetők.
- [ ] A 3D nézetben a kijelölés kiemelése helyes. (Ha nem, írd le.)

Hibás vagy hiányzó objektumok: ___________________________________

## 4. Mesh Repair átadás és javítás

- [ ] Két kiválasztott alkatrész átadása sikeres.
- [ ] Csak a kiválasztott elemek kerültek át.
- [ ] Méret, pozíció, tájolás és egység helyes maradt.
- [ ] A Mesh Repair diagnosztika lefutott.
- [ ] A javítási javaslat előnézete megjelent.
- [ ] Az eredeti forrásmodell nem módosult.
- [ ] A javított munkapéldány exportálható.

Megjegyzés / eltérés: ____________________________________________

## 5. Export és oda-vissza teszt

- [ ] Kijelölt alkatrészek exportja külön objektumos 3MF-be sikerült.
- [ ] A 3MF ZIP-csomag tömörített (DEFLATE) és tömörítetlen (STORE) változatát a validátor elfogadta.
- [ ] Anyag nélküli 3MF modell importja/validálása sikerült, ha van ilyen mintafájl.
- [ ] OBJ MTL anyagszínek megmaradtak, ha a funkciót támogató MTL-erőforrást adtál át.
- [ ] A textúrák tényleges képadatának megőrzése sikerült. Ha nem, részletezd.
- [ ] Import → kijelölés → Mesh Repair → export → újbóli import teljes kör sikerült.
- [ ] Az objektumdarabszám, pozíciók, méretek és színek a visszaimport után elfogadhatók.

## 6. Bambu Studio ellenőrzés – kötelező külső teszt

Nyisd meg a MAIS-ból exportált 3MF fájlt Bambu Studio-ban.

- [ ] A fájl hibaüzenet nélkül megnyílik.
- [ ] Az alkatrészek külön objektumként/alkatrészként jelennek meg.
- [ ] Az objektumnevek vagy az objektumok megkülönböztethetősége megfelelő.
- [ ] A térbeli elhelyezkedés és méretek helyesek.
- [ ] Az anyagszínek helyesek.
- [ ] A szeletelés előnézete elkészíthető.
- [ ] A szeletelő nem jelez váratlan hálóhibát.

Bambu Studio hibaüzenete / tapasztalat: ___________________________

## 7. Mobil és teljesítmény

- [ ] Telefonon a komponenskártyák és szűrők használhatók.
- [ ] Álló és fekvő nézetben sem lóg ki a felület.
- [ ] A kijelölés és a gombok érintéssel működnek.
- [ ] A nagy modell importja és listázása elfogadható sebességű.
- [ ] A memóriahasználat nem okozott összeomlást vagy lapfrissítést.

Eszköz típusa és becsült háromszögszám: ____________________________

## 8. Hibák és összesített értékelés

**Talált hibák (lépés, fájl, várt eredmény, tényleges eredmény):**

__________________________________________________________________

__________________________________________________________________

**Összesített eredmény:**
- [ ] Elfogadva – minden kritikus teszt sikeres.
- [ ] Feltételesen elfogadva – csak nem kritikus eltérések maradtak.
- [ ] Elutasítva – kritikus import-, kijelölési-, javítási- vagy exporthiba van.

**Mi működött a legjobban?**
__________________________________________________________________

**Mi volt nehézkes vagy félreérthető?**
__________________________________________________________________

**Milyen funkció hiányzik még?**
__________________________________________________________________

**Képernyőkép / mintafájl hivatkozása:** ___________________________

**Tesztelő megjegyzése:** _________________________________________

---

## Fejlesztői korlátozások és lezárási feltételek

- A böngészős és Bambu Studio tesztet a fejlesztői CI nem tudja hitelesen helyettesíteni; ezt a kérdőívet valós felhasználói környezetben kell kitölteni.
- A 3MF ZIP validátor STORE és DEFLATE bejegyzéseket, data descriptort és CRC ellenőrzést céloz; ZIP64 és titkosított ZIP nem támogatott.
- Az OBJ MTL/textúra teljes round-trip, a PLY több önálló objektumra bontása, a 3D nézetbeli selection highlight és a nagy fájlos mobilteszt csak akkor jelölhető késznek, ha külön automatizált vagy kézi teszt igazolja.
- M0–M9 csak akkor zárható le, ha a javítás utáni MAIS CI zöld, az automatizált regresszió sikeres, és a fenti böngészős, valós fájlos, valamint Bambu Studio teszt eredménye dokumentált.
