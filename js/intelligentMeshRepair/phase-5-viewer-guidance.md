# 5. szakasz – Viewer-előnézet és kézi útmutatás

## Megvalósított elemek

- A forrásmodell felületére raycasttal rögzíthető pont, vezetővonal és zárt kontúr.
- A felületi pontok háromszög-azonosítóval és barycentrikus koordinátákkal tárolódnak, így nem képernyőpixelekhez, hanem a forrásmesh geometriájához kötődnek.
- A kézi jelölések külön overlay rétegen jelennek meg; nem módosítják a forrásmesh-t vagy a javítási jelöltet.
- Egyujjas kattintás rajzol. Többujjas gesztus nem hoz létre jelölést; az OrbitControls kétujjas pásztázása/nagyítása megmarad.
- Jelölésenkénti visszavonás, folyamatban lévő vonal/kontúr szerkesztése és teljes törlés.
- A javítási jelölt előnézete a forrásmodellhez képest koordinátaalapú felület-delta overlayt kap:
  - piros: a forrásból eltávolított háromszögek;
  - zöld: a jelöltben megjelenő új háromszögek.
- A háromszögkülönbség nem függ a csúcsindexek sorrendjétől vagy a háromszög winding irányától, és megőrzi az ismétlődő lapok darabszámát.

## Biztonsági korlátok

- A kézi jelölések a RepairGuidance forrás-fingerprintjéhez kötődnek.
- A jelölések egyelőre útmutatási adatok: a jelenlegi javítóstratégiák még nem használják fel őket geometria létrehozására. A felület ezt kifejezetten jelzi.
- A raycast kézi eszköz WebGL nézetet igényel. WebGL nélküli fallback vásznon a jelölőgombok letiltva maradnak.
- A piros/zöld delta a geometriai háromszögkülönbséget mutatja, nem bizonyítja önmagában a javítás helyességét.

## Tesztelés

- tests/intelligent-mesh-repair-delta.test.js
- tests/intelligent-mesh-repair-viewer-tools.test.js
- A tesztek a npm run test:export csomagba kerültek.

## Hátralévő munka

- A kézi útmutatást ténylegesen felhasználó, külön stratégiaként futtatható guided repair.
- Nagy mesh-eknél a delta összehasonlítás memória- és időoptimalizálása.
- Böngészőben és mobil eszközön végzett teljes interakciós/regressziós teszt.
