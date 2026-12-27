# PHR Learning Engine – megvalósítási napló

- Verzió: 0.1.1
- Döntési alap: PHR-DEC-0001 v1.0.0
- Ág: feature/multicolor-3mf
- Állapot: első technikai alapréteg implementálva; teljes rendszer még nem kész.

## Elkészült ebben a körben
- Verziózott tanulási eset- és sérüléscímke-szerződések.
- Algoritmus- és paraméterverziót hordozó restaurálási jelölt.
- Emberi döntési állapotok: jóváhagyás, részleges jóváhagyás, elutasítás, további javítás, nem értékelhető.
- A jóváhagyott diagnózis és jóváhagyott restaurálási jelölt elkülönített kezelése.
- Helyi IndexedDB tároló: képfájlok Blobként, metaadatok és események strukturált rekordként.
- Külön admin Diagnostic Validation oldal; normál PHR navigációba nem kerül.
- Admin oldal fail-closed: csak a megbízható szerver/auth bootstrap által biztosított `PHR_ADMIN_AUTH.authorize()` sikeres jogosultságellenőrzése után nyílik meg. Statikus tárhelyen, szerveroldali auth bekötése nélkül zárva marad.
- 41 kép tanulóadatként történő importálásának admin UI alapja.
- Domain tesztek az esetekre, címkékre, emberi döntésekre és pozitív tanulási ajánlásokra.

## Fontos biztonsági és minőségi korlátok
- A rejtett URL nem hitelesítés. A tényleges adminjogot a szervernek vagy a már meglévő megbízható auth rétegnek kell igazolnia.
- A jelenlegi oldal helyi, böngészőprofilhoz kötött IndexedDB tárat használ; több eszköz közötti szinkron, szerveroldali mentés, titkosított backup és szerepkör-adminisztráció még nincs.
- A kliensoldali helyi adminoldal nem tekinthető többfelhasználós vagy megosztott tárhelyen biztonságos adminrendszernek.
- A 41 képet mind lehet tanulásra használni; ebből nem készül vak tesztkészlet.
- Az admin esettípus-felvétel és A/B/C klasszikus jelöltgenerálás első kapcsolata elkészült. A gépi diagnosztikai rekordok, maszkok és kézi referenciacímkék teljes, képernyőn szerkeszthető összekötése még hiányzik.
- A restaurálási pipeline A/B/C eredményeinek automatikus importja és vizuális jelöltképes jóváhagyása következő integrációs lépés.
- A tanulási ajánlás csak korábban emberileg jóváhagyott diagnózis + kiválasztott jelölt esetén ad találatot; automatikusan nem alkalmazza a módszert.

## Következő munkacsomag
1. Auth adapter bekötése a projekt tényleges session/admin rendszeréhez.
2. Diagnosztikai pipeline eredményeinek case rekordhoz kapcsolása, gépi és emberi címkék elkülönítésével.
3. A/B/C pipeline kimenetek Blobként történő mentése, jelöltkártyás összehasonlító nézet.
4. Jelöltkép-előnézet és eredeti/eredmény összehasonlító vezérlők.
5. Sérülésmaszk szerkesztés és referencia annotáció.
6. Tanulási adat export/import, törlés és mentés.
7. Független új fotókon vak validáció és valós képes emberi értékelés.

## Tesztparancs
`node --test tests/photo-restoration-learning.test.js`


## 2026-12-27 folytatás – CI és vizuális összehasonlítás

- A korábbi CI #175 a `diagnostic-validation.js` fájlban egy szó szerinti `\\n` karakterpár miatt megbukott; a hiba javítva.
- A CI #176 sikeres: helyreállítási modulok szintaxisellenőrzése, Learning Engine/admin szintaxisellenőrzése, restaurálási regressziós, golden-fixture és benchmark tesztek.
- Az admin jelöltkártyákhoz eredeti–restaurált összehasonlító csúszka került. Ez alapvető wipe nézet; a teljes A/B/C összehasonlítás, közös nagyítás/pásztázás és régiószintű vizsgálat még nyitott.
- A felhasználó döntése szerint a jelenleg használt admin felhasználónév/jelszó marad az ideiglenes belépési mód. A titkos adatot nem tároljuk a nyilvános repositoryban; a hitelesítésnek szerveroldali vagy megbízható auth szolgáltatásban kell történnie. A repositoryban jelenleg nincs igazolt, működő auth backend vagy credential provider, ezért a tényleges belépés még nincs bekötve.
- A #176 sikeres tesztjei nem igazolják a szerveroldali adminhitelesítést vagy az éles admin hozzáférést.


## 2026-12-27 – szerveroldali admin belépés

