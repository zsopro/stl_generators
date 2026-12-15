# Portré Relief Studio – projektleírás

**Projekt:** Portré dombormű készítő (Portrait Relief Studio)  
**Repository:** `zsopro/stl_generators`  
**Fejlesztési ág:** `feature/portrait-relief-studio`  
**Állapot:** M0 – önálló projektváz és első képfeldolgozási prototípus  
**Dátum:** 2026-12-15

## 1. Cél és hatókör

Önálló generátor, amely portréfotóból nyomtatható, réteges domborművet készít. A feldolgozás elsődlegesen böngészőben, JavaScript segítségével történik. Az első kiadás nem használ AI-t, külső AI-szolgáltatást vagy kötelező hálózati feldolgozást.

A projekt különálló marad a meglévő Dombormű és Litofán generátoroktól. A közös platformszolgáltatásokat és bizonyítottan újrahasznosítható motorokat adaptereken keresztül használja.

## 2. Rögzített termékdöntések

- Új almenü a **Generátorok** kategóriában: **Portré dombormű készítő**.
- Önálló szerkesztőoldal és saját projektmappa.
- A közös platformfejléc, arculati elemek és navigáció újrafelhasználása.
- AI most nincs implementálva; később opcionális, leválasztható feldolgozási adapter csatlakozhat.
- A portré képfeldolgozása, mélységtérképe, rétegképzése, kerete és geometriai előállítása JS-alapú.
- Az export csak sikeres geometriai és hálóellenőrzés után jelölhető késznek.

## 3. Fő felhasználói munkafolyamat

1. Portréfotó betöltése.
2. Kép előkészítése: kivágás, forgatás, fényerő, kontraszt és tónus.
3. Mélységtérkép előállítása és kézi korrekciója.
4. Rétegek és részletek kezelése.
5. Dombormű méretezése, alapvastagság és reliefmagasság beállítása.
6. Parametrikus keret kiválasztása és méretezése.
7. 3D előnézet és minőségellenőrzés.
8. STL / 3MF export.

## 4. Újrahasznosítható meglévő komponensek

| Meglévő komponens | Tervezett felhasználás | Korlát |
|---|---|---|
| `js/imageAnalysis.js` | Luminancia, tónus- és régióelemzés | A portré mélységbecslése külön algoritmus |
| `js/imageAnalysisWorker.js`, `js/imageAnalysisWorkerClient.js` | Nagy képek háttérszálas feldolgozása | Worker üzenetszerződéshez adapter szükséges |
| `js/preview2D.js` | Kép-előkészítési és maszkolási minták | A portré saját munkafolyamatot kap |
| `js/threeViewport.js` | 3D nézet, kamera, OrbitControls, mobil gesztusok | A portré saját mesh-adaptert igényel |
| `js/studioCore.js`, `js/solidGeometryBuilder.js` | Közös geometriai és validációs szerződés vizsgálata | Nem szabad a meglévő litofán/dombor modelleket közvetlenül összekeverni |
| `js/stlExporter.js`, `js/threeMFExporter.js` | STL és 3MF export | Külön portré mesh-adapter és export-contract teszt szükséges |
| `js/exportDiagnostics.js`, `js/threeMFValidator.js` | Export előtti/utáni ellenőrzés | A portré saját hálóvalidációs tesztjei szükségesek |
| `js/undoManager.js` | Közös Undo/Redo megoldás mintája | A portré állapotához adapter kell |
| `js/core/ui/headerBootstrap.js` | Egységes Parametric Studio fejléc | A `parametric3d` konfigurációt használja |

## 5. Saját modulhatárok

- **Image Input:** fájlbetöltés, dekódolás, orientáció és forrásmetaadat.
- **Image Preparation:** kivágás, tónus, kontraszt és előkészített raszter.
- **Depth Engine:** determinisztikus JS mélységbecslés és mélységtérkép.
- **Layer Engine:** rétegek, maszkok, részletek és rétegközi átmenetek.
- **Relief Geometry:** zárt, manifold domborműháló előállítása.
- **Frame Engine:** parametrikus külső keret és illesztés.
- **Quality Adapter:** közös minőségértékelő motorhoz illesztés.
- **Export Adapter:** validált mesh átadása STL/3MF exportnak.
- **AI Adapter Interface:** későbbi opcionális bővítési pont, jelenleg üres szerződés; nincs AI-kód vagy hálózati hívás.

## 6. Első prototípus állapota

Az első munkafelület külön oldalon elérhető a Generátorok menüből. A jelenlegi prototípus:
- képfájl betöltése;
- eredeti kép és szürkeárnyalatos mélységtérkép előnézete;
- JS luminancia-alapú mélységképzés;
- fényerő, kontraszt, mélység és invertálás állítása;
- mélységtérkép PNG-ként exportálása.

**Nem kész még:** szemantikus arcfelismerés, valódi 3D relief mesh, réteggeometria, keretmesh, 3D előnézet-integráció, quality engine bekötés, STL/3MF export. Ezeket a prototípus nem állítja késznek.

## 7. Minőségi alapelvek

- A forrásfotó változatlan marad; minden feldolgozás új kimeneti puffert készít.
- A feldolgozás determinisztikus és AI-mentes.
- A nagy felbontású képek kezelése korlátozott munkamérettel és később Workerrel történik.
- A mélységtérkép becslés, nem valódi 3D arcrekonstrukció; a felhasználó számára ennek egyértelműnek kell lennie.
- A generált háló csak zárt, véges koordinátájú, konzisztens geometriával exportálható.
- A meglévő generátorok kódját csak indokolt, külön tesztelt közös adapteren keresztül módosítjuk.

## 8. Későbbi AI-bővítés

Az AI csak egy opcionális szolgáltatóadapter lehet, amely strukturált mélység-, maszk- vagy rétegjavaslatot ad vissza. A core nem függhet tőle. AI-hiba, hiányzó kapcsolat vagy kikapcsolt AI esetén a JS pipeline teljesen használható marad.
