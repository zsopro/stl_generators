# A–C fejlesztési állapot és műszaki szerződések

Frissítve: 2026-12-26. Aktív ág: `feature/multicolor-3mf`.

Ez a dokumentum implementációs napló, nem lezárási nyilatkozat. Egy funkció csak a kapcsolódó tesztek, integráció és gyártási ellenőrzés után jelölhető késznek.

## A – Konvertálás

### Meglévő és ellenőrzött
- `importAny3DModel()` a `detectMeshImportFormatFromFile()` aszinkron, fájltartalom-alapú felismerőt hívja.
- A felismerő legfeljebb az első 64 KiB-ot olvassa be, és a teljes fájlméretet is figyelembe veszi a bináris STL ellenőrzésénél.
- A közvetlen importadapterek: STL/3MF a közös importútvonalon; OBJ, PLY, glTF és GLB dedikált parseren keresztül.
- A batch konvertáló létező API-ja fájlonként izolált hibakezelést, progress callbacket és abort támogatást ad.

### Nyitott elfogadási pontok
- Az import/export útvonalak teljes attribútum round-trip tesztje minden támogatott formátum-párra.
- Textúrák, assembly és anyagok tényleges megőrzésének exportált fájlokból történő visszaolvasásos ellenőrzése.
- STEP/IGES natív B-rep konverzióhoz továbbra is valódi CAD kernel szükséges; mesh export nem nevezhető natív CAD-konverziónak.
- Az adapter nélküli formátumok nem jelenhetnek meg támogatottként.
- OBJ és PLY export/import round-trip tesztek futnak. A PLY importer most már az opcionális alfa-csatornát is visszaadja RGBA vertex színként; az importált PLY színkomponensek normalizált 0–1 tartományban vannak.
- 3MF export/import round-trip teszt ellenőrzi a milliméteres geometriát és a háromszögönkénti anyagszínek megőrzését. A vertex színek 3MF Core kimenetben háromszög-anyag színekké átlagolódnak, tehát ez nem veszteségmentes vertex-color round-trip.

## B – 3D diagnosztika és minőségellenőrzés

### Meglévő és bővített
- Alap topológia: nyitott határélek, nem-manifold élek, winding konfliktusok, degenerált és duplikált lapok, komponensek.
- Felületi normál és előjeles térfogat diagnosztika.
- Korlátozott 3D önmetszés-keresés. Koplanáris eset vagy erőforráskorlát esetén az eredmény `incomplete`, nem pozitív.
- Falvastagság: kétirányú vertex-normal ray mintavétel, bounded mintaszám és háromszögteszt-keret.
- A falvastagság `pass` állapotához minden csúcs mintavétele és minden mintához találat szükséges. A hiányzó találat vagy a korlátozás túllépése `incomplete`.
- `js/meshUnitInference.js`: koordinátamódosítás nélküli mértékegység-javaslat, bizonytalansági értékkel. Alacsony bizonyosságnál nincs javasolt egység; mindig felhasználói megerősítés kell.

### Nyitott elfogadási pontok
- A mértékegység-inferencia csak heurisztikus jelzés; a modell kiterjedése önmagában nem bizonyítja az egységet.
- A falvastagság nem folytonos vastagságtérkép, nem kezeli bizonyítottan a nested shell-eket és nem helyettesíti a slicer falútvonalait.
- A teljes, robusztus koplanáris önmetszésvizsgálat nincs implementálva.
- Nyomtathatóság csak a printer/material profilhoz és gyártási folyamatra kalibrált ellenőrzések után igazolható.

## C – 3D optimalizálás

### Meglévő és bővített
- `optimizeGenericAsset()`: attribútumkímélő hálótisztítás; duplikált csúcsok, degenerált/duplikált lapok és nem használt csúcsok eltávolítása.
- `decimateGenericAsset()`: bounded-error térbeli csúcs-klaszterezés. Csak azonos normál/UV/szín attribútumú csúcsok vonhatók össze; anyag-hozzárendelés lap szinten megmarad. A tényleges csúcselmozdulást méri.
- A cél háromszögarány célérték, nem garantált eredmény. A geometriai csökkentés hiányát a jelentés jelzi.
- `generateMeshLods()`: egymástól független LOD asseteket állít elő a forrásból. A `ThreeViewport.setGenericAssetLods()` a közös viewerben integrálja a szinteket, perspektivikus kameránál képernyőpixel-alapú küszöbökkel; a viewport átméretezése és a kamera FOV változása közben a távolságküszöbök újraszámolódnak. Explicit world-distance küszöb is megadható.
- A worker üzenet API támogatja a cleanup, decimate és generate-lods műveleteket, progress callbackkel és megszakítással.
- A 3D Optimalizáló felület külön hálótisztítás, decimálás és LOD gombokat tartalmaz. LOD-generálás után a három szint külön kiválasztható előnézetre és exportálásra.

