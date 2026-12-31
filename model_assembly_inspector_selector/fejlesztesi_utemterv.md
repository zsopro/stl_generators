# MAIS – M0–M9 fejlesztési terv és megvalósítási napló

Utolsó frissítés: 2026-12-30
Repository: `zsopro/stl_generators`
Branch: `feature/multicolor-3mf`

## Közös alap – Assembly Data Contract 2.0
- [x] Formátumfüggetlen v2 specifikáció létrehozása.
- [x] v1 bemeneti mezők kompatibilitásának megtartása.
- [x] Column-major 4×4 transzformációs konvenció rögzítése.
- [x] Component és újrafelhasználható geometry/instance szétválasztása.
- [x] Source coordinate/unit/capability mezők.
- [x] PBR material és texture referencia mezők.
- [x] Hierarchia, geometria, anyag és textúra referencia-validáció.
- [x] 3MF/glTF/GLB/OBJ adapterek v2-kompatibilis assembly komponenseket adnak át.
- [ ] PLY, textúra payload és teljes instancing erőforrás-megosztás átállítása.
- [ ] Valós többformátumos fixture- és round-trip teszt.

## M0 – Felmérés és integrációs tervezés
- [x] Meglévő importadapterek és mesh-diagnosztika felmérése.
- [x] Integrációs pont és meglévő korlátok dokumentálása.
- [ ] Böngészős, valós fájlokkal végzett teljes integrációs audit.

## M1 – Formátumfelismerés
- [x] Meglévő formátum-regiszter újrafelhasználása.
- [x] GLB magic-byte és fejlécméret-ellenőrzés.
- [x] STL ASCII/bináris, PLY, OBJ és glTF tartalomalapú előzetes felismerése.
- [x] Kiterjesztés és felismerhető tartalom eltérésének elutasítása.
- [x] 3MF ZIP-konténer felismerése; a belső OPC/3MF validációt a meglévő importáló végzi.
- [x] Szintetikus tartalom-alapú fixture tesztek STL/PLY/OBJ/glTF/GLB/3MF felismerésre.
- [ ] Valós, sérült és határeset formátum-fixture tesztek; teljes M1 lezáró audit.

## M2 – Belső szerkezet feltérképezése
- [x] Közös inspector belépési pont.
- [x] 3MF resources/build objektumgráf, object nevek és különálló mesh-ek feldolgozása.
- [x] 3MF components hierarchia és komponens/build transzformációk megőrzése.
- [x] glTF/GLB scene/node/mesh/primitive leképezése, lokális és világmátrixokkal.
- [x] OBJ object/group határok és per-face material group hivatkozások megőrzése.
- [x] MTL- és textúrafájlok betöltése a modellel együtt kiválasztott fájlokból (hálózati letöltés nincs).
- [x] PLY vertex/face és vertex color beolvasása az adapterben.
- [x] PLY több objektum: tárolt azonosító (pl. `object_id`) vagy különálló héjak alapján; normál, UV és csúcsszín megőrzése.

## M3 – Assembly és hierarchia
- [x] Contract szintű parent/child és transzformációs mezők.
- [x] STL koordináta-alapú vertex-hegesztés és kapcsolt héjak szétválasztása, ismételt facet-vertexek kezelésével.
- [x] STL héjfelismerés a Web Workerben fut, az eredmény a főszálra kerül átadásra.
- [x] 3MF és glTF/GLB hierarchia/transzformáció adapter.
- [ ] Geometry instancing közös erőforrásként való deduplikálása.
- [x] 3MF transzformációkompozíció, ciklus- és mélységvédelem.
- [x] glTF scene world matrix és lokális matrix megőrzése.
- [ ] Cross-format transzformációs regressziós fixture-ek.

## M4 – Metaadatok
- [x] Alap geometriai metaadatok.
- [x] Contract szintű PBR material, texture és source coordinate mezők.
- [x] 3MF alapanyag-színek és forrásegység/koordinátarendszer.
- [x] glTF PBR anyagok, textúra-hivatkozások, UV/normál/vertex color attribútumok.
- [x] OBJ per-part UV/normál és anyagcsoport hivatkozások.
- [x] PLY vertex color megőrzése a közös mesh metaadatban.
- [x] OBJ/MTL és glTF textúrák eredeti képadata az assembly `textures[].blob` mezőjében.

## M5 – Előnézet
- [x] Helyi canvas-alapú kártya-előnézet.
- [x] Anyag-/színhelyes miniatűrök.
- [x] Nagy hálóknál mintavételezett canvas előnézet (max. 1500 háromszög/kártya).
- [x] Textúra- és csúcsszínek megjelenítése a kártyák előnézetén.
- [ ] Textúrázott 3D nézet és háttérszálas preview pipeline.
- [x] Kijelölt alkatrész kiemelése a 3D nézetben (WebGL és egyszerűsített 2D nézet).

## M6 – Kiválasztó
- [x] Egyedi/többszörös kijelölés, összes kijelölése/törlése, snapshot.
- [x] Alkatrésznév szerinti kliensoldali keresés.
- [x] Típus-, anyag- és színszűrő.
- [x] Kijelölés megfordítása és csoport-csomópontok kizárása a közvetlen hálóátadásból.
- [ ] Teljes billentyűzetes és képernyőolvasós audit.

