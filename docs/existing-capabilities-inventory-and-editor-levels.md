# Meglévő képességek leltára és Universal Studio szerkesztőszint-terv

**Állapot:** első forrásleltár elkészült; mély modul- és böngészős validáció folytatandó  
**Aktív ág:** `feature/multicolor-3mf`  
**Vizsgált commit:** `b71111cbe71a08e710501db67d25aee3ca8803be`  
**Vizsgált fájlállomány:** 331 fájl, teljes Git tree-lista (nem csonkolt)  
**Korlát:** a fájllista és a fő belépési pontok, modulok, dokumentációk, tesztek forráskód-ellenőrzése megtörtént. Ez nem jelenti mind a 331 fájl minden függvényének és minden böngészős útvonalának teljes manuális tesztelését. Az alábbi státuszok ezt a különbséget megőrzik.

## 1. Vezetői összefoglaló

A projekt már jelentős újrahasznosítható alapokkal rendelkezik. Nem indokolt minden terméket önálló, párhuzamos szerkesztőként megépíteni.

A célarchitektúra:
- minden terméknek saját, külön termékoldala és termékkonfigurációja legyen;
- a termékek 2–3 szabványos szerkesztőélmény valamelyikét használják;
- a szerkesztőszint elsősorban a felület és az eszközök mélységét határozza meg, nem külön projektformátumot;
- a projekt egyszerű szerkesztőben létrehozható, majd haladó vagy professzionális szerkesztőben továbbnyitható legyen;
- a magasabb szintű adatokat az alacsonyabb szint nem törölheti vagy írhatja felül értelmezhetetlen alapértékekkel;
- közös, verziózott projektboríték tárolja a termékazonosítót, dokumentumtípust, forrásadatot, paramétereket, objektumokat, rétegeket, eszközfüggetlen metaadatokat és migrációs verziót.

## 2. Bizonyítottan meglévő termékek és alkalmazások

| Termék / alkalmazás | Forrás | Forráskód szerinti állapot | Szerkesztőszint-javaslat |
|---|---|---|---|
| Litofán | `studio.html?open=lithophane`, `js/generators/lithophane/*` | Külön modell- és Inspector-modul, közös Studio Core | Haladó |
| Dombormű | `studio.html?open=emboss`, `js/generators/emboss/*` | Külön modell- és Inspector-modul, közös Studio Core | Haladó |
| Kulcstartó / névtábla | `keychain.html`, `js/keychain.js` | Önálló alkalmazás; több szövegsor, betűtípus- és pozícióbeállítások, közös Asset/Export kapcsolatok | Egyszerű alap + Haladó |
| Parametrikus 3D Studio | `parametric-3d-studio.html`, `js/parametric3d/*` | Jelenetmodell, primitív geometria, transzformáció, UI/vezérlő és Manifold-kernel részek; a dokumentáció több funkciót böngészőben még ellenőrizendőként jelöl | Professzionális |
| Mesh import és javítás | `import.html`, `js/meshImport*.js`, `js/intelligentMeshRepair/*` | Importadapterek, javítás, diagnosztika, jelölt/verifikációs és előzmény modulok, regressziós tesztekkel | Haladó / Pro eszköz |
| Lézeres képelőkészítő | `laser-image-wizard.html`, `js/laserImageWizard.js` | Önálló kép-előkészítő modul és tesztek | Egyszerű |
| Lézeres vektorszerkesztő | `laser-vector.html`, `js/vector/*` | Kiterjedt Vector Engine, geometria, dokumentum, réteg, interakció, toolpath és tesztkészlet | Haladó / Pro |
| AI 3D Studio | `js/ai3DStudio.js`, `js/ai3DStudioUI.js` | Előnézeti munkafelület; a kapcsolódó termékjegyzék további AI képességeket tervezettként jelöl | Professzionális későbbi modul |

**Fontos:** a fenti táblázat a kód jelenlétét és dokumentált funkcióit jelöli, nem egységes böngészős elfogadási tesztet. A Kulcstartó a felhasználó által tesztelt, már használható program; az audit során a meglévő működő funkciók megőrzendők.

