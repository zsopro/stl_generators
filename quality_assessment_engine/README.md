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


## Alkalmazásintegráció, tartós mentés és riasztás

A Parametric 3D Studio eszköztárában a **Minőségvizsgálat · QAE** gomb a jelenlegi Parametric Scene-t az m08.parametric-scene adapterrel vizsgálja, majd a dashboardon mutatja a státuszt, lefedettséget, metrikákat és findingokat. A vizsgálat nem módosítja a forrásjelenetet. A score kalibráció hiányában továbbra is kikapcsolt.

A böngészős tartós adattár a quality_assessment_engine/core/assessmentPersistence.js fájlban található:
- IndexedDB-ben tárolja a minimalizált monitoring eseményeket és a validált feedback rekordokat;
- a geometriai forrásfájlokat és a teljes mesh-t nem másolja az eseménynaplóba;
- blocked és incomplete állapotnál alkalmazáson belüli riasztást indít;
- IndexedDB hiányában a dashboard memóriabeli monitoringgal továbbra is működik, de a tartós mentés nem állítható késznek.

## OpenAI Interpreter telepítése

A kliens kizárólag same-origin /api/qae/interpret végpontot hív. API-kulcsot nem tartalmazhat a böngészőkód. Az api/qae/interpret.js szerveroldali végpont az OpenAI Responses API Structured Outputs formátumát használja, és csak a QAE assessment minimális, finding-szintű összefoglalóját küldi tovább. A modelltől kapott állításokat a QAE saját finding-ID és bizonytalansági szerződése ellenőrzi.

A szerveroldali telepítéshez szükséges környezeti változók:
- OPENAI_API_KEY: kizárólag a szerver/serverless runtime titkos változójaként;
- OPENAI_QAE_MODEL: az adott API-fiókban elérhető, Structured Outputs-kompatibilis modell azonosítója.

A projekt GitHub Pages statikus hosztolása önmagában nem futtatja az api/ szerveroldali végpontot. Az AI értelmezés ezért csak olyan telepítésben működik, amely ezt a route-ot Node/serverless környezetben kiszolgálja, és a két titkos konfigurációt beállította. A jelenlegi feature branch kódja és tesztjei előkészítik a bekötést; a kulcs és a szerveroldali deploy beállítása nélkül az élő szolgáltatói hívás nem igazolható.

## Valós referencia-kalibráció elfogadási kapuja

A valós kalibrációhoz nem használható generált/szintetikus fixture emberi címkézés helyett. A korpuszhoz tényleges, reprezentatív M06–M09 bemenetek, dokumentált forrás/licenc, rögzített QAE-verzió, reprodukálható mérési eredmény, reviewer által ellenőrzött expected status/finding/score címkék és dataset SHA-256 szükséges. A reviewer jóváhagyását nem automatizáljuk és nem szimuláljuk. Amíg a korpusz és az emberi aláírás nem érkezik meg, a profil pontozása not-calculated marad.


## Valós referencia-korpusz szerződés

A `core/referenceDataset.js` a kalibrációhoz külön, provenance-alapú korpuszszerződést biztosít:
- `validateAssessmentReferenceDataset(dataset)`: forrás, licenc, SHA-256, tényleges mérés, QAE-verzió és emberi review metaadat ellenőrzése;
- `toAssessmentCalibrationCases(dataset)`: kizárólag jóváhagyott esetek átadása a kalibrációs motorba;
- `hashAssessmentReferenceDataset(dataset)`: stabil kulcssorrendű SHA-256 lenyomat Web Crypto segítségével.

Az adatstruktúra részletes sablonja: `calibration/reference-corpus-template.md`. A validátor a teljességet ellenőrzi, nem igazolja a reviewer személyazonosságát vagy a címkék szakmai helyességét. Ezek emberi felelősségűek maradnak.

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


## Alkalmazásintegráció, tartós mentés és riasztás

A Parametric 3D Studio eszköztárában a **Minőségvizsgálat · QAE** gomb a jelenlegi Parametric Scene-t az m08.parametric-scene adapterrel vizsgálja, majd a dashboardon mutatja a státuszt, lefedettséget, metrikákat és findingokat. A vizsgálat nem módosítja a forrásjelenetet. A score kalibráció hiányában továbbra is kikapcsolt.

