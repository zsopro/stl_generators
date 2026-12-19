# M0 – Lézerplatform állapotfelmérés és M01–M07 integráció

**Vizsgált ág:** `feature/multicolor-3mf`  
**Vizsgált commit:** `97ea4701c494e1228706643e50330c3059b9de3c`  
**Dátum:** 2026-12-15  
**Hatókör:** a lézeres funkciók és a közös M01–M07 motorok forráskód- és CI-alapú állapotfelmérése.  
**Ágkorlátozás:** a munka kizárólag ezen az ágon történhet; a `main` ág nem módosítható.

## 1. Alapelv és modulhatárok

A 14 lézeres menüpont a felhasználói funkciókatalógus. Az M01–M07 ezzel szemben közös platformmotorok és adat-/szolgáltatási rétegek. A kettő nem helyettesíti egymást.

Az M01–M04 általános platformalapok, amelyek több szerkesztőben és generátorban újrahasznosíthatók. Az M05–M07 a képből vektoros gyártási geometriáig vezető folyamatban közvetlenül érintettek.

**M00 külön modulnévként nincs igazolva.** A „nulladik szakasz” munkafázis, nem új motor. Nem hozunk létre M00 modult addig, amíg nincs rá elfogadott specifikáció.

## 2. A 14 lézeres menüpont

A `data/toolDirectory.json` katalógusban rögzített menüpontok – a lista változatlanul megőrzendő:

1. Lézer Studio – munkatér
2. Vektoros rajzoló és szerkesztő
3. Lézeres szöveg és felirat
4. Gyors képelőkészítés – varázsló
5. Kontúrkövetés és vektorizálás
6. Réteg- és műveletkezelő
7. Lézerparaméterek
8. Anyagkönyvtár és tesztmátrix
9. Elrendezés és anyagkihasználás
10. Kerf és illesztés kompenzáció
11. Gép- és munkadarab-profilok
12. Útvonal-előnézet és szimuláció
13. Gépkimenet és G-code export
14. Lézervágási generátorok

A katalógusban 2 elem `live`, 12 elem `planned` státuszú. Ez a katalógusállapot; önmagában nem bizonyítja, hogy a tervezett elemekhez semmilyen részfunkció nem készült.

## 3. M01–M07 állapot

A státuszok jelentése:
- **Kódban igazolt:** a megnevezett implementáció és kapcsolata a vizsgált branch-en megtalálható.
- **Részleges:** az alap vagy egy adapter létezik, de a teljes integráció/elfogadás nem igazolt.
- **Újratesztelendő:** a kód létezik, de az adott környezetben vagy valós adatokkal végzett teszt hiányzik.
- **Fejlesztendő:** konkrét hiány vagy ismert integrációs rés.

### M01 – Generic Asset Core
**Állapot: kódban igazolt, integrációs lefedettség bővítendő.**

- `js/genericAssetCore.js` – verziózott, milliméter-alapú, formátumfüggetlen 3D asset-szerződés; mesh-, index-, anyag-, szín- és transzformációvalidálás.
- `js/studioAssetAdapters.js` – litofán/dombormű Studio modell, importált mesh és Three.js objektum adapterei.
- A Three.js adapter a world-space koordinátákat az egységes assetbe süti, nem ad át Three.js runtime objektumokat.
- A lézeres 2D vektoros dokumentum nem 3D Generic Asset; nem szabad kényszerből ebbe a szerződésbe tenni. A közös 3D export/import pontokon használható.

**Következő ellenőrzés:** a 3D import/export és a lézeres 3D munkadarab-kimenet tényleges közös adapterútvonalának feltérképezése.

### M02 – Generator Registry
**Állapot: kódban igazolt, lézeres generátorregisztráció fejlesztendő.**

- `js/generatorRegistry.js` regisztrálja a litofán és dombormű generátorokat.
- A regiszter generátorspecifikus algoritmusokra és Inspector renderelőkre hivatkozik; nem másolja át az algoritmusokat.
- A lézeres 2D/gyártási generátorok teljes, közös regisztrációja nem igazolt.

**Következő ellenőrzés:** a 14 menüpont mögötti tényleges generátorok és képességek hozzárendelése; csak valóban generátor jellegű elemek kerüljenek a registry-be.

### M03 – Parameter / Inspector
**Állapot: részleges.**

