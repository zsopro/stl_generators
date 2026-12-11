# Mesh Repair – diagnosztikai jelentés, első lépés

**Dátum:** 2026-12-11  
**Ág:** `feature/multicolor-3mf`  
**Státusz:** első, UI-tól független jelentésmodell megvalósítva; a teljes független verifier még nincs kész.

## Cél

A javítás eredményét ne egyetlen „sikeres/sikertelen” címke írja le. A jelentés külön rögzíti a bemeneti és jelölt háló méretét, a geometriai változásokat, a diagnosztikai állapotok változását, a megmaradt hibákat és a kihagyott vizsgálatokat.

## Megvalósított API

`buildRepairReport({ sourceMesh, candidateMesh, changes, beforeChecks, afterChecks, format })`

A kimenet tartalmazza:
- a javítás előtti és utáni csúcs-/háromszögszámot és bounds adatokat;
- csúcs- és háromszögszám-változást;
- a javító által jelentett műveleti számlálókat;
- a diagnosztikai ellenőrzések előtte/utána összesítését;
- megszűnt, megmaradt és újonnan jelentkező hibákat;
- kihagyott ellenőrzéseket;
- topológiai lefedettséget és egy konzervatív kimeneti állapotot.

## Kimeneti állapotok

- `blocked`: legalább egy blokkoló hiba maradt.
- `needs-review`: figyelmeztetés, megmaradt probléma vagy kihagyott topológiai ellenőrzés van.
- `checks-passed`: a rendelkezésre álló ellenőrzések nem jeleznek hibát, és a topológiai vizsgálat teljes.

**Fontos:** a `checks-passed` csak a megadott diagnosztikai checkek eredményét jelenti, nem helyettesíti a későbbi, külön implementálandó független verifier-t. A jelentés nem engedélyez exportot, nem alkalmaz javítási jelöltet és nem ír tudásbázist.

## Ismert korlátok

- A jelentés a jelenlegi `inspectStudioMesh` ellenőrzésekre támaszkodik.
- 250 000 háromszög felett a részletes topológiai vizsgálat kimarad; ezt a jelentés `topologyComplete: false` és `needs-review` állapotként kezeli.
- A javító saját számlálói nem bizonyítják a geometriai helyességet.
- A határhurok-keresés és a középpontos fedés korlátai változatlanok: egyszerű irányított hurkok, legfeljebb 64 csúcs, kis és közel síkbeli nyílások; a középpontos fan nem általános konkáv poligon-triangulátor.

## Tesztek

`tests/intelligent-mesh-repair-report.test.js` lefedi az előtte/utána delta, hibamegszűnés, megmaradt blokkoló hiba, kihagyott topológiai vizsgálat és hibás bemenet eseteit.
