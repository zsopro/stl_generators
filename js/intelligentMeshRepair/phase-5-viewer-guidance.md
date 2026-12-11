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
- Az első irányított stratégia felhasználja a zárt kontúrt, a pontot és a vezetővonalat: a kontúr legalább három különböző határélre, a hurok körüli sorrendben illeszkedik; a pontnak egyértelműen egy közeli hurokra kell esnie; a vezetővonal legalább két különböző határélszakaszt kell érintsen. Mindegyik esetben a hurok közel síkbeli és önmetszésmentes kell legyen.
- A raycast kézi eszköz WebGL nézetet igényel. Egyetlen érintés/kattintás hoz létre jelölést; a 8 CSS-pixelnél nagyobb egypointeres elmozdulás húzásnak számít, ezért nem rögzít pontot. Többujjas gesztus nem hoz létre jelölést. WebGL nélküli fallback vásznon a jelölőgombok letiltva maradnak.
- A piros/zöld delta a geometriai háromszögkülönbséget mutatja, nem bizonyítja önmagában a javítás helyességét.

## Tesztelés

- tests/intelligent-mesh-repair-delta.test.js
- tests/intelligent-mesh-repair-viewer-tools.test.js (felületi anchor, egyszeri tap, egypointeres húzás kizárása, többujjas jelölés kizárása)
- A tesztek a npm run test:export csomagba kerültek.

## Irányított stratégia – első, korlátozott változat

- `guided.boundary.contour-cap.v1`: a felhasználó által megadott zárt kontúrt a forrásmodell határhurokjához illeszti.
- A kontúrpontok a határhurok különböző élszakaszaira illeszthetők; nem kell minden csúcsot pontosan eltalálni. Legalább három különböző szakaszt kell a hurok körüli sorrendben megjelölni. A rendszer a szakaszra vetítést és a modellátló 0,3%-ában korlátozott illesztési távolságot használ.
- Csak egyszerű, zárt, közel síkbeli és önmetszésmentes hurkot triangulál.
- A létrejövő geometria külön candidate mesh; alkalmazás csak a meglévő független verifier sikeres eredménye után lehetséges.
- Tesztek: `tests/intelligent-mesh-repair-guided-strategy.test.js`.

## Hátralévő munka

- Pont- és vezetővonal-alapú javítási stratégiák, illetve nem síkbeli és összetettebb kontúrok kezelése.
- Nagy mesh-eknél a delta összehasonlítás memória- és időoptimalizálása.
- Böngészőben és mobil eszközön végzett teljes interakciós/regressziós teszt.
