# Model Assembly Inspector & Selector (MAIS)

A központi import utáni assembly-felismerő és alkatrészválasztó modul az STL Generators projekthez.

## Aktuális állapot
Az Assembly Data Contract 2.0 specifikációja és első normalizáló/validáló implementációja elkészült. A MAIS tartalom-alapú előzetes formátumellenőrzést végez STL, PLY, OBJ, glTF, GLB és 3MF ZIP-konténer esetén; a 3MF belső csomagvalidációját a meglévő importáló végzi. A 3MF, glTF/GLB és OBJ objektumhatárok, hierarchia/transzformációk az adaptereken keresztül kerülnek át a contractba. A kiválasztott háló world-transzformációval, milliméterre és Z-fel koordinátarendszerre normalizálva a meglévő Mesh Repair munkaterületre továbbítható. A kiválasztó a valódi importfelületen jelenik meg, nem igényli a fájl második beolvasását; a kiválasztott elemek külön 3MF objektumként közvetlenül is exportálhatók. STL esetén a MAIS a háromszögek csúcspontjait koordináta alapján összehegeszti a kapcsolódó héjak felismeréséhez, mert az STL facetek gyakran ismételt vertexeket tárolnak. A Mesh Repair útvonal STL exportot bármely támogatott bemeneti formátumból, 3MF exportot 3MF bemenetből biztosít. A PLY tárolt objektumazonosító vagy különálló héjak szerint bontható; az MTL-t és a textúrákat a modellel együtt kell kiválasztani. A Bambu Studio round-trip tesztelése még hátravan. A kiválasztott alkatrészek külön 3MF build objektumként is exportálhatók az `exportAssemblyTo3MF` függvénnyel.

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

## Kiválasztott assembly export
`js/threeMFExporter.js` exportálja a kiválasztott mesh komponenseket külön 3MF build objektumként. A forrás mértékegységét milliméterre, a koordinátarendszert Z-fel irányra konvertálja; a színek és per-face anyag-hozzárendelések megmaradnak. A textúra payload és az eredeti csoportosítás nem része ennek az exportnak; a függvény ezt figyelmeztetésben jelzi. A csomagépítő automatizált tesztje lefut, a Bambu Studio-val végzett gyakorlati kompatibilitási próba még szükséges.

## Használat
```js
import { inspectAssembly } from "./core/assemblyInspector.js";
import { mountAssemblySelector } from "./ui/assemblySelector.js";
import { createDefaultAssemblyEditorRouter } from "./core/editorRouter.js";

const result = await inspectAssembly(file, { tolerant: true });
const router = createDefaultAssemblyEditorRouter();
mountAssemblySelector(document.querySelector("#assemblyHost"), {
  assembly: result.assembly,
  router
});
// A router a kiválasztott hálót a meglévő Mesh Repair munkaterületnek adja át.
// Az importWorkspace.js a stl-generators:open-mesh-repair eseményt fogadja.
```

## Fontos korlátok
A contract nem parser. Azt garantálja, hogy az adapterek egységes és validálható adatmodellt adjanak. Az STL nem tartalmaz szabványos assembly-hierarchiát. A 3MF, OBJ, PLY és glTF/GLB natív objektumhatárainak megőrzéséhez formátumspecifikus adapterek szükségesek. Külső textúra-URL automatikus letöltése nem része a contractnak.

## Fejlesztési terv
Lásd: `fejlesztesi_utemterv.md`.
