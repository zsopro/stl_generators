# Model Assembly Inspector & Selector (MAIS)

A központi import utáni assembly-felismerő és alkatrészválasztó modul az STL Generators projekthez.

## Aktuális állapot
Az Assembly Data Contract 2.0 specifikációja és első normalizáló/validáló implementációja elkészült. A formátumspecifikus natív scene/assembly parser-ek, a valós Studio routing és az export round-trip továbbra is fejlesztendő.

## Assembly Data Contract 2.0
- Specifikáció: `ASSEMBLY_DATA_CONTRACT_V2.md`
- Implementáció: `core/assemblyDataContract.js`
- Mátrix-konvenció: 4×4 column-major (glTF/WebGL).
- Külön komponens és újrafelhasználható geometria-erőforrás (instancing).
- Szülő/gyermek kapcsolat és ciklus validáció.
- Forrás-egység, koordinátarendszer, tengelyirány és képességjelzők.
- PBR anyag- és textúra-referenciák.
- v1 bemeneti mezők kompatibilitása.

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

## Fontos korlátok
A contract nem parser. Azt garantálja, hogy az adapterek egységes és validálható adatmodellt adjanak. Az STL nem tartalmaz szabványos assembly-hierarchiát. A 3MF, OBJ, PLY és glTF/GLB natív objektumhatárainak megőrzéséhez formátumspecifikus adapterek szükségesek. Külső textúra-URL automatikus letöltése nem része a contractnak.

## Fejlesztési terv
Lásd: `fejlesztesi_utemterv.md`.
