# UV diagnosztika – első kiadás

## Elérhetőség

- Menü: Műhely → Textúrák → UV diagnosztika
- Oldal: `uv-inspector.html`
- UI: `js/uvInspectorStudio.js`
- Motor: `js/texture/uvToolkit.js`
- Tesztek: `tests/uv-toolkit.test.js`

## Ellenőrzések

- UV0 buffer megléte és pontos csúcsonkénti elemszáma.
- Nem véges UV értékek.
- 0–1 tartományon kívüli koordináták (alap tolerancia: 1e-6).
- Nulla vagy közel nulla területű UV háromszögek (alap epsilon: 1e-12).
- UV befoglaló tartomány és terület.

## Nem támogatott

- UV unwrap és automatikus szigetképzés.
- UV-sziget átfedésvizsgálat.
- Szigetek automatikus elforgatása, skálázása és atlaszba rendezése.
- Padding, bleeding és mipmap-safe peremkitöltés.
- Normal map és Ambient Occlusion bake.
- UV2 lightmap koordináták és Baked Lighting.

A zöld alapellenőrzés kizárólag a fenti, ténylegesen lefuttatott UV0 ellenőrzéseket jelenti. Nem bizonyítja, hogy a teljes textúratérkép átfedésmentes vagy gyártásra/rendererre kész.
