# M10 – Vektorprofil-konverzió

## Állapot
Első változat kész; a Vector Document v9 zárt alakzatait validált compoundPath profilokká alakítja.

## Támogatott objektumok
Téglalap, lekerekített téglalap, ellipszis, sokszög, csillag, zárt törtvonal, zárt Bézier és már létező compoundPath. Nyitott és nem támogatott alakzatok hibával visszautasítva.

## Szerződés
- Minden koordináta mm-ben marad.
- A forrásdokumentum nem módosul.
- Az eredeti objektum- és rétegazonosítók, valamint a forrástípus megmaradnak.
- A profilokat a compoundPath validátor ellenőrzi; az önmetsző, nulla területű vagy hibás topológiájú profil nem adható át 3D művelethez.

## Tesztek
A `tests/vector-to-compound-profile.test.js` lefedi a támogatott objektumokat, hibás geometriákat, kijelölést és forrásdokumentum-változatlanságot.
