# MAIS – M0–M9 fejlesztési terv és megvalósítási napló

Utolsó frissítés: 2026-12-15
Repository: `zsopro/stl_generators`
Branch: `feature/multicolor-3mf`

## Közös alap – Assembly Data Contract 2.0
- [x] Formátumfüggetlen v2 specifikáció létrehozása.
- [x] v1 bemeneti mezők kompatibilitásának megtartása.
- [x] Column-major 4×4 transzformációs konvenció rögzítése.
- [x] Component és újrafelhasználható geometry/instance szétválasztása.
- [x] Source coordinate/unit/capability mezők.
- [x] PBR material és texture referencia mezők.
- [x] Hierarchia, geometria, anyag és textúra referencia-validáció.
- [ ] Adapterek teljes átállítása v2-re.
- [ ] Valós többformátumos fixture- és round-trip teszt.

## M0 – Felmérés és integrációs tervezés
- [x] Meglévő importadapterek és mesh-diagnosztika felmérése.
- [x] Integrációs pont és meglévő korlátok dokumentálása.
- [ ] Böngészős, valós fájlokkal végzett teljes integrációs audit.

## M1 – Formátumfelismerés
- [x] Meglévő formátum-regiszter újrafelhasználása.
- [x] GLB magic-byte és fejlécméret-ellenőrzés.
- [x] STL ASCII/bináris, PLY, OBJ és glTF tartalomalapú előzetes felismerése.
- [x] Kiterjesztés és felismerhető tartalom eltérésének elutasítása.
- [x] 3MF ZIP-konténer felismerése; a belső OPC/3MF validációt a meglévő importáló végzi.
- [ ] Valós, sérült és határeset formátum-fixture tesztek; teljes M1 lezáró audit.

## M2 – Belső szerkezet feltérképezése
- [x] Közös inspector belépési pont.
- [ ] 3MF package/resource/build gráf natív feldolgozása.
- [ ] glTF/GLB scene/node/mesh/primitive leképezése.
- [ ] OBJ object/group/MTL határok megőrzése.
- [ ] PLY elemek és attribútumok külön kezelése.

## M3 – Assembly és hierarchia
- [x] Contract szintű parent/child és transzformációs mezők.
- [x] STL vertex-kapcsolt komponensfelbontás alapja.
- [ ] 3MF és glTF/GLB hierarchia/instancing adapter.
- [ ] Transzformációszámítás és ciklus/mélység/duplikáció ellenőrzés adapterenként.

## M4 – Metaadatok
- [x] Alap geometriai metaadatok.
- [x] Contract szintű PBR material, texture és source coordinate mezők.
- [ ] Adapterek teljes szín-, textúra-, UV-, normál- és egységadat-megőrzése.

## M5 – Előnézet
- [x] Helyi canvas-alapú kártya-előnézet.
- [ ] Anyag-/színhelyes miniatűr, textúra és nagy modell worker pipeline.
- [ ] Kijelölt alkatrész 3D nézetben kiemelése.

## M6 – Kiválasztó
- [x] Egyedi/többszörös kijelölés, összes kijelölése/törlése, snapshot.
- [x] Alkatrésznév szerinti kliensoldali keresés.
- [ ] Típus-/anyag-/szín szerinti szűrés, csoportos és inverz kijelölés, akadálymentességi audit.

## M7 – Editor routing
- [x] Editorfüggetlen callback és adapter-regiszter alap.
- [ ] Valós Studio-regiszter integráció.
- [ ] Geometria/anyag/transzformáció round-trip.

## M8 – Reassembly és export
- [x] Kiválasztási snapshot és forrást nem módosító származtatott assembly alap.
- [ ] 3MF külön objektumos export, STL/OBJ export és veszteségjelzés.
- [ ] Reimport és round-trip összehasonlítás.

## M9 – Tesztelés és stabilizálás
- [x] Contract v2 egységtesztek hozzáadva.
- [ ] Minden tesztcsomag tényleges futtatása és CI-eredmény ellenőrzése.
- [ ] Valós 3MF/OBJ/GLB fixture tesztek.
- [ ] Browser/WebGL/mobil és Bambu Studio kompatibilitási tesztek.

## Készültségi szabály
Egy szakasz csak akkor jelölhető késznek, ha az implementáció, integráció, automatizált teszt és valós fájlos ellenőrzés is sikeres. A specifikáció vagy tesztfájl megléte önmagában nem jelent kész funkciót.
