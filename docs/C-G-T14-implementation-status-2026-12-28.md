# C–G és T14 végrehajtási állapot – 2026-12-28

Repository: `zsopro/stl_generators`  
Aktív fejlesztési ág: `feature/multicolor-3mf`  
Utolsó ellenőrzött kódcommit: `59c07314b48d3bc387c5c594a1e2bd337392dab9`

## C – Mesh optimalizálás és runtime LOD

- Mesh LOD generálás, worker-alapú feldolgozás és megszakítás.
- Többirányú impostor atlasz készítése és runtime impostor LOD csere.
- Determinisztikus CPU/GPU working-set becslés, renderer-képesség és allokációs számlálók.
- A böngészős eszközbenchmark már feldolgozási százalékot jelez, chunkonként megszakítható.
- A RAM/VRAM bájtszintű valós mérése böngészőből nem garantálható; a GPU pufferérték becslés, a WebGL limitek és renderer számlálók ténylegesen mért adatok.

## D – UV, lightmap és ambient occlusion

- UV0 diagnosztika, LSCM/conformal unwrap és szigetpakolás.
- UV2 lightmap atlasz és mip-szinthez igazított padding.
- A lightmap dilation a szomszédos háromszögek UV2-kapcsolataiból felépített chartokat követi; nem terjeszt át színt másik chart core területére.
- A bake report tartalmazza a chartok számát, a különböző chartok közötti átfedő texeleket, az ambivalens paddingpixeleket és a `bleedSafe` jelzőt.
- A 0..1 UV2 atlaszon kívüli koordinátákat a baker elutasítja.
- BVH-alapú AO és a hozzá tartozó regressziós tesztek megmaradtak.

Korlát: a szoftveres texel- és mip-padding ellenőrzés nem helyettesíti a célrenderer tényleges GPU mip-láncának vizuális ellenőrzését.

## E – Parametrikus generátorok és közös Inspector

- Verziózott, schema-alapú paraméterformák a litofán, dombormű és kulcstartó generátorhoz.
- Közös Inspector/validáció és feltételes mezők.
- A parametrikus alapgeometriák közös schema-alapú felületen kezelhetők.
- A kulcstartó furat–méret keresztmezős validációja és újragenerálási útvonala tesztelt.

Nyitott bővítési terület: a további, különálló generátorcsaládok teljes átvezetése a közös registry/Inspector munkafolyamatba.

## F – SVG, képi relief és többanyagú 3D

- Új `buildSvgExtrusionAsset()`: zárt, kitöltött SVG kontúrokból valódi extrudált mesh-eket készít.
- A különböző hex kitöltőszínek külön anyagcsoportot és külön mesh-t kapnak; a compound path belső lyukait megtartja.
- A Parametric 3D Studio közvetlen SVG-fájlimport gombot kapott, és a színes mesh-eket egyetlen undo-lépésben illeszti a jelenetbe.
- Nem támogatott gradient/pattern kitöltések, nyitott és kitöltetlen kontúrok figyelmeztetéssel kimaradnak; ezek nem kerülnek hamisan szilárd geometriaként exportálásra.
- Új `buildColorImageReliefAsset()`: median-cut palettával 2–16 színre bontja a raszterképet, külön zárt színrégiókat és közös alaplemezt épít.
- A Portrait Relief Studio színes, többanyagú reliefmódot kapott; a 3MF export visszaolvasáskor ellenőrzi, hogy az anyag-hozzárendelések megmaradtak-e.

Korlát: az SVG szöveg és a nem zárt stroke-alapú grafika nem automatikusan alakítható natív vektorkontúrrá ebben az extrudáló útvonalban; ezek kimaradnak, vagy előbb kontúrrá kell alakítani őket.

## G – Lézeres gyártás és exportbiztonság

- GRBL és Marlin lézeres postprocessor adapterek explicit S-tartománnyal és gépprofil-korlátokkal.
- Raszteres GRBL payload dekódolás és raster/vektor munkaterület-, sebesség-, teljesítmény- és pass-limit ellenőrzés.
- JSON toolpath export visszaolvasásos validációval.
- G-code export visszaolvasásos szerkezeti és géphatár-ellenőrzéssel.
- A szoftver fájlt készít; nem kapcsolódik és nem vezérel fizikai gépet, nem igazolja a burkolat, elszívás, tűzvédelem vagy hardveres reteszek állapotát.

## T14 – Automatizált és fizikai elfogadás

A `59c0731` commiton sikeres:
- 3D generator regression tests
- M06 image analysis regression
- M07 Vector Engine regression
- M09 Manufacturing Pipeline
- Platform UI regression
- Laser vector editor checks

A Photo Restoration Studio teljes regressziós futása a közvetlenül megelőző `3cf2ac7` commiton sikeres. A legújabb `59c0731` commit M14 Chromium browser/manufacturing acceptance futása az utolsó ellenőrzéskor még folyamatban volt; lezártnak csak sikeres befejezése után tekinthető.

### Kötelező, külső fizikai elfogadási próbák

1. Bambu Studio: színes SVG és Portrait Relief 3MF import; anyagok/színek ellenőrzése; szeletelés és preview.
2. Valós 3D nyomtatás: alaplemez, színrégiók, falvastagság, illesztések és felületi minőség.
3. GRBL és Marlin: a pontos gépprofil ellenőrzése, előnézeti/dry-run, majd felügyelt, kis energiájú próba.
4. Hardveres biztonság: vészleállító, ajtóretesz, elszívás, tűzvédelem és fókusz ellenőrzése.
5. C benchmark: céltelefonon/tableten/asztali gépen ismételt futtatás, hőterhelés és megszakítás ellenőrzése.

A fenti fizikai próbák nem tekinthetők elvégzettnek automatikus CI-eredmény alapján.