## 3. Újrahasznosítható közös technikai alapok

### 3.1. Projekt- és dokumentumkezelés
- `js/projectRepository.js`: IndexedDB alapú helyi mentés, listázás, betöltés, törlés, verziózott projektadat és forráskép Blob kezelése.
- `js/studioState.js`, `js/editorHistory.js`, `js/undoManager.js`: állapot- és előzménykezelési alapok, de alkalmazásonkénti integrációjukat külön fel kell térképezni.
- A jelenlegi projekt-repozitórium megjegyzése szerint a Litofán/Dombormű forráskép + beállítások alapján újraépíti a hálót; ez még nem univerzális, többobjektumos jelenetdokumentum.

### 3.2. 3D Asset és geometria
- `js/genericAssetCore.js`: mm-alapú, formátumfüggetlen többhálós Asset szerződés, indexek, normálok, UV, vertex color, anyagok és transzformációk validálása.
- `js/studioAssetAdapters.js`, `js/parametric3d/assetAdapter.js`: alkalmazás-/jelenetadatok átalakítása Generic Asset formára.
- `js/solidGeometryBuilder.js`, `js/shapeGeometry.js`, `js/parametric3d/primitiveGeometry.js`: meglévő geometriaépítő rétegek.
- `js/parametric3d/sceneDocument.js`: verziózott, rendererfüggetlen parametrikus jelenetdokumentum; jelenleg v1 és mm/Z-up.
- `js/parametric3d/manifoldKernel.js`: Manifold WASM adapter Boolean union/difference/intersect és további geometriai műveletek alapjához. Az automatizált teszt fake Manifold implementációval igazolja az adapter hívási szerződését; ez önmagában nem helyettesíti a valódi WASM böngészős geometriai elfogadási tesztet.

### 3.3. Kép és vektor
- `js/image/imagePipeline.js`, `js/imageAnalysis*.js`, `js/buildThicknessGrid.js`, `js/buildPreview3DMesh.js`: kép-előfeldolgozás, elemzés, vastagság-/magasságrács és preview alapok.
- M06: képterület, geometriai/statisztikai adatok, kontúr- és topológiai feldolgozás, vektorátadás és persistence modulok.
- M07: Vector Document/Engine, objektum- és rétegmodell, kijelölés, transzformáció, compound path, SVG dokumentum/path, viewport, command bus, undo/redo és toolpath pipeline.
- Ezekből a kiszúró, pecsét, sablon, logó/STL, gravírozási és lézeres termékek sok közös funkciót használhatnak.

### 3.4. Import, javítás és gyártási ellenőrzés
- `js/meshImport.js`, `js/meshImportAdapters.js`, `js/meshRepair.js`.
- `js/intelligentMeshRepair/*`: javítási jelöltek, mintafelismerés, provenance, delta, preview, verifier, riport, knowledge base, undo/redo.
- Ez külön hálókezelő termékcsalád alapja lehet; nem kell minden generátor saját javítót írjon.

### 3.5. Export
- `js/exportManager.js` közös regiszter és Generic Asset validáció.
- Konkrét Generic Asset adapterek regisztrálva: STL, 3MF, OBJ, PLY.
- glTF/GLB exportáló kód és Three.js adapter létezik, de a központi Export Manager elérhető formátumlistája jelenleg nem regisztrálja ezeket automatikusan; a konkrét alkalmazás bekötését külön kell vizsgálni.
- AMF, FBX, USD/USDZ, BLEND, STEP/IGES és SOLIDWORKS formátumok a regiszterben tervezettként szerepelnek. A formátumnév definíciója nem exportképesség.
- OBJ/PLY/STL/3MF adapterek automatizált tesztjei vannak; a fájlok célalkalmazásban történő megnyitása és az anyag-/színhelyesség külön elfogadási kapu.

## 4. Export státusz – fontos pontosítás

A `exportManager.js` alapján a központi Generic Asset útvonalban jelenleg ténylegesen elérhető:
- STL
- 3MF
- OBJ
- PLY

