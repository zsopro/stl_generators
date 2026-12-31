# SVG → DXF – hibakatalógus

A felület minden hibát vagy veszteségi figyelmeztetést konkrét üzenettel jelenít meg. A strukturált jelentés mezői: code, severity, element, message, action.

| Kód | Súlyosság | Ok | Felhasználói teendő |
|---|---|---|---|
| SVG_PARSE_ERROR / SyntaxError | blokkoló | Hibás XML, viewBox, méret vagy transzformáció | Javítsd az SVG szerkezetét és méretadatait. |
| SVG_FEATURE_NOT_PRESERVED | blokkoló | Nem támogatott SVG-elem, külső kép, nem feloldható hivatkozás vagy nem megőrizhető effektus | A jelentésben megnevezett elemet alakítsd támogatott vektorelemmé vagy távolítsd el. |
| SVG_IMAGE_UNSUPPORTED | blokkoló | Raszterkép nem exportálható vektoros entitásként | Vektorizáld a képet vagy távolítsd el. |
| SVG_FILL_TO_OUTLINE | jóváhagyás szükséges | A kitöltésből csak kontúr készül, HATCH kitöltés nem | Csak akkor engedélyezd, ha a kontúrként export megfelelő. |
| SVG_GRADIENT_FLATTENED | jóváhagyás szükséges | A színátmenet egyszínű kitöltéssé egyszerűsödik | Csak akkor engedélyezd, ha az egyszínű kitöltés elfogadható. |
| SVG_CLIP_UNSUPPORTED | blokkoló | A clipPath vágás nem vihető át, a levágott részek megjelennének | Végezd el a vágást a forrásgeometrián, majd távolítsd el a clipPath-t. |
| SVG_TRANSPARENCY_LOSS | jóváhagyás szükséges | R2000 nem őrzi meg az SVG átlátszóságát | Csak akkor engedélyezd, ha a teljes fedettség elfogadható. |
| SVG_TEXT_STYLE_FALLBACK | jóváhagyás szükséges | A forrás betűtípusa/stílusa STANDARD DXF szövegstílusra eshet vissza | Ellenőrizd a szöveget a cél CAD-programban. |
| SVG_INVISIBLE_OBJECT | blokkoló | A forrásban nem látható objektum DXF-geometriaként megjelenne | Tedd láthatóvá vagy távolítsd el az objektumot. |
| SVG_EMPTY_GEOMETRY | blokkoló | Nincs exportálható vektorgeometria | Ellenőrizd a fájl tartalmát. |
| DXF_ENTITY_UNSUPPORTED | blokkoló | Egy feldolgozott objektum nem rendelhető támogatott DXF-entitáshoz | Alakítsd át vagy távolítsd el a megnevezett objektumot. |
| DXF_PREFLIGHT_FAILED | blokkoló | Az export előtti ellenőrzés hibát talált | A mellékelt részletes hibákat javítsd, majd elemezd újra. |
| DXF_VERSION | blokkoló | Nem R2000 / AC1015 fejléc | Az exportálót vagy a fájlt ellenőrizd. |
| DXF_UNITS | blokkoló | A DXF $INSUNITS értéke nem inch | Az export egységjelölését ellenőrizd. |
| DXF_EOF / DXF_PAIR_COUNT | blokkoló | Hibás vagy csonka DXF szerkezet | Ne használd a fájlt; ismételd meg az exportot. |
| DXF_SUBCLASS_MARKERS / DXF_TEXT_INVALID / DXF_NO_ENTITIES | blokkoló | Hiányzó R2000 altípusjelölő, hibás szöveg vagy exportálható entitás nélküli fájl | Ellenőrizd a forrás SVG-t; hibás DXF nem tölthető le. |
| DXF_ENTITY_LAYER / DXF_ENTITY_OWNERSHIP | blokkoló | Hiányzó réteg, handle vagy modelspace owner | Az export szerkezeti hibája; töltsd fel újra a forrást és próbáld újra. |
| DXF_POLYLINE_VERTEX_COUNT / DXF_COORDINATE_INVALID | blokkoló | Hibás polivonal-pontszám vagy nem véges koordináta | A forrásgeometriát ellenőrizd; hibás DXF nem tölthető le. |
| DXF_DUPLICATE_HANDLE / DXF_HANDSEED | blokkoló | Ismétlődő vagy hibás R2000 objektumazonosító | Ismételd meg az exportot; a fájl nem tekinthető érvényesnek. |
| DXF_GEOMETRY_EXTENTS_UNAVAILABLE | blokkoló | A fizikai kiterjedés nem mérhető vissza a DXF-ből | Ne használd a fájlt; ellenőrizd a geometriát és próbáld újra. |
| DXF_GEOMETRY_EXTENTS_MISMATCH | blokkoló | A visszaolvasott geometriai kiterjedés eltér a forrástól | A letöltés blokkolva marad; ellenőrizd a transzformációkat és mértékegységeket. |
| DXF_VALIDATION_FAILED | blokkoló | Az elkészült DXF nem ment át az export utáni ellenőrzésen | A mellékelt hibakódok szerint javítsd a forrást vagy jelezd a hibát. |

## DXF → SVG

| Kód | Súlyosság | Ok | Felhasználói teendő |
|---|---|---|---|
| SyntaxError | blokkoló | Hibás vagy bináris DXF, nem támogatott $INSUNITS, vagy nincs átvihető geometria | Mentsd újra ASCII DXF-ként, megadott mértékegységgel. |
| DXF_ENTITY_UNSUPPORTED | jóváhagyás szükséges | Az entitástípus kimarad az SVG-ből | Alakítsd vonallá vagy polivonallá a forrásprogramban. |
| DXF_HATCH_EDGE_UNSUPPORTED / DXF_HATCH_PATTERN_NOT_RENDERED | jóváhagyás szükséges | Nem polivonalas határ, illetve mintázott kitöltés | Ellenőrizd a kitöltést a forrásrajzban. |
| DXF_BLOCK_MISSING / DXF_BLOCK_CYCLE | jóváhagyás szükséges | Hiányzó vagy ciklikus blokkhivatkozás | Bontsd fel a blokkot a forrásprogramban. |

A felület nem enged letöltést blokkoló hiba esetén. A jóváhagyást igénylő veszteségeket külön jelzi, és az exportgomb csak az explicit hozzájárulás után aktiválható.
