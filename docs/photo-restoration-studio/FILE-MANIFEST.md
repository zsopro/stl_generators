# Photo Restoration Studio – fájlazonosító és függőségi jegyzék

Dokumentumazonosító: PHR-MANIFEST-001  
Modulazonosító: PHR-MODULE-001  
Fő specifikáció: PHR-SPEC-000  
Komponensfeltárás: PHR-AUDIT-001  
Fejlesztési ág: feature/multicolor-3mf  
Repository: zsopro/stl_generators

## Azonosítási szabályok

1. Minden PHR-specifikus forrás-, teszt- és dokumentumfájl stabil File-ID-t kap.
2. A File-ID átnevezéskor vagy mozgatáskor nem változik.
3. Új fájl csak jegyzékbe vétellel válhat a modul hivatalos részévé.
4. A függőségeket útvonal és File-ID szerint is rögzíteni kell.
5. Közös platformkomponenst nem másolunk a PHR könyvtárba; közvetlenül használjuk.
6. Minden felületi változást PHR- és platform-regressziós teszttel kell ellenőrizni.

## Fájlregiszter

| File-ID | Útvonal | Felelősség | Kapcsolatok |
|---|---|---|---|
| PHR-UI-HTML-001 | photo-restoration-studio/index.html | Oldalstruktúra, fejléc bootstrap, képbetöltő, eredmény UI és PHR-08 később fizetős jelölés | PHR-UI-CSS-001, PHR-UI-CSS-003, PHR-UI-JS-001, PlatformHeader |
| PHR-UI-CSS-001 | photo-restoration-studio/photo-restoration-studio.css | PHR-specifikus layout és vezérlőstílusok | HTML, design tokens, sharedStudioSkin, studioHeader, platform-brand |\n| PHR-UI-CSS-003 | photo-restoration-studio/photo-restoration-studio.css | PHR-08 később fizetős szakértői szakasz jelölésének stílusa | PHR-UI-HTML-001, PHR-SPEC-011 |
| PHR-UI-JS-001 | photo-restoration-studio/photo-restoration-studio.js | PHR-00 legacy UI controller (nem betöltött kompatibilitási fájl) | PHR-UI-HTML-001 |
| PHR-CORE-001 | photo-restoration-studio/core/contracts.js | Közös képadat- és job-szerződések | PHR-PIPE-001, PHR-ACCESS-001 |
| PHR-ANALYSIS-001 | photo-restoration-studio/analysis/diagnostics.js | Képi diagnosztika és sérülésjelölt-maszk | PHR-PIPE-001 |
| PHR-PROC-001 | photo-restoration-studio/processing/classical.js | Mediánszűrés, tónusnormalizálás, élesítés, heurisztikus színezés | PHR-VARIANTS-001 |
| PHR-PROC-ADV-001 | photo-restoration-studio/processing/classicalAdvanced.js | Gamma, percentilis tónusnyújtás, élvédő bilaterális zajcsökkentés, élvédő élesítés, maszkolt operátor | PHR-12, PHR-13, PHR-TEST-ADV-001 |
| PHR-SPEC-CLASSICAL-019 | docs/photo-restoration-studio/PHR-12-19-CLASSICAL-ROADMAP.md | AI nélküli algoritmusmotor szakaszterve és elfogadási kapui | PHR-12–19 |
| PHR-TILES-001 | photo-restoration-studio/processing/tiles.js | Overlap-alapú csempézett képfeldolgozás | PHR-PIPE-001 |
| PHR-DETAIL-001 | photo-restoration-studio/editors/detailedRepair.js | Javítómaszk, ecset és maszkolt mediánjavítás | PHR-ACCESS-001 |
| PHR-EXPERT-001 | photo-restoration-studio/editors/expertDocument.js | Nem roncsoló rétegmodell, undo/redo | PHR-ACCESS-001 |
| PHR-QUALITY-001 | photo-restoration-studio/quality/preservation.js | Vászonmegőrzés és confidence map | PHR-GATE-001, PHR-VARIANTS-001 |
| PHR-GATE-001 | photo-restoration-studio/quality/quality-gate.js | Geometriai minőségkapu | PHR-VARIANTS-001, PHR-PIPE-001 |
| PHR-VARIANTS-001 | photo-restoration-studio/variants/planner.js | A/B/C jelöltváltozatok előállítása | PHR-PROC-001, PHR-GATE-001 |
| PHR-PIPE-001 | photo-restoration-studio/core/pipeline.js | Automatikus feldolgozási pipeline | PHR-ANALYSIS-001, PHR-VARIANTS-001 |
| PHR-WORKER-001 | photo-restoration-studio/workers/restoration.worker.js | Worker belépő és progress protokoll | PHR-PIPE-001 |
| PHR-ACCESS-001 | photo-restoration-studio/core/entitlements.js | AUTO/DETAIL/EXPERT/AI capability határok | PHR-CORE-001 |
| PHR-EXPORT-001 | photo-restoration-studio/core/export.js | PNG eredményexport | Browser Canvas API |
| PHR-CONTROLLER-001 | photo-restoration-studio/ui/controller.js | Képbetöltés, feldolgozás, A/B/C megjelenítés | PHR-PIPE-001, PHR-ACCESS-001, PHR-EXPORT-001 |
| PHR-TEST-002 | tests/photo-restoration-phr01-11.test.js | PHR-01–11 algoritmus- és hozzáférési regresszió | PHR-ANALYSIS-001, PHR-PROC-001, PHR-PIPE-001 |
| PHR-TEST-003 | tests/photo-restoration-advanced.test.js | PHR-06–08 csempézés, részletes maszk és szakértői history teszt | PHR-TILES-001, PHR-DETAIL-001, PHR-EXPERT-001 |
| PHR-TEST-ADV-001 | tests/photo-restoration-classical-advanced.test.js | PHR-12–13 klasszikus tónus-, zaj- és maszkolási regresszió | PHR-PROC-ADV-001 |
| PHR-SPEC-011 | docs/photo-restoration-studio/PHR-01-11-megvalositas.md | PHR-01–11 megvalósítási státusz és korlátok | PHR-ROADMAP-001 |
| PHR-ROADMAP-001 | docs/photo-restoration-studio/PHR-ROADMAP.md | Szakaszok, kimenetek, tesztkapuk | PHR-SPEC-000, PHR-SPEC-011 |
| PHR-TEST-001 | tests/photo-restoration-phr00.test.js | PHR-00 UI-, navigációs és fejléc-regresszió | HTML, headerConfigs, PlatformHeader |
| PHR-SPEC-000 | docs/photo-restoration-studio/PHR-00-alapozas.md | Termék- és szakaszspecifikáció, elfogadási kritériumok | AUDIT, MANIFEST |
| PHR-AUDIT-001 | docs/photo-restoration-studio/komponens-feltaras.md | Meglévő komponensek és újrahasznosítási lehetőségek | SPEC, MANIFEST |
| PHR-MANIFEST-001 | docs/photo-restoration-studio/FILE-MANIFEST.md | Fájlazonosítók, tulajdonlás, függőségek és tesztkapcsolatok | Minden PHR-fájl |

