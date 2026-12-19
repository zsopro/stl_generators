# M11 – Profil szerkesztése és 3D újragenerálása

## Cél
A Vector Document 2D forrásprofilja és a belőle származtatott 3D mesh között tartós, ellenőrizhető kapcsolatot tartunk fenn. A 2D kontúr vagy a 3D paraméterek változtatása érvényteleníti a korábbi mesh-frissességi állapotot; export csak újragenerált meshből engedélyezett.

## Első implementáció
- `js/parametric3d/profileMeshRegenerator.js`: forrásdokumentum/profil-azonosító, validált profil-pillanatkép, paraméterek, generált mesh, revision-alapú frissesség.
- A geometriaépítő adapter (`buildMesh(profile, parameters, context)`) injektált; a böngészős Manifold WASM integráció külön adapterként csatlakozik.
- A 2D és 3D módosítások undo/redo állapotot kapnak.
- Aszinkron generálásnál a régebbi kérés eredménye nem írhatja felül az újabb forrásállapotot.
- Sikertelen generálás nem cseréli le az utolsó érvényes mesh-t; a mesh exportja ilyenkor blokkolt, ha elavult.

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
