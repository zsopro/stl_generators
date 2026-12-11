# M07 – Vector Engine

**Állapot: bevezető audit elkészült; implementáció még nem indult.** Az M06 lezárása után az M07 feladata nem egy második vektorszerkesztő megírása, hanem a már működő Vector Editor mögötti képességek stabil, újrafelhasználható motorrá szervezése. A lézeres felület és a későbbi 3D/parametrikus eszközök ugyanazt a dokumentum- és geometriai alapot használják.

## 1. Cél és architektúra

A Vector Engine legyen DOM-, UI- és gépkommunikáció-független mag, amelyhez külön adapterek csatlakoznak.

**Dokumentum → geometriai műveletek → render adapter / interakciós adapter / gyártási útvonal adapter.**

Elvárt rétegek:

1. **Document Core:** dokumentum, objektumok, rétegek, csoportok, egységek, műveleti metaadatok és verziózás.
2. **Geometry Core:** koordináták, görbék, kontúrok, compound path, bounds, transzformációk, topológiai validálás és később Boolean/offset műveletek.
3. **Command & History:** objektum- és rétegmódosítások, parancsok, tranzakciók, Undo/Redo.
4. **Interaction Core:** hit-test, kijelölés, mozgatás, forgatás, méretezés és csomópontszerkesztés; a képernyő/world koordináta-átalakítás adapterfeladat.
5. **Render Adapters:** SVG/Canvas/Three.js megjelenítés. A geometriai mag nem függhet a DOM-tól.
6. **Manufacturing Pipeline:** műveleti paraméterek, geometriai útvonalak, optimalizálás és későbbi gépspecifikus export.
7. **IO Adapters:** natív projekt, SVG, M06 átadás, raster import és későbbi 3D-alkalmazások.

## 2. Jelenlegi kiinduló állapot

| Modul | Jelenlegi szerep | M07 kiinduló helyzet |
|---|---|---|
| `js/vector/document.js` | Vector Document v9, normalizálás, rétegek, objektumok | Meglévő stabil alap, szerződését dokumentálni kell |
| `js/vector/objectModel.js` | Objektum létrehozása, másolása, bounds | Tiszta maghoz közel áll |
| `js/vector/transforms.js` | Mozgatás, méretezés, ponttranszformáció | Közös Geometry Core része lehet |
| `js/vector/layerManager.js` | Rétegek és szerkeszthetőség | Meglévő szolgáltatás |
| `js/vector/selection.js` | Objektum- és csoportkijelölés | Interakciós szolgáltatás |
| `js/vector/history.js` | Snapshot-alapú Undo/Redo | Meglévő alap; parancs-/tranzakciós API később vizsgálandó |
| `js/vector/compoundPathValidator.js` | Compound path topológiai és gyártási validálás | M06-ból átadott alap |
| `js/vector/renderer.js` | SVG DOM render és SVG export | Render adapter; a tiszta path-adatot külön kell tartani |
| `js/vector/operationModel.js` | Lézeres műveleti paraméterek normalizálása | Gyártási réteg, gépfüggetlen alap |
| `js/vector/toolpathGenerator.js` | Objektumokból lézeres útvonalak | Jelenleg a geometria és a szöveg/raster DOM-alapú előállítása keveredik |
| `js/vector/routeOptimizer.js` | Útvonal-sorrend, utazási távolság és időbecslés | Külön gyártási optimalizáló |
| `js/vector/projectIO.js` | Projekt JSON szerializálása és normalizálása | IO adapter |
| `js/interaction/interactionCore.js` | Rendererfüggetlen pointer-interakciós vezérlő | Már általánosított mag |
| `js/interaction/adapters/laser.js` | Lézeres dokumentumhoz kötött koordináta- és transzformációs adapter | Működő adapter |
| `js/interaction/adapters/3d.js` | 3D interakciós szerződés | Jelenleg csak adapter-kontraktus, nem teljes 3D bekötés |
| `js/vector/editor.js` | A lézeres szerkesztő UI-ja és eseményvezérlése | Nagy, kb. 51 KB-os orchestration fájl; fokozatosan szétválasztandó |

## 3. Fontos architekturális megállapítások

- A meglévő Vector Editor már rendelkezik dokumentummodellel, rétegekkel, kijelöléssel, transzformációkkal, compound path-tal, Undo/Redo-val és lézeres útvonalakkal. Ezeket nem szabad újra megírni vagy párhuzamos adatmodellbe átmásolni.
- Az `InteractionCore` már rendererfüggetlen; a lézeres adapter működik, a 3D adapter viszont jelenleg csak a szükséges szerződést ellenőrzi.
- A `renderer.js` DOM/SVG műveleteket végez, ezért adapterként kell kezelni, nem geometriai motorként.
- A `toolpathGenerator.js` jelenleg DOM Canvas-t használ a szöveg raszterizálásához. Ezt külön raster/text adapterbe kell kivinni, hogy a geometriai útvonal-generálás Node tesztben és más környezetben is DOM nélkül futhasson.
- A `editor.js` még egyben tart UI-kötést, interakciót, projektkezelést, importot, exportot és gyártási műveleteket. A refaktorálásnak fokozatosnak és viselkedésmegőrzőnek kell lennie.
- A Vector Document jelenlegi sémája v9. A következő sémaváltás csak tényleges adatmodell-változás miatt történjen; minden régi projekt betöltése maradjon tesztelt.

