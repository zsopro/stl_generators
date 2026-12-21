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


## Interaktív szerkesztő – 2026-12-21

A Parametrikus 3D Studio M12 eszköze már nem csak előre definiált téglalapot hoz létre. Az új Sketch szerkesztő SVG-alapú, milliméteres 2D munkaterületet ad:

- pontok felvétele, kijelölése, húzással történő mozgatása és törlése;
- vízszintes, függőleges, egybeeső, távolság-, rögzítettpont-, egyenlőhossz-, párhuzamos és merőleges kényszerek felvétele;
- a meglévő Sketch solver futtatása, szabadságfok- és maradékhiba-visszajelzéssel;
- a megoldott zárt profil átalakítása a normál Vector Document v9 objektummodellbe;
- Manifold WASM-alapú 3D extrudálás, a meglévő Parametric Scene-be illesztve.

A böngészős elfogadási teszt az interaktív szerkesztőben négy pont felvételét, kényszer kiválasztását, megoldást és 3D test létrehozását ellenőrzi. Ez az első teljes szerkesztői változat; a teljes méretkényszer-paletta és a pontonkénti finom CAD-funkciók további fejlesztési területet jelentenek.