## M7 – Editor routing
- [x] Editorfüggetlen callback és adapter-regiszter alap.
- [x] Mesh Repair Studio eseményhíd és fogadóoldali integráció.
- [x] A MAIS kiválasztó a tényleges import munkaterületbe integrálva, az importált mesh újraolvasása nélkül.
- [ ] További szerkesztők regisztrációja, ha a célmodulok editor API-ja elérhető.
- [x] Kiválasztott mesh world transzformációval történő átadása a Mesh Repair munkaterületnek.
- [ ] Teljes anyag/attribútum round-trip.

## M8 – Reassembly és export
- [x] Kiválasztási snapshot és forrást nem módosító származtatott assembly alap.
- [x] Kiválasztott mesh komponensek külön 3MF build objektumként exportálhatók.
- [x] Közvetlen „Kijelölés exportálása 3MF-be” művelet a kiválasztó felületén.
- [x] 3MF export anyag-hozzárendeléseket és színeket, forrásegység-konverziót és tengelykonverziót kezel.
- [x] Mesh Repair átadásnál az összevonásból eredő struktúra-vesztés figyelmeztetése.
- [x] Mesh Repair útvonalon minden támogatott bemenetből STL export.
- [ ] Külön OBJ export és teljes attribútum round-trip.
- [ ] Reimport és round-trip összehasonlítás, Bambu Studio kompatibilitási próba.

## M9 – Tesztelés és stabilizálás
- [x] Contract v2 egységtesztek hozzáadva.
- [x] Contract, formátumfelismerés, kiválasztás, routing, reassembly és OBJ inspector tesztek hozzáadva.
- [x] Korábbi GitHub Actions MAIS baseline sikeres: 34 teszt, 0 hiba (2026-12-19, commit 8f0a547).
- [x] STL és PLY regressziós esetek hozzáadva; a MAIS tesztcsomag jelenlegi célmérete 36 teszt.
- [x] Az új importfelület-integráció, workeres héjfelismerés és export-validátor módosítások push-alapú CI-futtatása elindult; az utolsó ellenőrzéskor a futások még sorban álltak.
- [x] Importáló, exporter, inspector, router és UI szintaxisellenőrzése a MAIS CI-parancsba felvéve.
- [ ] A legfrissebb GitHub Actions futások eredményének (zöld/piros) ellenőrzése még hátravan.
- [ ] Valós 3MF/GLB fixture tesztek és böngészős/WebGL/mobil/Bambu Studio ellenőrzés.
- [x] A 3MF assembly-export validátor több mesh objektumot, build-hivatkozást és erőforrás-azonosítót vizsgál; a nem létező objektumszintű anyaghivatkozás eltávolítva.
- [ ] A 3MF assembly-export azonosítóinak és validátorral való kompatibilitásának teljes, valós fájlos próbája.
- [x] Rövid felhasználói átvételi teszt elkészítve: `MAIS_ATVETELI_TESZT.md`.
- [x] STL facet-vertex duplikációs regressziós teszt hozzáadva.
- [x] A pull_request path filter kiegészítve az összes MAIS-hoz tartozó import-, worker-, exporter- és tesztfájllal.

## Külső regressziós megfigyelés
- A MAIS saját CI-csomagjának korábbi verziója zöld volt (34/34); a mostani integrációs módosítások újrafuttatása szükséges.
- A M09 Manufacturing Pipeline és a QAE Mesh Quality futás zöld.
- A M07/3D generátor regressziós csomagokban két SVG path parser teszt továbbra is hibázik; ezek a MAIS modulon kívüli lézeres/vector útvonalhoz tartoznak.
- [x] OBJ object/group integrációs teszt.
- [ ] Valós 3MF/GLB fixture tesztek.
- [ ] Browser/WebGL/mobil és Bambu Studio kompatibilitási tesztek.

## Készültségi szabály
Egy szakasz csak akkor jelölhető késznek, ha az implementáció, integráció, automatizált teszt és valós fájlos ellenőrzés is sikeres. A specifikáció vagy tesztfájl megléte önmagában nem jelent kész funkciót.


## 2026-12-26 CI-visszajelzés és javítások

- A MAIS validation futásban 44 tesztből 43 sikeres volt. Az egyetlen hiba a hibás kiterjesztésű OBJ tesztje volt: a parser a formátum-aláírás ellenőrzése előtt futott le, ezért parser-specifikus hiba jelent meg. Javítás: az `inspectAssembly` először ellenőrzi a fájl tartalmi aláírását és a kiterjesztést, és csak utána indítja az import adaptert.
- A 3MF validátor numerikus erőforrásazonosító-ellenőrzésében talált hibás regex javítva.
- A 3MF manifold ellenőrzés most az export 5 tizedesjegyű pontosságán koordináta szerint összehegeszti a duplikált facet-csúcsokat, így a triangle-soup STL eredetű hálók topológiája is ellenőrizhető.
- A `test:mais` szintaxisellenőrzése kiterjed a `threeMFValidator.js` fájlra is.
- A javításokat követő MAIS GitHub Actions futás (run 207) és az M09 Manufacturing Pipeline futás (run 1689) a legutóbbi ellenőrzéskor még sorban állt; sikeres eredményük még nem igazolt.
- A külön 3D generator regression futásban M13 loft több külső kontúros tesztje továbbra is hibás (degenerált háromszög). Ez M0–M9 MAIS hatókörén kívüli, külön M13 javítási tétel; nem lett elrejtve vagy a teszt kikapcsolásával megkerülve.


