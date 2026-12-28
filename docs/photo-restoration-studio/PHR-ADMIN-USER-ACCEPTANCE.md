# PHR Admin Labor – felhasználói tesztelési útmutató

## Elérés
- Photo Restoration Studio → Képek kategória → Admin.
- Közvetlen cím: `/photo-restoration-studio/admin/diagnostic-validation.html`.
- A labor a böngésző IndexedDB-jét használja; ugyanazt a böngészőprofilt használd, ahol az importált képeket később értékelni szeretnéd.
- Tesztelés előtt ne használj bizalmas képet közös/nyilvános számítógépen. Ez a statikus Pages változat nem szerveroldali hitelesítésű.

## Javasolt tesztsorrend
1. Képtár: tölts fel 2–3 különböző méretű JPG/PNG képet; ellenőrizd az előnézetet, méretet, MIME-t és SHA-256-ot.
2. Keresés/szűrés: keress fájlnévre, majd szűrj státuszra.
3. Diagnosztika: futtasd, ellenőrizd a kontraszt, élenergia, dinamika, clipping és jelöltmaszk értékeket. A piros maszkot ne tekintsd igazolt sérülésnek.
4. Címkézés: adj meg legalább egy sérüléskódot és súlyosságot; ellenőrizd, hogy a címke megmarad újranyitás után.
5. A/B/C: futtasd alapbeállítással; nézd meg a három változatot és metrikákat. Próbáld ki külön a tónusnormalizálást és a színezést is.
6. Review: használd az előtte–utána csúszkát; teszteld a Jóváhagyom, Tovább javítandó, Elutasítom és Nem értékelhető állapotokat. Jóváhagyás után ellenőrizd az eseménynaplót.
7. Speciális labor: Sauvola, negatív invertálás, glare-jelölt térkép és adaptív terv.
8. Többképes fúzió: válassz legalább egy további, azonos méretű képet; ellenőrizd a becsült eltolást és a fúziót. Forgatott/parallaxisos képet ne tekints támogatott bemenetnek.
9. Bizonytalansági térkép: legalább két A/B/C vagy speciális jelölt szükséges.
10. Adatkezelés: exportálj teljes backupot, importáld vissza, majd ellenőrizd az esetek/jelöltek/címkék megmaradását. Esetexportot is próbáld ki.
11. Mobil: ellenőrizd 360–430 px szélességen a navigációt, képtárat, csúszkát, űrlapokat és speciális labor gombjait.
12. Újranyitás: frissítsd az oldalt és ellenőrizd, hogy a helyi IndexedDB adatok megmaradtak.

## Elfogadási kritériumok
- Az eredeti képfájl és SHA-256 nem változik a jelöltgenerálás során.
- Egyetlen jelölt sem kerül automatikusan kiválasztásra vagy pozitív tanulási példának jóváhagyásra.
- A jóváhagyás/elutasítás és címkézés eseménye naplózódik.
- A backup round-trip minden képet, esetet, jelöltet és eseményt visszaállít.
- A hibás vagy nem támogatott művelet látható hibaüzenetet ad, az eredeti adatot nem írja felül.
- A klasszikus diagnosztikai jelöltek és a heurisztikus színezés nem állíthatók be automatikusan hiteles rekonstrukciónak.

## Ismert korlátozások
- IndexedDB helyi, nem szinkronizál több eszköz között.
- A képtár importja jelenleg 80 MB/kép felső korlátot alkalmaz.
- A speciális dokumentum-, film- és többképes algoritmusok első változatok; minden eredményt vizuálisan ellenőrizni kell.
- A teljes CI és a valódi fotókon történő Golden Corpus validáció a fejlesztői elfogadás külön feltétele.
