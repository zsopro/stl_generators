# AI 3D Stúdió – műszaki alap és fejlesztési terv

## Cél és termékhatár

Az AI 3D Stúdió külön eszköz a meglévő Litofán és Dombormű generátoroktól. A meglévő heightmap-alapú Studio Core modellkontraktust nem bővítjük AI-mesh mezőkkel: az AI eredmény generikus 3D asset, külön adatkontrakttal és adapterrel.

## Bemeneti módok

1. Egy kép, szöveg nélkül: ingyenes havi keretből használható kép→3D.
2. Egy kép + utasítás: tokenes, kép- és szövegvezérelt generálás.
3. Több referencia-kép + utasítás: későbbi bővítés, tokenes.
4. Csak szöveg: későbbi bővítés, tokenes.

A képmódosítás opcionális köztes lépés. A felhasználó kérhet 2D koncepció-előnézetet és jóváhagyást, de a pipeline közvetlenül is indíthat image-conditioned 3D generálást, ha a kiválasztott modell ezt támogatja.

## Javasolt feldolgozási folyamat

1. Bemenet és prompt értelmezése, személyazonosság-/tárgyjellemzők és módosítások strukturálása.
2. Opcionális 2D koncepciómódosítás és felhasználói jóváhagyás.
3. 3D geometria és textúra előállítása; a nem látható részek generált becslésként kezelendők.
4. GLB előnézet a Three.js modellasztalon.
5. Nyomtatási előkészítés: hálóellenőrzés, manifold/watertight vizsgálat, normálok, skála és mértékegység, vékony részek és alátámasztási kockázatok; STL és színes/textúrás esetben 3MF export.

## Közös 3D asset szerződés – tervezett

- `schemaVersion`, `assetId`, `source`, `units` (alapértelmezett mm)
- egy vagy több mesh: positions, indices, opcionális normals és uvs
- materials és textúra-hivatkozások
- bounds, generálási metaadatok, modell-/provider-azonosító
- becsült vagy generált régiók metaadatai
- nyomtatási validáció eredménye és figyelmeztetései

Ez nem azonos a `studioCore.js` jelenlegi `frontZ/backZ/lumGrid/mask/thicknessGrid` rács-kontraktusával. A régi Litofán/Dombor validáció változatlan marad.

## Csomag- és tokenpolitika – induló termékdöntés

- Free: havi 3 sikeres, egyképes, prompt nélküli kép→3D generálás.
- Tokenes: kép+prompt, további generálások, később több kép és szöveg→3D.
- A tokenárat csak a kiválasztott modellek valós inference-költségének mérése után szabad beállítani.
- A sikertelen feladat ne fogyasszon végleges kvótát; a foglalás és jóváírás szerveroldali tranzakció legyen.
- A kvóta és tokenegyenleg nem tárolható megbízhatóan kliensoldalon. Backend jogosultságellenőrzés, idempotens job-azonosító és auditnapló szükséges.
- A havi időszakot UTC-alapú szerveroldali számlázási periódus határozza meg, a felületen lokalizálva.

## Biztonság, adatvédelem, költség

- Képfájlok MIME- és méretellenőrzése a kliensen és a szerveren is.
- Privát feldolgozás, feltöltések megőrzési ideje és törlési lehetőség meghatározandó.
- Személyfotók kezelésekor a felhasználó nyilatkozzon arról, hogy jogosult a kép feldolgozására.
- Provider kiválasztás előtt licenc, kereskedelmi felhasználás, EU-s korlátozás, GPU-memória, futási idő, költség, prompt/image conditioning és kimeneti minőség ellenőrzendő.

## Megvalósítási sorrend

1. [ELINDÍTVA] Külön AI 3D kéréskontraktus és csomagpolitika, a régi generátorok érintése nélkül.
2. [KÖVETKEZŐ] Tartós szerveroldali háttérfeladat-architektúra: backend-választás, job API, adatbázis, privát fájltár, tartós queue és worker. Részletek: `docs/background-job-architecture.md`.
3. Hitelesített job API, feladatállapot-visszakeresés és kliensoldali újracsatlakozás.
4. Kvóta-/tokenfoglalás és jóváírás szerveroldali tranzakciókkal.
5. Felületi bemeneti folyamat, előnézet-jóváhagyás és generikus 3D asset adapter a ThreeViewport számára.
6. Modellprovider kiválasztása és integrációja licenc-/költségellenőrzés után.
7. Nyomtatási ellenőrzés, STL/3MF export és regressziós tesztek.

## Látványterv állapota

- [MEGVALÓSÍTOTT, KÓDBAN ELLENŐRZÖTT] Az AI 3D Stúdió külön navigációs nézetként megjelenik. A felületen referencia-kép kiválasztása és helyi előnézete, promptmező, példautasítások, kimeneti összefoglaló és inaktív generálás gomb található.
- A látványterv nem tölt fel képet, nem indít generálást, nem fogyaszt tokent és nem hoz létre háttérfeladatot. A kép előnézete csak a böngésző memóriájában, helyi object URL-lel jelenik meg.

## Jelenlegi korlát

A repository jelenlegi kliensoldali alkalmazásában nincs AI inference backend, hitelesített felhasználói kvóta vagy tokenfőkönyv. A kliensmodul ezért csak a kérés validálását és leírását végzi; nem szimulál generálást, nem mutat hamis modellt, és nem von le tokent.
