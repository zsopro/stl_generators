# E – Parametrikus generátorok: megvalósítási állapot

## Közös paraméterkontraktus
- `js/generatorParameterEngine.js`: verziózott schema, number/integer/boolean/string/enum típusok, min/max/step korlát, required, conditional visibility és explicit függőségek.
- `js/generatorRegistry.js`: a litofán és dombormű built-in definíciók verziózott paramétersémát adnak; `buildRegisteredGeneratorHeightData` a registry-n keresztül validál és futtat. `mountRegisteredGeneratorParameterForm` közös, schema-alapú UI-t is biztosít.
- Az eredeti generátor modellek megmaradtak, nem lettek újraírva.

## Teszt
- `tests/generator-parameter-engine.test.js`: alapértékek, tartomány, típus, enum, integer/step, feltételes mező és tényleges registry végrehajtási útvonal.

## Nyitott elfogadási pontok
- A közös dinamikus form-renderer már elkészült (`js/generatorParameterForm.js`), a feltételes mezőket elrejti, és csak validált értékeket továbbít. A közös form-renderer a Litofán és Dombormű Studio Inspectorokba is be van kötve; a Litofán vastagságok közötti keresztmezős feltételt külön validálja. A régi képfeldolgozási és anyagválasztó vezérlők továbbra is a saját meglévő kezelőjükön maradnak.
- A parametrikus komponenskönyvtár primitíveket kezel; generátor-családonkénti bővítés, valós idejű előnézeti újragenerálás és a közös 3D szerkesztőbe történő átadás további integrációt igényel.
- A schema validáció nem helyettesíti a geometriai/manifold és gyártási QAE ellenőrzést.
\n## M14 böngészős elfogadási bővítés\n- A Playwright teszt ellenőrzi a dombormű kétoldalas paraméterezésének feltételes `mirrorBack` mezőjét, az állapotváltást és a validált callbacket.\n
## Aktuális Studio integráció
- A js/inspectorRenderer.js mindkét generátorhoz a mountRegisteredGeneratorParameterForm API-t használja.
- Litofán: minThicknessMm, maxThicknessMm és invertRelief; a maxThicknessMm csak a minimum fölötti értéket fogadja el.
- Dombormű: baseThicknessMm, reliefDepthMm, twoSided, feltételes mirrorBack és invertRelief; a materialPreset választó megmaradt.
- A sémaűrlap validál, a state-et frissíti, majd a meglévő Studio újragenerálási útvonalát hívja. Az eredeti mesh-modellek nem lettek lecserélve.
- A css/studioTheme.css a közös vezérlőkhöz reszponzív stílusokat biztosít.
