# D – Textúra és UV fejlesztési állapot

Frissítve: 2026-12-26. Aktív ág: `feature/multicolor-3mf`.

## Elkészült első implementációk

- `js/texture/uvToolkit.js`: UV0 adatellenőrzés, tartomány, degenerált háromszögek, bounded háromszög-overlap audit.
- `js/texture/uv2Atlas.js`: külön UV2/TEXCOORD_1 lightmap atlasz koordinátákat generál; a mip-safe gutter a célzott mip-szinthez skálázódik (`effectivePaddingPixels = paddingPixels × 2^mipLevels`), a renderer mip-láncát ehhez a szinthez kell korlátozni. Az UV2 átfedés- és degeneráció-audit hibánál blokkol; a meglévő UV0-t megőrzi. A Generic Asset, Three.js adapter és glTF/GLB exporter továbbviszi az UV2-t.
- `js/texture/ambientOcclusionBaker.js`: determinisztikus BVH-val gyorsított, bounded hemisphere-ray AO bake. A bemeneti geometria, indexek, normálok és UV2 csatorna validált; a BVH csomópontszáma és a ray/triangle tesztek száma jelentésbe kerül. Ray-budget kimerüléskor `incomplete`, `processedVertices` és `unprocessedVertices` készül; a nem feldolgozott csúcsok semleges AO=1 értéket kapnak. A texel-dilatáció a megadott mip-szinthez méretezett.
- `js/texture/ambientOcclusionBaker.js`: bounded, determinisztikus hemisphere-ray mintavételezésből AO lightmapet raszterizál UV2-re. Ray/triangle tesztlimitet használ, kimerüléskor `incomplete` státuszt ad; ez nem path tracer.
- `js/texture/lightmapBaker.js`: UV2 koordinátákon CPU raszterizálással ambient + egy irányított Lambert-fény lightmapet készít; az UV Inspector előnézetet és PNG/JSON ZIP mellékletet ad. A padding `mipLevels` szerint `paddingPixels × 2^mipLevels` méretűre nő; a renderer mip-láncát a megadott szintre kell korlátozni. A directional bake nem ray-traced, nincs több-bounce GI, material albedo vagy normálmap-integráció. Külön AO baker is van bounded hemisphere-ray mintavételezéssel.
- `js/texture/chartUvUnwrap.js`: szomszédos háromszögek normálszög-alapú chartokra bontása, chartonkénti determinisztikus síkbeli vetítés, majd paddingelt atlaszcsomagolás. A chartméret és szögküszöb paraméterezhető. A chart-bontás és az atlaszpacker a mesh-azonosítót, metaadatokat, teljes anyagtáblát és háromszög-anyaghivatkozásokat is megőrzi; erre külön regressziós teszt készült. Ez nem conformal/LSCM unwrap; erősen görbült chartokon torzulás maradhat.
- `js/texture/planarUvUnwrap.js`: megmaradt konzervatív, háromszögönkénti fallback.
- `js/texture/uvIslandPacker.js`: UV-sziget felismerés a geometriai közös élek és folytonos UV-koordináták alapján; determinisztikus, paddinget tartó, tengelypárhuzamos befoglaló téglalapokon alapuló shelf packing.
- A packer az island határokon csúcsokat duplikál, hogy az egymástól független szigetek UV-transzformációja ne írja felül a közös forráscsúcsot. A pozíciók, normálok, vertex színek, háromszögindexek és triangle material hivatkozások megmaradnak.
- Az UV Inspector felület elindíthatja az UV-szigetek csomagolását, majd OBJ + MTL ZIP-csomagként exportálhatja a módosított assetet.

## Ismert korlátok

- A chart unwrap síkbeli vetítéses közelítés, nem conformal/LSCM megoldás; erősen görbült felületeken kisebb chartok vagy fejlettebb solver szükséges.
- A packing axis-aligned bounding rectangle shelf algoritmus, nem polygon packing; a helykihasználás nem optimális, a forgatás nincs bekapcsolva.
- A mip-safe gutter csak a beállított mipLevels tartományra garantál helyet; a renderernek ehhez kell korlátoznia a mip-láncot. A teljes mip-piramisra nem lehet korlátlan szigetfüggetlenséget garantálni.
- Az AO lightmap külön bake-elhető; az UV2 generálás önmagában nem indít automatikus bake-et. A teljes texture bleeding vizsgálat és a mip-szintek tényleges GPU-s vizuális ellenőrzése még hiányzik.
- Az export OBJ + MTL ZIP-csomag; az OBJ a geometria, normál, UV és anyag-hozzárendelések megőrzésére szolgál. Textúrafájlok automatikus csomagolása továbbra nincs teljesen kezelve.
- Nagy hálókra vonatkozó memória- és browser benchmark még szükséges.

