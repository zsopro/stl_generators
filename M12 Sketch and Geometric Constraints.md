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

## Korlát
Ez a szakasz a vázlatadatmodellt és a kényszermotort készíti elő. A teljes grafikus sketch-eszköztár, méretfeliratok és interaktív kényszerkezelő UI külön termékfelület-fejlesztés; a jelen elfogadási csomag a motor és VectorEngine átadás helyességét teszteli.

## Tesztek
`tests/sketch-constraints.test.js`: megoldhatóság, alulkényszerezett rendszer, ellentmondás, geometriai kapcsolatok és VectorEngine commit.
