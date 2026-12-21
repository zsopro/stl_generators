# M07 – SVG szerkesztő felhasználói elfogadási teszt

**Cél:** a lézeres Vector Editor SVG-import, szerkesztés, mentés, visszatöltés és SVG-export munkafolyamatának kézi ellenőrzése.

**Tesztág:** `feature/multicolor-3mf`  
**Felület:** `laser-vector.html` → Vektoros rajzoló és szerkesztő  
**Tesztverzió:** 2026-12-21  
**Fontos:** az automatizált Chromium teszt nem helyettesíti ezt a kézi ellenőrzést. A lentieket valódi felhasználói felületen kell kipipálni.

## 1. Előkészítés

1. A branchből futtatott helyi példányhoz a repository gyökerében indíts HTTP szervert: `python3 -m http.server 8000`.
2. Nyisd meg: `http://localhost:8000/laser-vector.html` (vagy a branch GitHub Pages demóját, ha az aktuális build már települt).
3. Ellenőrizd, hogy a felső eszköztár, a vászon, az Inspector és az objektumszámláló látható.
4. Töltsd le a két mintafájlt a repositoryból:
   - `tests/browser/fixtures/svg-user-acceptance.svg`
   - `tests/browser/fixtures/svg-edge-cases.svg`

## 2. Alap SVG-import és szerkesztés

- [ ] Importáld az `svg-user-acceptance.svg` fájlt.
- [ ] Megjelenik a kontúr, a lyukas alakzat, az íves forma, a lekerekített téglalap, a sokszög, a hivatkozott szimbólum és a felirat.
- [ ] Az objektumszámláló növekszik; az import nem hoz létre véletlen duplikátumokat.
- [ ] Jelölj ki külön egy alakzatot és a szöveget.
- [ ] Mozgasd el, méretezd át, majd forgasd el valamelyik objektumot.
- [ ] A szöveg továbbra is szövegként, a görbe szerkeszthető görbeként viselkedik.
- [ ] A lyukas kontúr középső része valóban kivágásként jelenik meg, nem kitöltött második alakzatként.

## 3. Undo / Redo és tranzakció

- [ ] Az import után egyetlen Undo visszavonja a teljes importot.
- [ ] A Redo egyetlen lépésben visszaállítja a teljes importot.
- [ ] Egy külön objektummozgatás külön történeti lépés.
- [ ] A mentés és újratöltés után az objektumok és rétegek száma változatlan.

## 4. Mentés és export körút

- [ ] Mentsd el a projektet `.lvp` formátumban.
- [ ] Nyisd meg újra a mentett projektet.
- [ ] Ellenőrizd a szöveget, színeket, méreteket, görbéket és lyukstruktúrát.
- [ ] Exportáld SVG-ként.
- [ ] Importáld vissza az exportált SVG-t egy üres dokumentumba.
- [ ] Ellenőrizd, hogy az alakzatok, a szöveg, a színek és a lyukak megmaradtak.
- [ ] Hasonlítsd össze a két vásznat nagyítás mellett is.

## 5. Külön funkciópróbák

- [ ] Próbálj ki egy saját SVG-t, amely beágyazott CSS osztályokat és inline stílust tartalmaz.
- [ ] Próbálj ki `<use>` hivatkozást és `<symbol viewBox>` elemet.
- [ ] Próbálj ki relatív és abszolút SVG ívparancsokat.
- [ ] Próbálj ki egy beágyazott PNG adat-URL képet.
- [ ] Ellenőrizd a `preserveAspectRatio` alapértelmezett `meet` és explicit `none` módját.
- [ ] Próbáld ki a csoporttranszformációt és az örökölt kitöltés-/körvonalstílust.

## 6. Hibás és nem támogatott elemek

- [ ] Importáld az `svg-edge-cases.svg` fájlt.
- [ ] A ciklikus `use` hivatkozás nem okoz végtelen ciklust.
- [ ] A külső kép nem töltődik le és figyelmeztetést ad.
- [ ] A gradient effektus kimarad, és a felület ezt egyértelműen jelzi.
- [ ] Egy hibás SVG nem hagy félkész vagy részben módosított dokumentumot.
- [ ] A hiba után egy érvényes SVG továbbra is importálható.

## 7. Mobil és böngésző

- [ ] Nyisd meg a szerkesztőt mobil szélességű nézetben.
- [ ] Az import és az Inspector kezelőszervei elérhetők.
- [ ] A vászon nem kényszerít indokolatlan vízszintes oldaleltolást.
- [ ] A szöveg és a kijelölt objektum fogantyúi használhatók.
- [ ] Nincs látható JavaScript-hiba vagy lefagyás.

## 8. Eredménylap

| Adat | Kitöltés |
|---|---|
| Dátum / idő | |
| Böngésző és verzió | |
| Eszköz | |
| Tesztelő | |
| Importált objektumok száma | |
| Mentés / visszatöltés | |
| SVG export / újraimport | |
| Hibák, képernyőképek helye | |

**Végső minősítés:**  
- [ ] Elfogadva  
- [ ] Feltételesen elfogadva – ismert hibákkal  
- [ ] Elutasítva – javítás szükséges

**Hiba bejelentésekor** add meg a mintafájlt vagy az SVG-t, a böngészőt, a pontos lépéseket, a várt és tényleges eredményt, valamint lehetőség szerint a képernyőképet.

## 9. Támogatási határ

A jelenlegi import bővíti a szerkeszthető SVG elemek körét: alapgeometria, minden SVG path-parancs, compound lyukak, egyszerű beágyazott CSS, szöveg, beágyazott raszterkép, helyi `use`/`symbol` hivatkozás, csoporttranszformációk és `viewBox` igazítás.

Nem tekinthető teljes SVG/CSS implementációnak. A külső erőforrások, külső CSS, gradient/pattern paint server, clip/mask/filter effektusok, komplex CSS szelektorok, animációk, valamint a külön formázott `tspan`/`textPath` tipográfiai geometriája nem teljesen szerkeszthető. Ezeket a rendszer figyelmeztetéssel jelzi; nem tölt le külső tartalmat.
