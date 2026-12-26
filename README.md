# STL Generators Studio

A projekt böngészőalapú 3D és lézeres alkotóplatform.

- `index.html` – nyilvános bemutatóoldal.
- `auth.html` – átmeneti fejlesztői belépő (kliensoldali kényelmi kapu, nem biztonsági védelem).
- `profile.html` – belépés utáni fejlesztői profil- és indítóoldal.
- `projects.html` – projektkezelő munkakörnyezet.
- `old/` – archivált, már nem használt korábbi változatok.
- `studio.html` – a jelenlegi 3D Studio alkalmazás belépési pontja.

A fejlesztés aktív ága: `feature/multicolor-3mf`.


## M10–M14 parametric geometry pipeline

The active `feature/multicolor-3mf` branch now includes multi-contour linked profile editing with undo/redo (M11), a multi-contour CAD Sketch with dimensional/geometric constraints and hole-aware extrusion (M12), and visual Sweep plus per-station source-profile Loft workflows (M13), covered by browser/manufacturing acceptance tests (M14).

- `npm run test:parametric` – M11–M13 unit and integration regression.
- `npm run test:browser` – Chromium E2E, including the real Manifold WASM runtime.
- `npm run validate:exports` – independent manufacturing export validation.

See the M10–M14 stage notes for supported geometry and acceptance boundaries.

---


## Modellbontó és összeállító

Új, specifikációs állapotú modul a `model-splitting-studio/` könyvtárban. A részletes architektúrát, F0–F12 fejlesztési szakaszokat és fájlkapcsolatokat lásd a modul dokumentumaiban. A menü célhelye: Háló és nyomtatás-előkészítés → Modellbontó és összeállító. Még nem implementált funkció.


## Modellbontó és összeállító

- `model-splitting-studio.html` / `model-splitting-studio.js`: két külön Háló-kategóriás belépési mód közös munkafelülettel.
- `model-splitting-studio/core/modelSplittingCore.js`: determinisztikus topológia, régiónövesztés, geometriai/szín szerinti régiók, manuális kijelölés, vágásisík-klippelés, kötésterv, kalibráció, exploded transzform, alkatrészkinyerés és assembly manifest.
- `model-splitting-studio/core/ModelSplittingController.js`: közös módvezérlés, brush, Undo/Redo, alkatrész- és összeállítási műveletek.
- `js/genericAssetAdapters.js`: importált hálók generikus adatmodellre alakítása.
- `js/threeViewport.js`: Generic Asset face-picking és nem destruktív kijelölési overlay.
- `tests/model-splitting-core.test.js`, `tests/model-splitting-controller.test.js`, `tests/browser/model-splitting-acceptance.spec.js`: algoritmus-, vezérlő- és böngészős tesztek.
- `.github/workflows/model-splitting-core.yml`: célzott algoritmusmag-CI.
