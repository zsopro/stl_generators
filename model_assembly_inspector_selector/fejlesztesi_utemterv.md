# MAIS – M0–M9 fejlesztési terv és megvalósítási napló

Utolsó frissítés: 2026-12-15
Repository: `zsopro/stl_generators`
Branch: `feature/multicolor-3mf`

## M0 – Felmérés és integrációs tervezés
- [x] Meglévő importadapterek felmérése: STL, 3MF, OBJ, PLY, glTF, GLB.
- [x] Meglévő mesh-diagnosztika és javítási motor azonosítása.
- [x] Meglévő korlátok rögzítése: a 3MF komponensek bizonyos esetekben összeolvadnak; OBJ/PLY/glTF importadapterek közös hálóvá alakítanak.
- [x] Külön modulmappa és adapteres integrációs pont kijelölése.
- [ ] Böngészős, valós fájlokkal végzett teljes integrációs audit.

## M1 – Formátumfelismerés
- [x] Meglévő formátum-regiszter újrafelhasználása.
- [x] Ismeretlen kiterjesztés elutasítása.
- [ ] Tartalom-alapú magic-byte felismerés minden formátumhoz.
- [ ] Kiterjesztés és tényleges tartalom eltérésének validálása.

## M2 – Belső struktúra feltérképezése
- [x] Közös inspector belépési pont.
- [x] Import adapter eredményének normalizálása.
- [ ] 3MF package/resource/build gráf natív, különálló objektumokkal.
- [ ] glTF/GLB scene/node/mesh/primitive natív leképezése.
- [ ] OBJ object/group és MTL fájlkapcsolatok megőrzése.
- [ ] PLY elemek és attribútumok külön kezelése.

## M3 – Assembly és hierarchia
- [x] Contract mezők: id, parentId, childIds, localMatrix, worldMatrix.
- [x] STL különálló, vertex-kapcsolt komponenseinek felbontása.
- [ ] 3MF build item és komponensfa különálló objektumként.
- [ ] glTF node-instancing és transzformációs gráf.
- [ ] Ciklus-, mélység- és duplikált hivatkozás-ellenőrzés az adapterekben.

## M4 – Metaadatok
- [x] Vertex-, háromszögszám és befoglaló méret a komponensekhez.
- [x] Anyagazonosítók és általános metaadatmező.
- [ ] Anyag-/szín-hozzárendelések teljes komponensszintű megőrzése.
- [ ] Textúra- és koordinátarendszer-metaadatok.
- [ ] Egységkonverzió és forrásfigyelmeztetések formátumonként.

## M5 – Előnézet
- [x] Helyi canvas-alapú kártya-előnézet.
- [x] Alkatrészkártyákon név, háromszögszám és méret.
- [ ] Anyag- és színhelyes miniatűr.
- [ ] Nagy modellekhez worker/offscreen thumbnail pipeline.
- [ ] Kijelölt alkatrész 3D nézetben történő kiemelése.

## M6 – Kiválasztó
- [x] Egyedi kijelölés.
- [x] Összes kijelölése / törlése.
- [x] Kiválasztott darabszám.
- [x] Kiválasztás snapshot.
- [ ] Keresés, szűrés, csoportos kijelölés, inverz kijelölés UI.
- [ ] Billentyűzetes és képernyőolvasós teljes akadálymentességi audit.

## M7 – Editor routing
- [x] Callback-alapú, editorfüggetlen átadási pont.
- [ ] Valós Studio-regiszterhez kötött editor routing.
- [ ] Geometry/material/transform transfer round-trip teszt.
- [ ] Több editor és több komponens közötti állapotkezelés.

## M8 – Reassembly és export
- [x] A kiválasztás azonosítóit és az eredeti assembly referenciáját hordozó snapshot.
- [ ] Kiválasztott részekből új assembly felépítése.
- [ ] 3MF build/resource export külön objektumokkal.
- [ ] STL/OBJ export és formátumvesztési figyelmeztetés.
- [ ] Reimport és round-trip összehasonlítás.

## M9 – Tesztelés és stabilizálás
- [x] Contract validációs tesztek.
- [x] STL komponensszétválasztás tesztje.
- [x] Kiválasztási műveletek tesztje.
- [x] Kártyás UI és figyelmeztetések statikus tesztje.
- [ ] Valós 3MF/OBJ/GLB fixture tesztek külön objektumokkal.
- [ ] Browser/WebGL és mobil tesztek.
- [ ] Bambu Studio kompatibilitási és export round-trip tesztek.

## Megvalósítási státusz
Az M0–M9 teljes fejlesztési kerete és az első működő, tesztelhető MAIS alap elkészült, de a teljes M0–M9 funkcionális készültség NINCS elérve. A kipipált elemek csak a felsorolt konkrét implementációt jelentik. A fennmaradó formátumspecifikus adapterek és a valós Studio/export integráció külön fejlesztési feladatok.
