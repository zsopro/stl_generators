# Quality Assessment Engine (QAE)

## Cél és biztonsági elvek

A QAE verziózott mérési eredményeket, findingokat, lefedettséget és gyártási korlátozásokat foglal egységes szerződésbe. A QAE nem mesh-javító motor, nem szeletelő és nem gyártási engedélyező.

Alapelvek:

- A meglévő M06 Image Analysis, M07 Vector Engine, M08 Parametric 3D és M09 Manufacturing Pipeline motorokat használja.
- A hiányos vizsgálat nem adhat `pass` státuszt.
- A nem mért finding `severity: "unknown"` és `count: null` marad.
- Kalibrálatlan profilnál `score: null` és `scoreStatus: "not-calculated"`.
- Pontozás csak referencia-adathalmazzal validált és emberileg jóváhagyott tanúsítvánnyal kapcsolható be.
- A Mesh Repair független IMR verifierét a QAE nem helyettesíti.

## Alap API – beépített adapterek

```js
import { createQualityAssessmentApi } from "./api/qualityAssessmentApi.js";
import { createAssessmentProfileRegistry } from "./core/assessmentProfileRegistry.js";
import { createDefaultAssessmentAdapterRegistry } from "./core/builtInAssessmentAdapters.js";
import { createAssessmentMonitor } from "./core/assessmentMonitor.js";

const profiles = createAssessmentProfileRegistry();
profiles.register({
  id: "image.measurement", version: 1, domain: "image.raster",
  label: "Image measurement", parameters: {},
  calibration: { status: "uncalibrated" }, scoreEnabled: false
});

const adapters = createDefaultAssessmentAdapterRegistry();
const monitor = createAssessmentMonitor({ maxEvents: 500 });
const qae = createQualityAssessmentApi({
  profileRegistry: profiles, adapterRegistry: adapters, monitor
});

const result = await qae.assess({
  domain: "image.raster", profileId: "image.measurement",
  adapters: [{
    id: "m06.image-quality",
    input: {
      image: preparedRgbaImage,
      options: { thresholds: { minWidthPx: 800, minHeightPx: 600 } }
    }
  }]
});
```

Beépített adapterek:

| Adapter ID | Domain | Bemenet |
|---|---|---|
| `m06.image-quality` | `image.raster` | `image`, optional `options.thresholds` |
| `m07.vector-geometry` | `geometry.vector` | `document`, optional `options.objectIds` |
| `m08.parametric-scene` | `geometry.parametric-scene` | `scene` |
| `mesh.geometry` | `geometry.mesh` | `mesh`, optional `options` |
| `m09.manufacturing-readiness` | `manufacturing.readiness` | M09 job, machine/material profile and payload |
| `portrait-relief.geometry` | `geometry.portrait-relief` | `reliefMesh`, optional frame meshes |

A `checks` és `adapters` kérésmód egyszerre nem használható. Adapteres futtatásnál a kiválasztott adapternek regisztrálva kell lennie, és a visszaadott domainnek egyeznie kell az adapter szerződésével.

## Pontozás és kalibráció

A referenciaesetek minden sorában szükséges:

- `expectedStatus`: emberileg címkézett várt státusz;
- `actualStatus`: a tényleges QAE futás státusza;
- `expectedCriticalFindingIds`: a referencia szerinti kritikus finding ID-k;
- `findings`: a tényleges QAE findingok;
- `expectedScore`: emberileg címkézett referencia-pontszám 0–100 között.

A kalibráció az accuracy, kritikus precision/recall és a severity-penalty pontformula MAE hibáját ellenőrzi. A szintetikus tesztfixture nem helyettesít valós, reprezentatív referencia-adathalmazt.

```js
import { evaluateAssessmentCalibration } from "./core/assessmentCalibration.js";
import { approveAssessmentCalibration } from "./core/assessmentScoring.js";

const report = evaluateAssessmentCalibration({
  profileId: "mesh.production", profileVersion: 1,
  datasetId: "reviewed-mesh-reference", datasetVersion: "2026-12",
  scoring: {
    baseScore: 100,
    severityPenalties: { critical: 100, high: 25, medium: 10, low: 2, info: 0 }
  },
  cases: reviewedReferenceCases
});

if (report.status !== "candidate-pass") {
  throw new Error("A pontozási profil nem felelt meg a kalibrációs kapunak.");
}

// Csak felhatalmazott reviewer hagyhatja jóvá.
const certificate = approveAssessmentCalibration(report, {
  reviewerId: authorizedReviewerId,
  approvedAt: new Date().toISOString(),
  datasetSha256: reviewedDatasetSha256
});
```

A tanúsítványt a profil `calibration: { status: "validated", certificate }` és `scoreEnabled: true` mezőihez kell kötni. A profilregiszter ellenőrzi a profilverziót, dataset hash-t, mintaszámot, minőségi küszöböket és score-MAE értéket. Valós adatkészlet és jóváhagyás nélkül pontozás nem aktiválható.

## Interpreter és visszajelzés

- Az Interpreter csak explicit provider-injektálással működik; a QAE core nem végez rejtett hálózati vagy modellhívást.
- Minden állításnak létező finding ID-ra kell hivatkoznia; a következtetések bizonytalanságot jelölnek.
- A feedback rekord `accepted`, `rejected` vagy `modified` döntést tartalmaz.
- Tartós mentéshez explicit persistence adapter szükséges. Nincs automatikus külső adatküldés.

## Dashboard és monitoring

- `buildAssessmentDashboardModel()` adatmodellt állít elő.
- `renderAssessmentDashboard()` biztonságos DOM-renderelést használ `textContent`-tel.
- `createAssessmentMonitor()` korlátos, memóriabeli eseménygyűjtést biztosít.
- A monitoring nem módosít értékelési státuszt; monitorhiba nem szakíthatja meg a QAE futást.

## Tesztelés

A célzott és teljes tesztlánc:

```bash
npm run test:qae
npm test
npm run validate:exports
```

A felhasználói elfogadási forgatókönyvek a `felhasznaloi_teszt.md` fájlban találhatók. A CI zöld eredménye szükséges az elfogadáshoz.