A regiszterben további formátumok szerepelnek, de `planned` állapotúak. A GLTF/GLB külön exporter fájlokkal rendelkezik, de az Export Manager elérhető listájában jelenleg nem szerepelnek. Egyes termékek, például a Kulcstartó saját Three.js export-integrációt is használhatnak. Ezért a termékenkénti tényleges exportkínálatot nem szabad a közös Export Manager listájával összekeverni; a következő auditkörben minden UI/export útvonalat külön ellenőrizni kell.

## 5. Három szabványos szerkesztőszint

### S1 – Egyszerű szerkesztő
Cél: gyors, vezetett, kevés döntést igénylő termékkészítés.
- sablon- és alakzatválasztás;
- néhány fő paraméter;
- szöveg/kép/SVG bevitel, ahol a termék támogatja;
- automatikus méretezés és alapértelmezések;
- élő előnézet;
- alapvető nyomtathatósági figyelmeztetések;
- mentés, projekt megnyitása és export.

Nem tartalmaz általános Boolean, objektumhierarchia vagy kézi hálószerkesztő eszközöket.

### S2 – Haladó szerkesztő
Cél: több komponens és összetettebb, gyártásorientált testreszabás.
- objektum-/alkatrészlista;
- több test és több grafikai objektum;
- boolean union, difference, intersection, ha a kernel és az input validáció engedi;
- furatok, kivágások, peremek, eltolások;
- réteg-, anyag- és színkezelés;
- részletes méretek és transzformációk;
- fejlettebb ellenőrzés és javítás.

### S3 – Professzionális Parametric Studio
Cél: általános, objektumorientált és parametrikus szerkesztés.
- teljes jelenet-/objektumhierarchia;
- parametrikus primitívek és termékkomponensek;
- pontos transzformációk és munkasíkok;
- fejlett Boolean és később lekerekítés/letörés;
- komponens- és kapcsolatkezelés;
- fejlett export, validálás és dokumentumkezelés.

A Boolean művelet a Manifold adapterben és tesztekben már jelen van, de a termékszerkesztőbe történő biztonságos, felhasználói szintű integrációt még külön kell igazolni. A fillet/chamfer nem tekinthető általánosan késznek.

## 6. Szerkesztők közötti projektátadás – kötelező szabályok

1. Egy projektazonosító és egy közös, verziózott projektboríték minden szerkesztőszinthez.
2. A projektboríték tartalmazza: `schemaVersion`, `productId`, `documentType`, `documentVersion`, `editorLevel` (utolsó használt nézet), `parameters`, `objects`, `assets`, `materials`, `sourceFiles`, `extensions`, `createdAt`, `updatedAt`.
3. Az egyszerű szerkesztő a számára ismeretlen `extensions` és magasabb szintű objektumadatokat változatlanul megőrzi.
4. S2/S3 megnyitáskor a termék saját paraméteres dokumentumát/objektumait olvassa; nem csak egy lapított STL hálót.
5. STL/OBJ/PLY exportból visszaimportált modell nem állítható vissza eredeti parametrikus objektummá automatikusan. Ez különbség a szerkeszthető projekt és a gyártási export között.
6. Minden szintváltás előtt autosave; betöltési vagy migrációs hiba esetén az eredeti projekt érintetlen marad, és külön másolat/mentési pont készül.
7. Nem támogatott termékfunkciót a másik szerkesztő nem törölhet csendben; jelzi, hogy melyik szinten szerkeszthető.

## 7. Termékcsaládok és szerkesztőszint-besorolás

A besorolás javaslat, nem végleges fejlesztési státusz.

