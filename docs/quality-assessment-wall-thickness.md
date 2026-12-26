# QAE falvastagság-mintavételezés

A `meshWallThicknessAdapter.js` korlátozott, kétirányú csúcsnormál-sugármintavételezést ad. A falvastagság mintánként a csúcsból a normál két irányába indított sugarak legközelebbi, nem incident háromszöglap-találatának távolsága.

## Mit ad vissza
- mintaszám és érvényes találatok száma;
- minimum, P05, medián, P95 és maximum mintavett távolság;
- felhasználó által megadott minimális küszöb alatti minták;
- vizsgálati költség és limit miatti incomplete állapot.

## Fontos korlátozások
- Nem teljes, folytonos falvastagság-térkép és nem slicer-alapú falútvonal-elemzés.
- Nyitott, önmetsző vagy rosszul orientált hálón a kétirányú normálsugarak félrevezető találatot adhatnak.
- A koordinátaegységet a hívónak kell ismernie. A küszöböt például milliméterben csak mm koordináták esetén szabad megadni.
- A `pass` kizárólag a teljesen lefutott mintákra vonatkozik; nem gyártási tanúsítvány.
- A max sample és max triangle test limitek túllépése `incomplete` állapotot eredményez.

A javítás előtti/utáni QAE összehasonlítás a falvastagság-adaptert is futtatja, és az eredmény a Mesh Quality panel kiegészítő vizsgálatai között jelenik meg.
