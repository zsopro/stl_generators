# M08 – Valós Manifold WASM böngészős smoke teszt

## Futtatás

1. A repository gyökeréből indíts egyszerű HTTP szervert (például `python3 -m http.server 8000`).
2. Nyisd meg: `http://localhost:8000/tests/browser/manifold-wasm-smoke.html`.
3. Kattints a **Valós WASM teszt futtatása** gombra.
4. A tesztnek zöld/sikeres eredményt kell mutatnia; a célzott térfogat 168 mm³, 0,02 mm³ toleranciával.

A harness a rögzített `manifold-3d@3.5.5` böngészős buildet tölti be import mapen keresztül, és a projekt tényleges `createManifoldKernel()` adapterét használja. Nem mock implementációt használ.

## Lefedett esetek

- 10 × 10 mm külső kontúr és 4 × 4 mm belső lyuk extrudálása 2 mm magasságra.
- A geometria térfogatának független elvárt értékhez hasonlítása (168 mm³).
- Háromszögindexek és geometriai kimenet alapellenőrzése.
- Z eltolás.
- Csavarás és felső skálázás.
- Nulla extrudálási vastagság elutasítása.

## Korlát

Ez böngészős, valós WASM smoke teszt. Nem helyettesíti a teljes 3D Studio E2E folyamatot, a különálló szigetek/érintkező kontúrok teljes topológiai mátrixát, illetve az STL/3MF slicer-elfogadást. A CDN elérés szükséges.