- `js/inspectorController.js` – a Studio Inspector eseménykezelése és párosított vezérlők.
- `js/inspectorRenderer.js` – a generátorregiszterből kéri le a definíciókat, és a közös Inspector vezérlőhöz kapcsolódik.
- A források alapján az Inspector renderelés és eseménykezelés létezik; a teljes, minden lézeres eszköz által használt, deklaratív paraméterséma/validációs motor megléte nem bizonyított.
- A lézeres editor műveleti paraméterei külön műveletmodellben szerepelnek.

**Fejlesztési irány:** a paraméterséma, normalizálás, validálás és UI-renderelés közös szerződésének megállapítása. Nem készítünk második motort, ha a meglévő Inspector kibővíthető.

### M04 – App Shell / Session
**Állapot: részleges, platformintegráció kódban igazolt.**

- `js/appShell.js`, `js/studioNavigation.js`, `js/sessionManager.js` léteznek.
- A Studio alkalmazás a platform shellt és navigációs réteget használja.
- A sessionManager saját dokumentációja szerint statikus GitHub Pages környezetben kliensoldali kényelmi kapu, nem biztonsági hitelesítés.
- A lézeres munkatér platform-header bootstrapja létezik, de a teljes profil-/projekt-/mobilnavigációs és session-helyreállítási elfogadás külön vizsgálandó.

**Következő ellenőrzés:** viewport-váltás, újratöltés, visszalépés, közvetlen URL és session-visszaállítás böngészős tesztje.

### M05 – Image Pipeline
**Állapot: kódban igazolt, valós képes elfogadási teszt hiányos.**

- `js/image/imagePipeline.js` – közös raszterfeldolgozó; fájltípus- és méretellenőrzés, méretezés, crop, forgatás, tükrözés, tónuskorrekció, szürkeárnyalat/szín, threshold és dithering.
- `js/laserImageWizard.js` közvetlenül a pipeline `processImage` függvényét hívja.
- `js/vector/editor.js` szintén ugyanazt a pipeline-t importálja.
- `tests/laser-image-wizard.test.js` a varázsló opcióinak normalizálását és gépparaméter-javaslatait teszteli. Ez nem teljes pixelkimeneti vagy böngészős képfeldolgozási teszt.

**Fejlesztendő teszt:** PNG/JPEG/WebP/BMP/GIF, átlátszóság, crop/rotation/flip, dithering és nagy képek tényleges pixelkimeneti tesztje; böngészős Worker/fallback és mobil memóriaellenőrzés.

### M06 – Image Analysis
**Állapot: kódban igazolt; automatizált regresszió zöld; valós fotós és böngészős elfogadás újratesztelendő.**

- `js/imageAnalysis.js` – tónus-, színrégió-, komponens-, kontúr- és topológiaelemzés.
- `js/imageAnalysisAdapter.js` – M05 előkészített raszterének M06 bemenetté alakítása.
- `js/imageAnalysisVectorAdapter.js` – validált M06 régiók és lyukak átalakítása Vector Document compoundPath objektumokká.
- `js/vector/adapters/m06Engine.js` – közvetlen M06 → VectorEngine adapter.
- `js/vector/m06ImportBridge.js` – verziózott, lejáró, egyszer használatos sessionStorage átadás.
- A repository M06 dokumentációja kifejezetten külön kezeli a szintetikus M05 fixture-öket és a valódi fotós elfogadást; a kettő nem azonos.
- A 2026-12-15-i aktuális commit M06 workflow-ja sikeres.

**Nyitott:** valós forrásfotók, nagy képek, Worker fallback, böngészős sessionStorage átadás és mobil teljesítmény.

### M07 – Vector Engine
**Állapot: részleges, automatizált regresszió zöld.**

- `js/vector/engine.js` – meglévő document/object/layer/selection/history/operation/toolpath szolgáltatások közös façade-ja.
- `js/vector/geometry.js` – közös geometriai primitívek és útvonal-segédek.
- `js/vector/polygonBoolean.js` – compoundPath és GeoJSON MultiPolygon közötti Boolean adapter.
- `js/vector/adapters/m06Engine.js` – M06 eredményből validált VectorEngine példányt hoz létre.
- A lézeres editor importálja a közös Image Pipeline-t, a toolpath generátort és az InteractionCore-t, de jelenlegi szerkesztési műveleteinek egy része közvetlenül a dokumentumon és objektummodellen dolgozik. A teljes editor → Engine API átállás nincs igazolva.
- A Boolean adapter tesztjei injektált backenddel ellenőrzik a bemenet/kimenet szerződését. A CDN-ről betöltött `polygon-clipping@0.15.7` tényleges algoritmusának böngészős integrációja még nincs bizonyítva.
- Az aktuális commit M07 workflow-ja sikeres.

