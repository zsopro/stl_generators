# QAE – hiányzó képességek és lezárási kapuk

Dátum: 2026-12-31  
Ág: `feature/multicolor-3mf`

## Jelenlegi alap

A QAE rendelkezik M06 image, M07 vector, M08 parametric scene, M09 manufacturing, mesh, portrait-relief adapterekkel; assessment szerződéssel, findingokkal, scoring/calibration API-val, reference dataset validátorral, feedbackkel, dashboard modellel, monitoringgal és IndexedDB persistence-szel. A score csak validált és emberileg jóváhagyott kalibráció után kapcsolható be. A QAE nem javító motor, nem szeletelő és nem gyártási engedélyező.

## Mi hiányzik még a teljes, üzemszerű QAE-hez?

| Terület | Jelenlegi állapot | Szükséges befejezés |
|---|---|---|
| Központi, többmodulos dashboard | M08 Studio panel és mesh diagnosztikai panelek vannak; egységes M06–M09 központi felület nincs | közös dashboard, domain-szűrő, futás-összehasonlítás, deep-link az érintett Studio-hoz |
| Adapter-lefedettség | alap adapterek léteznek | minden fő generátor, import/export, textúra, LOD/impostor, laser és PHR stage adaptere; verziózott coverage matrix |
| Valós kalibrációs korpusz | szerződés és validator létezik | licencelt valós képek/mesh/vektor/gyártási minták, szakértői címkézés, dataset hash és külön holdout |
| Score és confidence | scoring/calibration infrastruktúra létezik | domainenkénti megbízhatóság, confidence interval, OOD jelzés, score drift és újrakalibrációs politika |
| Reprodukálhatóság | részleges esemény- és feedback napló | input/output hash, adapter+profil+threshold verzió, környezet, futási idő és determinisztikus replay minden domainben |
| Tartós eseménynapló | IndexedDB persistence és retention helper | valódi böngészős tranzakciós, quota, megszakítás, több lap és adatbázisverzió teszt |
| Riasztás és követés | blocked/incomplete alkalmazáson belüli jelzés | közös eseményinbox, deduplikáció, súlyosság, megtekintett/lezárt állapot és exportálható auditnapló |
| Erőforrásvédelem | egyes motorokban bounded feldolgozás | egységes pixel/triangle/time/memory budget, cancel timeout, worker crash és partial-result kapuk |
| Biztonság és adatvédelem | nincs automatikus külső adatküldés; AI route előkészített | valódi deploy auth, role/tenant határ, rate limit, request-size limit, adatmegőrzési és törlési szabály |
| Integrációs elfogadás | célzott unit és CI workflow-k | egyetlen cross-domain end-to-end workflow, böngészős regresszió, accessibility és mobilteszt |
| Minőségváltozás követése | alap összehasonlítás létezik | baseline-vs-candidate trend, regressziós küszöb, false positive/negative és drift riport |
| Exportálható bizonyíték | egyes riportok vannak | aláírt/ellenőrizhető JSON/HTML report, gép- és profilazonosító, audit trail |

## Kiemelt biztonsági korlátok

- Az AI Interpreter éles, nyilvános használata csak valódi szerveroldali autentikációval, jogosultságellenőrzéssel, rate limit és input-korlátok mellett engedélyezhető. Saját spoofolható header nem helyettesíti a hitelesítést.
- A kalibrálatlan profil score-ja `null`; ezt UI vagy export nem alakíthatja 0-ra vagy becsült százalékra.
- A hiányos vizsgálat nem adhat PASS-t. A QAE findingot és korlátozást közöl, de a végső gyártási döntést nem veszi át.
- A persistence-retention unit teszt nem bizonyítja az IndexedDB valós böngészős tranzakciós viselkedését.

## Ajánlott végrehajtási sorrend

1. Központi QAE dashboard + domain coverage.
2. Valós referencia-korpusz és emberi címkézés.
3. Böngészős IndexedDB tranzakciós és resource-budget tesztek.
4. Adapterek kiterjesztése a textúra/optimalizálás/laser/PHR munkafolyamatokra.
5. Drift, confidence és reprodukálható replay.
6. AI route deploy-biztonság és teljes E2E elfogadás.

**Lezárási szabály:** egy képesség csak akkor KÉSZ, ha a kód, UI-integráció, célzott teszt, cross-domain regresszió és a releváns valós referencia-ellenőrzés is rendelkezésre áll.
