# D – Textúra és UV fejlesztési állapot

Frissítve: 2026-12-30. Aktív ág: `feature/multicolor-3mf`.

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
- Az AO lightmap külön bake-elhető; az UV2 generálás önmagában nem indít automatikus bake-et. A mip-bleeding auditot lásd lent.
- Az export OBJ + MTL ZIP-csomag; az OBJ a geometria, normál, UV és anyag-hozzárendelések megőrzésére szolgál. Egy base-color textúra csomagolható (`map_Kd`); importált MTL/glTF textúrák képadatai továbbra sem töltődnek be.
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

A D szakasz részben implementált. A chart unwrap, UV2 atlasz és BVH AO motor unit/regressziós tesztekkel rendelkezik; a Bambu Studio elfogadási próba és a nagy hálós benchmark még hiányzik.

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
- A mip-safe padding továbbra is szoftveres UV2 atlasz clamp és dilation ellenőrzés. A Bambu Studio textúraimport elfogadási tesztje még hátravan.

## GPU mip-bleeding audit (2026-12-30)
- `js/texture/mipBleedAudit.js`: a chartazonosítókat 0/255 bitsíkokként írja az atlaszba, majd a háromszögélek mentén legfeljebb fél texelenként mér. Az eltérés az idegen vagy üres texelek súlya. `js/texture/gpuMipSampler.js` ugyanezt a mintalistát a driver saját `generateMipmap` és bilineáris szűrésével olvassa; a CPU-referencia összehasonlítási alap. Szoftveres renderer nem számít valós GPU-nak.
- Javított hiba: a „Fény bake” nem adta át a `mipLevels` értéket, ezért a gutter csak 4 texel volt.
- Javított hiba: a bakerek `resolution-1` skálával raszterizáltak, ami legfeljebb 1 texeles eltolást okozott a GPU texelközéppontjaihoz képest.
- Mérés Intel HD Graphics (0x0A16, D3D11) GPU-n, 6 chartos dobozon, irányított fény bake-kel: helyes gutterrel 256 és 1024 px-en minden vizsgált mip-szinten 0 szennyezett minta; a régi beállítással a 3. szinten 56,9% legnagyobb idegen súly. Ez a mérés a sampler beágyazott, egyenértékű változatával és a `7c422d2` bakerével futott, tehát a texelközéppont-javítás és az AO bake előtti állapottal. Az UV Inspector „GPU mip-ellenőrzés” gombja a végleges kódot méri.
- Az audit a lightmap atlaszt vizsgálja. A renderernek továbbra is a `mipLevels` értékre kell korlátoznia a mip-láncot.

## Bambu Studio textúraimport
- A Bambu Studio 2.7.1-től OBJ, glTF, GLB és FBX textúrát alakít színfestéssé; egyetlen textúra ajánlott. 3MF nincs a támogatott textúraformátumok között. Forrás: https://wiki.bambulab.com/en/software/bambu-studio/texture-to-color
- `js/texture/materialTexture.js`: `material.baseColorTexture = {filename, mimeType, data}`. Az OBJ-exporter ezt `map_Kd` hivatkozással és kísérőfájlként írja ki; a `weldPositions` opció az UV-varratoknál is zárt hálót ad. A glTF/GLB és a 3MF export a textúrát egyelőre kihagyja, és figyelmeztet.
- `js/texture/textureAcceptanceModel.js`: 40×30×20 mm-es zárt tesztdoboz hat színnel és aszimmetrikus F jelekkel. Az UV Inspectorból letölthető.
- Első kézi próba (2026-12-30): a textúra, az UV-kiosztás és az F-ek iránya a látott oldalakon helyes. Az oldalanként 2 háromszögből álló dobozon viszont a színhatár fűrészfogas lett, „196 szín” kevert átmenettel, és a 6-os színszám kevés volt a 7 színhez. Következtetés a képből: a Bambu háromszögenként egy színt vesz fel. Ezért a tesztdoboz most 24×24-es rácsú oldalakat kapott, a színhatárokra eső élekkel.
- **Nyitott:** az új tesztdoboz próbája 7 színnel, és tetszőleges textúránál a háló színhatár menti felosztása. Elvárt: 40×30×20 mm, nincs hálóhiba, felül piros, alul fehér, elöl kék, hátul zöld, jobbra sárga, balra lila, minden F olvasható.

## Ismert hiba
- Az `unwrapUvCharts` csak a szomszédos lapok szögét nézi, ezért egy 24 oldalú henger palástját egy chartba vonja. A síkvetítés átfed, és az UV2 atlasz hibával leáll. Kerülő megoldás: kisebb `angleThresholdDegrees`.

További tesztek: `tests/mip-bleed-audit.test.js`, `tests/texture-export.test.js`, `tests/browser/uv-gpu-texture-acceptance.spec.js`.


## 2026-12-31 – egységes munkafolyamat és menüintegráció

- Új közös belépési pont: `texture-optimization.html`; a fő katalógusban `Textúra és optimalizálás munkafolyamat` néven érhető el.
- A munkafolyamat három egymásra épülő lépésbe rendezi a kész eszközöket: (1) UV/unwrap/atlasz/lightmap/AO, (2) hálótisztítás/decimálás/LOD/impostor, (3) formátumkonverzió és veszteségellenőrzés.
- A UV Inspector, 3D optimalizáló és kötegelt konverter továbbra is saját, külön Studio-oldalon fut; a közös munkatér automatikus projekt- és asset-átadása még nincs implementálva. A hub ezt a korlátot a felhasználó felé egyértelműen jelzi.
- A menüben a már létező UV bake/atlasz és mesh optimalizálási funkciók élőként jelennek meg; a nem létező Scene Profiler és általános glTF/GLB asset-optimalizáló továbbra is tervezett.
- A Bambu Studio textúraimport és a 3MF textúra round-trip korlátja változatlan: a hub nem hirdet teljes textúra-3MF exportot.
