# Intelligens Mesh Repair – Undo/Redo és Repair Session visszaállítás

**Szakasz:** 1.2 – műveleti előzmények és session persistence  
**Dátum:** 2026-12-11  
**Állapot:** implementálva; a 3D workflow `test:export` csoportja 60/60 teszttel sikeres. A teljes `npm test` egy külön Parametric 3D Studio teszthiba miatt piros.

## Megvalósított elemek

- `undoRedoHistory.js`: candidate-local, snapshot-alapú Undo/Redo. Minden művelet before/after mesh snapshotot és műveletazonosítót tárol.
- A history korlátozott: alapértelmezésben legfeljebb 50 művelet és 128 MiB snapshot memória. A korlátok konfigurálhatók. A restore dekódolási kerete alapértelmezésben 512 MiB, és a teljes bundle-re közös byte/node keretet alkalmaz. A session-state és history digest a lezárt journal checkpointba is bekerül, így a candidate mesh, session státusz és Undo/Redo snapshot véletlen módosítása visszaállításkor észlelhető.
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

## CI-visszaellenőrzés

- GitHub Actions run: [48710379842](https://github.com/zsopro/stl_generators/actions/runs/48710379842).
- A `test:export` csoport 60/60 tesztje sikeres, benne mind a 6 Undo/Redo/session restore és mind a 7 mintafelismerési teszt.
- A `test:image-analysis` 15/15 tesztje sikeres.
- A teljes `npm test` egy külön Parametric 3D Studio tesztben bukik: `tests/parametric-studio-controller.test.js:18`, a `converts transformed visible scene objects into Generic Asset meshes` teszt `24` értéket vár, de `undefined` értéket kap. Ez nem Mesh Repair hiba.
- A független export artifact validálás és a workflow végső szintaxislépése a korai parametric teszthiba miatt kimaradt.
- A Laser vector editor workflow sikeres: [48710380000](https://github.com/zsopro/stl_generators/actions/runs/48710380000).

## Még nincs megvalósítva

- Automatikus fájlba/IndexedDB-be mentés, autosave és session listázó UI.
- Cross-device restore és külső, megbízható seal anchoring.
- UI Undo/Redo gombok és billentyűparancsok.
- Teljes diff-alapú history; az első verzió snapshot-alapú, ezért a memória-limit fontos.
- Böngészős viewer-integráció és többjelöltes preview.

## Következő szakasz

A következő fejlesztési szakasz a determinisztikus **mintafelismerő motor**: hibaleírók, normalizált minták, szabályregiszter, egyezés- és bizonytalanságmérés, majd több javítási stratégia jelöltként történő előállítása. A tudásbázisba csak függetlenül validált sikeres javítás kerülhet.
