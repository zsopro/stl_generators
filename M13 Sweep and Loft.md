# M13 – Sweep és Loft

## Elkészült geometriai motor
A `js/parametric3d/sweepLoft.js` zárt háromszöghálót épít 2D profilokból:
- Loft: legalább két keresztmetszeti állomás között, a megfelelő kontúrtopológia megtartásával.
- Sweep: egy profil végigvezetése 3D töröttvonalon, párhuzamosan szállított lokális koordinátakerettel.

A kontúrok eltérő pontszáma ívhossz szerinti újramintavételezéssel egyeztethető. A zárófelületek Earcut triangulációval készülnek, lyukakkal együtt. Minden kimenet átmegy a `validateClosedTriangleMesh` ellenőrzésen.

## Vector és Parametric Scene integráció
A `loftVectorProfilesToScene` és `sweepVectorProfileToScene` a Vector Document compoundPath profilját a meglévő Parametric Scene v1 modellbe illeszti, Generic Asset exportadapterrel. A Parametric 3D Studio átadott Vector Editor profil esetén `Vektor sweep` és `Vektor loft` műveletet is kínál; az eredmény a jelenlegi jelenetbe kerül, és az Undo előzmény része.

## Tudatos korlátok
- Egy loft/sweep keresztmetszet pontosan egy külső kontúrt és opcionális lyukakat tartalmazhat.
- A loft állomások kontúrszáma, szerepsorrendje és topológiája egyezzen; önálló topológiai átmenet (lyuk keletkezése/megszűnése) nem támogatott.
- A sweep nyitott polivonalon működik; a nulla hosszú szakasz és 180 fokos visszafordulás elutasított.
- A sweep éles töréspontjai csomóponti keresztmetszetekkel készülnek; automatikus görbeív-simítás és önmetszés-mentes útvonaltervezés külön fejlesztés.

## Tesztek
`tests/sweep-loft.test.js`: zárt háló, térfogat, lyukak, útvonalak, hibás topológia és Vector→Scene integráció.

## Vizuális útvonal- és állomásszerkesztő – 2026-12-21

A Parametrikus 3D Studio Sweep és Loft műveletei külön M13 szerkesztőfelületet kaptak:
- Sweep: útvonalpontok felvétele az XY előnézeti vásznon, majd az X/Y/Z koordináták egyenkénti szerkesztése és törlése.
- Loft: tetszőleges számú keresztmetszeti állomás hozzáadása/törlése, Z pozíció, XY méretarány és elfordulás megadásával; az állomások vizuális előnézete frissül.
- Mentéskor a meglévő validált Sweep/Loft geometriaépítők és a Parametric Scene integráció futnak tovább; az új UI nem hoz létre párhuzamos geometriai adatmodellt.

A böngészős elfogadási teszt az útvonalpont-felvételt, Sweep test létrehozását, majd többállomásos Loft paraméterezést és test létrehozását ellenőrzi. Az új tesztek CI-eredményét külön kell megvárni; a korábbi M13 geometriai egységtesztek nem helyettesítik az új felület elfogadását.