A böngészős tartós adattár a quality_assessment_engine/core/assessmentPersistence.js fájlban található:
- IndexedDB-ben tárolja a minimalizált monitoring eseményeket és a validált feedback rekordokat;
- a geometriai forrásfájlokat és a teljes mesh-t nem másolja az eseménynaplóba;
- blocked és incomplete állapotnál alkalmazáson belüli riasztást indít;
- IndexedDB hiányában a dashboard memóriabeli monitoringgal továbbra is működik, de a tartós mentés nem állítható késznek.

## OpenAI Interpreter telepítése

A kliens kizárólag same-origin /api/qae/interpret végpontot hív. API-kulcsot nem tartalmazhat a böngészőkód. Az api/qae/interpret.js szerveroldali végpont az OpenAI Responses API Structured Outputs formátumát használja, és csak a QAE assessment minimális, finding-szintű összefoglalóját küldi tovább. A modelltől kapott állításokat a QAE saját finding-ID és bizonytalansági szerződése ellenőrzi.

A szerveroldali telepítéshez szükséges környezeti változók:
- OPENAI_API_KEY: kizárólag a szerver/serverless runtime titkos változójaként;
- OPENAI_QAE_MODEL: az adott API-fiókban elérhető, Structured Outputs-kompatibilis modell azonosítója.

A projekt GitHub Pages statikus hosztolása önmagában nem futtatja az api/ szerveroldali végpontot. Az AI értelmezés ezért csak olyan telepítésben működik, amely ezt a route-ot Node/serverless környezetben kiszolgálja, és a két titkos konfigurációt beállította. A jelenlegi feature branch kódja és tesztjei előkészítik a bekötést; a kulcs és a szerveroldali deploy beállítása nélkül az élő szolgáltatói hívás nem igazolható.

## Valós referencia-kalibráció elfogadási kapuja

A valós kalibrációhoz nem használható generált/szintetikus fixture emberi címkézés helyett. A korpuszhoz tényleges, reprezentatív M06–M09 bemenetek, dokumentált forrás/licenc, rögzített QAE-verzió, reprodukálható mérési eredmény, reviewer által ellenőrzött expected status/finding/score címkék és dataset SHA-256 szükséges. A reviewer jóváhagyását nem automatizáljuk és nem szimuláljuk. Amíg a korpusz és az emberi aláírás nem érkezik meg, a profil pontozása not-calculated marad.


## Valós referencia-korpusz szerződés

A `core/referenceDataset.js` a kalibrációhoz külön, provenance-alapú korpuszszerződést biztosít:
- `validateAssessmentReferenceDataset(dataset)`: forrás, licenc, SHA-256, tényleges mérés, QAE-verzió és emberi review metaadat ellenőrzése;
- `toAssessmentCalibrationCases(dataset)`: kizárólag jóváhagyott esetek átadása a kalibrációs motorba;
- `hashAssessmentReferenceDataset(dataset)`: stabil kulcssorrendű SHA-256 lenyomat Web Crypto segítségével.

Az adatstruktúra részletes sablonja: `calibration/reference-corpus-template.md`. A validátor a teljességet ellenőrzi, nem igazolja a reviewer személyazonosságát vagy a címkék szakmai helyességét. Ezek emberi felelősségűek maradnak.


### Tartós monitoring- és feedback-megőrzés

Az IndexedDB persistence alapértelmezésben legfeljebb 5000 monitoring eseményt és 5000 feedback rekordot tart meg. Új rekord írásakor a legrégebbi rekordok törlődnek ugyanabban az IndexedDB tranzakcióban. A limitek a `createIndexedDbAssessmentPersistence()` opcióival konfigurálhatók (`maxEventRecords`, `maxFeedbackRecords`, 1–100000). Ez böngészőn belüli korlátos megőrzés, nem központi szerveroldali monitoring vagy backup.

### Dashboard pontszám-megjelenítés

A dashboard csak akkor jelenít meg számszerű pontszámot, ha az assessment `scoreStatus: "calculated"`, a score véges és 0–100 közötti, a scoring breakdown jelen van, és a vizsgálati lefedettség teljes. Minden más esetben `score: null` / `not-calculated` jelenik meg. Ez UI-védőkorlát; nem helyettesíti a profilregiszter kalibrációs tanúsítványának ellenőrzését.

## AI kimeneti ellenőrzés és telepítési biztonság