- Elkészült az `/api/phr-admin/auth` serverless végpont: POST login, GET session ellenőrzés, DELETE logout.
- Az admin belépés a már rögzített felhasználónév/jelszó megtartására készült; az értékek kizárólag deployment szerverkörnyezeti titkokból olvashatók (`PHR_ADMIN_USERNAME`, `PHR_ADMIN_PASSWORD`, `PHR_ADMIN_SESSION_SECRET`). Semmilyen hitelesítő adat nincs a repositoryban vagy a kliensoldali kódban.
- A session HttpOnly, Secure, SameSite=Strict cookie, nyolcórás lejárattal; beállítás hiányában a végpont fail-closed módon 503-at ad.
- Az admin UI belépési űrlapja a szerver végpontot hívja, nincs localStorage/query-string alapú auth.
- Új teszt: `tests/phr-admin-auth.test.js`; bekerült a PHR tesztparancsba és a CI szintaxisellenőrzésébe.
- Telepítési útmutató: `docs/photo-restoration-studio/PHR-ADMIN-AUTH-DEPLOYMENT.md`.
- **Telepítési feltétel:** a deployment platformon még be kell állítani a három titkos környezeti változót. A repository commit önmagában nem aktiválja a belépést. A platform `api/` serverless támogatását és HTTPS-t is ellenőrizni kell.


### Hitelesítési CI igazolás

- CI #180 és #181 sikeres; a PHR regressziós és benchmark lépések mellett a `tests/phr-admin-auth.test.js` is lefutott.
- Az admin auth tesztek igazolták: szerverkonfiguráció hiányában fail-closed 503, helyes hitelesítő adatok esetén HttpOnly/Secure/SameSite=Strict session cookie és érvényes GET session, hibás jelszó esetén 401 és cookie kiadás nélkül, logoutkor cookie törlése.
- CI futások: https://github.com/zsopro/stl_generators/actions/runs/52132566537 és https://github.com/zsopro/stl_generators/actions/runs/52132571674.
- A CI nem tudja igazolni a tényleges deployment környezeti titkok beállítását vagy a production login működését; ez deployment oldali ellenőrzés.


## 2026-12-27 – Learning Engine biztonsági mentés alapréteg

- Új modul: `photo-restoration-studio/learning/learningBackup.js`.
- Exportformátum: verziózott JSON manifest; az esetek, jelöltek és események strukturált rekordok, a képfájlok kizárólag az exportált mentésben Base64-kódoltak. Az IndexedDB továbbra is Blobot tárol.
- SHA-256 integritásellenőrzés minden képforráson; importellenőrzés a séma- és formátumverzióra, elemszámokra, duplikált azonosítókra, árva jelöltekre/eseményekre és hiányzó képfájlokra.
- A modul jelenleg backup-kódoló, validáló és böngészős letöltő alapréteg. Az admin UI és az IndexedDB tranzakciós restore/import még nincs bekötve; ezért az adatbázis-visszaállítás nem tekinthető késznek.
- Új teszt: `tests/photo-restoration-learning-backup.test.js`; a PHR fő tesztparancs része. A CI workflow a modul szintaxisát is ellenőrzi.
- CI: a friss commiton futás elindult; a végső eredményt még ellenőrizni kell.


## 2026-12-27 – helyi backup kezelőfelület és tranzakciós visszaállítás

- Az admin munkafelületre bekerült a Learning Engine mentés exportálása és JSON mentés visszaállítása.
- Export előtt a helyi IndexedDB négy tára (esetek, jelöltek, képek, események) pillanatképként olvasódik ki; a képek továbbra is Blobként vannak tárolva.
- Importkor a teljes mentés séma-, elemszám-, kapcsolati és SHA-256 integritásellenőrzése a meglévő adatbázis módosítása előtt lefut.
- A felülíró visszaállítás egyetlen IndexedDB readwrite tranzakcióban törli és tölti újra a négy tárat. A tranzakció hibája esetén az adatbázis-módosítás abortálódik.
- A visszaállítás előtt a kezelőfelület megmutatja az elemszámokat és megerősítést kér; megszakításkor az adatbázis változatlan marad.
- A backup UI az admin munkaterület része, nem került a normál Photo Restoration Studio navigációjába.
- Korlát: a visszaállítási és export UI kódja bekerült, de az IndexedDB tranzakciók böngészős integrációs tesztje és a tényleges Pages felületi ellenőrzés még hátravan. A meglévő backup codec tesztek önmagukban nem igazolják a repository restore tranzakcióját.
- A GitHub Pages továbbra is statikus preview. API nélküli, nyilvános Pages oldalon nem kapcsoljuk be a valódi tanulási adatokhoz vezető admin munkaterületet hitelesítés nélkül; a jelszó kliensoldali kódba helyezése nem biztonságos.
