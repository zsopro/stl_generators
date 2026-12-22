# SVG → DXF – fájlazonosítás és felelősségek

| Fájl | Szerep | Újrahasznosítás / kapcsolat |
|---|---|---|
| svg-to-dxf.html | Konverter oldal, standard fejléc, import/előnézet/elemzés/export | headerBootstrap.js, sessionManager.js |
| css/svgDxfConverter.css | Reszponzív konverter felület | platform stílusrendszer |
| js/conversion/svgDxfConverter.js | UI vezérlés, fájlbetöltés, hibajelentés, letöltés | svgToDxf.js |
| js/conversion/svgToDxf.js | SVG elemzés, DXF entitásgenerálás, validálás | js/vector/svgImport.js, js/vector/geometry.js |
| tests/svg-to-dxf.test.js | Egység-, preflight- és DXF-validálási regressziók | Node test runner |
| data/toolDirectory.json | Konvertálás menüpont elérhető útvonala | kategóriakatalógus |
| js/categoryPage.js | Kategóriaoldal nyelvi címkéi és leírása | menüelem |
| js/core/ui/headerConfigs.js | Közös platformfejléc konfigurációja | headerBootstrap.js |
| package.json | A konverziós regressziós teszt bekötése | npm test |
| docs/svg-to-dxf/ROADMAP.md | Fejlesztési szakaszok és műszaki korlátok | projekt dokumentáció |

A konverter nem módosítja a lézeres szerkesztő dokumentumait és nem írja át a forrás SVG-t. A DXF → SVG külön adapterként kerül majd a közös konverziós rétegbe.
