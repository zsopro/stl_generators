# MAIS – Assembly Data Contract 2.0
Dátum: 2026-12-15
Állapot: specifikáció és első kompatibilis implementáció
Repository: `zsopro/stl_generators`
Branch: `feature/multicolor-3mf`

## 1. Cél
Az Assembly Data Contract a formátumfüggetlen belső adatnyelv az importálók, a Model Assembly Inspector & Selector, a Quality Assessment Engine, a Studio-szerkesztők és az exportálók között. Egyetlen adapter sem adhat át saját, csak általa értelmezhető assembly-struktúrát a központi folyamatnak.

## 2. Alapelvek
- Az eredeti forrásfájl és annak azonosítói visszakövethetők maradnak.
- Az importálás nem módosíthatja a forrásfájlt vagy az eredeti geometriai puffereket.
- A komponens/node és a geometria külön fogalom: több node hivatkozhat ugyanarra a geometryId-ra (instancing).
- A lokális és világtranszformáció külön tárolandó.
- A mátrix 16 elemű, column-major sorrendű, glTF/WebGL-kompatibilis.
- A koordináták forrás-egységben maradnak; az egység és a normalizált cél-egység külön mező.
- A hiányzó forrásadatot unknown/null értékkel kell jelezni, nem szabad kikövetkeztetni.
- A formátumvesztés és a nem támogatott tartalom explicit warning/capability mezőben jelenik meg.

## 3. Dokumentum szintű mezők
| Mező | Jelentés |
|---|---|
| contractVersion | A szerződés verziója |
| id, name | Belső assembly azonosító és név |
| source | Eredeti fájl és formátum metaadatai |
| components | Scene node-ok / assembly komponensek |
| geometries | Újrafelhasználható geometria-erőforrások |
| materials | Anyagdefiníciók |
| textures | Textúra-erőforrás metaadatok/referenciák |
| roots | Gyökérkomponensek azonosítói |
| warnings | Veszteségek, korlátozások és importfigyelmeztetések |
| metadata | Bővíthető, névterezett kiegészítő adatok |

## 4. Source mezők
Kötelezően normalizált mezők: name, format, sizeBytes, unit, normalizedUnit, coordinateSystem, upAxis, handedness, checksum, capabilities.
A capabilities jelzi, hogy a forrásformátum/adapter natívan megőrizte-e a hierarchiát, transzformációkat, anyagokat, textúrákat és példányosított geometriát. A false nem azt jelenti, hogy a formátum nem képes rá, hanem hogy az adott adapter nem szolgáltatta vagy nem őrizte meg.

## 5. Component mezők
- id: egyedi dokumentumon belüli azonosító.
- name, kind: megjelenítési név és node-típus (node, mesh, instance, group, camera, light vagy adapter-specifikus típus).
- parentId, childIds: kölcsönösen konzisztens hierarchia.
- transform: localMatrix, worldMatrix, matrixConvention, opcionális translation/rotation/scale.
- geometry / geometryId: inline geometria a kompatibilitásért, vagy közös geometria-erőforrásra mutató hivatkozás.
- bounds: min/max/size forrás koordinátarendszerben.
- materialIds: anyag-hozzárendelések.
- triangleCount, vertexCount: ismert geometriai számlálók; nem ismert értéknél az adapternek explicit módon kell kezelnie a hiányt.
- visible, selectable: felhasználói nézet és kijelölhetőség.
- sourceRef: eredeti formátum objektum-/node-/resource-/build-item azonosítói.
- metadata: névterezett adapteradatok, amelyek nem veszhetnek el export vagy round-trip során.

## 6. Geometria, anyag és textúra
A geometria lehet inline (positions + indices) vagy a geometries táblában tárolt, geometryId-val hivatkozott erőforrás. A pufferek validálása ellenőrzi a koordináták végességét, a háromszögindexeket és a tömbhosszak oszthatóságát.
Az anyag megőrizheti a baseColor, metallicFactor, roughnessFactor, opacity, doubleSided, textureIds és adapter-specifikus metaadatokat. A textúra rekord metaadatot és forrásreferenciát tárol; az adapter nem tölthet le automatikusan külső URL-t.
A textúra URI önmagában nem jogosít hálózati lekérésre. Külső erőforrások csak explicit, biztonságos importfolyamaton keresztül oldhatók fel.

## 7. Hierarchia és transzformáció
- Minden id egyedi.
- Minden parentId/childId létező komponensre mutat.
- A szülő-gyermek kapcsolatoknak kölcsönösen egyezniük kell.
- Ciklus nem megengedett.
- localMatrix a szülőhöz viszonyított, worldMatrix a scene gyökeréhez viszonyított transzformáció.
- Az adapter felelős a worldMatrix helyes kiszámításáért; a contract validálja a mátrix alakját és véges értékeit, de nem találgatja a forrás transzformációit.

## 8. Formátumadapter-követelmények
- 3MF: package resources, object/component graph, build items, transformok, pid/pindex és szín/anyag-hozzárendelések megőrzése.
- glTF/GLB: scene, node, mesh, primitive, accessor, material, texture és node instancing megőrzése; a node fa nem olvasztható össze.
- OBJ: o/g csoportok, face-ek, usemtl, MTL és relatív indexek kezelése; a csoporthatárok maradjanak meg.
- PLY: vertex/face elemek, attribútumok, szín és tulajdonság-metaadatok megőrzése.
- STL: nincs szabványos név/hierarchia/anyag. Kapcsolódó héjak csak topológiai vagy geometriai heurisztikával választhatók szét; az eredmény heurisztikus jellegét jelezni kell.

## 9. Visszafelé kompatibilitás
A v1 mezők (id, name, source, components, materials, roots, warnings, metadata, parentId, childIds, transform.localMatrix/worldMatrix, bounds, geometry, materialIds) továbbra is támogatottak. Az új mezők opcionálisak. A v1 dokumentum a v2 normalizálóval beolvasható, a kimenet contractVersion értéke 2.0.0.

## 10. Tesztelési kapuk
- Contract unit tests: mezőnormalizálás, v1 kompatibilitás, ID-k, hierarchia, ciklus, transzformáció, geometria-index, anyag/textúra/geometry referenciák.
- Adapter fixtures: valós többobjektumos 3MF, glTF/GLB, OBJ, PLY, STL.
- Round-trip: import → select → editor payload → export → reimport, azonosítható geometria, hierarchia, transzformáció és anyagmegőrzéssel.
- A szakasz csak akkor kész, ha automatizált teszt és valós fájlos ellenőrzés is sikeres.

## 11. Nyitott implementációs tételek
A v2 contract az adatok tárolási és validációs keretét adja. Nem helyettesíti a formátumspecifikus parser-eket, a világtranszformáció kiszámítását, a textúrák biztonságos feloldását vagy az exportálókat. Ezek az M1–M9 feladatlistán maradnak.