A szerveroldali Interpreter végpont korlátozza az átadott findingok számát és a normalizált adatméretet, levágja a túl hosszú szövegeket, nem továbbítja a nyers evidence objektumokat, és a szolgáltatói választ még a kliens előtt ellenőrzi. Az ismeretlen finding ID-ra hivatkozó vagy hibás confidence/uncertainty mezőjű állítás 502 választ kap. A kliensoldali QAE értelmezési validáció ettől függetlenül megmarad.

Éles telepítés előtt a hoszt környezetében kötelező a végpont hozzáférés-védelme és rate limitje. A szerveroldali API-kulcsot titkos környezeti változóként kell tárolni; statikus GitHub Pages környezet nem futtatja ezt az API route-ot.

## Felhasználói AI-feedback

A Parametric 3D Studio QAE panel az AI értelmezés után elfogadás / módosításkérés / elutasítás visszajelzést biztosít. A megjegyzés és a finding-hivatkozások a böngésző IndexedDB `assessment-feedback` store-jába kerülnek. A mentés eszközön belüli; nincs automatikus külső feedback-küldés.

## Záró tesztelés

A részletes, kézzel végrehajtható ellenőrzőlista:
`quality_assessment_engine/lezaro_teszteloi_lista.md`.

A fejlesztői automatizált kör:
`npm run test:qae`, `npm test`, `npm run validate:exports` és a Playwright M11–M14 acceptance tesztek. A tényleges CI-futás eredménye és a felhasználói tesztelés külön lezárási kapu.


A dashboard csak akkor jelenít meg számszerű pontszámot, ha az assessment `scoreStatus: "calculated"`, a score véges és 0–100 közötti, a scoring breakdown jelen van, és a vizsgálati lefedettség teljes. Minden más esetben `score: null` / `not-calculated` jelenik meg. Ez UI-védőkorlát; nem helyettesíti a profilregiszter kalibrációs tanúsítványának ellenőrzését.

## AI kimeneti ellenőrzés és telepítési biztonság

A szerveroldali Interpreter végpont korlátozza az átadott findingok számát és a normalizált adatméretet, levágja a túl hosszú szövegeket, nem továbbítja a nyers evidence objektumokat, és a szolgáltatói választ még a kliens előtt ellenőrzi. Az ismeretlen finding ID-ra hivatkozó vagy hibás confidence/uncertainty mezőjű állítás 502 választ kap. A kliensoldali QAE értelmezési validáció ettől függetlenül megmarad.

Éles telepítés előtt a hoszt környezetében kötelező a végpont hozzáférés-védelme és rate limitje. A szerveroldali API-kulcsot titkos környezeti változóként kell tárolni; statikus GitHub Pages környezet nem futtatja ezt az API route-ot.

## Felhasználói AI-feedback

A Parametric 3D Studio QAE panel az AI értelmezés után elfogadás / módosításkérés / elutasítás visszajelzést biztosít. A megjegyzés és a finding-hivatkozások a böngésző IndexedDB `assessment-feedback` store-jába kerülnek. A mentés eszközön belüli; nincs automatikus külső feedback-küldés.

## Záró tesztelés

A részletes, kézzel végrehajtható ellenőrzőlista:
`quality_assessment_engine/lezaro_teszteloi_lista.md`.

A fejlesztői automatizált kör:
`npm run test:qae`, `npm test`, `npm run validate:exports` és a Playwright M11–M14 acceptance tesztek. A tényleges CI-futás eredménye és a felhasználói tesztelés külön lezárási kapu.

### Studio monitoring panel

A Parametric 3D Studio QAE párbeszédablakában a monitoring panel a munkamenet státuszösszesítését és az IndexedDB-ben tárolt utolsó öt eseményt mutatja. Ez az M08 Studio felület része; nem központi szerveroldali dashboard, és nem helyettesít operációs monitorozó rendszert.


## 2026-12-31 – platformszintű hiánylista

A QAE alapmotor és a domain adapterek léteznek, de a teljes platformintegráció még nem zárt. A központi M06–M09 dashboard, minden aktív Studio adapter-lefedettsége, valós referencia-korpusz, böngészős IndexedDB tranzakciós teszt, egységes resource budget, drift/confidence mérés és az AI route éles autentikációja még nyitott.

A részletes, prioritásos hiánylista és elfogadási kapuk: [QAE gap analysis – 2026-12-31](../docs/qae-gap-analysis-2026-12-31.md).