**Fejlesztendő:** editor Engine API-ra átállítása fokozatosan és regressziómegőrzéssel; Boolean valódi backendteszt; SVG import/export round-trip; M06 lyuk/provenance megőrzés; nagy kontúrok és régi projektek regressziója.

## 4. Aktuális CI-ellenőrzés

A vizsgált commit `97ea4701c494e1228706643e50330c3059b9de3c` GitHub Actions futásai:
- Laser vector editor checks – sikeres.
- M06 image analysis regression – sikeres.
- M07 Vector Engine regression – sikeres.
- Platform UI regression – sikeres.
- 3D generator regression tests – sikeres.
- Pages build and deployment – sikeres.

Ezek az adott workflow-k automatizált ellenőrzéseit igazolják. Nem helyettesítik a böngészős, mobilos, valós képes vagy fizikai gépes elfogadási teszteket.

## 5. M0 munkalista

| Azonosító | Feladat | Állapot |
|---|---|---|
| M0.1 | A 14 lézeres menüpont és státusz rögzítése | Kódban ellenőrizve |
| M0.2 | M01–M07 fájl- és API-leltár | Részleges; első audit elkészült |
| M0.3 | M05 → M06 → M07 adatkapcsolat | Kódban igazolt, böngészős elfogadás nyitott |
| M0.4 | M01–M04 közös motorok használata | Részleges |
| M0.5 | Duplikált funkciók és felelősségi határok | Folyamatban |
| M0.6 | Regressziók és integrációs tesztek | Célzott CI zöld; teljes elfogadás nyitott |
| M0.7 | Végleges fájltérkép és fejlesztési dokumentáció | E dokumentum első állapotfelmérési verziója |

## 6. Következő integrációs sorrend

1. M03 paraméterséma és a lézeres műveletmodell határainak tisztázása.
2. M05 pipeline pixelkimeneti tesztjeinek bővítése; a lézeres wizard és editor közös pipeline-használatának biztosítása.
3. M06 valós képes és nagy képes elfogadási tesztek.
4. M07 editor fokozatos átállítása a VectorEngine API-ra, elsőként a legkisebb kockázatú műveletekkel.
5. Boolean valódi backendteszt és SVG round-trip.
6. M06 → M07 → lézeres editor → toolpath → export teljes integrációs teszt.
7. A 14 menüpont funkció–motor–státusz mátrixának elkészítése.
8. Böngészős és mobilos elfogadási kör; ezután M0 lezárás.

## 7. Változtatási szabályok

- Nem készül párhuzamos geometriai, képfeldolgozó, minőségértékelő, paraméterező vagy projektkezelő motor, ha meglévő közös motor bővíthető.
- A lézeres funkciók saját domainlogikája külön marad; csak a valóban közös szolgáltatások kerülnek platformszintre.
- A 14 menüpont nem törölhető és nem vonható össze az M01–M07 modulokkal.
- A M06/M07 adatmodell verzióváltása csak migrációs és visszafelé kompatibilitási tesztekkel végezhető.
- A main ág érintetlen marad.


## 2026-12-19 – M07/M08/M09 fejlesztési folytatás

- M07: editor Engine API migráció tranche 2 kódban elkészült; a célzott M07 és Laser Editor CI ellenőrzés szükséges. A M06 handoff tranzakciós átállítása még hátra van.
- M08: valós Manifold WASM böngészős smoke tesztoldal és futtatási útmutató elkészült. A harness még nem futott le tényleges böngészőben ebben a fejlesztési munkamenetben.
- M09: lézeres Studio Inspector panel bekerült, gép- és anyagprofil mentés, preflight és export integráció elkészült. A többprofilos tár, 3D Studio panel és böngészős E2E még hátra van.
- Az M08/M09 core és az új UI kód CI státuszát a friss commit workflow-jai igazolják; a fizikai lézergépes, slicer és mobil/desktop elfogadás nem történt meg.
