# E – Parametrikus generátorok: megvalósítási állapot

## Közös paraméterkontraktus
- `js/generatorParameterEngine.js`: verziózott schema, number/integer/boolean/string/enum típusok, min/max/step korlát, required, conditional visibility és explicit függőségek.
- `js/generatorRegistry.js`: a litofán és dombormű built-in definíciók verziózott paramétersémát adnak; `buildRegisteredGeneratorHeightData` a registry-n keresztül validál és futtat.
- Az eredeti generátor modellek megmaradtak, nem lettek újraírva.

## Teszt
- `tests/generator-parameter-engine.test.js`: alapértékek, tartomány, típus, enum, integer/step, feltételes mező és tényleges registry végrehajtási útvonal.

## Nyitott elfogadási pontok
- A jelenlegi studio inspectorok még saját renderPairedParam vezérlőket használnak; a schema-alapú dinamikus form-renderer és a régi UI állapot teljes kétirányú bekötése még nincs kész.
- A parametrikus komponenskönyvtár primitíveket kezel; generátor-családonkénti bővítés, valós idejű előnézeti újragenerálás és a közös 3D szerkesztőbe történő átadás további integrációt igényel.
- A schema validáció nem helyettesíti a geometriai/manifold és gyártási QAE ellenőrzést.
