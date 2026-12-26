# QAE – 3D önmetszés-vizsgálat

## Adapter
- Fájl: `quality_assessment_engine/adapters/meshSelfIntersectionAdapter.js`
- Profil: `mesh.self-intersection.v1`
- Domain: `geometry.mesh.self-intersection`
- A vizsgálat nem módosítja a forrásgeometriát.

## Működés
- Háromszöglapok tengelyirányú befoglaló dobozával szűkíti a jelölt párokat.
- Közös csúcsú lapokat kihagyja, mert a szabályos topológiai szomszédság nem önmetszés.
- Nem koplanáris jelölt párokra szakasz–háromszög metszést vizsgál.
- A talált, nem szomszédos metsző párok kritikus megállapítást kapnak.
- A háromszögszám és páronkénti vizsgálat korlátozott.

## Tudatos korlátok
- Koplanáris jelöltpárok esetén az eredmény `incomplete`, nem `pass`.
- Méretkorlát vagy páronkénti vizsgálati limit esetén az eredmény `incomplete`.
- A vizsgálat nem minősíti a koplanáris átfedést, a teljesen egybeeső felületeket vagy a shell-hierarchiát.
- A vizsgálat önmagában nem gyártási vagy nyomtathatósági engedély.

## Integráció
- A Mesh Repair előtte/utána QAE összehasonlításban külön eredményként jelenik meg.
- A diagnosztikai panel külön „3D önmetszés-vizsgálat” részt mutat.
- A QAE tesztcsomag része: `tests/quality-assessment-self-intersection.test.js`.
