# PHR-00–11 szakaszjegyzék · PHR-ROADMAP-001

| ID | Modul | Fő kimenet | Teszt |
|---|---|---|---|
| PHR-00 | Alapozás | Műhelyág, egységes UI, modulhatárok | phr00 |
| PHR-01 | Diagnosztika | Képi statisztika, sérülésjelöltek | diagnostics |
| PHR-02 | Javítás | Klasszikus operátorok, A/B/C | operators, variants |
| PHR-03 | Színezés | Opcionális színbecslés | colorization |
| PHR-04 | Megőrzés | Azonos vászon, confidence map | preservation |
| PHR-05 | Minőség | Quality Gate, manifest | quality |
| PHR-06 | Teljesítmény | Worker protokoll | worker |
| PHR-07 | Részletes | photo.detail capability | entitlement |
| PHR-08 | Szakértői | Rétegalapú interaktív szerkesztő; jelenleg csak „később fizetős” jelölés, webes költözéskor megvalósítandó | editor + entitlement |
| PHR-09 | Export | PNG + manifest | export |
| PHR-10 | Regresszió | motor- és integrációs tesztek | npm tests |
| PHR-11 | Kiadás | hozzáférés- és adatkezelési határok | entitlement |

A szakaszok ebben a commitban közös első implementációs alapot kapnak. A PHR-07/08 teljes szerkesztőfelülete, a PHR-06 nagyfelbontású csempézése, valamint a szemantikai arcazonosság-védelem külön, későbbi minőségi kapuk; ezeket nem jelöljük késznek pusztán az API-határok miatt.
