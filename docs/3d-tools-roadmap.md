# 3D eszközök – fejlesztési ütemterv

**Program:** 3D eszköztár és közös szerkesztői alapok  
**Ág:** `feature/multicolor-3mf`  
**Állapot:** T00 folyamatban; menükatalógus-bővítés elindítva.

## Szakaszok

### T00 – Feltárás és architektúra
- [x] A jelenlegi eszközkatalógus és fő kategóriák feltárása.
- [x] Új 3D optimalizálás kategória felvétele.
- [x] Origami/papercraft tervezett menüpont felvétele a Generátorok alá.
- [x] Textúra- és konvertáló modulok előkészítő katalógusbejegyzései.
- [x] Architektúra-, ütemterv- és fájltérkép-dokumentumok létrehozása.
- [ ] A teljes meglévő kód útvonalankénti import-/hívásgráf auditja.
- [x] Katalógus- és lokalizációs egységteszt létrehozása, bekötése a platform UI tesztcsomagba (CI fut).\n- [ ] A menü- és kategóriaoldalak böngészős regressziós tesztje.

### T01 – Konverziós alapmotor
- [ ] Formátumfelismerés tartalom alapján, ne csak kiterjesztés szerint.
- [ ] Adapter-regiszter: import/export képességek, korlátozások és verziók.
- [ ] Konverziós gráf és köztes reprezentáció (ahol veszteség nélkül lehetséges).
- [ ] Veszteségosztályozás: veszteségmentes, attribútumvesztés, geometriai közelítés, nem támogatott.
- [ ] Kötegelt feldolgozás, ZIP, progressz, megszakítás.
- [ ] Kimenetvalidálás és konverziós jelentés.

### T02 – 3D segéd- és diagnosztikai eszközök
- [ ] Modell metaadat- és geometriaelemző.
- [ ] Háromszög-, vertex-, mesh-, draw call- és textúraszámlálás.
- [ ] Méret, egység, tengelyirány és transzformáció ellenőrzése.
- [ ] Forgatás, középre igazítás, skálázás és normalizálás.
- [ ] STL/3MF/glTF validálás a meglévő import- és javítómotorok felhasználásával.
- [ ] GIF/turntable export csak a közös viewport szolgáltatásból.

### T03 – Parametrikus generátorcsalád
- [ ] Fogaskerekek és fogasléc.
- [ ] Dobozok, fedelek, illesztések és pattintókapcsok.
- [ ] Zsanérok, csuklók és mechanikai elemek.
- [ ] Gombok, tekerők, távtartók és szerelési segédek.
- [ ] Kiszúrók, pecsétek és mintázó hengerek.
- [ ] QR/Braille és tapintható jelölések.
- [ ] Minden generátor közös paramétersémával, előnézettel és STL/3MF exporttal.

### T04 – Képből és szövegből 3D / kreatív eszközök
- [ ] Kép → magasságtérkép → relief/mesh.
- [ ] SVG/logó → extrudálás, domborítás és gravírozás.
- [ ] Szöveg → 3D felirat, ívelt és vésett változatok.
- [ ] Kulcstartó és névtábla meglévő moduljainak minőségi auditja és továbbfejlesztése.
- [ ] Dombormű és litofán meglévő algoritmusainak közös magra rendezése, regressziómegőrzéssel.
- [ ] Portré dombormű és parametrikus stúdió kapcsolódási pontjainak felmérése.

### T05 – Textúra és 3D optimalizálás
- [ ] Anyag- és színkönyvtár, modellfestés.
- [ ] UV- és atlaszvizsgáló/szerkesztő.
- [ ] Baked lighting: albedo/lighting/normal/depth csatornák és atlaszok.
- [ ] Impostor generátor: több nézőpont, atlasz, metaadat, shader.
- [ ] LOD generátor és hálóegyszerűsítés.
- [ ] GLB/glTF optimalizálás és jelenetprofilozás.
- [ ] Mobil GPU és memória szerinti minőségi profilok.

### T06 – Közös szerkesztői munkafolyamat
- [ ] Modulok egységes bemeneti/kimeneti szerződése.
- [ ] Közös projektállapot, műveleti előzmény és visszavonás.
- [ ] Közös viewport és objektum-/rétegkezelés.
- [ ] Modulok egymás utáni és kombinált futtatása.
- [ ] Önálló eszközoldalak és a nagy szerkesztő ugyanazt a motort használják.

### T07 – Mobil, teljesítmény és elfogadás
- [ ] Telefon, tablet és desktop tesztmátrix.
- [ ] Worker-alapú feldolgozás, megszakítás és memóriafelszabadítás.
- [ ] Korlátozott hardverre adaptív felbontás és részletesség.
- [ ] Billentyűzet, érintés, képernyőolvasó és nagyítás ellenőrzése.
- [ ] Valós tesztfájlokkal konverziós és gyártási elfogadási tesztek.

### T08 – Origami és papermodellek (későbbi)
- [ ] Egyelőre csak katalógus-/menüpont.
- [ ] Megvalósítás csak külön ütemezés és követelményfeltárás után.

## Prioritási szabály

A meglévő működő modulok és a közös motorok újrahasznosítása előnyt élvez. Egy eszköz nem kerülhet `live` állapotba pusztán azért, mert megjelent a menüben: működő feldolgozás, validált export és elfogadási teszt szükséges.
