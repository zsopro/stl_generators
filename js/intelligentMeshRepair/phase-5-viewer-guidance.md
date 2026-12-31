# 5. szakasz – Viewer-előnézet és kézi útmutatás

## Megvalósított elemek

- A forrásmodell felületére raycasttal rögzíthető pont, vezetővonal és zárt kontúr.
- A felületi pontok háromszög-azonosítóval és barycentrikus koordinátákkal tárolódnak, így nem képernyőpixelekhez, hanem a forrásmesh geometriájához kötődnek.
- A kézi jelölések külön overlay rétegen jelennek meg; nem módosítják a forrásmesh-t vagy a javítási jelöltet.
- Koppintás jelöl, egyujjas húzás forgat (jelölési módban is). Többujjas gesztus nem hoz létre jelölést; az OrbitControls kétujjas pásztázása/nagyítása megmarad.
- Jelölésenkénti visszavonás, folyamatban lévő vonal/kontúr szerkesztése és teljes törlés.
- A javítási jelölt előnézete a forrásmodellhez képest koordinátaalapú felület-delta overlayt kap:
  - piros: a forrásból eltávolított háromszögek;
  - zöld: a jelöltben megjelenő új háromszögek.
- A háromszögkülönbség nem függ a csúcsindexek sorrendjétől vagy a háromszög winding irányától, és megőrzi az ismétlődő lapok darabszámát.

## Biztonsági korlátok

- A kézi jelölések a RepairGuidance forrás-fingerprintjéhez kötődnek.
- Az első irányított stratégia felhasználja a zárt kontúrt, a pontot és a vezetővonalat: a kontúr legalább három különböző határélre, a hurok körüli sorrendben illeszkedik; a pontnak egyértelműen egy közeli hurokra kell esnie; a vezetővonal legalább két különböző határélszakaszt kell érintsen. Mindegyik esetben a hurok közel síkbeli és önmetszésmentes kell legyen.
- A raycast kézi eszköz WebGL nézetet igényel. Egyetlen érintés/kattintás hoz létre jelölést; a 8 CSS-pixelnél nagyobb egypointeres elmozdulás húzásnak számít, ezért nem rögzít pontot. Többujjas gesztus nem hoz létre jelölést. WebGL nélküli fallback vásznon a jelölőgombok letiltva maradnak.
- A piros/zöld delta a geometriai háromszögkülönbséget mutatja, nem bizonyítja önmagában a javítás helyességét.

## Tesztelés

- tests/intelligent-mesh-repair-delta.test.js
- tests/intelligent-mesh-repair-viewer-tools.test.js (felületi anchor, egyszeri tap, egypointeres húzás kizárása, többujjas jelölés kizárása)
- A tesztek a npm run test:export csomagba kerültek.

## Irányított stratégia – első, korlátozott változat

- `guided.boundary.contour-cap.v1`: a felhasználó zárt kontúrral, egy vagy több ponttal, illetve vezetővonallal jelölheti ki a forrásmodell határhurkát.
- A kontúrpontok a határhurok különböző élszakaszaira illeszthetők; nem kell minden csúcsot pontosan eltalálni. Legalább három különböző szakaszt kell a hurok körüli sorrendben megjelölni. Egy pont vagy pontcsoport csak egyértelműen azonosítható közeli hurkot választhat ki. A vezetővonal legalább két különböző határélszakaszt érintsen, és minden pontja ugyanarra a hurokra illeszkedjen. A rendszer a szakaszra vetítést és a modellátló 0,3%-ában korlátozott illesztési távolságot használ.
- Csak egyszerű, zárt, közel síkbeli és önmetszésmentes hurkot triangulál. Legfeljebb három, eltérő ear-clipping kezdőponttal létrehozott triangulációs változatot készít, az azonos eredményeket kiszűri.
- A létrejövő geometria külön candidate mesh; alkalmazás csak a meglévő független verifier sikeres eredménye után lehetséges.
- Tesztek: `tests/intelligent-mesh-repair-guided-strategy.test.js` (kontúr, pont, pontcsoport, vezetővonal, hibás és elavult jelölések).

## Lezárás előtti ellenőrzés

- A kódoldali megvalósítás elkészült az első, korlátozott síkbeli határhurok-javítási körre.
- A nem síkbeli és összetett felületi rekonstrukció a 7. szakasz bővített javítási stratégiái közé kerül.
- A nagy mesh-ek delta- és viewer-optimalizálása a 10. szakasz teljesítményfeladatai közé kerül.
- Az 5. szakasz végleges lezárásához böngészőben, asztali gépen és mobil eszközön végzett felhasználói ellenőrzés szükséges. Ezt a CI nem helyettesíti.

## Böngészős kipróbálás – 2026-12-30

Chromium + three.js r169, valódi kattintásokkal, asztali és emulált érintőképernyős nézetben. Javított hibák:

- A „Javítási lehetőségek keresése” gombnak nem volt eseménykezelője, ezért a 3–5. fázis a felületről nem volt elérhető.
- A `RepairSession` elutasította a munkaterület tömbként átadott diagnosztikáját.
- A folyamatban lévő vonal/kontúr pontjai nem jelentek meg.
- A 0,3%-os illesztési tűrés 2 képpontos tévesztésnél már hibát adott. A jelölés most a legközelebbi *látható* nyitott élhez igazodik (egér: 14, érintés: 26 CSS-pixel); a geometriai tűrés változatlan.
- A jelölési mód visszaállította a kamerát és letiltotta a forgatást, így a hátoldali lyukak nem voltak jelölhetők.
- A jelölőpontok mérete a modell méretéhez igazodik.

A nyitott élek közös keresése: `js/meshBoundary.js` (`meshRepair.js`, irányított stratégia, viewer-eszköz).
Tesztek: `tests/browser/mesh-repair-acceptance.spec.js`, `tests/mesh-boundary.test.js`. Valódi mobil eszközös ellenőrzés még szükséges.

### Mérés a Web Worker lépéshez (Node 22, tájékoztató)

| Háromszög | Elemzés | Jelöltek | Irányított javítás | Delta | Ellenőrzés |
|---|---|---|---|---|---|
| 48 180 | 0,3 s | 0,3 s | 0,4 s | 0,5 s | 0,3 s |
| 202 050 | 1,1 s | 1,1 s | 1,8 s | 2,0 s | 1,5 s |
| 999 000 | 8,1 s | 7,9 s | 11,8 s | 10,2 s | 9,0 s |

A részletes QAE (`assessMeshRepairRun`) 6–48 ezer háromszögnél is 11–17 s volt a főszálon. **Ez 2026-12-31 óta Web Workerben fut** (`quality_assessment_engine/workers/`, közös protokoll: `js/workerTask.js`), így a felület az értékelés alatt is használható. A fenti IMR-lépések (elemzés, jelöltek, irányított javítás, delta, ellenőrzés) továbbra is a főszálon futnak; ezek áthelyezése a következő teljesítményfeladat.