## Közös, külső modulfüggőségek

| Komponens | Útvonal | Használat |
|---|---|---|
| PlatformHeader | js/core/ui/PlatformHeader.js | Egységes fejléc renderelése |
| PlatformBrand | js/core/ui/PlatformBrand.js | Közös logó, márkanév, Studio/Beta lockup |
| Header bootstrap | js/core/ui/headerBootstrap.js | photoRestoration konfiguráció inicializálása |
| Header config | js/core/ui/headerConfigs.js | STL Generators standard fejléc + ← Kép visszalépés |
| Header CSS | css/studioHeader.css, css/platform-brand.css | Közös fejléc és logó megjelenése |
| Workshop category | category.html, js/categoryPage.js | Kép főág eszközlistája |
| Tool directory | data/toolDirectory.json | Kép főág és Képjavító Studio regisztrációja |

## Függőségi gráf

```mermaid
flowchart TD
  SPEC[PHR-SPEC-000] --> AUDIT[PHR-AUDIT-001]
  SPEC --> MANIFEST[PHR-MANIFEST-001]
  HTML[PHR-UI-HTML-001] --> CSS[PHR-UI-CSS-001]
  HTML --> JS[PHR-UI-JS-001]
  HTML --> HEADER[PlatformHeader + PlatformBrand]
  HEADER --> CONFIG[headerConfigs.photoRestoration]
  HEADER --> BRANDCSS[studioHeader.css + platform-brand.css]
  PIPE[PHR-PIPE-001] --> ANALYSIS[PHR-ANALYSIS-001]
  PIPE --> VARIANTS[PHR-VARIANTS-001]
  VARIANTS --> OPS[PHR-PROC-001]
  VARIANTS --> GATE[PHR-GATE-001]
  CONTROLLER[PHR-CONTROLLER-001] --> PIPE
  CONTROLLER --> EXPORT[PHR-EXPORT-001]
  TEST[PHR-TEST-001 + PHR-TEST-002] --> HTML
  TEST --> PIPE
  TEST --> SPEC
```

