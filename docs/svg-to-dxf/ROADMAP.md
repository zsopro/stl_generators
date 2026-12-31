# SVG → DXF konverter – fejlesztési terv és megvalósítási állapot

## Cél és hatókör
Önálló, egyszerű konvertáló oldal a Konvertálás menüben. Az SVG-import, geometriai előnézet, elemzés, R2000 DXF-export és részletes hibadiagnosztika közös vektoros motorra épül. A DXF → SVG külön későbbi irány.

## Rögzített műszaki döntések
- Belső geometria, elemzés és UI: milliméter (mm).
- DXF célverzió: AutoCAD R2000 / AC1015.
- DXF exportegység: inch; minden koordináta mm / 25,4; fejlécben $INSUNITS=1.
- A forrásfájl fizikai geometriai kiterjedését az exportált DXF koordinátáiból visszaolvasva is ellenőrizzük.
- Színalapú DXF-rétegek és R2000 true color csoportkód (420); SVG csoporthierarchia külön továbbfejlesztési pont.
- Konverzió előtti preflight és export utáni szerkezeti/geometriai validálás kötelező.
- A meglévő js/vector/svgImport.js és js/vector/geometry.js az egyetlen SVG/geometriai alap; külön párhuzamos parser nem készül.
- Nem támogatott vagy veszteséges elem esetén nincs csendes adateldobás: konkrét jelentés és exportblokkolás vagy felhasználói jóváhagyás szükséges.

## Fejlesztési szakaszok és állapot
| Szakasz | Tartalom | Állapot |
|---|---|---|
| SDX-01 | Önálló oldal, fájlimport, fájlnév, miniatűr, standard fejléc, mobilnézet | Kész |
| SDX-02 | SVG méret/ViewBox, objektumok, típusok, azonosítók, parser figyelmeztetések és veszteségi előzetes vizsgálat | Kész – az importmotor által támogatott elemekre |
| SDX-03 | Nagy SVG-előnézet és miniatűr, fájlfrissítéskor régi előnézet törlése | Kész |
| SDX-04 | R2000 ASCII DXF, inch-koordináták, rétegek, R2000 ACI színközelítés, vonalvastagság, szöveg és polivonal entitások | Kész – az alábbi korlátokkal |
| SDX-05 | R2000 fejléc/egység, entitásstruktúra, réteg, handle/owner, polivonal-pontszám, véges koordináták és geometriai kiterjedés validálása | Kész |
| SDX-06 | Validált fájl letöltése, strukturált hibák, konkrét javítási javaslat, veszteséges konverzió explicit jóváhagyása | Kész |
| SDX-07 | További mobil- és regressziós finomítások mindkét irányban, közös modulokra építve | Kész – Androidos és CAD-programos kézi ellenőrzés nyitott |

## Exportált geometria és ismert korlátok
- Az egyszerű vonalak LWPOLYLINE/LINE entitásokként kerülnek át. A köbös Bézier-szakaszok valódi R2000 SPLINE (3. fok, 4 kontrollpont, clamped knot vector) entitásként exportálódnak; a görbe visszaolvasásos ellenőrzése mintavételezett geometriát hasonlít össze.
- A körök és ellipszisek az importmotor által előállított Bézier-kontúrból polivonalként kerülnek át.
- A szöveg TEXT entitásként kerül át. A vízszintes igazítás és forgatás átkerül; a forrás betűtípusa/stílusa az R2000 STANDARD stílusra eshet vissza, ezt a jelentés jelzi.
- A zárt, támogatott SVG kitöltések SOLID HATCH entitásként és külön határkontúrként exportálódnak. A compoundPath külső/hole gyűrűi külön HATCH-határhurkokat kapnak. Mintázott HATCH és nem támogatott kitöltési szabályok további validálást igényelnek.
- Az R2000 export nem őrzi meg az átlátszóságot; az ilyen objektumokat a jelentés jelzi és jóváhagyást kér.
- A színalapú rétegek az SVG csoporthierarchiát nem őrzik meg. A színek az R2000-kompatibilis ACI palettához legközelebbi rétegszínre képeződnek le; pontos 24 bites RGB-színmegőrzés nem része az R2000 változatnak.
- Külső/beágyazott raszterképek, nem támogatott SVG-elemek, nem feloldható hivatkozások, nem támogatott effektusok vagy transzformációk blokkolják az exportot.
- A DXF export utáni validálás szerkezeti és koordináta-kiterjedés alapú; nem helyettesít egy teljes CAD-kernel általi újranyitást és topológiai javítást.

