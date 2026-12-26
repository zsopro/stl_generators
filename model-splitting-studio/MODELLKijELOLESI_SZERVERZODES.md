# Modellkijelölési és intelligens ecset szerződés

- Modul: MOD-STLG-MODEL-SPLITTING
- Fázis: F0 – előzetes API-szerződés az F3 megvalósításhoz
- Állapot: tervezési szerződés; a viewer picking/brush implementáció még nem készült el.

## 1. Audit eredménye

A jelenlegi `js/threeViewport.js` Generic Asset renderelést és frissítést biztosít, de a vizsgált forrásban nem található `THREE.Raycaster`, face-picking vagy brush/selection API. Az `js/importWorkspace.js` saját pointer-drag eseményeket használ a nézet mozgatására; ez nem helyettesíti a felületkijelölést. A MAIS `AssemblySelection` komponensszintű kijelölést ad, nem háromszög/régió szintű kijelölést.

Következmény: nem építünk külön viewer motort. A ThreeViewport kap egy elkülönített picking/selection adaptert.

## 2. Közös kijelölési adatmodell

A kijelölés nem módosíthatja a forrás mesh puffereit. A dokumentum a következő adatokat tárolja:
- `assetId`, `meshId`, `sourceRevision`
- kijelölt háromszögindexek (stabil, rendezett indexhalmaz)
- seed háromszögek és seed találati pontok
- műveleti mód: add / subtract / replace / intersect
- kijelölési eredet: manual / brush / region-grow / semantic-suggestion
- régiónövesztési paraméterek és megszakítási okok
- szín-/anyaghatár-érzékenység, görbület- és normálküszöb, maximális geodetikus távolság

A selection snapshot szerializálható, Undo/Redo műveletként rögzíthető, és mindkét felhasználói munkamódban azonos.

## 3. Picking pipeline

1. Pointer koordináta → viewport normalizált device koordináta.
2. Raycast a látható meshre.
3. Találatból mesh ID, face index, barycentrikus koordináta és világpozíció.
4. Face index ellenőrzése a Generic Asset aktuális revision értékével.
5. Selection command küldése a közös Selection Core felé.
6. Overlay frissítése; a forrás geometria változatlan marad.

A pickingnek kezelnie kell a több mesh-es asseteket, a rejtett objektumokat, a transzformokat és az instancing/assembly eseteket.

## 4. Intelligens ecset és régiónövesztés

A felhasználó egy vagy több seed pontot fest a felületre. A seedekből determinisztikus region growing indul a háromszög-szomszédsági gráfon.

A szomszédsági gráf előre felépíthető:
- él → kapcsolódó háromszögek;
- face normál és centroid;
- lokális élhossz és felület;
- anyagindex / színrégió;
- opcionális görbületi becslés.

A növesztés költségfüggvénye kombinálhatja:
- szomszédos face normáljának eltérését;
- geometriai görbületet és élhosszt;
- anyag-/színhatár átlépésének büntetését;
- seedtől mért geodetikus távolságot.

A felhasználó állíthatja az ecset sugarát, a növesztés erősségét és a határérzékenységet. Az automatikus megállás oka (éles él, szín-/anyaghatár, görbületi ugrás, távolságkorlát vagy hálóhatár) megjeleníthető.

## 5. Közös eszközök a két munkamódban

A geometriai és a színalapú munkamód ugyanazt a Selection Core-t használja. Az eltérés csak az automatikus javaslatok elsődleges súlyozásában van:
- geometriai mód: normál, görbület, topológia, vastagság és szerkezeti gráf;
- színalapú mód: material ID, vertex color, textúra-régió, objektum-/komponenshatár.

A felhasználó bármelyik módban felülbírálhatja az automatikus határokat, és kombinálhatja a geometriai és színalapú régiókat.

## 6. Teljesítmény és biztonság

- A szomszédsági gráf és lokális metrikák egyszer számítandók egy adott mesh revisionre.
- Nagy hálóknál a region growing Web Workerben fusson, megszakítható és progresszjelentést adjon.
- A kijelölés eredménye korlátos memóriahasználatú; nem készülhet végtelen vagy teljes face-számnál nagyobb frontier.
- Hiányos/hibás indexbuffer esetén a kijelölés letiltott, és a felhasználó diagnosztikai üzenetet kap.
- A színadat hiánya nem blokkolhatja a geometriai kijelölést; a geometriai metrika hiánya nem blokkolhatja a manuális kijelölést.

## 7. Elfogadási kritériumok (F3)

- Raycast helyes mesh/face/point adatot ad több mesh és transzform esetén.
- Ecset seedből reprodukálható region growing indul.
- Éles geometriai és szín-/anyaghatárok megfelelően korlátozzák a növesztést.
- Add/subtract/replace/intersect működik.
- Undo/Redo visszaállítja a kijelölést.
- A forrás mesh pufferei kijelölés alatt változatlanok.
- Azonos selection snapshot mindkét munkamódból ugyanúgy újranyitható.
