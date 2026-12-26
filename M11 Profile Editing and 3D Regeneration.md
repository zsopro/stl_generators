# M11 – Profil szerkesztése és 3D újragenerálása

## Cél és adatgazda
A Vector Document 2D forrásprofilja és a belőle származtatott 3D mesh között tartós, ellenőrizhető kapcsolat van. A VectorEngine marad a szerkeszthető forrásadat egyetlen tulajdonosa; a 3D mesh mindig származtatott adat.

## Elkészült működés
- `js/parametric3d/profileMeshRegenerator.js`: forrásdokumentum/profil-azonosító, validált compoundPath-pillanatkép, paraméterek, generált mesh, revision-alapú frissesség, zárt manifold mesh validáció, elavult/hibás/árva állapot.
- `js/parametric3d/profileMeshBinding.js`: VectorEngine dokumentummódosítás, undo/redo és dokumentumcsere figyelése; változáskor a 3D mesh elavulttá válik, regeneráláskor ugyanaz a jelenetobjektum frissül.
- `js/parametric3d/compoundProfileEditor.js`: dedikált, vizuális profil-editor. Több külső kontúr és több belső furat kezelése, gyűrű kiválasztása, pontfelvétel, pontmozgatás, koordinátaszerkesztés, gyűrű hozzáadása/törlése, külső/furat szerep beállítása.
- Mentés előtt a `validateCompoundPath` ellenőrzi a zárt gyűrűket, az önmetszést, a furatok szülőkapcsolatát és a befoglalást. Hibás profil nem menthető/regenerálható.
- A furat minden esetben konkrét szülő külső kontúrhoz rendelhető; a felület nem feltételezi, hogy csak egyetlen külső kontúr létezik.
- A kapcsolt forrásprofil szerkesztése saját Visszavonás/Újra műveletet biztosít, közvetlenül a VectorEngine előzményére kapcsolva; a művelet csak akkor érhető el, ha az előzmény ténylegesen a kijelölt forrásobjektumot módosítja, így nem von vissza véletlenül más objektumon végzett munkát.
- A mentés a VectorEngine tranzakciós `updateObject` útján történik; ez a normál forrásdokumentum-előzménybe kerül, és a ProfileMeshBinding automatikusan érvényteleníti a korábbi mesh-revíziót.
- A regenerálás a meglévő Manifold WASM extrudálást használja, a lyukakat és több gyűrűt megőrzi.

## Felhasználói munkafolyamat
1. Vektorprofil átadása a Parametric 3D Studio számára.
2. Egyszeri extrudáláskor létrejön a kapcsolt M11 forrás- és mesh-állapot.
3. A **Forrásprofil szerkesztése** megnyitja a többkontúros szerkesztőt.
4. Mentés után a 3D mesh státusza elavult; exportálás előtt a **3D újragenerálás** szükséges.
5. A sikeres újragenerálás ugyanazt a 3D objektumot frissíti, nem hoz létre duplikátumot.

## Elfogadási kritériumok
- Külső kontúr és furat szerkeszthető, a furat nem lapul össze külső gyűrűvé.
- Érvénytelen, önmetsző vagy a külső kontúron kívüli furat mentése blokkolt és konkrét hibát ad.
- A forrásmódosítás elavulttá teszi a mesh-t; a regenerálás friss mesh-revíziót és egyetlen jelenetobjektumot eredményez.
- A többkontúros forrás minden külső gyűrűjét és saját furatait a forrásprofilban megőrzi; a Manifold WASM adapter egy compound profilként adja át a gyűrűcsoportokat, majd az egyesített testet validálja.
- A böngészős elfogadási teszt valódi Manifold WASM kernellel extrudál két külső régiót és a hozzájuk tartozó két furatot; a zárt háló és a forrásproveniencia ellenőrzött.

## Fájlok
- `js/parametric3d/profileMeshRegenerator.js`
- `js/parametric3d/profileMeshBinding.js`
- `js/parametric3d/compoundProfileEditor.js`
- `tests/profile-mesh-regenerator.test.js`
- `tests/m08-vector-geometry-integration.test.js`
- `tests/browser/m11-m14-acceptance.spec.js`

