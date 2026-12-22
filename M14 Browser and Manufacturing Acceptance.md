# M14 – Böngészős és gyártási elfogadási tesztek

## M11–M13 kiterjesztett CAD elfogadás – 2026-12-22

A friss M11–M13 fejlesztési kör a korábbi korlátozásokat ténylegesen bővítette:
- M11: compoundPath szerkesztő több külső kontúrral és furattal; validálás mentés előtt; forrásrevízió-változás és 3D mesh újragenerálás.
- M12: többkontúros Sketch v1, téglalap és 48 szegmenses kör primitív, furatkontúr, további méret- és geometriai kényszerek, kényszerlista.
- M13: külön forrásprofil választható minden Loft állomáshoz; a valós profilkontúrok megjelennek az előnézetben.

Új/átírt elfogadási tesztek:
- M11: külső kontúrhoz furat hozzáadása, furatpont mozgatása, forrásmentés, mesh újragenerálás.
- M12: téglalap + körfurat compound Sketch, méretkényszer, solve és Manifold WASM extrudálás.
- M13: két külön forrásprofil két Loft állomáshoz, külön Z és méretarány, validált test.
- Unit: M11 többgyűrűs regenerátor; M12 midpoint/ΔX/ΔY/angle/point-on-line/symmetry; M13 eltérő forrásprofilú Loft integráció.

A CI eredményeket a friss commitokra kell ellenőrizni; a korábbi 11/11 M14 eredmény nem bizonyítja az új tesztek sikerét. A fizikai Android-eszközös tapintási teszt, a Bambu Studio próbaszeletelés és a tényleges nyomtatás továbbra is külső manuális elfogadási lépés.