## Oldalfejléc szerződés

- Kanonikus komponens: PlatformHeader.
- Márkakomponens: PlatformBrand.
- Márka: STL Generators / Studio / Beta.
- Bal oldal: platformlogó és márkanév.
- Jobb oldal: ← Kép.
- Vissza cél: category.html?category=image.
- Tilos külön PHR logó-markupot vagy alternatív visszanavigációs fejlécet létrehozni.

## Elfogadási kapuk

- [x] A PHR-00–11 első implementációs fájljai File-ID-val szerepelnek a regiszterben.
- [ ] Minden függőség és fogyasztó rögzített.
- [ ] A fejléc a közös renderelőt használja.
- [ ] A visszalépés a Kép kategória eszközlistájára vezet.
- [ ] PHR és platform header regressziós tesztek sikeresek.
- [ ] A Pages build/deploy az aktuális commiton sikeres.
## PHR-12–19 új fájlok

| File-ID | Útvonal | Felelősség | Kapcsolatok |
|---|---|---|---|
| PHR-DAMAGE-014 | photo-restoration-studio/analysis/damageDetectors.js | Karc-, por/folt-, repedés/gyűrődés-jelölt detektorok | PHR-14, PHR-CLASSICAL-PIPE-019 |
| PHR-MASK-015 | photo-restoration-studio/processing/maskOps.js | Morfológiai maszkoperátorok és védett területek kizárása | PHR-15, PHR-CLASSICAL-PIPE-019 |
| PHR-REPAIR-016 | photo-restoration-studio/processing/localRepair.js | Korlátozott lokális maszkolt rekonstrukció és bizonytalanság | PHR-16, PHR-CLASSICAL-PIPE-019 |
| PHR-COLOR-017 | photo-restoration-studio/processing/referenceColor.js | AI-mentes Lab referencia-színtranszfer | PHR-17, PHR-CLASSICAL-PIPE-019 |
| PHR-QUALITY-018 | photo-restoration-studio/quality/restorationGate.js | Védett pixelek, alpha és geometriai invariánsok ellenőrzése | PHR-18, PHR-CLASSICAL-PIPE-019 |
| PHR-CLASSICAL-PIPE-019 | photo-restoration-studio/core/classicalPipeline.js | Integrált AI-mentes klasszikus feldolgozási API, csempézés és manifest | PHR-12–19 |
| PHR-TEST-019 | tests/photo-restoration-phr12-19.test.js | PHR-12–19 algoritmus- és integrációs regressziós tesztek | PHR-DAMAGE-014, PHR-MASK-015, PHR-REPAIR-016, PHR-COLOR-017, PHR-QUALITY-018 |

| PHR-CLASSICAL-WORKER-019 | photo-restoration-studio/workers/classicalRestoration.worker.js | AI-mentes integrált pipeline Worker adaptere és transfer protokollja | PHR-CLASSICAL-PIPE-019 |