## Hibajelzési szerződés
Minden hiba strukturált mezői: code, severity, element, message, action. A felhasználói felület nem jeleníthet meg önmagában általános „Hiba történt” üzenetet. A hibajelentés megnevezi az érintett SVG-elemet (ha azonosítható), a konkrét okot és a következő javítási lépést. Blokkoló hiba esetén DXF-letöltés nem indulhat.

## Elfogadási kritériumok SDX-06-hoz
1. SVG-fájl betölthető, előnézete megjelenik, az elemzés mm-ben mutatja a méreteket.
2. A konverter a meglévő SVG-import és geometriai motort használja.
3. A DXF R2000 / AC1015, $INSUNITS=1, inch koordinátákkal.
4. A fájl rétegeket, színeket, true color értékeket, vonalvastagságot és támogatott szövegigazítást tartalmaz.
5. A DXF-validátor ellenőrzi a fejlécváltozókat, EOF-ot, entitásokat, handle/owner mezőket, pontszámokat és geometriai kiterjedést.
6. A geometriai méretellenőrzés 0,02 mm tolerancián belül történik; sikertelen ellenőrzés blokkolja a letöltést.
7. Veszteséges átalakítás csak egyértelmű felhasználói jóváhagyással történhet.
8. A böngészős elfogadási teszt a fájlfeltöltéstől a DXF-letöltésig ellenőrzi a munkafolyamatot.


## SDX-06 utóellenőrzés – 2026-12-22

A CI-böngészőteszt feltárta, hogy az entitás-serializáló a DXF entitás törzsét numerikussá próbálta alakítani (`+body`), ezért a validátor nem kapott érvényes entitásrekordokat, és a letöltés helyett a hibakezelő ág futott. Javítás: az entitás törzsét változtatás nélkül adjuk át a DXF-párgenerátornak. A regressziós ellenőrzés a tényleges letöltést és a DXF tartalmát vizsgálja.


## Android fájlválasztó – 2026-12-22

Az SVG-import `input[type=file]` vezérlője korábban `.svg,image/svg+xml` accept szűrőt használt. Androidon ez a képválasztó (például Google Fotók) megnyitását eredményezhette, ami nem megfelelő a Letöltésekben vagy más fájlmappában tárolt SVG-k kiválasztásához. Az accept most `*/*`, így a rendszer általános fájlválasztója elérhető. Az alkalmazásoldali kiterjesztés/MIME ellenőrzés változatlanul kizárólag SVG-t enged tovább; a nem SVG fájl konkrét hibajelzést kap. A böngészős elfogadási teszt ellenőrzi a tág fájlválasztó-szűrőt és a nem SVG fájl elutasítását. Android készüléken történő kézi ellenőrzés továbbra is szükséges.


## DXF → SVG konverter – első implementáció
- Új, DOM-független importáló: `js/conversion/dxfToSvg.js`.
- Kezeli a LINE, LWPOLYLINE (bulge ívekkel), CIRCLE, ARC, SPLINE, polivonal-határos HATCH, TEXT/MTEXT és BLOCK/INSERT rekordokat.
- A $INSUNITS érték alapján mm-re normalizál; rétegeket és blokkpéldányokat SVG-csoportokként jelöl.
- Nem támogatott entitásról vagy nem polivonalas HATCH-határról figyelmeztetést ad, nem állítja, hogy a teljes DXF-entitáskészletet kezeli.
- Regresszió: `tests/dxf-to-svg.test.js`, a `test:conversion` futtatási lánc része.
- Nyitott: DXF-könyvtárból származó valós mintafájlokkal független CAD visszaolvasás, ellipszis/dimenzió/attribútum/összetett HATCH lefedés, geometriai bounding-box teljes ellenőrzése és böngészős UI-integráció.