| Termék / termékcsalád | Elsődleges szint | Másodlagos szint | Megjegyzés |
|---|---|---|---|
| Kulcstartó, névtábla | S1 | S2/S3 | Már működő termék; elsődlegesen integráció, nem újraírás |
| Litofán | S2 | S3 | Kép- és vastagságparaméterezés |
| Dombormű | S2 | S3 | Kétoldalas relief és részletes geometria |
| Egyszerű 3D szöveg | S1 | S2/S3 | Font- és szövegmodul újrahasznosítása |
| Kiszúró | S1 | S2/S3 | Kontúr, fal, vágóél, fogóperem |
| Pecsét / lenyomat | S1/S2 | S3 | Kép-/vektoralapú relief, tükrözés, fogantyú |
| Tortadísz / topper | S1 | S2 | Kontúr, szöveg, összekötő hidak |
| Poháralátét | S1 | S2/S3 | Kontúr, grafika, relief, perem |
| QR-/Braille-jelölő | S1 | S2 | Kód/karakter → geometria |
| Kép STL / logó domborítás | S1 | S2/S3 | M06 és Vector Engine |
| Mintázó henger | S2 | S3 | Ismétlődő vektorminta és hengerpalást |
| Doboz, fogaskerék, mechanika | S2 | S3 | Parametrikus geometriák, későbbi összetett kapcsolatok |
| Parametrikus általános tervezés | S3 | — | Parametric 3D Studio |
| Mesh import/javítás | S2 | S3 | Külön szakmai eszköz, nem egyszerű termékgenerátor |
| Lézeres képelőkészítés | S1 | S2 | Egyszerű képalapú gyártási workflow |
| Lézeres vektorszerkesztő | S2 | S3 | M07 Vector Engine |

## 8. Egyszerű szerkesztőkkel indítandó termékek – javasolt sorrend

1. **3D szöveg és felirat:** a meglévő fontCatalog/fontGeometry/fontPicker és Kulcstartó szövegkezelés újrahasznosításával.
2. **Kiszúró:** M06 kontúr- és M07 compound path/offset validáció, Manifold/3D geometriai extrudálás adapterrel.
3. **Tortadísz / névtábla:** kulcstartó szöveg + kontúr + hidak, közös egyszerű Editor.
4. **QR-/Braille-jelölő:** kód-/karaktergenerálás, egyszerű geometriai kimenet.
5. **Kép STL / logó:** M06 képelemzés + Vector Engine + Generic Asset.
6. **Pecsét / lenyomat:** a domborító motor és vektoros kontúr újrahasznosításával.

A kulcstartó nem újraépítendő első termék. A későbbi közös S1/S2 felületbe történő adapteres bekötés és regresszióteszt a feladata.

## 9. Kategorizálási elv

A navigációs kategória, a termékoldal és a szerkesztőszint külön fogalom:
- **Kategória:** a felhasználó hogyan találja meg a terméket (pl. Kép alapú, Szöveg és felirat, Használati tárgy, Kiszúró és pecsét, Parametrikus alkatrész).
- **Termékoldal:** egy konkrét termék célja, bemutatója, sablonjai, bemenetei és indító gombja.
- **Szerkesztőszint:** S1/S2/S3 felületi és eszközkészlet, amelyet a termék konfigurációja választ ki.

Egy termékoldal több szerkesztőszintet is felkínálhat; az alapértelmezett a felhasználó és a termék összetettsége alapján választott szint.

## 10. Következő audit- és megvalósítási feladatok

### A. Forrás- és integrációs audit folytatása
- HTML script/import gráf: melyik modul ténylegesen melyik oldalról töltődik be.
- Export útvonalak termékenként: kulcstartó saját exporter vs közös Export Manager.
- Projektmentés: melyik alkalmazás ment a jelenlegi IndexedDB repositoryba, és milyen sémával.
- Parametric Studio valódi Manifold WASM és Boolean böngészős próba.
- M06/M07 M08 dokumentáció és CI státusz egyeztetése a tényleges workflow eredményekkel.
- Duplikált katalógusfájlok olvasási/írási útvonalának felderítése.
- Teljes npm test és böngészős smoke tesztek, a jelenlegi CI futásokkal együtt.

### B. Közös projektformátum
- S1/S2/S3 projektboríték és migrációs szabályok.
- Termék-specifikus dokumentumsémák és extension namespace-ek.
- Meglévő IndexedDB projektek veszteségmentes migrációja.
- Ismeretlen mezők round-trip megőrzésének tesztje.

