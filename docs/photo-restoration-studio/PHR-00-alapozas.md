# PHR-00 – Feltárás és architekturális alapozás

Dokumentumazonosító: PHR-SPEC-000  
Kapcsolódó jegyzék: PHR-MANIFEST-001  
Kapcsolódó teszt: PHR-TEST-001

Állapot: **PHR-00 megvalósítva; navigáció és előnézeti felület bekötve; regressziós ellenőrzés sikeres**  
Projekt: `zsopro/stl_generators`  
Fejlesztési ág: `feature/multicolor-3mf`  
Modul: Photo Restoration Studio

## Cél

A műhely új, önálló **Kép** főágának és a Photo Restoration Studio munkafelületének létrehozása úgy, hogy a későbbi helyreállító motor moduláris, tesztelhető és más alkalmazásokból újrahasznosítható legyen.

## PHR-00 hatóköre

1. A meglévő képfeldolgozó, képelemző, Worker, műveleti visszajelző, navigációs és projektmentési komponensek feltárása.
2. A közös és a termékspecifikus felelősségek elválasztása.
3. A Photo Restoration Studio külön belépési pontjának és első felületének létrehozása.
4. A Műhely navigációban az új Kép főág felvétele.
5. A következő szakaszok adat-, pipeline-, teszt- és minőségi szerződéseinek rögzítése.
6. Regressziós teszt alap létrehozása.

## Nem része a PHR-00-nak

- Sérüléseltávolító vagy inpainting algoritmus.
- Automatikus színezés.
- De-blur / szuperfelbontás.
- Arcazonosságot módosító generatív feldolgozás.
- Három ténylegesen javított A/B/C eredmény előállítása.
- Felhőmentés és portrészépítő átadás.

Ezeket a későbbi szakaszok valósítják meg. A PHR-00 felület nem mutathat szimulált feldolgozási eredményt.

## Felhasználói munkafolyamat

### Automatikus javítás

- Helyreállítás kapcsoló: karc, repedés, gyűrődés, folt, tükröződés és fényképezési hiba javítása.
- Színezés kapcsoló: csak kifejezett választásra induljon; bekapcsolásakor a szükséges helyreállítás és részlet-előkészítés automatikusan aktiválódik.
- Részletjavítás kapcsoló: zajcsökkentés, élesség és részletkiemelés.
- Három változat: A természetes, B kiegyensúlyozott, C részletgazdag.
- Minden futtatás új, külön eredménykészletet hoz létre; az eredeti forrás változatlan marad.

### Tartalommegőrzési invariánsok

- Eredeti képpontok és forrásfájl megőrzése.
- Képkivágás, képarány és kompozíció változatlan.
- Nincs automatikus crop, zoom, perspektívaváltás vagy újrakomponálás.
- Személyek száma, testhelyzet, tárgyak és háttér pozíciója megőrzendő.
- Arcazonosság és életkori jellemzők nem retusálhatók át önkényesen.
- Bizonytalan, rekonstruált területek jelölése confidence map segítségével.
- Minőségromlás vagy jelentős kompozícióeltérés esetén a Quality Gate utasítsa el az eredményt.

## PHR-00 elfogadási feltételek

- A Kép főág megjelenik a Műhely navigációban.
- A Képjavító Studio útvonal megnyitható asztali és mobil nézetben.
- A felhasználó képet tud betölteni és helyben előnézetben megtekinteni.
- A három automatikus kapcsoló működik; színezés bekapcsolásakor a szükséges előfeltétel-kapcsolók aktiválódnak.
- A javítás indítása nem állíthatja, hogy eredmény született, amíg a PHR-01/02 motor nincs implementálva.
- Az új modulok és navigációs bejegyzések automatizált tesztjei rendelkezésre állnak.
- A meglévő platformfejléc és műhelynavigáció regressziója ellenőrzött.

## Szakaszok