## 4. Javasolt M07 fejlesztési bontás

### M07.1 – Nyilvános Engine-szerződés
- A dokumentum-, objektum-, réteg-, koordináta- és műveleti szerződés dokumentálása.
- Kötelező invariánsok: mm egység, véges koordináták, stabil objektumazonosítók, rétegkapcsolatok, compoundPath gyűrűtopológia.
- A tiszta mag és az adapterek határainak rögzítése.

### M07.2 – Vector Engine façade
- Új, vékony `js/vector/engine.js` belépési pont a meglévő modulok fölé.
- Dokumentum létrehozása/normalizálása, objektum- és rétegműveletek, kijelölés, transzformáció, validálás, mentés és előzménykezelés egységes API-n keresztül.
- Az első lépésben a façade csak a meglévő modulokat hívja; nem duplikál algoritmusokat.

### M07.3 – Geometry Core
- Közös pont-, szakasz-, görbe- és kontúrműveletek.
- Bezier görbék adaptív lapítása és pontossági toleranciája.
- Compound path és lyuktopológia közös kezelése.
- Későbbi Boolean union/subtract/intersect, offset és kontúrelőkészítés előkészítése.
- Minden művelethez determinisztikus teszt és degenerált bemenetek vizsgálata.

### M07.4 – Render adapterek
- SVG renderer és export szétválasztása a geometriai adatmodelltől.
- Egységes world/screen koordináta-leképezés és zoomfüggetlen kezelőpontok.
- Későbbi Canvas/Three.js adapter lehetőségének megőrzése.

### M07.5 – Interaction és szerkesztési parancsok
- Kijelölés, csoportkijelölés, mozgatás, forgatás, méretezés, csomópont-hozzáadás/törlés és Bezier fogantyúk.
- Egér, érintés és billentyűzet események adapteren keresztül.
- A többujjas navigáció és az egyujjas rajzolás szétválasztása.
- Minden felhasználói művelet egyetlen Undo/Redo tranzakcióként legyen kezelhető.

### M07.6 – Manufacturing / Toolpath pipeline
- Geometriai útvonal-generálás tiszta függvényekkel.
- Szöveg- és rasterizálás külön adapter.
- Műveleti sorrend, nesting, irányoptimalizálás, munkaterület-ellenőrzés és időbecslés.
- A gépspecifikus G-code és kommunikáció későbbi külön réteg marad.

### M07.7 – IO és integrációs adapterek
- Natív Vector Document projekt round-trip.
- SVG import/export támogatás bővítése.
- M06 compoundPath import és provenance megőrzése.
- Közös API előkészítése a 3D generátorok és későbbi parametrikus modulok felé.

### M07.8 – Regresszió és teljesítmény
- Dokumentum- és geometriai unit tesztek.
- Adapter contract tesztek.
- Interakciós és Undo/Redo integrációs tesztek.
- Nagy kontúrú, sok objektumos dokumentumok teljesítménytesztje.
- Régi projektfájlok visszatöltési regressziója.

## 5. M07 elfogadási feltételek

- A lézeres Vector Editor a közös Engine API-t használja, és a jelenlegi funkciói nem romlanak.
- A 3D és a lézer modul ugyanazt a dokumentum-/geometriai modellt tudja használni; nincs párhuzamos vektor-adatmodell.
- A geometriai mag DOM nélkül tesztelhető.
- A render, pointer-interakció, rasterizálás és gyártási export adapterként cserélhető.
- A compound path lyukai és provenance metaadatai import/export/Undo/Redo során megmaradnak.
- A projektmentés és a régi dokumentumok visszatöltése regressziótesztekkel védett.

## 6. Nem cél és kockázat

- Nem LightBurn-másolatot építünk; a saját moduláris architektúrát és munkafolyamatot tartjuk meg.
- Az M07 nem tartalmaz lézerhardver-kommunikációt; ahhoz később külön helyi bridge/agent réteg szükséges.
- Nem indítunk párhuzamos Vector Engine implementációt: a meglévő `js/vector/` és `js/interaction/` modulokat fokozatosan szervezzük közös API köré.
- A legnagyobb refaktorálási kockázat a jelenlegi `editor.js` UI-, interakciós és exportlogikájának összefonódása. Emiatt minden lépés után a meglévő viselkedést regressziótesztnek kell védenie.

## 7. Első konkrét munkacsomag

**M07.1 + M07.2 első része:** a dokumentumszerződés és a nyilvános Engine façade megalkotása, a meglévő modulok áthelyezése nélkül. Elsőként csak a document/object/layer/transform/validation/history műveleteket fogja össze, majd a lézeres editor fokozatosan ezen a belépési ponton keresztül hívja őket.