### C. Egyszerű szerkesztő és első termékek
- Egységes S1 editor shell.
- Termékkonfiguráció és képességmanifest.
- Először 3D szöveg/felirat prototípus, mert a fontmodul és kulcstartó szöveggeometria már létezik.
- Kiszúró következőként, M06/M07 kontúralapokra építve.
- Minden termék külön termékoldal; az Editor UI és projektmodell közös.

## 11. Státuszjelölések

- **KÉSZ – FORRÁSBAN:** implementáció és kapcsolódó teszt látható.
- **AUTOMATIKUSAN TESZTELT:** az adott tesztcsomag lefutott és sikeres.
- **FELHASZNÁLÓ ÁLTAL HASZNÁLHATÓNAK JELZETT:** a felhasználó ténylegesen kipróbálta.
- **BÖNGÉSZŐBEN ELLENŐRIZENDŐ:** kód létezik, de a valós UI/interaction nincs igazolva.
- **RÉSZLEGES:** a modul vagy adapter alapja megvan, de a teljes felhasználói workflow nincs kész.
- **TERVEZETT:** dokumentációban vagy katalógusban szerepel, implementáció nincs igazolva.

## 12. Források és auditnyom

Elsődleges vizsgálati források a `feature/multicolor-3mf` ágon:
- `data/toolDirectory.json`, `catalog.json`, `data/catalog.json`
- `docs/modular-architecture-audit.md`, `docs/design-system-audit.md`
- `docs/parametric-3d-studio.md`, `parametric-3d-studio/*`
- `js/generatorRegistry.js`, `js/studioCore.js`, `js/projectRepository.js`, `js/genericAssetCore.js`
- `js/parametric3d/*`, `js/vector/*`, `js/image/*`, `js/intelligentMeshRepair/*`
- `js/keychain.js`, `js/exportManager.js`, konkrét export adapterek
- `tests/*`, `package.json`, `.github/workflows/*`

A dokumentumot minden következő auditkörben konkrét teszteredményekkel és ellenőrzött import-/használati kapcsolatokkal kell bővíteni. A hiányzó böngészős tesztet nem szabad kész állapotként feltüntetni.


## 2026-12-15 – Második auditkör: mélyebb integrációs ellenőrzés

**Ellenőrzött ág/commit:** `feature/multicolor-3mf` / `9b508707fe789ae2bffb50eec13a64787bc8b970`  
**Ellenőrzött fájlállomány:** 332 fájl, rekurzív Git tree, nem csonkolt.  
**Ellenőrzés módja:** aktuális fájlok újraolvasása, modul- és HTML-kapcsolatok vizsgálata, tesztparancsok és workflow-k áttekintése.  
**Párhuzamos fejlesztési szabály:** ez az állapotfelvétel a fenti commitra érvényes; minden új auditkör előtt az aktuális branch HEAD-et és az érintett fájlokat ismét ellenőrizni kell.

### 2.1. Parametric 3D Studio – státuszkorrekció

Az első audit összefoglalója alulbecsülte a felhasználói integráció szintjét. Az aktuális források alapján:
- `parametric-3d-studio.html` tartalmazza a Boolean egyesítés, kivonás, metszés, lekerekítés és letörés vezérlőit.
- `js/parametric3d/studioBootstrap.js` a kijelölt két objektumot átadja a Manifold kernelnek, majd az eredmény meshét új objektumként illeszti a jelenetbe.
- A Boolean művelet eredménye származtatott mesh; az operandusok parametrikus definíciója az eredmény mesh létrejöttekor nem marad az eredményben. Undo-val az előző állapot visszaállítható.
- A lekerekítés/letörés jelenleg csak parametrikus téglatest minden élére vonatkozik; nem tetszőleges élkijelölés.
- A `studioBootstrap.js` a közös `projectRepository.js` mentés/betöltés és recovery API-ját használja.
- A közös Export Manager UI be van kötve; a parametrikus jelenet Generic Assetté alakul export előtt.

