# SVG → DXF konverter – fejlesztési terv

## Rögzített műszaki döntések
- Belső geometria és UI: milliméter (mm).
- DXF: AutoCAD R2000 / AC1015.
- DXF export egysége: inch; koordináták mm / 25,4; fejléc: $INSUNITS=1.
- Fizikai méretmegőrzés ellenőrzése kötelező.
- Csoport/szín szerinti rétegmegőrzés cél; első változatban a feldolgozott objektumok színéből képzett rétegek.
- Konverzió előtti preflight és export utáni DXF-validálás kötelező.
- Meglévő SVG-import és geometriai modulok újrahasznosítása; nincs párhuzamos parser.

## Megvalósítási állapot (2026-12-22)\n- SDX-01: megvalósítva – önálló oldal, fájlbetöltés, standard fejléc, mobil stílus.\n- SDX-02: első változat – SVG méret, objektumtípusok, azonosítók és parser figyelmeztetések.\n- SDX-03: megvalósítva – SVG előnézet miniatűrben és nagy viewerben.\n- SDX-04: első változat – R2000 ASCII DXF, inch egység, színalapú rétegek, polivonal és szöveg entitások.\n- SDX-05: első változat – fejléc, egység, entitás és EOF validálás.\n- SDX-06: megvalósítva – letöltés csak sikeres validálás után, strukturált hibaüzenetek.\n- SDX-07: regressziós tesztcsomag bekerült az npm tesztfolyamatba; GitHub Actions futási eredmény még nem érkezett vissza.\n\n## Fejlesztési szakaszok
1. SDX-01 – Fájlimport és felület: SVG kiválasztás, fájlnév, miniatűr, standard platform fejléc, mobilnézet.
2. SDX-02 – SVG elemzés: méretek, viewBox, objektumszám/típusok, nyitott és zárt kontúrok, transzformációk, figyelmeztetések.
3. SDX-03 – 2D viewer: SVG geometria előnézete.
4. SDX-04 – DXF R2000 export: mm→inch átváltás, rétegek, támogatott DXF entitások.
5. SDX-05 – Validálás: DXF szerkezet, entitásszám, verzió, egység és fizikai méret.
6. SDX-06 – Export és hibajelentés: letöltés csak sikeres validálás után; részletes, elemhez kötött hibák.
7. SDX-07 – Mobil és regressziós tesztek.

## Hibajelzési szerződés
Minden hiba strukturált: code, severity, element, message, action. A felhasználói felület nem írhat ki általános „Hiba történt” üzenetet önmagában. Export blokkolásakor meg kell nevezni az okot, az érintett elemet és a javítási javaslatot. A sikertelen konverzió nem eredményezhet letölthető fájlt.

## Első implementáció korlátai
- Bézier-kontúrok első körben toleranciával mintavételezett LWPOLYLINE entitásként kerülnek át, nem valódi SPLINE-ként.
- Beágyazott raszterképek és a parser által jelzett, nem megőrizhető SVG-funkciók blokkolják az exportot.
- A szöveg DXF TEXT entitásként kerül át; a betűtípus-helyettesítés CAD-alkalmazásonként eltérhet.
- Az első változat színalapú rétegeket hoz létre; az SVG csoporthierarchia külön fejlesztés. 
- A kitöltött alakzatok első körben kontúrként kerülnek át; ezt a felület külön jelzi, és a felhasználó kifejezett jóváhagyása nélkül az export nem indul el.
- Az export utáni validálás strukturális és egységellenőrzés. Teljes CAD-kernel alapú geometriai visszaolvasás még nem része ennek a változatnak.