### Korlátozások
- A decimálás nem QEM edge-collapse és nem curvature-aware remeshing. Nem ígér topológiai vagy manifold megőrzést olyan összevonásoknál, amelyek eltávolítanak háromszögeket.
- A csúcselmozdulás korlát nem azonos a Hausdorff-felületeltérés korlátjával.
- A közös ThreeViewport képernyőtér-alapú LOD-váltása implementált; az instancing és draw-call optimalizáció még nincs integrálva. A 3D Optimalizáló saját nézetében szintén van automatikus képernyőméret-alapú választás.
- `meshImpostorBaker.js`: 4–32 nézetes, Fibonacci-gömb mintavételezésű átlátszó PNG sprite-atlasz készítése Three.js Object3D-ből; az azimutális és elevációs irányok a teljes gömböt lefedik. A Mesh Optimizer UI letölthető 8 nézetes atlaszt készít, majd a textúrát runtime `THREE.Sprite` impostorként telepíti a `THREE.LOD` utolsó, távoli szintjére. A kamera irányához legközelebbi atlasznézetet választja; a tile-UV-k egy pixeles belső margót kapnak és a mipmap ki van kapcsolva a szomszédos képkockák átszűrődésének elkerülésére. A távolságküszöb a viewport magasságából, FOV-ból és 24 px-es célméretből számolódik.
- `js/meshWorkingSetBenchmark.js`: a forrás és a generált LOD assetek CPU pufferigényét pontosan (typed array esetén), a GPU feltöltési és ideiglenes másolatokat becsléssel összesíti. A Mesh Optimizer LOD-generálás után megjeleníti a becsült csúcsterhelést. Ez determinisztikus pufferbecslés, nem valós eszköz-RAM/VRAM mérés; böngészőfolyamat- és driver-szintű memória benchmark továbbra is szükséges.

## Tesztelés és T14

A `tests/mesh-working-set-benchmark.test.js` ellenőrzi a CPU/GPU pufferbecslést és a méretformázást. A tesztfájlok bekerültek a `test:optimization`, `test:qae` és fő `npm test` láncba. A `mesh-lod-runtime.test.js` a world-distance és képernyőtér-alapú távolságküszöböket is ellenőrzi. A QAE Mesh Repair v5 már a nyomtathatósági elővizsgálat előtte/utána eredményét is összekapcsolja és megjeleníti a diagnosztikai panelen. Ismeretlen egység esetén a nyomtathatósági státusz `incomplete`. A 3D generator regression, QAE, M14 browser acceptance és további CI workflow-k az új commitokra elindultak.

A CI zöld státusza csak az adott workflow által ténylegesen lefuttatott teszteket igazolja. A Bambu Studio kompatibilitás, a fizikai nyomtatás, a valós lézergép és a nagy modellre vonatkozó eszközprofilos teljesítményteszt külön elfogadási környezetet igényel.

## Következő végrehajtási sorrend

1. A–C új CI futások hibáinak javítása, tesztlogokkal.
2. A attribútum round-trip és export-visszaolvasás automatizálása.
3. B shell-szintű validáció, robusztus koplanáris vizsgálat és printer/material profilhoz kötött elfogadás.
4. C decimálás további geometriai hibamérése és UI-szintű LOD-eredményválasztás.
5. A–C browser acceptance, mobil/érintés és nagy háló tesztek.
6. T14 teljes regresszió, Bambu Studio és gyártási elfogadás.


## C – Runtime LOD és impostor kiegészítés

- `js/meshImpostorBaker.js` determinisztikus, 4–32 nézetes, átlátszó PNG sprite-atlasz rögzítést kínál meglévő Three.js Object3D-ből.
- Mesh Optimizer UI 8 nézetes atlaszt exportál letölthető PNG-ként, a jelentésben forrás bounding box és atlasz-paraméterek.
- Tesztek: `tests/mesh-impostor-baker.test.js` (nézetirányok), valamint M14 browser exportteszt.
- Korlát: a runtime impostor szín-alapú billboard, nem depth/normal impostor; nincs parallax-korrekció, árnyék- és occlusion-megőrzés, és a 24 px-es váltási küszöb jelenleg fix alapérték. A böngészős elfogadási teszt az atlasz exportját és a runtime LOD telepítését ellenőrzi; valós GPU/VRAM mérés továbbra is szükséges.

## F – Kép, logó és szöveg alapú 3D közös mesh útvonal

- `js/imageReliefAssetBuilder.js`: RGBA képből milliméteres, zárt Generic Asset reliefet készít; alpha-küszöbös átlátszó háttér kivágást, invertálható fényesség→mélység leképezést, méret- és felbontáskorlátot támogat.
- `rasterizeTextToRgba()` és `buildTextReliefAsset()`: Canvas-alapú, több soros szöveget rasterizál átlátszó háttérrel, majd ugyanazon relief és Generic Asset pipeline-on hozza létre a 3D modellt.
- A logó ugyanazon RGBA útvonalon dolgozható fel; a színes forrás képe luminancia-alapú mélységgé alakul. Ez jelenleg monokróm geometriai relief, nem automatikus, többanyagú színes 3MF.
- A modul Node unit tesztet és M14 valós böngészős elfogadási tesztet kapott. A szöveg és logó import→mesh→validáció útvonalat ellenőrzi.