**Pontos státusz:** kódban integrált és automatizált tesztekkel védett funkciók; valódi CDN/WASM betöltés, böngészős Boolean futás, mobil/WebGL viselkedés, IndexedDB helyreállítási UX és Bambu Studio/szeletelő elfogadás még nyitott. A mock WASM teszt nem bizonyít valós böngészős kernelfutást.

### 2.2. Projektmentés – jelenlegi valóság

- `js/projectRepository.js`: IndexedDB adatbázis `stl-studio-projects`, repository séma v2, projekt- és recovery rekordok. A repository támogatja a forráskép Blobot és opcionális elemzési adatot.
- A fájl fejlécének dokumentációja szerint a generált hálókat nem menti, azokat a forráskép és beállítások alapján újraépíti.
- Parametric Studio: a repositoryban `state: { mode: "parametric", scene }` formában tárolja a jelenetet; recovery snapshot is bekötött.
- Vector Engine: saját `Vector Document v9` modellje és `js/vector/projectIO.js` JSON szerializálása van; a lézeres felület projektfájlba (.lvp/JSON) ment és onnan nyit.
- M06: külön `ANALYSIS_RESULT_SCHEMA_VERSION = 1` szerializálja a typed array-ket és elemzési eredményt.
- Kulcstartó és a Litofán/Dombormű mentési útvonalát külön integrációs térképen kell ellenőrizni; a repository létezése nem bizonyítja, hogy mindegyik alkalmazás ezt használja.

**Következtetés:** a helyi mentési képesség több területen létezik, de nincs még egyetlen, minden szerkesztő által használt univerzális projektboríték. A szerkesztők közötti veszteségmentes S1/S2/S3 átadás külön közös projektmodell, migráció és round-trip teszt feladata.

### 2.3. M06 – állapot

Az `M06 Image Analysis.md` a kódoldali M06.2–M06.14 lezárását rögzíti. A leírás szerint a több-régiós vektorimport, régiónkénti rétegképzés, compound path szélső esetek, Worker fallback és elemzési helyreállítási versenyhelyzet kezelése elkészült. A felhasználói böngészős tesztet a dokumentum kifejezetten nem tekinti lefutottnak. A 3D litofán/dombor generátorok közvetlen compound-path fogyasztása külön integrációs feladat.

### 2.4. M07 – állapot és dokumentációs eltérés

A M07 dokumentum több részállapotot tartalmaz, ezért nem szabad a fájl elején lévő régi összefoglaló sort önmagában aktuális státusznak venni.

Az ellenőrzött tartalom szerint:
- M07.1 és M07.2 Vector Engine szerződés/façade implementáció létezik.
- M07.3.1–M07.3.6 geometriai alapelemek és compound path adapter szerepelnek késznek.
- M07.3.7 Boolean/Offset algoritmusok nincsenek implementálva a Vector Engine-ben. Ez nem ellentmondás a 3D Manifold Boolean funkcióval: két külön geometriai alrendszerről van szó.
- M07.4 render adapterek, M07.5 interakciós parancsok, M07.6 toolpath pipeline részleges.
- A lézeres editor teljes dokumentuméletciklusának VectorEngine példányra átállítása és a valós böngészős elfogadás nyitott.
- A M07 dokumentum korábbi CI-megjegyzései korábbi sikertelen futásokat említenek; a repo aktuális Actions állapotát mindig a vizsgált HEAD-hez kell kapcsolni, nem a régi megjegyzésekhez.

### 2.5. M08 – státusz

Az `M08 Geometry Integration.md` továbbra is előkészítési javaslatként jelöli az M08-at; implementáció nem indult. A specifikáció M07 lezárásától teszi függővé. Az M08-at nem szabad elkezdett vagy kész integrációként feltüntetni.

### 2.6. Teszt- és CI-lefedettség

A `package.json` fő `npm test` parancsa a következő csoportokat futtatja: generátorok/fontok, Vector Engine, export és mesh repair, image analysis/M06, parametrikus Studio, Studio workspace, platform UI, projektkezelő, public home és Test Center.

