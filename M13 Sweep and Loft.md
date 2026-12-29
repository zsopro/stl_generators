# M13 – Vizuális Sweep és többforrású Loft

## Geometriai motor
A `js/parametric3d/sweepLoft.js` zárt háromszöghálót épít:
- Sweep: egy compoundPath keresztmetszet végigvezetése 3D töröttvonalon, párhuzamosan szállított lokális koordinátakerettel. A nem szomszédos útvonalszakaszok 3D távolságvizsgálata a középvonal önmetszését és érintkezését még a hálóépítés előtt elutasítja.
- Loft: legalább két, külön Vector Document objektumból kiválasztott keresztmetszeti profil közötti átmenet.
- Eltérő pontszámú, de azonos kontúrtopológiájú gyűrűk ívhossz szerint újramintavételezhetők.
- Több, egymástól független külső gyűrű is támogatott; minden furat explicit `parentRingId` alapján egy külső kontúrhoz tartozik.
- A gyűrűk stabil `id` értékei, szerepei és szülőkapcsolatai állomásról állomásra egyeznek. Az eltérő vagy hiányzó topológia egyértelmű hibával elutasításra kerül.
- Minden külső kontúr a saját furataival együtt külön zárófelület-triangulációt kap, így az egymástól független profilrégiók nem kerülnek egyetlen Earcut kontúrhalmazba.
- A zárófelületek Earcut triangulációval készülnek; minden eredmény átmegy a zárt manifold háló validálásán.
- A csoportos zárófelület-indexelés minden gyűrűhöz külön globális csúcseltolást használ; a nem szomszédos gyűrűk és a hozzájuk tartozó furatok így nem címezhetnek egymás csúcsaira.

## Vizuális szerkesztő
- Sweep: útvonalpontok felvétele az XY előnézeti vásznon, majd az X/Y/Z koordináták egyenkénti szerkesztése és ponttörlés.
- Loft: tetszőleges számú állomás; minden állomáshoz külön Vector Editor forrásprofil választható.
- Állomásonkénti Z pozíció, XY méretarány és elfordulás.
- A Loft előnézet az adott állomáshoz kiválasztott forrásprofil külső és belső gyűrűit rajzolja ki.
- A mentés a meglévő `loftVectorProfilesToScene` / `sweepVectorProfileToScene` integrációt használja, a jelenetbe kerülő háló a közös Undo és Export Manager folyamat része.

## Forrásprofil-proveniencia
A Loft szakaszai külön-külön kapják meg a `documentOrEngine` és `objectIds` forrást; az eredmény metaadata állomásonként tárolja a forrásobjektum-azonosítókat, a transzformációkat és az állomásszámot. A felhasználó által kiválasztott profilok azonosítói így visszakövethetők.

## Elfogadási kritériumok
- Sweep legalább két érvényes, nem degenerált útvonalponttal készít zárt testet.
- Az egymást nem követő 3D útvonalszakaszok keresztezése, érintkezése és kollineáris átfedése a mesh létrehozása előtt elutasított; a távolságvizsgálat a kis koordinátaléptékeket is kezeli.
- Loft minden állomásnál külön forrásprofilt használhat.
- Egy állomás több külső kontúrt és azokhoz rendelt furatokat is tartalmazhat.
- Az azonos kontúrtopológia, a furatok és a zárt háló épsége megmarad.
- Az állomások eltérő gyűrűsorrendjét stabil azonosító-alapú párosítás rendezi, a számított térfogatot regressziós teszt ellenőrzi.
- Hibás, nem véges, egymásra eső Z állomás vagy inkompatibilis profil-topológia nem eredményez hibás exportálható testet.
- A böngészős elfogadási teszt két különböző méretű forrásprofilt rendel két Loft állomáshoz, majd validált testet hoz létre.

## Fájlok
- `js/parametric3d/sweepLoft.js`
- `js/parametric3d/m13Editors.js`
- `js/parametric3d/vectorGeometryIntegration.js`
- `tests/sweep-loft.test.js`
- `tests/browser/m11-m14-acceptance.spec.js`


## Tudatos korlát
A Sweep ellenőrzése a középvonal pontos önmetszését és érintkezését vizsgálja. A keresztmetszet szélessége miatt egymáshoz túl közel futó, de egymást nem metsző útvonalrészekből származó teljes swept-volume ütközésvizsgálat még nem része ennek a változatnak; ezt a geometriai QA és a fizikai gyártási próba külön ellenőrzi.

## Kiegészítő Sweep topológiai regresszió – 2026-12-29
- A Sweep regressziós csomag külön ellenőrzi a belső furatot tartalmazó keresztmetszetet és a több, egymástól független külső kontúrt a hozzájuk rendelt furatokkal.
- Az új esetek egyenes 3D útvonalon ellenőrzik a zárt hálót, a független topológiai validációt és az analitikusan számítható térfogatot.
- Az egymást metsző vagy egymásba ágyazott független külső kontúrok elutasítása külön regressziós tesztet kapott.
