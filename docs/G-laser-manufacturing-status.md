# G – Lézeres gyártási folyamat és ellenőrzés

**Aktív ág:** `feature/multicolor-3mf`  
**Állapot:** első, tesztelhető gyártás-előkészítő pipeline és kezelői biztonsági kapu integrálva; teljes fizikai gyártási elfogadás még nyitott.

## Implementált útvonal
- `Vector Document v9` → `generateToolpaths()` → `validateToolpathResult()` / `measureToolpathResult()` → Manufacturing Job v1 → preflight → SVG vagy gépfüggetlen toolpath JSON.
- Gép- és anyagprofil explicit módon menthető, aktiválható, több profil között váltható és törölhető.
- A preflight ellenőrzi a munkaterületet, műveleti módot, sebességet, teljesítményt, menetszámot, toolpath geometriát és forrás hash-t.
- A négy kezelői biztonsági visszaigazolás kötelező; hiányuk exportblokkolást okoz.
- A preflight frissességét export előtt újraellenőrzi a forrás hash, a gép-/anyagprofil és a biztonsági állapot alapján.
- A M14 böngészős teszt ellenőrzi a blokkolt és engedélyezett útvonalat.

## Biztonsági határ
A visszaigazolások nem szenzoradatok. Nincs közvetlen gépvezérlés, hardveres interlock, füstérzékelő-integráció vagy automatikus tűzfelügyelet. Ismeretlen vagy nem validált anyaghoz nem szabad lézerparamétert kitalálni.

## Nyitott feladatok
1. Gyártónkénti postprocessor adapterek és dokumentált paraméterprofilok.
2. Független SVG/toolpath fájl-visszaolvasó és geometriai ellenőrzés.
3. Valós gépen végzett, anyagonkénti vágási/gravírozási próba és paraméterkalibráció.
4. Mobil/desktop valós eszközös kezelhetőség és vészleállítási eljárás felhasználói tesztje.
5. A G szakasz csak dokumentált postprocessor-, valós gép- és anyagpróba után zárható le.


## Exportált toolpath visszaolvasásos ellenőrzése
- A Manufacturing preflight a raszter objektumhivatkozását, pixelméretét, anyag- és gépprofil szerinti teljesítményét, sebességét, menetszámát és fizikai munkaterületét is ellenőrzi; a GRBL postprocessor ezután a dinamikus mód deklarációját és a dekódolt 8 bites pixelpuffert ismét validálja.
- `js/manufacturing/toolpathArtifactValidator.js` a ténylegesen exportált JSON-t (szöveg, Blob vagy már parse-olt objektum) visszaolvassa és validálja.
- Ellenőrzi a séma-verziót, jobazonosítót, SHA-256 forráshash-t, lézer gép-/anyagprofilt, műveleti hivatkozásokat, toolpath objektumazonosítókat és menetszámokat.
- A gépprofilhoz méri a sebesség-, teljesítmény-, menetszám- és munkaterület-korlátokat.
- A beolvasás alapértelmezett méretkorlátja 25 MiB; hibás JSON vagy túlméretes artifact nem fogadható el.
- A `exportManufacturingArtifact()` a `toolpath.json` fájlt a tényleges Blob létrehozása után visszaolvassa, és csak sikeres read-back validáció után adja vissza az exportot. A forrásobjektumok effektív, normalizált műveleti beállításait írja az artifactba.
- A visszaolvasás a gép és az anyag közül a szigorúbb teljesítménykorlátot alkalmazza, és külön ellenőrzi a raszteres útvonal tényleges sebességét/teljesítményét.
- Regressziós teszt: `tests/toolpath-artifact-validator.test.js`, a `test:manufacturing` futtatási lánc része.
- Ez szoftveres artifact-validáció; nem kapcsolódik géphez, nem ellenőrzi a fizikai burkolatot, elszívást vagy tűzvédelmi állapotot.

