# M11 – Profil szerkesztése és 3D újragenerálása

## Cél
A Vector Document 2D forrásprofilja és a belőle származtatott 3D mesh között tartós, ellenőrizhető kapcsolatot tartunk fenn. A 2D kontúr vagy a 3D paraméterek változtatása érvényteleníti a korábbi mesh-frissességi állapotot; export csak újragenerált meshből engedélyezett.

## Első implementáció
- `js/parametric3d/profileMeshRegenerator.js`: forrásdokumentum/profil-azonosító, validált profil-pillanatkép, paraméterek, generált mesh, revision-alapú frissesség és zárt manifold mesh validáció.
- `js/parametric3d/profileMeshBinding.js`: VectorEngine változásfigyelő; a forrás módosításakor elavulttá teszi a mesh-t, újrageneráláskor pedig frissíti vagy létrehozza a Parametric Scene mesh objektumát.
- A VectorEngine `subscribe()` API-ja dokumentum-módosítás, undo/redo, külső mutation és dokumentumcsere esetén verziózott eseményt küld.
- A Parametric 3D Studio egyprofilos extrudálásnál már a kapcsolt M11 regenerálót használja; téglalap forrásnál a beépített gyorsszerkesztővel módosítható a 2D szélesség/magasság, majd külön gombbal újragenerálható ugyanaz a 3D mesh.
- A geometriaépítő adapter (`buildMesh(profile, parameters, context)`) injektált; a böngészős Manifold WASM integráció külön adapterként csatlakozik.
- A 2D és 3D módosítások undo/redo állapotot kapnak.
- Aszinkron generálásnál a régebbi kérés eredménye nem írhatja felül az újabb forrásállapotot.
- Sikertelen generálás nem cseréli le az utolsó érvényes mesh-t; a mesh exportja ilyenkor blokkolt, ha elavult.
- Érvénytelen forrásprofil esetén a sourceValid flag tiltja a régi profilból történő téves újragenerálást és exportot.
- A Parametric Scene undo/redo előzménybe veszi a frissített származtatott mesh-t is.

## Elfogadási kritériumok
1. Forrásprofil-azonosító és dokumentumverzió megőrzése a mesh metadata mezőiben.
2. 2D kontúrmódosítás után `isOutOfDate === true`.
3. 3D paramétermódosítás után `isOutOfDate === true`.
4. Újragenerálás után a mesh revision egyezzen a forrás revisionnel.
5. Undo/redo állítsa vissza a forrásprofilt, paramétereket és a hozzájuk tartozó mesh-revíziót.
6. Érvénytelen mesh vagy sikertelen generálás ne írjon felül érvényes geometriát.
7. Régi aszinkron generálási eredmény ne kerülhessen be az új állapotba.

## Tudatosan külön kezelt tesztek
A Node tesztek az adapter-szerződést és az állapotkezelést ellenőrzik. Nem igazolják a valódi böngészős Manifold WASM-futást, a Three.js viewport teljes bekötését vagy a teljes felhasználói munkafolyamatot. Ezek M14 elfogadási tesztek.

## Integrációs tesztek

A `tests/profile-mesh-regenerator.test.js` ellenőrzi a zárt manifold mesh követelményt, a VectorEngine élő figyelését, a 2D módosítás/undo folyamatot, a scene mesh szinkronizálását, a forrás törlését és az érvénytelen profilból történő regenerálás tiltását. A valós böngészős Manifold teszt az M14 csomag része.


## Interaktív forrásprofil-szerkesztés – 2026-12-21

A kapcsolt 3D objektum forrásprofilja az M12 Sketch szerkesztővel is módosítható. Az egykontúros profilok (téglalapból, sokszögből, ellipszisből vagy más támogatott zárt vektorobjektumból konvertálva) pontjai húzással szerkeszthetők; a módosítás visszakerül a VectorEngine tranzakciós dokumentumába. A ProfileMeshBinding a forrásváltozást dirty állapotként jelzi, és az explicit 3D újragenerálás ugyanazt a kapcsolt jelenetobjektumot frissíti.

A többkontúros profilokat – különösen a furatokat és belső kontúrokat – ez a gyorsszerkesztő nem alakítja át egyetlen kontúrrá: ilyen esetben a Vector Editor az irányított szerkesztő, így a topológia nem vész el.