A vizsgált HEAD-hez közvetlenül nem találtam GitHub Actions futást, mert az utolsó commitok dokumentációs módosítások voltak. A korábbi kód-commiton lévő sikeres workflow-k nem helyettesítik az új HEAD-en történő CI-ellenőrzést. A dokumentációs commit után ezért nincs új kódteszt-eredmény állítva.

### 2.7. Újonnan azonosított hiányok és következő ellenőrzési feladatok

1. **Termékenkénti projekt- és exportútvonal-térkép:** Kulcstartó, Litofán, Dombormű, Lézeres képelőkészítő, Lézeres Vector Editor, Parametric Studio, AI 3D Studio.
2. **Közös projektboríték:** a meglévő séma v2, Vector Document v9, Parametric Scene v1 és M06 elemzési séma közötti adapter/migrációs terv.
3. **Ismeretlen mezők megőrzése:** alacsonyabb szerkesztőszint ne törölje a magasabb szintű adatokat.
4. **Parametric Studio valódi böngészős elfogadás:** CDN/WASM, Boolean, fillet/chamfer minőség, mobil/WebGL, exportfájl.
5. **Vector Engine integráció:** a façade tényleges használata és a laser editor teljes életciklusának átállása.
6. **Katalógusok és útvonalak:** `catalog.json`, `data/catalog.json`, `data/toolDirectory.json` és az oldalak tényleges navigációs kapcsolatai közötti eltérések.
7. **Párhuzamos munka:** új auditállítás csak a forrás commit SHA-jával, dátummal és ellenőrzött fájlokkal rögzíthető. Ha a vizsgálat közben a HEAD megváltozik, az érintett fájlokat újra kell olvasni, és az auditot az új állapotra kell átvezetni.

### 2.8. Forrásfájlok ehhez az auditkörhöz

- `M06 Image Analysis.md`
- `M07 Vector Engine.md`
- `M08 Geometry Integration.md`
- `docs/parametric-3d-studio.md`
- `parametric-3d-studio/projekt_leirat.md`
- `parametric-3d-studio/jovo_tervezet.md`
- `js/projectRepository.js`
- `js/parametric3d/studioBootstrap.js`
- `js/parametric3d/manifoldKernel.js`
- `js/vector/document.js`
- `js/vector/projectIO.js`
- `js/vector/engine.js`
- `js/imageAnalysisPersistence.js`
- `package.json`


### 2.9. Katalógusok és eszköztárak szétválasztása – 2026-12-15

A három katalógusfájl nem ugyanazt a szerepet tölti be, ezért nem szabad őket egyetlen forrásként kezelni:
- `catalog.json`: generátorok (litofán/dombormű) és alapvető 2D/3D alakzatok katalógusa.
- `data/catalog.json`: ugyanezen alakzat- és generátorkészlet másik példánya. A két fájl kategória- és elemazonosítói megegyeznek, de a generátorok sorrendje eltér. A következő lépésben meg kell találni, melyik oldal/modul melyik fájlt olvassa.
- `data/toolDirectory.json`: a platform nyolc fő eszközkategóriájának (AI 3D, Generátorok, Textúrák, Háló, Nyomtatás, Konvertálás, Nézegetők, Lézer) külön eszközjegyzéke. Az elemek `live` és `planned` státuszt kapnak.

A `toolDirectory.json` alapján a jelenlegi jegyzék többek között live-ként jelöli a Parametric 3D Studio, Litofán, Dombormű, Kulcstartó/Névtábla, Mesh Import, Mesh Repair, Lézeres Vector és Lézeres Raster eszközöket. A többi felsorolt elem planned. A státusz a katalógusban rögzített termékstátusz, nem független böngészős elfogadási bizonyíték.

**Auditkövetelmény:** a következő körben fel kell tárni a tényleges fetch/import útvonalakat, a katalógusok használati helyét, az esetleges duplikált adatforrásokat és a státuszjelölések UI-megjelenítését. Egyik katalógust sem töröljük vagy vonjuk össze, amíg az olvasó/író kapcsolatok nincsenek bizonyítva.