## GRBL lézer postprocessor – első integráció
- `js/manufacturing/postprocessors/grblLaserPostprocessor.js`: validált Manufacturing Job + Vector Document + Toolpath eredményből GRBL-kompatibilis XY G-code-ot állít elő.
- Biztonságos modal kezdőállapot: `G21 G90 G17 G94 M5`; minden útvonal gyorsmenete előtt `M5`, vágás/gravírozás után lézer kikapcsolás; program végén `M5`, parkolás és `M30`.
- A teljesítmény skálázásához kötelező explicit `sMax` érték; ez megadható a verziózott gépprofil `postprocessor: {id: "grbl-laser-v1", sMax: ...}` mezőjében vagy egyszeri exportopcióként. A postprocessor nem feltételezi a vezérlő `$30` beállítását.
- Ellenőrzi a forrásobjektum- és művelethivatkozásokat, a sebesség/teljesítmény/menetszám gépprofil-korlátait, az XY koordináták és a munkaterület határait.
- A GRBL adapter a `grblRasterDecoder.js` segítségével kizárólag beágyazott PNG/JPEG/WebP adatot dekódol, legfeljebb 200 000 pixelre korlátozva; grayscale és RGBA pixelekből vízszintes vagy függőleges, váltott irányú rasztersorokat generál `M4` dinamikus lézermóddal és pixel-szintű `S` teljesítménnyel. A gépprofilban ehhez explicit `postprocessor: {id: "grbl-laser-v1", sMax: ..., dynamicLaserMode: true}` kell; a firmware dinamikus lézermódját a gépen külön ellenőrizni kell. Átlátszó pixel nem éget (0 teljesítmény). Külső URL-t a dekóder nem tölt le.
- A Marlin adapter jelenleg vektoros útvonalakat támogat; a raszter payloadot továbbra is visszautasítja, amíg az adott firmware-hez validált raszterprofil nem készül.
- A `manufacturingExport.js` a szokásos gyártási preflight után `grbl.gcode` formátumban hívja. A négy operátori biztonsági visszaigazolás továbbra is kötelező.
- Regresszió: `tests/grbl-laser-postprocessor.test.js`, a `test:manufacturing` script része.
- Korlát: ez nem gépvezérlés és nem bizonyít GRBL firmware-/hardver-kompatibilitást. A tengelyirány, origin, homing, fókusz, air-assist, S-range és M-kódok tényleges gépen, felügyelet mellett validálandók. A postprocessor nem állítja, hogy a fizikai biztonsági reteszek működnek.

- `js/manufacturing/postprocessors/grblGcodeValidator.js` `validateLaserGcodeArtifact()` az export után önállóan visszaolvassa a GRBL/Marlin G-code-ot: modal kezdőállapot, engedélyezett parancskészlet, lézer ON/OFF sorrend, GRBL `M4` dinamikus mód, inline raszter-S értékek, rapid mozgás, XY munkaterület, feed-rate, S-tartomány, gépi teljesítménylimit és biztonságos leállítás. A read-back jelentés a gépprofilból azonosítja a használt postprocesszort.
- A `manufacturingExport.js` csak sikeres read-back után adja vissza a G-code artifactot; a `readbackValidation` bekerül az export metaadatába.
- A `test:manufacturing` lefuttatja a postprocessor és a read-back validátor külön tesztjeit, továbbá az integrált export preflight/read-back tesztet.


## Marlin lézer postprocessor – első integrált adapter
- Új adapter: `js/manufacturing/postprocessors/marlinLaserPostprocessor.js`.
- Külön `marlin-laser-v1` gépprofil-azonosító és explicit S-tartomány szükséges; a normalizált gépprofil és a manufacturing export ismeri az adaptert.
- A `marlin.gcode` export a közös, független G-code visszaolvasó validátoron megy át. A program végén M5 és XY visszaállás szerepel; M30 nem, mert az Marlinban SD-fájlt töröl.
- A teszt: `tests/marlin-laser-postprocessor.test.js`; a `test:manufacturing` része.
- Korlát: Marlin firmware-változatok eltérhetnek. M3/M5, S-range, tengelyirány, origin, homing, air-assist és hardveres biztonsági reteszek konkrét gépen ellenőrzendők. A generált fájl nem bizonyít firmware-kompatibilitást, és nem vezérel gépet.

## Gépprofil-ellenőrzés és szárazpróba – 2026-12-30
- Közös G-code alapok: `js/manufacturing/postprocessors/gcodeShared.js` (formázás, szóelemzés, kontúrzárás, programvég); a két adapter, a visszaolvasó és a szárazpróba is ezt használja.
- Javítva: a zárt kontúrok záró szakasza kimaradt a GRBL- és Marlin-kimenetből. Vektoros exportnál a visszaolvasás már a megmunkálási hosszt is összeveti a toolpath hosszával.
- `js/manufacturing/laserProfileReadiness.js` a gépprofilt a GRBL `$$` listájával veti össze ($20, $22, $30, $32, $110, $111, $130, $131). Lista nélkül, illetve Marlinnál a profil nem számít ellenőrzöttnek.
- `js/manufacturing/postprocessors/laserDryRun.js` lézer nélküli programot készít (`dryrun-frame.gcode`, `dryrun-path.gcode`): M3, M4 és S nélkül, a visszaolvasó `requireLaserOff` módjával ellenőrizve.
- A gyártási panelen megadható a vezérlő, az S-maximum és a dinamikus mód, és elérhető a G-code- és szárazpróba-export.
- Nyitott: az Y tengely iránya. A G-code a dokumentum lefelé növő Y koordinátáit írja ki, ezért bal alsó nullpontú gépen a minta tükröződik.
- Regresszió: `tests/laser-dry-run.test.js`, `tests/laser-profile-readiness.test.js`.
- Fizikai szárazpróba és kis energiájú próba még nem történt; ezek a `docs/laser-physical-acceptance-checklist.md` szerint végzendők.
