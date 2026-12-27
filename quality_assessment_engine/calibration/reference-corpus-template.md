# QAE referencia-korpusz – adatfelvételi sablon

Ez a dokumentum a valós kalibrációhoz szükséges adatokat írja le. **Ne töltsd fel kitalált vagy szintetikus mintákkal.** Minden esethez tényleges M06–M09 forrás, reprodukálható mérés és ember által ellenőrzött címke kell.

## Kötelező szerkezet

A korpusz egy UTF-8 JSON fájl legyen:

```json
{
  "schemaVersion": "qae-reference-dataset-v1",
  "datasetId": "qae-m08-reviewed",
  "datasetVersion": "1.0.0",
  "createdAt": "2026-12-27T10:00:00.000Z",
  "cases": [
    {
      "caseId": "case-0001",
      "source": {
        "adapterId": "m08.parametric-scene",
        "sourceReference": "belső-fájl-azonosító-vagy-relatív-útvonal",
        "sourceSha256": "64 karakteres SHA-256 hex",
        "license": "a felhasználás jogalapja/licence",
        "capturedAt": "2026-12-20T10:00:00.000Z"
      },
      "measurement": {
        "qaeVersion": "a tényleges QAE verzió",
        "runId": "reprodukálható mérésazonosító",
        "measuredAt": "2026-12-21T10:00:00.000Z",
        "actualStatus": "warning",
        "findings": [
          { "id": "finding-id", "severity": "medium", "count": 1 }
        ]
      },
      "review": {
        "decision": "approved",
        "reviewerId": "emberi ellenőrző azonosítója",
        "reviewedAt": "2026-12-22T10:00:00.000Z",
        "expectedStatus": "warning",
        "expectedCriticalFindingIds": [],
        "expectedScore": 90
      }
    }
  ]
}
```

## Elfogadási szabályok

- Profilonként külön korpuszt használj; ne keverd össze az eltérő pontozási domaineket.
- Alapesetben legalább 30 független referenciaeset szükséges. A kritikus finding-recall méréséhez legyenek kritikus pozitív példák is.
- Legyenek tiszta, határesetű, hibás, hiányos és nem támogatott bemenetek is.
- A forrás licencét/jogalapját és a forrásfájl SHA-256 lenyomatát rögzíteni kell.
- A mérés QAE-verziója, futásazonosítója és időpontja kötelező.
- Az `expectedStatus`, `expectedCriticalFindingIds` és `expectedScore` mezőket embernek kell felülvizsgálnia. A `decision` csak valódi ellenőrzés után legyen `approved`.
- A korpusz teljes JSON tartalmának SHA-256 lenyomatát a jóváhagyási tanúsítványhoz kell csatolni.
- A kódbeli validátor formai és teljességi ellenőrzés; nem bizonyítja, hogy a reviewer valóban elvégezte a munkát.

## Eszközoldali validálás

A `quality_assessment_engine/core/referenceDataset.js` exportjai:
- `validateAssessmentReferenceDataset(dataset)`: kötelező mezők, mintaszám, forrásprovenance és review metaadat ellenőrzése.
- `toAssessmentCalibrationCases(dataset)`: a jóváhagyott korpusz átalakítása a kalibrációs motor bemenetévé.
- `hashAssessmentReferenceDataset(dataset)`: stabil kulcssorrendű SHA-256 lenyomat Web Crypto segítségével.

A formailag hibátlan korpusz is csak **kalibrációs jelöltet** adhat. Pontozás csak a minőségi küszöbök teljesítése és külön emberi tanúsítvány-jóváhagyás után aktiválható.
