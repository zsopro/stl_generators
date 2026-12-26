# M12 – CAD Sketch és geometriai kényszerek

## Adatmodell
A Sketch v1 dokumentum milliméteres koordinátákat, pontokat, geometriai kényszereket és egy vagy több kontúrt tartalmaz. A bővítés visszafelé kompatibilis marad a korábbi egykontúros Sketch v1 dokumentumokkal. A VectorEngine tárolja a commitolt 2D objektumot; a Sketch editor nem vezet be párhuzamos rajzadatbázist.

## CAD geometriai eszközök
- Interaktív pontfelvétel, pontkijelölés, húzás, törlés.
- Paraméterezett téglalap-generálás szerkeszthető szélesség- és magasságértékkel, automatikus vízszintes/függőleges kényszerekkel.
- Körprofil létrehozása 48 szegmenses poligonális közelítéssel, külön külső vagy furatkontúrként; a középpont konstrukciós pontként tárolódik.
- A kör minden kerületi csúcsa egyetlen `circleRadius` vagy `circleDiameter` méretkényszerhez kapcsolódik, így a sugár és átmérő a megoldóban paraméterként megmarad, nem csak kezdeti generálási érték.
- Több külső kontúr és belső furat; minden furat explicit külső szülőkontúrhoz kötött.
- A zárt Sketch Manifold WASM extrudálása egyetlen polygon vagy compoundPath profilként történik. Nyitott polivonal külön VectorEngine objektumként commitolható a motorból, de 3D tömörtestként nem extrudálható.

## Támogatott geometriai kényszerek
- Egybeeső, vízszintes, függőleges, rögzített pont.
- Távolság, körsugár és körátmérő (az összes körív-ponton), vízszintes méret (ΔX), függőleges méret (ΔY), szög.
- Felezőpont, egyenesre illesztés, kollinearitás, koncentrikus körközéppontok és egyenes–kör érintő kapcsolat.
- Egyenlő hossz, párhuzamos, merőleges, tengelyre szimmetrikus szakaszpár.
- A kényszerek listázhatók és egyenként törölhetők; a numerikus méretek és szögek szerkeszthetők.

## Megoldó és diagnosztika
A determinisztikus, csillapított Gauss–Newton megoldó numerikus Jacobi-mátrixot, rangbecslést, szabadságfokot és maximális maradékhibát számol. A konzisztens, alul- vagy teljesen kényszerezett állapot külön látható. Ellentmondó kényszerrendszer nem commitolható. A méret- és csillapítási paraméterek pozitív, véges értékekre korlátozottak.

## Integráció
- `js/parametric3d/sketchConstraints.js`: Sketch modell, kontúrok, kényszerek, megoldó, VectorEngine commit.
- `js/parametric3d/sketchEditor.js`: CAD szerkesztő, rajzeszközök, kényszerlista és extrudálás.
- `js/parametric3d/vectorGeometryIntegration.js` + Manifold WASM: compound profil extrudálása.
- `tests/sketch-constraints.test.js`: numerikus és modelltesztek.
- `tests/browser/m11-m14-acceptance.spec.js`: valós böngészős CAD Sketch és lyukas test elfogadás.

## Tudatos geometriai korlátok
A kör továbbra is 48 szegmenses, zárt poligon a Vector Documentben, nem analitikus kör- vagy ív entitás. A sugár- és átmérőkényszer az összes kerületi pontra hat, a koncentrikus és érintő kényszer konstrukciós körközéppontokkal működik. A kör/ív analitikus topológiája (az entitás jelenleg 48 szegmenses poligon), valamint az általános konstrukciós geometriai eszköztár további CAD-bővítést igényel.
