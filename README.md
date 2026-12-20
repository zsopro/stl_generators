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

The active `feature/multicolor-3mf` branch now includes linked profile regeneration (M11), a sketch constraint solver (M12), sweep/loft mesh generation (M13), and a browser/manufacturing acceptance suite (M14).

- `npm run test:parametric` – M11–M13 unit and integration regression.
- `npm run test:browser` – Chromium E2E, including the real Manifold WASM runtime.
- `npm run validate:exports` – independent manufacturing export validation.

See the M10–M14 stage notes for supported geometry and acceptance boundaries.
