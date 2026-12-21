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
| PHR-UI-HTML-001 | photo-restoration-studio/index.html | Oldalstruktúra, fejléc bootstrap, képbetöltő és eredmény UI | PHR-UI-CSS-001, PHR-UI-JS-001, PlatformHeader |
| PHR-UI-CSS-001 | photo-restoration-studio/photo-restoration-studio.css | PHR-specifikus layout és vezérlőstílusok | HTML, design tokens, sharedStudioSkin, studioHeader, platform-brand |
| PHR-UI-JS-001 | photo-restoration-studio/photo-restoration-studio.js | Helyi képbetöltés, előnézet, kapcsolófüggőségek, Object URL életciklus | PHR-UI-HTML-001 |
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
  TEST[PHR-TEST-001] --> HTML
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

- [ ] Minden PHR-fájl File-ID-val szerepel a regiszterben.
- [ ] Minden függőség és fogyasztó rögzített.
- [ ] A fejléc a közös renderelőt használja.
- [ ] A visszalépés a Kép kategória eszközlistájára vezet.
- [ ] PHR és platform header regressziós tesztek sikeresek.
- [ ] A Pages build/deploy az aktuális commiton sikeres.