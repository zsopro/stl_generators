# Szerveroldali háttérfeladatok – AI 3D feldolgozás

## Cél

A generálás ne a böngészőlap életciklusától függjön. A felhasználó elhagyhatja az oldalt, lezárhatja a telefont vagy elveszítheti a kapcsolatot: a már elfogadott feladat a szerveren maradjon, és később ugyanazzal a feladat-azonosítóval lekérdezhető legyen.

Ez a réteg az AI 3D generálás előtt készül el, de generikus feladatkezelőként később más hosszú műveletek is használhatják.

## Kötelező architektúra

1. **HTTP API** – hitelesíti a felhasználót, validálja a bemenetet, ellenőrzi a csomagot/kvótát, létrehozza a feladatot és sorba állítja.
2. **Privát objektumtár** – a bemeneti képeket és elkészült fájlokat tárolja; a böngésző csak rövid élettartamú, jogosultság-ellenőrzött feltöltési/letöltési URL-t kap.
3. **Tartós adatbázis** – a feladat állapotát, tulajdonosát, paramétereit, költségfoglalását és eredményhivatkozásait tárolja.
4. **Tartós feladatsor** – a webkéréstől függetlenül őrzi a végrehajtandó munkát.
5. **Worker** – a sort fogyasztja, heartbeatet küld, feldolgoz, majd atomikusan lezárja vagy hibára állítja a feladatot.
6. **Kliens** – csak feladatot indít és állapotot kérdez le; a feldolgozást nem tartja életben.

## Feladat-életciklus

`queued → processing → succeeded`

Hibánál: `queued/processing → failed`. Megszakításnál: `queued/processing → cancelled` csak szerveroldali megerősítés után. A worker időkorlát vagy összeomlás után a lease lejártával újra felvehetővé teszi a feladatot.

Minden feladatnak legyen véletlenszerű, nem kitalálható `jobId`-ja, `userId` tulajdonosa, `createdAt`, `updatedAt`, `progress`, `stage`, `errorCode`, `resultAssetId` és `attempt` mezője. A kliens soha ne férhessen hozzá más felhasználó feladatához.

## API-szerződés (tervezett, szolgáltatófüggetlen)

- `POST /api/jobs` – feladat létrehozása; válasz: `202 Accepted`, `jobId`, `status`, `statusUrl`.
- `GET /api/jobs/:jobId` – állapot és százalékos előrehaladás lekérdezése.
- `POST /api/jobs/:jobId/cancel` – lemondás kérése; a válasz a tényleges szerverállapotot jelzi.
- `GET /api/assets/:assetId` – jogosultság-ellenőrzés után rövid életű letöltési URL vagy stream.

A `POST` legyen idempotens: ugyanazon idempotency kulcs ismétlése ne hozzon létre és ne számlázzon kétszer feladatot. A kliens hálózati újrapróbálkozása ne indítson új generálást.

## Kvóta és tokenek

- A havi 3 ingyenes, prompt nélküli kép→3D keret és a tokenes módok ellenőrzése kizárólag a szerveren történhet.
- A feladat indításakor tranzakciós foglalás készül; csak siker esetén végleges a terhelés.
- Sikertelen vagy a szolgáltató által visszautasított feladat foglalását vissza kell oldani.
- A foglalás, jóváírás és feladatállapot idempotens, auditálható tranzakció legyen.
- A kliens által küldött csomag- vagy tokenérték soha nem tekinthető hitelesnek.

## Megbízhatóság és biztonság

- A worker legalább egyszeri kézbesítéssel számoljon; minden lépés legyen idempotens, a külső AI-szolgáltató hívásának duplikálását külön kezeljük.
- Lease + heartbeat + korlátozott retry + dead-letter állapot szükséges.
- A folyamat szakaszai legyenek megfigyelhetők: `upload`, `preprocess`, `generation`, `mesh-validation`, `publish-result`.
- A fájlok MIME-típusát, tényleges tartalmát és méretét a szerver is ellenőrizze.
- API-kulcs és provider-hitelesítő adat kizárólag szerveroldali titokkezelőben lehet.
- A feladatok és fájlok törlési/megőrzési szabályát a felhasználó számára láthatóvá kell tenni.
- A worker ne legyen publikus HTTP-végpont, és csak a szükséges adatbázis-/tárhelyjogokat kapja.

## Kliensviselkedés

A feladat létrehozása után a kliens elmentheti a `jobId`-t, de a helyi tárolás csak kényelmi visszatalálási pont, nem a feladat forrása. Visszatéréskor a kliens a szerverről kérdezi le az állapotot. Az állapotlekérdezés lehet időszakos, látható lapnál sűrűbb, háttérben ritkább; a helyi polling leállása nem állíthatja le a worker munkáját. Push értesítés későbbi optimalizálás.

## Megvalósítási sorrend

1. Backend-szolgáltató és telepítési környezet kiválasztása.
2. Adatbázis-séma, privát tárhely és tartós queue létrehozása.
3. Hitelesített job API és jogosultságellenőrzés.
4. Worker lease/heartbeat/retry mechanizmussal, kezdetben mock feladattal.
5. Kliensoldali indítás, állapot-visszatérés és újracsatlakozás.
6. Kvóta-/tokenfoglalás tranzakciók bekötése.
7. AI provider integráció és valódi generálási pipeline.
8. Terheléses, hálózatmegszakítási, duplikált kéréses és mobil háttértesztek.

## Elfogadási feltételek

- Feladat elindul, majd a böngésző bezárható; a worker tovább dolgozik.
- Másik eszközről vagy új munkamenetből ugyanaz a feladat visszakereshető.
- Hálózati hiba után a kliens ugyanahhoz a `jobId`-hoz csatlakozik vissza.
- Dupla POST nem okoz dupla feladatot vagy dupla terhelést.
- Worker-újraindulás után a feladat folytatható vagy szabályosan hibára zárható.
- Más felhasználó feladata és fájlja nem kérdezhető le.
- A régi Litofán/Dombormű generátorok és exportjaik változatlanul működnek.

## Jelenlegi állapot

A repository jelenleg statikus böngészős alkalmazás; nem tartalmaz kiválasztott backend-szolgáltatót, adatbázist, tartós sort, objektumtárat vagy hitelesítési rendszert. Ez a dokumentum a megvalósítási szerződés, nem állítja, hogy a szerveroldali futtatás már működik.
