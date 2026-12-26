# D – Textúra és UV fejlesztési állapot

Frissítve: 2026-12-26. Aktív ág: `feature/multicolor-3mf`.

## Elkészült első implementációk

- `js/texture/uvToolkit.js`: UV0 adatellenőrzés, tartomány, degenerált háromszögek, bounded háromszög-overlap audit.
- `js/texture/uv2Atlas.js`: külön UV2/TEXCOORD_1 lightmap atlasz koordinátákat generál; a gutter pixelben megadott, célfelbontásból normalizált (mip-chain-safe padding még nincs); a bake előtt UV2 háromszög-átfedés és degenerált UV háromszög auditot futtat, hibás vagy részleges audit esetén leáll. Meglévő UV0-t megőrzi. A Generic Asset szerződés, Three.js adapter és glTF/GLB exporter is továbbviszi az UV2 csatornát. Az Export Manager a hiányzó UV2-t külön képességhiányként jelzi. A jelenlegi per-face chart módszer sok seamet eredményez.
- `js/texture/ambientOcclusionBaker.js`: bounded hemisphere-ray AO bake. A bemeneti geometria, indexek, normálok és UV2 csatorna validált. Ray-budget kimerüléskor `incomplete`, `processedVertices` és `unprocessedVertices` jelentés készül; a nem feldolgozott csúcsok semleges AO=1 értéket kapnak, így nem jelennek meg hamis fekete foltként. A jelenlegi ray/triangle keresés lineáris, BVH nélkül.
- `js/texture/ambientOcclusionBaker.js`: bounded, determinisztikus hemisphere-ray mintavételezésből AO lightmapet raszterizál UV2-re. Ray/triangle tesztlimitet használ, kimerüléskor `incomplete` státuszt ad; ez nem path tracer.
- `js/texture/lightmapBaker.js`: UV2 koordinátákon CPU raszterizálással ambient + egy irányított Lambert-fény lightmapet készít; az UV Inspector előnézetet és PNG/JSON ZIP mellékletet ad. A directional bake nem ray-traced. Külön AO baker már van, bounded hemisphere-ray mintavételezéssel. Nincs több-bounce GI, material albedo vagy normálmap-integráció. A bake után bounded, négyirányú texel-dilatációt alkalmaz, de mip-szintenkénti gutter még nincs.
- `js/texture/planarUvUnwrap.js`: hiányzó UV0 esetén determinisztikus, háromszögönkénti planar unwrap, majd atlaszcsomagolás. Ez biztonságos fallback, de minden háromszög külön sziget, így a textúra-folytonosságot nem őrzi meg.
- `js/texture/uvIslandPacker.js`: UV-sziget felismerés a geometriai közös élek és folytonos UV-koordináták alapján; determinisztikus, paddinget tartó, tengelypárhuzamos befoglaló téglalapokon alapuló shelf packing.
- A packer az island határokon csúcsokat duplikál, hogy az egymástól független szigetek UV-transzformációja ne írja felül a közös forráscsúcsot. A pozíciók, normálok, vertex színek, háromszögindexek és triangle material hivatkozások megmaradnak.
- Az UV Inspector felület elindíthatja az UV-szigetek csomagolását, majd OBJ + MTL ZIP-csomagként exportálhatja a módosított assetet.

## Ismert korlátok

- Az automatikus unwrap jelenlegi fallbackje per-face planar: nem angle-based chart unwrap, minden háromszög külön sziget és seam. Nem alkalmas automatikusan folytonos, organikus textúrázásra.
- A packing axis-aligned bounding rectangle shelf algoritmus, nem polygon packing; a helykihasználás nem optimális, a forgatás nincs bekapcsolva.
- A padding UV atlasz koordinátaegységben értendő. Nem számol texel alapú paddinget vagy texture bleedinget.
- Az UV2 koordináta-atlasz már generálható, de AO bake-et, irányított fény bake-et vagy környezeti megvilágítás bake-et még nem készít. A texel-szintű padding és bleeding-ellenőrzés továbbra hiányzik.
- Az export OBJ + MTL ZIP-csomag; az OBJ a geometria, normál, UV és anyag-hozzárendelések megőrzésére szolgál. Textúrafájlok automatikus csomagolása továbbra nincs teljesen kezelve.
- Nagy hálókra vonatkozó memória- és browser benchmark még szükséges.

## Tesztek

- `tests/uv-toolkit.test.js`
- `tests/uv-island-packer.test.js`
- `tests/planar-uv-unwrap.test.js`\n- `tests/uv2-atlas.test.js`
- `tests/lightmap-baker.test.js`
- `tests/ambient-occlusion-baker.test.js`
- `tests/gltf-exporter.test.js`: TEXCOORD_1 exportellenőrzés
- `tests/export-manager.test.js`: UV2 capability planning
- A `test:texture` script szintaxisellenőrzést és mindkét UV tesztcsomagot futtatja.

A D szakasz ezért részben implementált; UV unwrap, UV2/lightmap és textúra bake nem jelölhető késznek.