## Tesztek

- `tests/uv-toolkit.test.js`
- `tests/uv-island-packer.test.js`
- `tests/planar-uv-unwrap.test.js`
- `tests/chart-uv-unwrap.test.js`
- `tests/uv2-atlas.test.js`
- `tests/lightmap-baker.test.js`
- `tests/ambient-occlusion-baker.test.js`
- `tests/gltf-exporter.test.js`: TEXCOORD_1 exportellenőrzés
- `tests/export-manager.test.js`: UV2 capability planning
- A `test:texture` script szintaxisellenőrzést és az UV, chart unwrap, atlasz, lightmap és AO regressziós teszteket futtatja.

A D szakasz részben implementált. A chart unwrap, UV2 atlasz és BVH AO motor unit/regressziós tesztekkel rendelkezik; a tényleges GPU mip-level vizuális ellenőrzés, teljes bleeding audit és nagy hálós benchmark még hiányzik.

## UV distortion audit
- `auditUvDistortion(mesh)` összehasonlítja a 3D háromszögek és az UV-háromszögek sarokszögeit, területarányait és a charton belüli relatív terület-skálázás szórását.
- Jelenti a legnagyobb és átlagos szöghibát, a min/max terület-skálát, az area-scale arányt és a degenerált UV háromszögeket.
- A mérés nem minősíti automatikusan gyártásra alkalmasnak az UV-kat; a küszöböket a textúrafelbontás és a célanyag alapján kell meghatározni.
- Regresszió: `tests/chart-uv-unwrap.test.js` lefedi az ideális síkbeli és szándékosan nyújtott UV-háromszöget.
## LSCM conformal unwrap
- `js/texture/lscmUvUnwrap.js` LSCM least-squares conformal map solvert ad egy összefüggő, manifold, egyetlen peremhurokkal rendelkező topológiai diskhez.
- `js/texture/lscmChartUnwrap.js` normálfolytonosság alapján chartokra bont, minden egyperemű disk charton LSCM-et futtat, a többperemű vagy nem támogatott chartokat jelentett planar fallbackkal kezeli, majd az összes szigetet 0–1 UV atlaszba csomagolja.
- Háromszögönkénti Cauchy–Riemann energiát épít fel, két távoli peremcsúcsot rögzít, majd mátrixmentes diagonális előkondicionált conjugate-gradient megoldást futtat.
- A UV 0–1 tartományba normalizálódik; a jelentés tartalmazza a reziduumot, iterációkat, megfordult és degenerált UV háromszögeket.
- Zárt felületet, több peremhurkot, nem-manifold vagy többkomponensű bemenetet a solver elutasít; ezeket előbb chartokra kell bontani.
- Regresszió: `tests/lscm-uv-unwrap.test.js`, a `test:texture` része.

## UV Inspector UI
- A `uvIslandPacker.js` és a `chartUvUnwrap.js` nagy hálók esetén nem használ argumentum-spread alapú tömbminimumot/-maximumot; a UV-sziget- és atlaszhatár-mérések iteratívak. Regresszió: 42 000 háromszögből álló összefüggő UV-sziget.
- `uv-inspector.html` kapott külön „LSCM konformális unwrap · disk” műveletet; a `uvInspectorStudio.js` minden mesh-re tranzakciósan futtatja a disk-LSCM-et, majd a szöghiba-auditot is megjeleníti.
- Ha egy mesh zárt, több peremhurkos vagy több komponensű, az LSCM nem módosítja az eredeti assetet; egyértelműen visszautasítja, és a felhasználó a meglévő chart/per-face unwrap módot használhatja.
- A mip-safe padding továbbra is szoftveres UV2 atlasz clamp és dilation ellenőrzés. Valós GPU-driver/mipmap bleeding vizsgálat és Bambu Studio textúraimport elfogadási teszt még külön célhardveres validáció.
