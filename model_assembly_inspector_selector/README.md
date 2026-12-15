# Model Assembly Inspector & Selector (MAIS)

A központi import utáni assembly-felismerő és alkatrészválasztó modul az STL Generators projekthez.

## Állapot
Első integrálható alapverzió. Az Assembly Data Contract, a formátumadapteres vizsgálati belépési pont, az STL kapcsolódó komponensek szerinti szétválasztása, a kártyás kiválasztó és az automatizált tesztek elkészültek. A formátumonkénti natív assembly-felbontás még adapterenként bővítendő; a modul ezt figyelmeztetéssel jelzi, nem állít elő hamis alkatrészlistát.

## Használat
```js
import { inspectAssembly } from "./core/assemblyInspector.js";
import { mountAssemblySelector } from "./ui/assemblySelector.js";

const result = await inspectAssembly(file, { tolerant: true });
mountAssemblySelector(document.querySelector("#assemblyHost"), {
  assembly: result.assembly,
  onOpen: ({ assembly, components, selection }) => {
    // Továbbítás a kiválasztott Studio-adapterhez.
  }
});
```

## Szerződés
A `core/assemblyDataContract.js` a formátumfüggetlen adatmodell. Minden adapternek ezt kell előállítania. A geometriai pufferek Float32Array/Uint32Array formában maradnak; a lokális és világtranszformáció külön mező. Az eredeti File referenciát a vizsgálati eredmény külön visszaadja, nem másolja és nem módosítja.

## Biztonság és korlátok
- A tényleges fájlbeolvasás a meglévő `meshImportAdapters.js` motoron keresztül történik, annak méretkorlátaival.
- STL esetén a topológiai csúcs-kapcsolatok alapján különálló héjak választhatók szét; az STL nem tartalmaz név- vagy assembly-hierarchia adatot.
- A 3MF, OBJ, PLY, glTF és GLB jelenlegi közös importadaptereinek kimenete egyes esetekben összevont mesh. Ezeknél a MAIS nem állítja, hogy az eredeti objektumhatárok megmaradtak.
- Az assembly contract a transzformációk és szülő-gyermek kapcsolatok tárolását támogatja, de a jelenlegi adapterek nem mind szolgáltatják ezeket.
- Az előnézeti kártyák helyben, canvas segítségével készülnek; nincs képfeltöltés vagy külső szolgáltatás.

## M0–M9
Részletes állapot: `fejlesztesi_utemterv.md`.
