# Formátumtámogatás – egységes képességmátrix

Dátum: 2026-12-31  
Forrásigazság: `js/conversion/formatRegistry.js`  
Ág: `feature/multicolor-3mf`

## Aktuális 3D formátumok

| Formátum | Import | Export | Fontos korlát |
|---|---|---|---|
| STL | KÉSZ | KÉSZ | geometria; nincs szabványos anyag, hierarchia vagy UV round-trip |
| 3MF | KÉSZ | KÉSZ | geometria, base material és build item; textúra round-trip részleges, extension figyelmen kívül maradhat |
| OBJ | KÉSZ | KÉSZ | elérhető normál/UV/anyag; MTL és textúra külső hivatkozásfüggő |
| PLY | KÉSZ | KÉSZ | vertex color/normál, a mezők elrendezése fájlonként eltérhet |
| glTF | KÉSZ | adapter kész | hierarchia, transzform, elérhető anyag/UV/vertex color; skinned animation round-trip nem garantált |
| GLB | KÉSZ | adapter kész | beágyazott glTF; skinned animation round-trip nem garantált |
| AMF | KÉSZ | NINCS | import adapter van; export nincs implementálva |
| STEP | NINCS | NINCS | natív B-rep CAD kernel szükséges |
| IGES | NINCS | NINCS | natív B-rep CAD kernel szükséges |
| FBX / BLEND / USD / USDZ | NINCS igazolva | NINCS igazolva | nem jelenhet meg elérhetőként a közös 3D konverterben |

A glTF/GLB exportot az adapter státusza külön jelzi; nem szabad teljes, veszteségmentes round-tripként hirdetni. AMF import támogatás nem jelent AMF exportot.

## Közös UI-szabályok

- A konverter menü a `formatRegistry.js` import/export képességeiből épüljön, ne kézzel felsorolt, túlzó formátumlistából.
- A célformátum csak akkor választható, ha `writeStatus` nem `planned`; a forrás csak akkor, ha `readStatus` `available`.
- Minden konverzió mutassa a veszteségfigyelmeztetéseket (UV, textúra, színek, hierarchy, material, animation).
- Az AMF exportot, STEP/IGES/FBX/BLEND/USD/USDZ támogatást ne jelölje késznek a katalógus.
- Minden import/export útvonalon legyen tartalom-alapú felismerés, hibás/truncated input elutasítás és kimeneti validálás.

## További elfogadási kapuk

- Slicer round-trip: Bambu Studio, OrcaSlicer és PrusaSlicer.
- 3MF multi-material és paint round-trip, texture limitation és material assignment tesztek.
- glTF/GLB export újraimport, UV0/UV2, materials, vertex colors és texture-loss jelentés.
- Nagy fájl, memória, cancellation és sérült input tesztek.