## 2026-12-27 MAIS M0–M9 véglegesítési kör

- [x] A 2026-12-26-i korábbi MAIS validation run 207 sikeresen lezárult.
- [x] A korábbi M09 Manufacturing Pipeline run 1689 sikeresen lezárult.
- [x] 3MF ZIP olvasó átállítva a központi könyvtár rekordjaira; STORE és DEFLATE (deflate-raw) támogatás hozzáadva.
- [x] ZIP data descriptor feldolgozás és kibontott méret/CRC ellenőrzés hozzáadva; titkosított és ZIP64 csomagok egyértelműen elutasítva.
- [x] Anyag nélküli háromszögek elfogadása; anyaghivatkozás esetén az erőforrás és index továbbra is validált.
- [x] Külön ZIP regressziós tesztfájl hozzáadva (STORE, DEFLATE + data descriptor, CRC-hiba, csonka ZIP).
- [x] A MAIS CI path filter kiterjesztve az új ZIP tesztre.
- [x] A felhasználói átvételi kérdőív kibővítve 3MF/GLB/OBJ/STL/PLY, Mesh Repair, round-trip, Bambu Studio, mobil és teljesítmény tesztpontokkal.
- [ ] A 2026-12-27-i módosítások utáni MAIS CI futás eredményének ellenőrzése még folyamatban van.
- [ ] Valós fájlos, böngészős és Bambu Studio teszt csak felhasználói környezetben igazolható.
- [ ] OBJ MTL és képi textúra teljes adatmegőrzése, PLY több önálló objektumra bontása, 3D viewport selection highlight és nagy fájlos mobil teljesítményteszt még nincs igazoltan kész.

**Állapot:** a ZIP-kompatibilitási és validációs fejlesztés bekerült a feature branchbe; M0–M9 teljes lezárása a friss CI és a felhasználói átvételi teszt sikeréig nem jelenthető ki.


## 2026-12-30 Átvételi próba szintetikus fájlokkal (Chromium) és javítások

Talált és javított hibák:
- [x] GLB/glTF import a böngészőben nem működött: a Web Workerben nincs importmap, ezért a `three` nem töltődött be. A worker most a főszálra adja vissza ezt a két formátumot.
- [x] A 300 sornál hosszabb csúcslistával kezdődő OBJ-t a formátumfelismerés elutasította.
- [x] A héjbontás nem kötötte össze a háromszögek sarkait, ezért egyetlen zárt test is több „alkatrészre” esett.
- [x] A 3MF forgatási mátrixa transzponálva került alkalmazásra; nem mm egységnél az összevont háló eltolása sem volt átváltva.
- [x] Több 3MF anyagcsoport ütköző azonosítója megakasztotta az assembly létrehozását.
- [x] 3MF Production Extension (`p:path`, Bambu Studio/OrcaSlicer) külön modellfájljainak feloldása.
- [x] A kiválasztó címe és másodlagos gombjai olvashatatlanok voltak a sötét témán.

Új közös modulok: `js/meshComponents.js`, `js/companionFiles.js`, `js/materialLibrary.js`, `js/viewport/triangleOverlay.js`, `js/texture/textureSampler.js`.
Tesztek: `tests/mais-companion-import.test.js`, `tests/browser/mais-import-acceptance.spec.js`.

Nyitott:
- [ ] Friss CI-eredmény, valós fájlok, valódi mobil eszköz és Bambu Studio próba.
- [x] A modellbontó stúdió a közös importkliensre váltott; mind a 4 böngészős tesztje sikeres.
- [ ] Textúra és PLY csúcsszín beágyazása a 3MF exportba (jelenleg figyelmeztetés jelzi).
- [ ] Bambu Studio objektumnevek és filamentszínek olvasása a `Metadata/` fájlokból.
  - Részben implementálva (2026-12-31): a saját Bambu export `Metadata/model_settings.config` fájlba írja az objektumneveket és alap-extrudereket; az import az extrudert olvassa és alkalmazza. A nevet a parser kiolvassa, de az import nem használja. A `project_settings.config` filamentszíneit az import olvassa, de ezt a fájlt semmi nem írja, és integrációs teszt nincs rá. A `<part>` szintű extruderek nem olvasódnak be, ezért valódi, több részes Production Extension fájlnál az alapszín hibás (semleges) lehet. Valódi Bambu Studio fájllal nem ellenőrzött.
  - A beágyazott 3MF textúra (`m:texture2d`) elhalasztva; nem implementált.
