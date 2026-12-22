# SVG → DXF – fájlazonosítás és felelősségek

| Fájl | Szerep | Kapcsolat / újrahasznosítás |
|---|---|---|
| svg-to-dxf.html | Konverter oldal, standard platformfejléc, import/előnézet/elemzés/export | headerBootstrap.js, sessionManager.js |
| css/svgDxfConverter.css | Reszponzív konverter felület | platform stílusrendszer |
| js/conversion/svgDxfConverter.js | Fájlbetöltés, előnézet, felhasználói állapot, diagnosztikai jelentés, letöltés | svgToDxf.js |
| js/conversion/svgToDxf.js | SVG elemzés adapter, R2000 DXF entitásgenerálás, preflight és export utáni validálás | js/vector/svgImport.js, js/vector/geometry.js |
| js/vector/svgImport.js | SVG XML, méretek, ViewBox, stílus, transzformációk és geometria feldolgozása | közös vektoros motor |
| js/vector/svgPathParser.js | SVG path parancsok és kontúr-útvonalak feldolgozása | svgImport.js |
| js/vector/geometry.js | DOM-független Bézier-lapítás és geometriai primitívek | közös vektoros motor |
| tests/svg-to-dxf.test.js | DXF struktúra, mértékegység, handle, geometriai kiterjedés és veszteségi preflight egységtesztjei | Node test runner |
| tests/browser/svg-to-dxf-acceptance.spec.js | Valós böngészős import → elemzés → export, jóváhagyás és blokkoló hiba elfogadási tesztjei | Playwright |
| playwright.config.js | SVG → DXF böngészős teszt felvétele az elfogadási tesztcsomagba | tests/browser |
| data/toolDirectory.json | Konvertálás menüpont elérhető útvonala | kategóriakatalógus |
| js/categoryPage.js | Kategóriaoldal nyelvi címkéi és leírása | menüelem |
| js/sessionManager.js | Bejelentkezési munkamenet ellenőrzése | konverter oldal |
| js/core/ui/headerBootstrap.js | Közös platformfejléc inicializálása | headerConfigs.js |
| js/core/ui/headerConfigs.js | Közös platformfejléc konfigurációja | headerBootstrap.js |
| package.json | Konverziós egységtesztek és böngészős tesztek futtatása | npm test / npm run test:browser |
| docs/svg-to-dxf/ROADMAP.md | Fejlesztési szakaszok, műszaki döntések és elfogadási kritériumok | projekt dokumentáció |
| docs/svg-to-dxf/ERROR-CATALOG.md | Hibakódok, felhasználói magyarázatok és javítási teendők | UI jelentés |

A konverter nem módosítja a lézeres szerkesztő dokumentumait és nem írja át a forrás SVG-t. A DXF → SVG külön adapterként kerül majd a közös konverziós rétegbe. A konverter a meglévő SVG-importot és geometriai motort használja, nem épít párhuzamos parser- vagy geometriai rendszert.
