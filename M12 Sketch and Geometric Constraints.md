# M12 – Sketch és geometriai kényszerek

## Elkészült alapmotor
A `js/parametric3d/sketchConstraints.js` DOM-független Sketch v1 dokumentumot és mm-alapú kényszermegoldót biztosít.

## Kényszerek
- Coincident – pontok egybeesése
- Horizontal / Vertical – vízszintes és függőleges szakasz
- Distance – méretkényszer
- Fixed – rögzített pont
- Equal length – egyenlő szakaszhossz
- Parallel / Perpendicular – párhuzamos és merőleges szakaszok

A megoldó numerikus, csillapított Gauss–Newton iterációt használ, maradékhibát, rangot és becsült szabadságfokot ad vissza. Az ellentmondó kényszereket nem jelöli sikeresnek.

## VectorEngine integráció
A `commitSketchToVectorEngine` a sikeresen megoldott vázlatot szabványos, szerkeszthető Vector Document polygon/polyline objektumként menti. Sikertelen kényszerrendszer nem commitolható.

## Felhasználói felület
A Parametric 3D Studio `Sketch téglalap` eszköze méretekkel létrehoz egy teljesen kényszerezett téglalap-vázlatot, megoldja a kényszereket, Vector Document profillá alakítja, majd a valós Manifold kernellel extrudálja. A pontonkénti szabadkézi sketch-szerkesztő, méretfeliratok és interaktív kényszer-törlés/szerkesztés további UI-bővítés; a kényszermegoldó és a commit API már rendelkezésre áll.

## Tesztek
`tests/sketch-constraints.test.js`: megoldhatóság, alulkényszerezett rendszer, ellentmondás, geometriai kapcsolatok és VectorEngine commit.
