# Model Assembly Inspector & Selector (MAIS)

A központi import utáni assembly-felismerő és alkatrészválasztó modul az STL Generators projekthez.

## Aktuális állapot
Az Assembly Data Contract 2.0 specifikációja és első normalizáló/validáló implementációja elkészült. A MAIS tartalom-alapú előzetes formátumellenőrzést végez STL, PLY, OBJ, glTF, GLB és 3MF ZIP-konténer esetén; a 3MF belső csomagvalidációját a meglévő importáló végzi. A 3MF és glTF/GLB natív objektumhierarchia és transzformációk a meglévő importadaptereken keresztül kerülnek át a contractba. Az OBJ/PLY finomabb objektumhatárainak, a valós Studio routingnak és az export round-tripnek a lezárása még hátravan.

## Formátumfelismerés
- A kiterjesztés mellett a fájl tényleges tartalmát is ellenőrzi.
- A GLB magic-byte, verzió és deklarált fájlméret validálása megtörténik.
- A ZIP-alapú 3MF felismerés csak konténerszintű; a tényleges 3MF package validációt a meglévő importer végzi.
- Eltérő kiterjesztés és felismerhető tartalom esetén az import megszakad.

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