- PHR-00 – Feltárás, modulhatárok, navigáció és UI-alap.
- PHR-01 – Forráskép-betöltés, diagnosztika, képi minőségi jellemzők, sérüléstérkép.
- PHR-02 – Klasszikus, AI nélküli javító pipeline és A/B/C variánsok.
- PHR-03 – Színezés és színkonzisztencia.
- PHR-04 – Kompozíció-, arcazonosság- és bizonytalanságvédelem.
- PHR-05 – Quality Gate és referencia-adatkészlet.
- PHR-06 – Nagy felbontású, csempézett feldolgozás és teljesítmény.
- PHR-07 – Részletes javítás.
- PHR-08 – Szakértői szerkesztés.
- PHR-09 – Export, projektmentés és későbbi átadási API.
- PHR-10 – Integrációs, regressziós és gyártási elfogadási tesztek.

## Kereskedelmi leválasztás

A hozzáférés nem UI-elrejtésre épül. A funkciójogosultságokat szolgáltatási szinten kell ellenőrizni:
- `photo.auto` – ingyenes automatikus javítás.
- `photo.detail` – későbbi fizetős részletes javítás.
- `photo.expert` – későbbi fizetős szakértői szerkesztés.
- `photo.ai-assist` – opcionális, külön jogosultságú AI-kiegészítés.

A PHR-00 nem kötődik fizetési szolgáltatóhoz; csak a capability/entitlement határokat rögzíti.

## Biztonság és adatkezelés

Az elsődleges feldolgozás helyben, a böngészőben történjen. AI vagy felhőszolgáltatás csak külön, egyértelmű felhasználói engedéllyel kaphat képadatot. Az eredeti képet nem írjuk felül. A napló ne tartalmazzon képpontadatot vagy személyes metaadatot.


## Megvalósítási napló – 2026-12-21

- Új Műhely-főág: **Kép**.
- Új munkafelület: `photo-restoration-studio/index.html`.
- Képbetöltés és helyi előnézet elkészült; az eredeti fájl nem módosul.
- A helyreállítás, színezés és részletjavítás kapcsolói működnek; színezés esetén a szükséges előfeltétel-kapcsolók automatikusan bekapcsolnak.
- Az A/B/C eredményhelyek és a feldolgozási folyamat előkészített nézete megjelenik.
- A javításindító gomb szándékosan inaktív marad a PHR-01/02 motor elkészültéig; nincs szimulált eredmény.
- PHR-specifikus automatizált tesztek: **5/5 sikeres**.
- A teljes generator regression workflow: sikeres.
- Platform UI, M06, M07, M09 és Laser Vector ellenőrzések: sikeres.
- GitHub Pages build és deploy: sikeres.
- A valós böngészős M14 elfogadási futásban 17 teszt sikeresen lefutott; a futás végső lezárása külön ellenőrzendő.

A PHR-00 a navigációs és felületi alapozás szintjén lezárható. A tényleges fénykép-helyreállító algoritmus fejlesztése a PHR-01 szakaszban kezdődik.


## Egységes platformfejléc – kiegészítés

A Képjavító Studio a közös PlatformHeader és PlatformBrand komponenseket használja. A márka az STL Generators két színű platformlogója, névvel és Studio/Beta lockuppal. A jobb oldali visszalépés szövege „← Kép”, célja category.html?category=image. A fejléc CSS-e a közös studioHeader.css és platform-brand.css fájlokból érkezik; a platform-brand stílus a lapstílusok után töltődik be. A PHR modul nem tartalmaz saját, párhuzamos logó- vagy navigációs markupot.

## Fájlazonosítás és változáskövetés

A PHR modul minden saját fájlja stabil File-ID-t kapott. A pontos útvonalakat, felelősségeket, függőségeket, fogyasztókat és tesztkapcsolatokat a PHR-MANIFEST-001 jegyzék tartalmazza. Új fájl létrehozásakor az azonosítót ugyanott kell regisztrálni; átnevezéskor a File-ID változatlan marad.

## PHR-01–PHR-11 végrehajtási hivatkozás

A tényleges első algoritmus- és UI-integráció leírása: `PHR-01-11-megvalositas.md` (PHR-SPEC-011). A fázisok részletes státuszát és a kész/nem kész képességek határát ott kell naprakészen tartani. A PHR-00 korábbi „a javító motor még nincs bekötve” állapotleírása történeti napló, a jelenlegi belépési pont már a `photo-restoration-studio/ui/controller.js`.
