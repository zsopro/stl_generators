# E – Parametrikus generátorok: megvalósítási állapot

## Közös paraméterkontraktus
- `js/generatorParameterEngine.js`: verziózott schema, number/integer/boolean/string/enum típusok, min/max/step korlát, required, conditional visibility és explicit függőségek.
- `js/generatorRegistry.js`: a litofán, dombormű és kulcstartó built-in definíciók verziózott paramétersémát adnak; `buildRegisteredGeneratorHeightData` a registry-n keresztül validál és futtat. `mountRegisteredGeneratorParameterForm` közös, schema-alapú UI-t is biztosít.
- Az eredeti generátor modellek megmaradtak, nem lettek újraírva.

## Teszt
- `tests/generator-parameter-engine.test.js`: alapértékek, tartomány, típus, enum, integer/step, feltételes mező és tényleges registry végrehajtási útvonal.

## Nyitott elfogadási pontok
- A közös dinamikus form-renderer már elkészült (`js/generatorParameterForm.js`), a feltételes mezőket elrejti, és csak validált értékeket továbbít. A közös form-renderer a Litofán és Dombormű Studio Inspectorokba is be van kötve; a Litofán vastagságok közötti keresztmezős feltételt külön validálja. A régi képfeldolgozási és anyagválasztó vezérlők továbbra is a saját meglévő kezelőjükön maradnak.
- A kulcstartó generátor közös schema formot használ az alak, méret, alapvastagság, relief és furat paramétereihez; az érvényesített értékek a meglévő 3D újragenerálási útvonalra kerülnek. A feliratok külön, több soros szerkesztője megmaradt.
- A parametrikus komponenskönyvtár primitíveket kezel; a további generátorcsaládok és a közös 3D szerkesztőbe történő teljes átadás további integrációt igényel.
- A schema validáció nem helyettesíti a geometriai/manifold és gyártási QAE ellenőrzést.

## M14 böngészős elfogadási bővítés
- A Playwright teszt ellenőrzi a dombormű kétoldalas paraméterezésének feltételes `mirrorBack` mezőjét, az állapotváltást és a validált callbacket.

## Aktuális Studio integráció
- A js/inspectorRenderer.js mindkét generátorhoz a mountRegisteredGeneratorParameterForm API-t használja.
- Litofán: minThicknessMm, maxThicknessMm és invertRelief; a maxThicknessMm csak a minimum fölötti értéket fogadja el.
- Dombormű: baseThicknessMm, reliefDepthMm, twoSided, feltételes mirrorBack és invertRelief; a materialPreset választó megmaradt.
- A sémaűrlap validál, a state-et frissíti, majd a meglévő Studio újragenerálási útvonalát hívja. Az eredeti mesh-modellek nem lettek lecserélve.
- A css/studioTheme.css a közös vezérlőkhöz reszponzív stílusokat biztosít.


## Kulcstartó generátor integráció
- A `keychain` regisztrált, verziózott schema-val: forma, szélesség, magasság, alapvastagság, felirat Z-magasság, furat kapcsoló, X/Y pozíció és átmérő.
- A `keychain.html` a közös `generatorParameterForm` vezérlőt jeleníti meg; a régi DOM inputok rejtett kompatibilitási adapterként maradtak meg, hogy a meglévő preview, undo és export útvonal változatlanul működjön.
- Keresztmezős szabály: a furat átmérője kisebb kell legyen a kulcstartó legkisebb oldalméretének felénél, hogy maradjon peremanyag.
- M14 Playwright elfogadási teszt ellenőrzi a sémaűrlapot, az értékek továbbítását, az előnézeti méret frissülését és az érvénytelen furatméret visszautasítását.

## Parametrikus primitív generátorcsaládok (2026-12-26)
- A közös registry négy új, verziózott schema-alapú generátort tartalmaz: `parametric-box`, `parametric-cylinder`, `parametric-sphere`, `parametric-cone`.
- Mindegyik validált paramétereket fogad, mm-alapú Generic Assetet ad vissza, és metaadatban megőrzi a generátorazonosítót és a bemeneti paramétereket. Az asset builder a primitív csúcsokat összehegeszti, így a doboz, henger, gömb és kúp manifold ellenőrzésre alkalmas indexelt hálóként kerül ki.
- Új API: `buildRegisteredGeneratorAsset(id, values)`; az Inspectorok számára a meglévő `mountRegisteredGeneratorParameterForm` közös formot biztosít.
- A körfelbontás integer és tartományellenőrzött; a geometriai primitívek a meglévő `primitiveGeometry.js` motorral készülnek.
- Regresszió: `tests/generator-modules.test.js` ellenőrzi a box/cylinder/sphere assetet, a paraméter-metaadatot és az érvénytelen méretek visszautasítását.
- A `js/parametric3d/studioBootstrap.js` a box/cylinder/sphere/cone Inspector geometriamezőit már a registry verziózott sémáiból és a közös `mountRegisteredGeneratorParameterForm` API-ból építi fel; az érvényesített teljes paraméterkészlet a meglévő scene-controller újragenerálási útvonalára kerül. M14 Playwright teszt ellenőrzi a box szélesség mezőjét és az alapértékeket.
- Korlát: a különálló, dedikált Generator menüpontok és a paraméterezett assetek külön generátor-workflowba történő importálása még külön UX-feladat; a Parametric 3D Studio meglévő primitív eszköztárán belül az Inspector-integráció elkészült.
