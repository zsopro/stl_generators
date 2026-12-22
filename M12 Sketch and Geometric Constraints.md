# M12 – CAD Sketch és geometriai kényszerek

## Adatmodell
A Sketch v1 dokumentum milliméteres koordinátákat, pontokat, geometriai kényszereket és egy vagy több kontúrt tartalmaz. A bővítés visszafelé kompatibilis marad a korábbi egykontúros Sketch v1 dokumentumokkal. A VectorEngine tárolja a commitolt 2D objektumot; a Sketch editor nem vezet be párhuzamos rajzadatbázist.

## CAD geometriai eszközök
- Interaktív pontfelvétel, pontkijelölés, húzás, törlés.
- Paraméterezett téglalap-generálás szerkeszthető szélesség- és magasságértékkel, automatikus vízszintes/függőleges kényszerekkel.
- Körprofil létrehozása szerkeszthető sugárral, 48 szegmenses poligonális közelítéssel, külön külső vagy furatkontúrként.
- Több külső kontúr és belső furat; minden furat explicit külső szülőkontúrhoz kötött.
- A zárt Sketch Manifold WASM extrudálása egyetlen polygon vagy compoundPath profilként történik. Nyitott polivonal külön VectorEngine objektumként commitolható a motorból, de 3D tömörtestként nem extrudálható.

## Támogatott geometriai kényszerek
- Egybeeső, vízszintes, függőleges, rögzített pont.
- Távolság, vízszintes méret (ΔX), függőleges méret (ΔY), szög.
- Felezőpont, egyenesre illesztés, kollinearitás.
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
A kör 48 szegmenses, zárt poligonként kerül a vektordokumentumba, nem analitikus kör- vagy ív entitásként. A teljes paraméteres CAD rendszerhez később külön kör/ív entitás, sugár/átmérő, érintő- és koncentrikus kényszer, valamint konstrukciós geometria adható hozzá. Ezeket a jelenlegi kiadás nem állítja elkészültnek.