## 2026-12-27 – SPLINE, SOLID HATCH és DXF → SVG
- SVG Bézier-szakaszok: valódi köbös SPLINE entitás, nem pusztán polivonalas közelítés.
- Zárt, kitöltött alakzatok: SOLID HATCH + határkontúr; a kitöltés elvesztésére vonatkozó korábbi általános jóváhagyási figyelmeztetés megszűnt a támogatott geometriáknál.
- A DXF-validátor visszaolvassa a SPLINE kontrollpontokat és mintavételezi a görbét; HATCH esetén a polivonalas határpontokat is ellenőrzi.
- DXF → SVG: `js/conversion/dxfToSvg.js`, `dxf-to-svg.html`; browser UI elfogadási teszt: `tests/browser/dxf-to-svg-acceptance.spec.js`.
- Még nyitott: SVG csoporthierarchia DXF BLOCK/INSERT struktúrává alakítása; mintázott HATCH; ellipszis és dimenzió entitások; független CAD-alkalmazásban történő visszaolvasás.


## SDX-07 – mobil- és regressziós finomítások – 2026-12-30

### Közös modulok
- `js/core/downloadBlob.js`: közös fájlletöltés, a 3D exportkezelő korábbi belső függvényéből kiemelve; mindkét konverter és az exportkezelő használja.
- `js/conversion/converterUi.js`: fájlválasztás, állapotsor, előnézet és összevont hibajelentés mindkét konverteroldalhoz.
- `js/conversion/dxfColors.js`, `js/conversion/dxfText.js`: ACI-színek, illetve DXF szöveg- és kódlapkezelés mindkét irányhoz.
- Az ívek és görbék befoglaló méretét a meglévő `svgPathParser.js` és `geometry.js` számolja; új geometriai motor nem készült.

### Mobil
- 320 px-től nincs vízszintes kilógás hosszú fájlnévnél sem; a vezérlők érintési magassága legalább 44 px.
- Telefonon a jelentés közvetlenül a műveletek alatt áll, az azonos figyelmeztetések darabszámmal összevonva jelennek meg.
- Ugyanaz a fájl javítás után újra kiválasztható; egy lassan beolvasott korábbi fájl nem írja felül az újabbat.
- A DXF → SVG oldal a közös fejlécet, stílust és Android-kompatibilis fájlválasztót használja, és megjelent a Konvertálás menüben.

### Javított hibák, SVG → DXF
- 224-nél több színréteg ismétlődő handle-t és blokkolt exportot okozott.
- Nagyon sok pontból álló rajznál a méretszámítás veremtúlcsordulással leállt (az SVG-importban is).
- Az ékezetes szöveg UTF-8-ként került a kódlapfüggő R2000 fájlba; most `\U+XXXX` alakban, ASCII-ként kerül át.
- A színátmenet elvesztése jóváhagyáshoz kötött, a clipPath vágás blokkolja az exportot; korábban mindkettő jelzés nélkül veszett el.
- A kétpontos, kitöltött görbe kitöltése is átkerül.
- Azonos forrásból ismételt export bájtra azonos fájlt ad.

### Javított hibák, DXF → SVG
- A vonalak láthatatlanok, a zárt alakzatok feketével kitöltöttek voltak; most rétegszínű, valós vonalvastagságú kontúrok.
- A körök és ívek kimaradtak a méretszámításból, ezért a rajz levágva jelent meg.
- A szöveg fejjel lefelé, rossz helyre került; a blokkok bázispontja nem számított bele az elhelyezésbe.
- A HATCH magpontjai kontúrpontként torzították a kitöltést.
- Az ELLIPSE, POINT, SOLID, 3DFACE, DIMENSION, LEADER és ATTRIB elemek jelzés nélkül maradtak ki; most jelentés készül róluk, és a letöltés jóváhagyáshoz kötött.
- Régi kódlapú (például ANSI_1250) DXF ékezetei helyesen olvasódnak be; a bináris DXF konkrét hibaüzenetet kap.

### Tesztek
- `tests/svg-dxf-regression.test.js` (a `test:conversion` része) és `tests/browser/converter-mobile-regression.spec.js` (a `test:browser` része).

### Nyitott
- Kézi próba valódi Android-készüléken és az exportált DXF megnyitása független CAD-programban.
- SVG-csoportok BLOCK/INSERT leképezése, mintázott HATCH, ELLIPSE és DIMENSION importja.