## F – SVG/logó → 3D bővítés (2026-12-26)
- `rasterizeSvgToRgba()`: önálló SVG dokumentumot raszterizál a közös RGBA útvonalra; DTD/entity, script, aktív tartalom, beágyazott kép és külső hivatkozás tiltott.
- `buildSvgReliefAsset()`: SVG → alpha-maszkos, mm-alapú, zárt Generic Asset relief. Ugyanazt a mesh- és QAE-útvonalat használja, mint a képes és szöveges dombormű.
- M14 Chromium teszt ellenőrzi a képes, többsoros szöveges és SVG-alapú assetet, valamint a script és külső képforrás elutasítását.
- Korlát: ez monokróm geometriai relief; automatikus színes többanyagú 3MF, SVG extrudált kontúrok és ívelt szöveg még nem része ennek az adapternek.

## T14 – friss elfogadási lefedettség
- Háttérszálas STL import, import progress, desktop/tablet/mobile viewport és diagnosztikai indítás.
- Generátor paraméterséma feltételes mezőinek böngészős ellenőrzése.
- Kép/szöveg/SVG relief generálás és SVG aktív tartalom szűrés.
- Lézeres gyártás: hiányzó kezelői biztonsági visszaigazolások blokkolják az exportot; a négy visszaigazolás után preflight és SVG/toolpath export.
- A CI futások az aktuális fejlesztési commitokra várakozó állapotban vannak; zöld eredményt csak ténylegesen befejezett workflow után lehet kijelenteni.

## C – nagy modell feldolgozás és progress (2026-12-26)
- A 3D Optimalizáló (mesh-optimizer.html) modellimportja a közös importMeshInWorker() háttérszálas útvonalat használja; progress és megszakítási kontroll került a felületre.
- A hálótisztítás és a korlátozott decimálás 4096 csúcsonként/laponként ad előrehaladási eseményt; a worker továbbítja a UI-nak.
- A több szintű LOD-generálás összesített, szintenkénti progress értéket küld.
- A M14 Chromium teszt ellenőrzi a worker importot és a worker optimalizálás befejezését.
- Korlát: a tisztítás/decimálás továbbra is szinkron algoritmus a Web Workerben; a felhasználói megszakítás a workert terminálja, nem a core algoritmuson belüli kooperatív abort. A memóriahasználatot és a különböző mobil hardvereken elérhető maximális modellméretet még mérni kell.

## C – valós böngészős eszközterhelés-mérés
- `benchmarkMeshAsset()` a ténylegesen betöltött mesh CPU pufferén chunkolt, megszakítható bejárást futtat; a chunkok között átadja a vezérlést, így a felület nem egyetlen hosszú szinkron ciklus alatt fagy meg.
- Mérési eredmények: eltelt idő, feldolgozott csúcsok és háromszögindexek, csúcs/s és háromszög/s, checksum, elérhető hardwareConcurrency, deviceMemory és JS heap mezők.
- A Mesh Optimizer kapott „Eszközterhelés teszt” és megszakítás vezérlőt.
- A benchmark valós WebGL-képességkorlátokat (max texture/renderbuffer, attribútum- és texture unit limitek) és a Three.js renderer által követett geometria/textúra/draw-call allokációszámokat is kiolvassa. A GPU bufferigény továbbra is becslés, a VRAM bájtszintű használata standard böngészős API-val nem olvasható; a teljes browser RSS és slicing teljesítmény sem része ennek a mérésnek.
- A deviceMemory/hardwareConcurrency csak böngésző-képességjelzés; a JS heap mérőszámok opcionálisak.
- Regresszió: a `tests/mesh-working-set-benchmark.test.js` lefedi a throughput számítást, képességmezőket és megszakítást; a `test:optimization` része.

## F – SVG kontúr-extrudálás
- `js/imageSvgExtrusionBuilder.js`: önálló, aktív tartalomtól és külső erőforrásoktól megtisztított SVG-ből zárt, mm-alapú Generic Asset szilárdtestet készít.
- A zárt kitöltött kontúrokat Earcut triangulációval sapkázza, a külső és belső kontúrok falait külön kezeli, a kitöltőszínt 3MF-kompatibilis anyagként és háromszög-hozzárendelésként megőrzi. A triangulátor Earcut 3.0.2 helyben vendorizált, ISC licenccel, így a böngészős SVG/loft útvonal nem függ külső CDN-modultól.
- Bézier szakaszok korlátos toleranciával lapulnak polivonallá; a Generic Asset csak sikeres zárt-manifold és térfogatellenőrzés után jön létre. Stroke, gradient, filter, raszterkép és SVG `<text>` elem nem kerül csendben geometriai extrudálásra; a szöveget előbb vektor-kontúrrá kell alakítani.
- A kimenet a közös Generic Asset exportútvonalon STL/3MF formátumban továbbítható.
- Regresszió: `tests/svg-contour-extrusion.test.js` zárt külső kontúrt, lyukas kontúrt, színt és vastagsághibát vizsgál; `test:svg-extrusion` bekerült a fő `npm test` láncba.
