# Intelligens Mesh Repair – Undo/Redo és Repair Session visszaállítás

**Szakasz:** 1.2 – műveleti előzmények és session persistence  
**Dátum:** 2026-12-11  
**Állapot:** implementálva; a 3D workflow `test:export` csoportja 59/59 teszttel sikeres. A teljes `npm test` továbbra is egy külön M06 verzióelvárás miatt piros.

## Megvalósított elemek

- `undoRedoHistory.js`: candidate-local, snapshot-alapú Undo/Redo. Minden művelet before/after mesh snapshotot és műveletazonosítót tárol.
- A history korlátozott: alapértelmezésben legfeljebb 50 művelet és 128 MiB snapshot memória. A korlátok konfigurálhatók. A restore dekódolási kerete alapértelmezésben 512 MiB, és a teljes bundle-re közös byte/node keretet alkalmaz.
- Új szerkesztési művelet Undo után törli a Redo ágat.
- A RepairSession `undo()` és `redo()` metódusai kizárólag a céljelölt geometriáját állítják vissza. A védett forrásmesh nem változik.
- Az Undo és Redo nem töröl vagy ír át journal rekordokat: `operation.undone` és `operation.redone` eseményként új bejegyzések keletkeznek.
- `sessionSerialization.js`: verziózott JSON-kompatibilis bundle, typed-array típusok megőrzésével.
- `RepairSession.exportBundle()`: forrásmesh, fingerprint, candidate mesh-ek, history és lezárt műveleti napló exportja.
- `RepairSession.restore(bundle)`: visszaállítás előtt ellenőrzi a forrás fingerprintet és a napló SHA-256 hash-láncát, validálja a mesh-eket és a history hivatkozásait.

## Biztonsági döntések

- A visszaállított candidate lifecycle állapota minden esetben `proposed`; a korábbi `verified` vagy `applied` jelzőt nem tekinti bizonyítéknak.
- A kiválasztás visszaállításkor törlődik. A korábban lezárt session lezárt marad.
- Az eredeti forrásmodell továbbra is csak védett snapshot; az Undo/Redo nem módosíthatja.
- A journal append-only. A restore után a `session.restored` új eseményként kerül a naplóba.
- A hash-lánc manipulációészlelést biztosít, nem digitális aláírást vagy külső, megbízható időbélyegzést.

## API

```js
const session = await RepairSession.create({ sourceMesh });
const candidate = session.createCandidate({ strategyId: "repair.strategy" });

const edited = candidate.getMesh();
// ... determinisztikus mesh módosítás ...
candidate.replaceMesh(edited);

await session.undo();
await session.redo();

const bundle = await session.exportBundle();
// JSON.stringify(bundle) / tárolás a hívó alkalmazás feladata

const restored = await RepairSession.restore(bundle);
```

## Tesztek

- `tests/intelligent-mesh-repair-undo-restore.test.js`
- Undo/Redo round-trip, redo ág törlése, jelöltek elkülönítése, forrásmodell változatlansága.
- Typed array round-trip, fingerprint és journal ellenőrzés, manipulált bundle elutasítása.
- Lifecycle állapot biztonságos visszaállítása és lezárt session read-only viselkedése.

## CI-visszaellenőrzés\n\n- GitHub Actions run: [48709725802](https://github.com/zsopro/stl_generators/actions/runs/48709725802).\n- A `test:export` csoport 59/59 tesztje sikeres, benne mind a 6 Undo/Redo és session restore teszt. (Ez a korábbi CI-futás eredménye; az azóta hozzáadott dekódolási limit és többlépéses Redo sorrend tesztek új CI-futtatást igényelnek.)\n- A teljes `npm test` a külön `test:image-analysis` lépésben bukik: a teszt `m06.2`-t vár, az implementáció `m06.4`-et ad vissza. Ez nem Mesh Repair hiba.\n- A független export artifact validálás és a workflow végső szintaxislépése a korai M06 hiba miatt kimaradt.\n- A Laser vector editor workflow sikeres.\n\n## Még nincs megvalósítva

- Automatikus fájlba/IndexedDB-be mentés, autosave és session listázó UI.
- Cross-device restore és külső, megbízható seal anchoring.
- UI Undo/Redo gombok és billentyűparancsok.
- Teljes diff-alapú history; az első verzió snapshot-alapú, ezért a memória-limit fontos.
- Böngészős viewer-integráció és többjelöltes preview.

## Következő szakasz

A következő fejlesztési szakasz a determinisztikus **mintafelismerő motor**: hibaleírók, normalizált minták, szabályregiszter, egyezés- és bizonytalanságmérés, majd több javítási stratégia jelöltként történő előállítása. A tudásbázisba csak függetlenül validált sikeres javítás kerülhet.
