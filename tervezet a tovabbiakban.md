# Jövőbeli fejlesztési terv és bővítési ütemterv (`future.md`)

Ez a dokumentum a **3D Litofán & Dombor STL Stúdió** hosszú távú bővítési és üzemi ütemtervét rögzíti a **The3DAI** (`the3dai.com` és `the3dai.com/lithophane-generator`) és a **Cookiecad Designer** (`app.cookiecad.com`) funkciókészletének elemzése, valamint a saját domainen futó, fizetős webes szolgáltatás (mobil-első elrendezés, JSON-alapú menü és nyelvválasztás, e-mailes belépés, profil/előfizetés-kezelés, kvótázott előzmények és CMS) követelményei alapján.
A stílus, kinézet, funkció és végcél a "the3dai.com"-hez hasonló oldal lenne.

---

## 1. Referenciaoldalak elemzése (Benchmark)

### 1.1. Mit tud a `the3dai.com` és a `the3dai.com/lithophane-generator`?
* **Letisztult, gyors kliensoldali litofán munkafolyamat:**
  * Drag & drop képfeltöltés, minőségi előbeállítások (*Draft 0.4 mm / Standard 0.25 mm / Fine 0.15 mm*, akár 800 mintavételi pontig).
  * Valós idejű **threeViewport.js.js (WebGL)** 3D előnézet forgatással és nagyítással + külön átvilágított (*Backlit*) előnézet.
  * Külön részletezett 3D nyomtatási ajánlások (rétegmagasság, sebesség, tájolás, kitöltés).
* **A `the3dai.com` bal oldali eszközkészletének (3D Print Generators & Mesh Tools) fő moduljai:**
  * *Kép és szöveg alapú generátorok:* Image to STL, PNG/JPG/SVG to STL, 3D Text Generator, Add Text to STL (domborítás/gravírozás meglévő STL-re), Text Flip Generator (két oldalról két különböző szót mutató 3D felirat), Stamp Generator (pecsétnyomó), QR Code 3D Print (Wi-Fi / URL QR-kód biléta), Braille STL Generator.
  * *Kreatív és használati tárgy generátorok:* Keychain Generator (kulcstartó akasztóval), Nameplate Generator (névtábla), Coaster Generator (poháralátét), Lamp Shade Generator (lámpabúra), Filament Painting Generator (többszínű HueForge-jellegű rétegkép), Miniature Paint Scheme Generator, Vase / Box / Ring / Gear / Hinge / Thread / Spring Generator.
  * *3D nyomtatási kalibráló és hálókezelő eszközök:* Bed Level Test, Overhang Test, Retraction Test, Temperature Tower, Tolerance Test, E-Steps & Flow Rate kalkulátor, STL Viewer, STL Cross Section Viewer (metszetnézet), Compare STL Files, Thicken STL, STL Repair.

### 1.2. Mit tud az `app.cookiecad.com`?
* **Képből és SVG-ből 3D nyomtatható formázók és domborműves pecsétek:**
  * **Kiszúrók (Cutters):** Külső kontúr felismerése képből/SVG-ből, állítható falvastagság, vágóél-vékonyítás (tapered blade), lekerekített fogóperem (rounded handle).
  * **Domborműves lenyomatok és pecsétek (Imprints & Stamps):** Belső vonalak és tónusok kiemelése mélységgörbével (*depth curve*), illesztett kivágó + nyomópecsét párosítás (*Cutter + Stamp*), külön nyomtatható fogantyú és foglalat (*handle / socket*).
  * **Mintázó hengerek (Texture Rollers):** Kép vagy ismétlődő minta (pl. téglakötésben eltolt motívumok) hengeres palástra tekerése, süllyesztett vagy kiemelkedő domborművel.
  * **Sablonok és tortadíszek (Stencils & Cake Toppers):** Összekötő hidakkal (*center bar*) ellátott szórósablonok, névtáblás formák, többdarabos rácsos elrendezés (*Multi-cutter*), egyedi oldalsó feliratozás.
  * **Valós idejű stúdió 3D előnézet (V8):** A modell megjelenítése különböző felületeken (márvány, fa, színes háttér) és élethű filament anyagokkal (csillámos, selyem, matt PLA), valamint a lenyomat előnézete.

---

## 2. Eddigi döntések és architektúrális alapelvek összefoglalása

1. **Moduláris felépítés és dokumentálás:** A projekt minden függvénye külön `.js` fájlban helyezkedik el, magyar nyelvű összefoglaló fejléccel és magyarázó kommentekkel, a szerkezeti térképet külön dokumentumban (`fajlok.md`) tartva.
2. **Mobil-első (Mobile-first) webalkalmazás saját domainen:** A felületet úgy alakítjuk ki, hogy mobilon és tableten is kényelmesen működjön; a nagy képernyőn a szerkesztő és a 3D nézet kapja a fő teret, a menü pedig összecsukható/kicsinyíthető (mobilon becsúszó fiókként).
3. **JSON-alapú menü- és nyelvi rendszer:** A tömb alapú XML helyett JSON-t használunk a kategorizált, kereshető készlet-/alakzatmenühöz (`catalog.json`) és a többnyelvűsítéshez (`locales/*.json`), mert natívan illeszkedik a JavaScripthez, könnyen bővíthető és jól kezeli a hiányzó kulcsokat.
4. **Kliensoldali 3D számítás + szerveroldali fiók-, kvóta- és fizetéskezelés:** A dombormű-számítás, a Three.js előnézet és a bináris STL-generálás továbbra is a felhasználó böngészőjében fut (alacsony szerverterhelés mellett), míg a bejelentkezés, az előfizetési státusz, a mentett projekt-előzmények és a hírek/CMS szerver- és adatbázisoldalon működnek.
5. **Költséghatékony előzménykezelés STL-fájlok tárolása nélkül:** Az elkészült `.stl` fájlokat nem mentjük az adatbázisba/tárhelyre (mivel a paraméterekből és a forrásképből újra legenerálhatók). Az előzményekben a beállított paramétereket és a forráskép hivatkozását tároljuk, csomagonkénti darabszámlimittel (pl. kisebb csomagban 5 db, nagyobb csomagban 50 db): ha a limit betelt, új kép/projekt mentése előtt a felhasználónak törölnie kell egy régebbit (vagy csomagot kell bővítenie).
6. **Jelszó nélküli e-mailes belépés (Magic Link / OTP):** A bejelentkezés e-mail-címre küldött egyszer használatos belépőlinkkel vagy kóddal történik, ami biztosítja a valós e-mail-cím használatát és mentesít a jelszókezeléstől.
7. **Profil, előfizetés-életciklus és fizetési webhookok:** A profil menüben látszanak az alapadatok, az előfizetés, a hátralévő idő számlálója, az előzménykvóta-kihasználtság, valamint a csomagbővítés és lemondás. A fizetési szolgáltató (pl. Stripe, Barion, SimplePay) hitelesített **webhook** értesítései frissítik szerveroldalon a csomagot és a lejárati időt (`current_period_end`). A kifizetett időszak végéig a funkciók elérhetők; a lejárat után csak a profil és megújítás látható, az STL-generálás és letöltés le van tiltva.

---

## 3. Fejlesztési ütemterv (Fázisok)

### 1. Fázis — Mobil-első Felület, JSON Menü (`catalog.json`) és JSON Nyelvi Motor (`i18n`) *(Prioritás: Azonnali)*
* **Összecsukható/kicsinyíthető menüsor és kereshető kategória-készlet:**
  * Bal oldali, kinyitható kategóriákból álló és kulcsszóra/címkére kereshető menü (`Litofán`, `Dombor` és az alakzat-/eszközkategóriák), amely asztali nézetben összecsukható, mobilon pedig fiókként nyílik, hogy a szerkesztő minél több helyet kapjon.
* **JSON-alapú többnyelvűsítés (`locales/hu.json`, `locales/en.json` stb.):**
  * Nyelvválasztó, `localStorage` mentés, alapértelmezett/visszaeső nyelv kezelése.
* **Mobil-barát érintőfelületek és relatív útvonalak:**
  * Kényelmes érintési méretek, reszponzív elrendezés és kizárólag relatív hivatkozások.

### 2. Fázis — 3D Renderelő Csere (Three.js) és Érintéses / Pinch-to-Zoom Navigáció *(Prioritás: Azonnali / Magas)*
* **Three.js WebGL motor bevezetése:**
  * A korábbi szoftveres/2D-canvas vetítés lecserélése hardveresen gyorsított **Three.js** renderelőre sima csúcsnormálokkal, irányított és környezeti fényekkel, valamint választható anyagokkal/megvilágítással (pl. átvilágított litofán, illetve fém/selyem/matt felületek Dombor módban).
* **Telefonos és asztali 3D vezérlés:**
  * Egyujjas forgatás, **kétujjas csippentés (`pinch-to-zoom`)** a renderelt 3D modellbe való nagyításhoz/kicsinyítéshez, görgős zoom asztalon, valamint gyors nézet- és nagyításgombok.

### 3. Fázis — Egységes Litofán & Dombor Mód, Alakzatkönyvtár és Élsimított Háló *(Prioritás: Magas)*
* **Azonos beállítási kör a `Dombor` módban is:**
  * A `Litofán` mód összes méret-, pozicionálási (`X/Y` eltolás, nagyítás), optikai és **alakzatkövető keret** beállítása működjön a `Dombor` módban is, kiegészítve a dombormű-specifikus paraméterekkel (alaplap vastagság, kiemelkedés mélysége, egy-/kétoldalas mód, tükrözés, szegélygyűrű).
* **Bővített 2D és 3D alakzatkészlet + pontos keretkövetés:**
  * Kör, ovális/ellipszis; egyenlő oldalú, egyenlő szárú és derékszögű háromszög; négyzet, téglalap, lekerekített sarkú téglalap, rombusz, paralelogramma, trapéz, deltoid; öt-, hat-, hét-, nyolc-, tíz-, tizenkétszög és szabad $N$-szög; félkör, körcikk, körgyűrű, félhold, ív, hullám; csillagok (4, 5, 6, 8, 12+ ágú), kereszt, szív, villám, felhő, nap, nyilak, szövegbuborékok és szalagok; valamint 3D hordozó testek (kocka, téglatest, henger, kúp, gömb, gúla/piramis, hasáb/prizma).
* **Pixeles élek megszüntetése és finomítható felbontás:**
  * Magasabb mintavételi felbontás, sub-pixel interpoláció és perem-illesztett háromszögelés, hogy a 3D modell élei és görbületei simák legyenek.

### 4. Fázis — Felhasználói Fiók, E-mailes Belépés, Előzménykvóta és Előfizetések *(Prioritás: Magas)*
* **Jelszó nélküli e-mailes belépés:**
  * Egyszer használatos belépőlink vagy kód küldése validált e-mail-címre, biztonságos munkamenet-kezeléssel.
* **Adatbázis-séma és előzmény-visszatöltés (STL nélkül):**
  * Felhasználói fiók adatok, mentett projektek (`mode`, `shape_id`, `parameters_json`, `source_image_ref`, időbélyegek) és csomagonkénti darabszámlimit (pl. 5 db vs. 50 db).
  * Ha a keret betelt, új elem mentése/feltöltése előtt a felhasználónak törölnie kell egy meglévő előzményt (vagy csomagot kell váltania).
* **Profil menü, számláló és fizetési webhookok:**
  * Profil nézet alapadatokkal, csomaginformációval, **hátralévő előfizetési idő számlálóval**, előzmény-számlálóval, csomagbővítéssel és lemondással.
  * Szerveroldali fizetési webhook-feldolgozás (pl. Stripe, Barion, SimplePay) a csomagaktiváláshoz, megújításhoz, lemondáshoz és lejárathoz; lejárt előfizetés esetén csak a profil és a megújítás érhető el, a generálás és letöltés zárolva van.

### 5. Fázis — CMS / Hírek, Kiegészítők és Kreatív Generátorok *(Prioritás: Közepes / Távlati)*
* **CMS / Adminisztráció:**
  * Hírek, karbantartási értesítők, nyomtatási útmutatók és tájékoztató oldalak kezelése (ajánlott biztonságos megoldásként pl. **PocketBase** vagy **Supabase** mellé illesztett **Directus** / **Strapi**).
* **Kiegészítők és funkcionális rögzítők:**
  * 3D szöveg (dombor/vésett, ívelt körfelirat), akasztófül/kulcstartó-gyűrű, talp/LED-tartó, 360°-os lámpabúra.
* **Cookiecad- és The3DAI-jellegű modulok:**
  * Kiszúrók és nyomópecsétek (SVG/kép kontúrkövetéssel), mintázó hengerek, QR-kód biléták, réteges színes képek (HueForge-jellegű rétegterv), STL nézegető/metszet és nyomtatókalibráló tesztek.

---

## 4. Technikai irányelvek a további fejlesztésekhez
* **Külön fájl, tiszta kommentelés:** Minden új függvény és modul külön fájlba kerül, magyar fejléc-összefoglalóval és soronkénti kommentekkel.
* **Kliensoldali generálás, szerveroldali jogosultság:** Az STL-előállítás a böngészőben fut, míg az előfizetés-ellenőrzés, a webhookok és a kvóták szerveroldalon érvényesülnek.


---

## 6. Aktuális fejlesztési munkaterv – 3MF és színes nyomtatás

**Állapotjelölések:**
- [TERVEZETT] Megbeszélt vagy elfogadott cél; a kód még nem készült el.
- [MEGVALÓSÍTOTT] A kód bekerült a fejlesztési ágba, de működése még nincs teljes körűen kipróbálva.
- [ELLENŐRZÖTT] Konkrét teszttel ténylegesen ellenőrzött működés.

### 6.1. 3MF export – aktuális állapot és következő feladatok
- [MEGVALÓSÍTOTT] Böngészőoldali 3MF-exportáló modul és ZIP-csomagolás.
- [MEGVALÓSÍTOTT] RGB-adatok továbbítása a modellépítésből, háromszög-alapú BaseMaterials szín-hozzárendelés és szürkeárnyalatos exportmód.
- [MEGVALÓSÍTOTT] Felületi színmód-választó: fekete-fehér, színes, színes fehér háttérrel; a választás átadása az exportálónak.
- [TERVEZETT] A 3MF csomag ZIP/XML/3MF szerkezeti validálása.
- [TERVEZETT] Próbaexportok megnyitása Bambu Studio, OrcaSlicer és PrusaSlicer programban; színek és filament-hozzárendelések ellenőrzése.
- [TERVEZETT] A „színes, fehér háttérrel” jelentésének pontosítása, majd a megfelelő hordozómodell vagy külön nyomtatható háttérkép megvalósítása.
- [TERVEZETT] A target paraméter tényleges slicer-specifikus szerepének tisztázása; jelenleg nem tekinthető célprogram-specifikus exportnak.


### 6.3. 3MF export – automatikus csomagellenőrzés
- [MEGVALÓSÍTOTT] A 3MF ZIP-csomag és a modell Blob előállítása a letöltési művelettől elkülönítve ellenőrizhetővé vált.
- [MEGVALÓSÍTOTT] Letöltés előtt automatikus ellenőrzés fut a kötelező ZIP-bejegyzésekre, CRC32 értékekre, XML-fájlok érvényességére, a gyökérkapcsolatra, a háló csúcs-/háromszögindexeire és az anyagpaletta-hivatkozásokra.
- [TERVEZETT] A validátor pozitív és szándékosan hibás ZIP/XML mintákkal történő automatizált tesztelése.
- [TERVEZETT] A validált fájlok megnyitása Bambu Studio, OrcaSlicer és PrusaSlicer programban; a geometria, a színek és a filament-hozzárendelés ellenőrzése.
- [FONTOS KORLÁT] A böngészőoldali validáció csak a csomag belső szerkezetét ellenőrzi; nem igazolja a teljes 3MF szabványnak való megfelelést vagy a slicerek kompatibilitását.

### 6.2. Fejlesztési sorrend
1. A 3MF csomag technikai validálása.
2. A 3MF megnyitásának és színkezelésének ellenőrzése a cél-szeletelőkben.
3. A fehér háttér/hordozó koncepciójának véglegesítése.
4. Csak ezután jelölhető a színes 3MF export ELLENŐRZÖTT-nek.

A fejlesztés a feature/multicolor-3mf ágon történik. A main és a különálló litofan_es_dombor repó nem módosítható e munka részeként külön döntés nélkül.

## 5. Elfogadott platformirány és AI Model Preparation Studio

Az alábbiak a megbeszélés alapján **elfogadott termék- és architekturális irányok**. Ezek tervek; nem jelentenek már megvalósított vagy tesztelt funkciókat.

### 5.1. Platformarchitektúra – hibrid felépítés
- [TERVEZETT] A saját fejlesztésű 3D Studio és a generátormotorok alkotják a platform technológiai magját.
- [TERVEZETT] A CMS, a felhasználókezelés, a fizetési/előfizetési rendszer és a közösségi szolgáltatások elkülönített, integrálható komponensek legyenek. A kész szolgáltatások vagy önálló rendszerek kiválasztása külön technológiai döntés.
- [TERVEZETT] Központi platform API/réteg kezelje a hitelesítést, jogosultságokat, kvótákat, projekteket és a háttérfeladatok állapotát. A kliensalkalmazás ne bízzon meg önmagában a fizetős jogosultságok ellenőrzésekor; a szerveroldali hozzáférés-ellenőrzés legyen mérvadó.
- [TERVEZETT] A közösség integrált platformrész legyen: felhasználói profilok, nyilvános/megosztható projektek, galéria, hozzászólások, értékelések és fórum. Később alkotói portfólió és piactér is vizsgálható.
- [TERVEZETT] A CMS kezelhesse a szerkeszthető tartalmakat és szabályozott arculati beállításokat (szövegek, képek, színek, hátterek, menük, hírek, útmutatók, kategóriák, lokalizáció, tartalmi hozzáférés). A CMS ne módosíthassa közvetlenül a generátorok programkódját vagy a biztonságkritikus jogosultsági logikát.
- [TERVEZETT] A fizetés, előfizetés, kreditek és számlázási integráció külön billing felelősségi kör legyen; a csomag- és jogosultsági szabályokat a központi backend érvényesítse.

### 5.2. Kiemelt stratégiai termékterület – AI-alapú 3D modell-előkészítés

**Termékstratégiai döntés:** az AI-alapú modellbontás, a szín szerinti AMS/No AMS alkatrészbontás és az AI Printability Optimizer együtt, önállóan is felismerhető fejlesztési területként szerepeljen a platform roadmapjén. Ezeket nem szabad általános AI-funkciók közé elrejteni vagy pusztán kiegészítő kényelmi funkcióként kezelni.

A három összekapcsolódó képesség célja, hogy a felhasználó már meglévő 3D modelljét a nyomtatásra alkalmasabbá tegye: intelligens részekre bontással és szerelhető illesztésekkel, színek szerinti gyártási előkészítéssel, valamint nyomtathatósági vizsgálattal és optimalizálási javaslatokkal. Ez a platform tervezett, hosszú távú megkülönböztető értékajánlatának egyik lehetséges alappillére.

**A kiemelt fejlesztési terület három pillére:**
1. **AI Guided Model Splitting:** szemantikus modellrészek felismerése, javasolt vágási pontok, felhasználói jóváhagyás, csapok és illesztések.
2. **AI Color Separation – AMS / No AMS:** többszínű modell AMS-es előkészítése, illetve szín szerinti külön alkatrészekre bontása hagyományos, egy színnel dolgozó nyomtatáshoz.
3. **AI Printability Optimizer:** tájolás, falvastagság, túlnyúlás, támaszigény és munkatér vizsgálata, indokolt optimalizálási javaslatokkal.

Mindhárom pillér közös 3D geometriai feldolgozó motorra, modellvalidálásra, előnézetre és exportfolyamatra épüljön. A felhasználó maradjon döntési helyzetben; az AI javasoljon, a geometriai motor hajtsa végre és ellenőrizze a műveleteket.

### 5.2. AI Model Preparation Studio – cél és működési elv
- [TERVEZETT] Külön, kiemelt termékmodul készüljön importált 3D modellek nyomtatás előtti intelligens előkészítésére. Elsődleges célja nem pusztán a modellgenerálás, hanem a meglévő modellek felismerése, szétbontása, optimalizálása és nyomtatható alkatrészekké alakítása.
- [TERVEZETT] Az AI felismerési és javaslattételi réteg legyen; a tényleges hálóvágást, csatlakozógeometria-készítést, hálóellenőrzést és exportot determinisztikus, tesztelhető geometriai feldolgozó komponensek végezzék.
- [TERVEZETT] A felhasználó minden lényeges AI által javasolt műveletet előnézetben láthasson, módosíthasson és jóváhagyhasson. Az alapértelmezett modellbontási munkafolyamat guided: AI-javaslat + felhasználói jóváhagyás, nem felügyelet nélküli automatikus végrehajtás.

### 5.3. Intelligens szemantikus modellbontás
- [TERVEZETT] Importált modellnél az AI próbálja felismerni a szemantikailag elkülöníthető részeket (például emberi/állati figurán fej, törzs, karok, alkarok, lábak), és javasoljon vágási helyeket.
- [TERVEZETT] A felhasználó a 3D nézetben ellenőrizhesse és szükség szerint áthelyezhesse, hozzáadhassa vagy elvetheti a vágási síkokat és a bontandó részeket.
- [TERVEZETT] A vágások után a rendszer készíthessen nyomtatható csatlakozásokat: vezetőcsap/furat, kulcsolt vagy más egyszerű illesztés, később opcionálisan mozgó csukló. A csatlakozás típusa és paraméterei legyenek állíthatók.
- [TERVEZETT] Állítható paraméterek: illesztési hézag, csap/foglalat mérete, mélysége, alakja, ragasztott vagy oldható kapcsolat, valamint az alkatrészek kívánt bontási szintje.
- [TERVEZETT] A rendszer jelezze, ha a felismerés bizonytalan, a vágás geometriailag kockázatos, vagy a létrejövő alkatrész nem zárt/manifold. Ne állítsa automatikusan, hogy a modell nyomtatható, amíg az ellenőrzések ezt nem támasztják alá.

### 5.4. Szín szerinti alkatrészbontás – AMS és No AMS
- [TERVEZETT] A szín szerinti feldolgozás mindkét munkafolyamatot támogassa, a felhasználó választhasson AMS és No AMS mód között.
- [TERVEZETT] AMS mód: a meglévő szín-/anyag-hozzárendelések megőrzése és normalizálása, színek filamentekhez rendelése, a többszínű 3MF előkészítése és exportja. A szeletelőben ténylegesen ellenőrizni kell a filament-hozzárendeléseket.
- [TERVEZETT] No AMS mód: a színrégiók külön nyomtatható alkatrészekre bontása, ahol ez geometriailag lehetséges; azonos színű régiók összevonása csak akkor, ha az nem változtatja meg a kívánt geometriát vagy szerelhetőséget.
- [TERVEZETT] A feldolgozás vegye figyelembe, hogy a színadatok külön objektumokból/anyagokból, textúrákból és UV-térképekből, illetve vertex/face színekből is származhatnak. A támogatott formátumok és színkódolási módok pontos listáját külön kell meghatározni.
- [TERVEZETT] No AMS esetén a rendszer kínálhasson csatlakozókat, pozicionáló elemeket, külön STL-eket vagy többalkatrészes 3MF-et, valamint színkódolt alkatrészlistát és összeszerelési útmutatót.
- [TERVEZETT] A színrégiók szétválasztásánál kezelni kell a vékony színfoltokat, egymásba fonódó geometriákat, lebegő szigeteket és olyan régiókat, amelyek önállóan nem nyomtathatók. Ezeknél a rendszer figyelmeztessen vagy kínáljon alternatívát.

### 5.5. AI Printability Optimizer – kapcsolódó későbbi modul
- [TERVEZETT] A Model Preparation Studio későbbi bővítése vizsgálja a falvastagságot, túlnyúlásokat, támaszigényt, tájolást, munkatérbe illeszkedést és a bontással elérhető nyomtathatósági javulást.
- [TERVEZETT] Az optimalizáló adjon magyarázható javaslatokat és összehasonlítható előnézetet; a felhasználó dönthessen az elfogadásukról.

### 5.6. Import, feldolgozás, export és erőforrás-kezelés
- [TERVEZETT] A modul kezdeti formátumlistáját külön technikai felmérés után kell rögzíteni. Vizsgálandó: STL, 3MF, OBJ és GLB; nem szabad feltételezni, hogy mindegyikből minden szín- és anyaginformáció veszteség nélkül kinyerhető.
- [TERVEZETT] A nagy erőforrásigényű AI-feladatok szerveroldali, aszinkron feladatként fussanak; a felület mutassa a feldolgozás állapotát, az eredmény előnézetét és a hibákat. A könnyű, determinisztikus geometriai műveletek maradhatnak kliensoldalon, ha a teljesítmény és a böngészőkorlátok ezt lehetővé teszik.
- [TERVEZETT] A feltöltött modellek és AI-feldolgozások kapjanak jogosultság-, kvóta-, adatmegőrzési és törlési szabályokat. A felhasználó tudja, hogy a modell mikor és milyen célból kerül szerveroldali feldolgozásra.
- [TERVEZETT] Kimenetek: külön alkatrész-STL-ek, többalkatrészes/színes 3MF, alkatrészlista, illesztési paraméterek és összeszerelési útmutató. A formátumok tényleges kompatibilitását cél-szeletelőkben kell ellenőrizni.

### 5.7. Fejlesztési és validálási sorrend
1. [TERVEZETT] Geometriai alapok és tesztkészlet: zárt hálók, síkvágás, alkatrészek elkülönítése, csatlakozógeometria, toleranciák és hálóvalidálás.
2. [TERVEZETT] Guided modellbontás prototípus egyszerű, jól elkülönülő figuramodelleken; AI-felismerés nélkül is legyen kézzel ellenőrizhető vágási/illesztési felület.
3. [TERVEZETT] AI-alapú szemantikus felismerés és vágásihely-javaslatok, felhasználói jóváhagyással.
4. [TERVEZETT] Színadatok importálási és normalizálási rétege, majd AMS exportfolyamat.
5. [TERVEZETT] No AMS szín szerinti alkatrészbontás, illesztések és összeszerelési útmutató.
6. [TERVEZETT] Nyomtathatósági optimalizáló és további formátumok/szeletelők támogatása.
7. [TERVEZETT] Minden kiadási lépéshez reprodukálható tesztek és valós szeletelőpróbák szükségesek; a puszta AI-javaslat vagy sikeres fájl-export nem bizonyítja önmagában a nyomtathatóságot.

---

## 5.8. Közösségi 3D alkotói ökoszisztéma – Community Print Network

**[TERVEZETT – elfogadott termékirány]** A platform elsődleges identitása közösségi 3D alkotói és nyomtatási ökoszisztéma legyen; a piactér és a fizetős szolgáltatások ezt egészítsék ki, ne váltsák fel. A cél a különböző anyagi lehetőségű és képességű felhasználók összekovácsolása, nem a drága nyomtatók tulajdonosainak előnybe hozása.

### Közösségi funkciók
- [TERVEZETT] Felhasználói profilok, bemutatkozás, alkotói portfólió, galéria, projektek, hozzászólások, értékelések, fórum és közösségi aktivitás.
- [TERVEZETT] Nyomtatói/képességprofil: nyomtatási technológia (pl. FDM, SLA), támogatott színek száma (1, 2–4, akár 7 vagy több), munkatér, anyagok, gép és beállítások alapján megadott képességek, vállalt szolgáltatások.
- [TERVEZETT] A profil jelezhesse, hogy a tag csak saját célra nyomtat, közös projektekben vesz részt, vagy másoknak is vállal gyártást, modell-előkészítést és tervezést.
- [TERVEZETT] A közösségi együttműködés támogassa, hogy egy többszínű vagy több alkatrészből álló projekt különböző képességű nyomtatótulajdonosok között osztható legyen. A rendszer modellrészeket, színrégiókat, alkatrészlistát, vállalásokat és összeszerelést kezelhessen.
- [TERVEZETT] A közösségi alapfunkciók maradjanak könnyen elérhetők; ne legyen minden kapcsolatfelvétel vagy projektmegosztás fizetős fal mögé zárva.

### Üzenetek és adatmegőrzés
- [TERVEZETT] Legyen privát felhasználói üzenetküldés, de a nem tranzakcióhoz kapcsolódó beszélgetések ne legyenek korlátlan ideig megőrizve. Később meghatározandó törlési/megőrzési idő és felhasználói tájékoztatás.
- [TERVEZETT] A projekt-hozzászólások, nyilvános fórumtémák, tranzakciós bizonylatok, fizetési/könyvelési nyilvántartások, csalás- és visszaélésvizsgálathoz szükséges adatok eltérő megőrzési szabályt kapjanak.
- [TERVEZETT] A megőrzési időket adatvédelmi és számviteli szakértővel kell meghatározni; a beszélgetések automatikus törlése nem törölhet jogszabály szerint megőrzendő tranzakciós vagy számviteli adatot.

## 5.9. Piactér és közösségi szolgáltatások

- [TERVEZETT] A felhasználók egymást megtalálhassák, kapcsolatba léphessenek, együttműködhessenek, és – önkéntes alapon – fizetős szolgáltatást is nyújthassanak egymásnak.
- [TERVEZETT] Lehetséges ajánlatok: 3D nyomtatás, alkatrészgyártás, modelltervezés, javítás, modell-előkészítés, szín szerinti bontás, nyomtatási tanácsadás, digitális modell értékesítése.
- [TERVEZETT] A platform az oldalán létrejövő fizetős tranzakciókból jutalékot szerezhet. A jutalék mértéke, a visszatérítések, viták, lemondások és kifizetések szabályai külön üzleti döntést igényelnek.
- [TERVEZETT] A platform ne vegye saját kezébe a felhasználók pénzét, és ne működtessen saját, engedély nélküli pénzforgalmi/letétkezelési megoldást. Piactéri fizetéshez és eladói kifizetéshez engedélyezett, platformokat kiszolgáló fizetési szolgáltató (pl. marketplace/connected-account konstrukció) vizsgálandó.
- [TERVEZETT] A kereskedői és szolgáltatói profilok, a vevői tájékoztatás, a panasz- és visszatérítési folyamatok, a számlázás, az adózási státusz és a platform adatszolgáltatási kötelezettségei a piacra lépés előtt jogilag felmérendők.

## 5.10. Creator Challenges – közösségi versenyek és fejlesztői kihívások

**[TERVEZETT – elfogadott termékirány]** A platform szervezzen rendszeres 3D alkotói, nyomtatási és fejlesztői versenyeket. A versenyek közösségépítő eszközök, új alkotók bevonzására, tudásmegosztásra és a platform aktivitásának növelésére.

### Közösségi versenykategóriák
- [TERVEZETT] Kezdő/egyszínű kategória – 1 színnel nyomtatható kreatív és hasznos tárgyak.
- [TERVEZETT] Multicolor kategória – 2–4 színű modellek és alkotások.
- [TERVEZETT] Pro kategória – összetett, akár 7 vagy több színű modellek, fejlett nyomtatási és modellezési megoldások.
- [TERVEZETT] Mérnöki/funkcionális kategória – szerkezetek, mechanikák, alkatrészek és valós használati problémák.
- [TERVEZETT] Közösségi kihívások – segédeszközök, akadálymentesítési megoldások, javítások, otthoni praktikus tárgyak.
- [TERVEZETT] Külön díjazás: legjobb kezdő, legpraktikusabb modell, legötletesebb megoldás, legjobb közösségi együttműködés, közönségdíj.
- [TERVEZETT] Az értékelés ne a nyomtató árát vagy színkapacitását jutalmazza automatikusan. A kategóriák, a pontozás és a zsűrizés biztosítsanak méltányos esélyt az 1 színű és a fejlettebb géppel rendelkező tagoknak is.
- [TERVEZETT] Kezdeti nyeremény lehet platformos VIP/prémium tagság, AI-kredit, profilkiemelés és közösségi elismerés; később filament-, nyomtató- és 3D-s szolgáltató szponzorok bevonása.
- [TERVEZETT] A szponzorációhoz külön szerződés, díj- és termékátadási, reklámjelölési, adózási és adatkezelési folyamat szükséges.

## 5.11. Innovation Challenges – fizetős, üzleti problémamegoldó pályázatok

**[TERVEZETT – elfogadott termékirány]** A platform külön üzleti szolgáltatásként tegye lehetővé, hogy cégek, intézmények vagy magánszemélyek valós műszaki/kreatív problémát írjanak ki, és a közösség tagjai megoldásokkal versenyezzenek. A platform nem pusztán modellt értékesít, hanem problémamegoldást szervez, pályázatokat kezel és szakértői közösséget kapcsol össze a megrendelővel.

### Alapfolyamat
1. [TERVEZETT] Problémafelvetés és követelményrendszer: cél, felhasználási környezet, méretek, terhelések, anyagok, tűrések, korlátozások, elfogadási tesztek és határidő.
2. [TERVEZETT] A megrendelő meghatározza a díjazást, a pályázati feltételeket, a nyertes kiválasztásának módját, a jogátruházás/licenc feltételeit és az esetleges titoktartást.
3. [TERVEZETT] A platform ellenőrzi a kiírás teljességét, közzéteszi a kihívást, célzott közösségi elérést biztosít és kezeli a nevezéseket.
4. [TERVEZETT] A pályázók CAD-fájlt, STL/3MF modellt, műszaki dokumentációt, prototípust, teszteredményt és indoklást nyújthatnak be.
5. [TERVEZETT] Értékelés előre közzétett, mérhető szempontok alapján: követelmények teljesítése, működés, nyomtathatóság, tartósság, költség, szerelhetőség, innováció. Lehet megrendelői döntés, szakmai zsűri vagy vegyes értékelés.
6. [TERVEZETT] A nyertes kihirdetése, a díj kifizetése/átadása, az elfogadási teszt és a megállapodás szerinti fájlok/jogok átadása dokumentáltan történjen.
7. [TERVEZETT] Sikertelen versenyre is legyen előre rögzített szabály: nincs megfelelő pályamű, visszalépés, határidő-módosítás, új kör, részleges díjazás vagy visszatérítés.

### Üzleti modell
- [TERVEZETT] A megrendelő külön versenyszervezési/meghirdetési díjat fizet. A korábban felvetett 1 000 USD csak példaár és prémium szolgáltatási csomag-ötlet, nem elfogadott végleges ár.
- [TERVEZETT] A platformdíj legyen elkülönítve a nyertes pénzdíjától, a prototípusgyártás, szállítás, szakértői zsűri és egyéb járulékos költségektől.
- [TERVEZETT] A nyeremény lehet pénzdíj, előre meghatározott természetbeni díj, VIP-tagság, AI-kredit vagy ezek kombinációja; komoly üzleti/mérnöki feladatnál a díj értéke igazodjon az elvárt munkához.
- [TERVEZETT] A megrendelő a szolgáltatásért kapjon professzionális kiírási sablont, követelményrendszer- és értékelési támogatást, pályázatkezelést, zsűrizési felületet, kommunikációt és dokumentált eredményhirdetést.
- [TERVEZETT] Később legyen nyílt problémabank: a megrendelő közzéteheti a problémát előzetes érdeklődésfelmérésre; megfelelő közösségi érdeklődés esetén indulhat fizetős, díjazott kihívás. Bizalmas műszaki információ csak megfelelő hozzáférés- és titoktartási feltételekkel legyen megosztható.

## 5.12. Jogi, adózási, pénzügyi és nemzetközi megfelelési munkacsomag

**[TERVEZETT – kötelező előfeltétel a fizetős versenyek és piactér indulása előtt]** A platform nem indíthat éles, pénzdíjas nemzetközi versenyt és nem kezelhet felhasználók közötti pénzmozgást addig, amíg magyar és szükség szerint célországi jogi/adótanácsadóval a működési modellt nem ellenőriztük. Ez a dokumentum nem jogi vagy adótanácsadás; a besorolás a konkrét versenyszabályzattól, díjazástól, résztvevőktől és pénzmozgástól függ.

### A. Versenytípusok jogi elkülönítése
- [TERVEZETT] Külön jogi szabályzat és folyamat készüljön: (1) ingyenes, szakmai teljesítmény alapján értékelt közösségi verseny; (2) szponzorált/promóciós játék; (3) fizetős üzleti problémamegoldó pályázat; (4) felhasználók közötti piactéri megbízás.
- [TERVEZETT] A véletlenen alapuló nyereményjátékot külön kell vizsgálni a szerencsejáték-szabályok alapján. A szakmai teljesítmény és előre meghatározott objektív kritériumok alapján kiválasztott győztes más jogi megítélés alá eshet, de a konkrét feltételeket minden esetben ellenőrizni kell.
- [TERVEZETT] Magyarországi indulás előtt az SZTFH aktuális tájékoztatását kell alapul venni; kétség esetén a verseny szabályzatával és lebonyolításával kapcsolatban előzetes írásbeli állásfoglalást kell kérni. Az SZTFH tájékoztatása szerint 2023-tól az ajándéksorsolás korábbi kategóriája megszűnt, de a szerencsejátéknak minősülő tevékenységek továbbra is felügyelete alá tartoznak.
- [TERVEZETT] Minden versenyhez közzétett részvételi szabályzat kell: szervező, jogosultság, országkorlátozás, határidő, benyújtási követelmények, zsűrizés, kizárás, díj, átadás, adózási felelősség, szellemi tulajdon, panasz és vitakezelés.

### B. Nyeremények adózása és könyvelése
- [TERVEZETT] Adótanácsadóval kell meghatározni, hogy az egyes pénzbeli és természetbeni díjak milyen jogcímen adóznak, ki a kifizető, kinek van levonási/bevallási/befizetési kötelezettsége, és milyen bizonylat szükséges.
- [TERVEZETT] Külön vizsgálandó a verseny/vetélkedő díja, a promóciós nyeremény, a szolgáltatási díj, az alkotói díj és a vállalkozó által számlázott teljesítés adózási besorolása. Nem szabad egyetlen általános „nyereményadózási” szabályt feltételezni.
- [TERVEZETT] Minden díjhoz legyen rögzített bruttó/nettó érték, pénznem, kifizető, kedvezményezett, teljesítési dátum, adókezelés, bizonylat és könyvelési hivatkozás.
- [TERVEZETT] A nyertes személyazonosságát és adóügyi státuszát csak a szükséges mértékben, megfelelő jogalappal és biztonságosan szabad bekérni. A megőrzési időket számviteli/adójogi és GDPR-szempontból kell meghatározni.

### C. Nemzetközi nyertesek és kifizetések
- [TERVEZETT] Minden versenykiírásban előre meg kell határozni, mely országok lakói vehetnek részt, és mely országokba tudunk jogszerűen díjat küldeni.
- [TERVEZETT] Nemzetközi kifizetés előtt vizsgálandó a nyertes adóügyi illetősége, a helyi adó- és jelentési kötelezettség, az esetleges kettős adóztatási egyezmény, a forrásadó, a banki díjak, devizaátváltás, szankciók és a fizetési szolgáltató országkorlátozásai.
- [TERVEZETT] Kanada, Szíria és más országok nem kezelhetők egyetlen „külföldi nyertes” kategóriaként: országonként kell ellenőrizni a helyi szabályokat, pénzügyi szankciókat, banki elérhetőséget és szolgáltatói korlátozásokat. Szankcióval érintett országba/személynek kifizetés csak jogszerűségi ellenőrzés után történhet; ha nem teljesíthető, a részvételi feltételekben előre rögzített alternatíva szükséges.
- [TERVEZETT] A kifizetés lehetőleg szabályozott, nyomon követhető banki vagy engedélyezett fizetési szolgáltatói csatornán történjen. Kifizetési azonosító, tranzakciós bizonylat, kedvezményezett, összeg, pénznem, dátum és státusz legyen visszakereshető.
- [TERVEZETT] Készpénzes vagy nem dokumentálható alternatív kifizetést ne alkalmazzunk. A díj átadását a nyertes visszaigazolása és a pénzügyi szolgáltató tranzakciós bizonylata támassza alá.

### D. Piactéri fizetés, eladói ellenőrzés és adatszolgáltatás
- [TERVEZETT] Piactéri pénzmozgásnál engedélyezett marketplace fizetési szolgáltatót kell vizsgálni, amely kezeli az eladói beléptetést/azonosítást, a vevői fizetést, a jutalék levonását, a visszatérítést és a kifizetést. A platform ne tartson saját számlán másoknak járó pénzt engedély nélküli pénzforgalmi konstrukcióban.
- [TERVEZETT] Fel kell mérni a PSD2/pénzforgalmi engedélyezés, KYC/AML, szankciószűrés, csalásmegelőzés és visszaterhelés (chargeback) követelményeit a választott pénzfolyam szerint.
- [TERVEZETT] A DAC7/platformüzemeltetői szabályok alkalmazhatóságát a piactéri tevékenységekre külön kell vizsgálni. A NAV tájékoztatója szerint az érintett tevékenységek közé tartozhat többek között az áruk értékesítése és a személyi szolgáltatás; a platformüzemeltetőre átvilágítási, nyilvántartási és adatszolgáltatási kötelezettség vonatkozhat. A digitális fájl, versenydíj és egyedi tervezési szolgáltatás pontos besorolását szakértővel kell tisztázni.
- [TERVEZETT] Vizsgálandó továbbá az EU DSA, GDPR, fogyasztóvédelmi és e-kereskedelmi szabályok, a kereskedők nyomon követhetősége, panaszkezelés, jogellenes tartalom bejelentése és moderáció.

### E. Szellemi tulajdon, titoktartás és felelősség
- [TERVEZETT] Minden üzleti kihívás rögzítse, hogy a pályázó megtartja-e a szerzői jogot, a megrendelő kizárólagos vagy nem kizárólagos licencet kap, vagy külön díjért történik jogátruházás. A nyers CAD/STL, forrásfájlok, dokumentáció és továbbfejlesztési jogok külön is szabályozandók.
- [TERVEZETT] A pályázó szavatolja a saját alkotását, és nyilatkozik harmadik fél jogainak tiszteletben tartásáról; más munkájának jogosulatlan beadása és licencsértés kezelendő.
- [TERVEZETT] Bizalmas kihívásnál NDA, korlátozott hozzáférés, fájlletöltési jogosultság, vízjel/verziókövetés és adatmegsemmisítési szabály vizsgálandó.
- [TERVEZETT] Műszaki/termékbiztonsági felelősség, prototípus-teszt, elfogadási kritérium, garancia, felelősségi korlát és visszahívás kérdése különösen ipari, robotikai, orvosi vagy biztonságkritikus felhasználásnál kötelezően tisztázandó. A platform ne állítsa, hogy egy beküldött terv biztonságos vagy tanúsított, ha ezt megfelelő teszt nem igazolja.

### F. Kötelező szakértői ellenőrzési pontok
- [TERVEZETT] Magyar ügyvéd: platformfeltételek, versenyszabályzatok, piactér, szellemi tulajdon, fogyasztóvédelem, nemzetközi részvétel.
- [TERVEZETT] Magyar adótanácsadó/könyvelő: nyeremények, kifizetői kötelezettség, áfa, számlázás, jutalék, DAC7 és nemzetközi kifizetések.
- [TERVEZETT] Fizetési szolgáltató és szükség szerint pénzügyi jogi szakértő: marketplace flow, KYC/AML, szankciószűrés, kifizetési országok.
- [TERVEZETT] Adatvédelmi szakértő: GDPR, profiladatok, privát üzenetek, megőrzési idők, adattovábbítás, törlési folyamatok.
- [TERVEZETT] A fenti megfelelési munkacsomag lezárása az éles, pénzdíjas nemzetközi verseny és a felhasználók közötti piactéri pénzforgalom indulásának előfeltétele.

## 5.13. Infrastruktúra, üzemeltetés és költségkontroll

**[TERVEZETT – elfogadott alapelv]** A platformot hosszú távon bővíthetőre kell tervezni, de az induláskor csak a ténylegesen szükséges kapacitást szabad bérelni. Nem cél a teljes, későbbi platformméret infrastruktúráját előre megvásárolni.

### Költségkategóriák
- [TERVEZETT] Domain és DNS.
- [TERVEZETT] Webes alkalmazásfuttatás/alkalmazásszerver.
- [TERVEZETT] Adatbázis és adatbázis-mentések.
- [TERVEZETT] Objektumtároló 3D modellekhez, képekhez, pályázati fájlokhoz és előnézetekhez.
- [TERVEZETT] CDN és adatforgalom, letöltési/kiáramlási költségek.
- [TERVEZETT] Biztonsági mentés, naplózás, monitorozás, biztonsági védelem.
- [TERVEZETT] E-mail és értesítési szolgáltatás.
- [TERVEZETT] Fizetési szolgáltató díjai, visszatérítések és chargeback-költségek.
- [TERVEZETT] AI API vagy saját AI-futtatás számítási költsége.
- [TERVEZETT] Jogi, könyvelési, adózási, adatvédelmi és vállalkozási fenntartási költségek.

### Technikai és üzemi alapelvek
- [TERVEZETT] A webalkalmazás, az adatbázis és a nagy fájlok tárolása legyen különválasztható. A nagy STL/3MF és képfájlok ne az adatbázisban vagy szükségszerűen az alkalmazásszerveren legyenek tárolva; objektumtároló és szükség szerint CDN vizsgálandó.
- [TERVEZETT] Költségkontroll: feltöltési méretkorlátok, felhasználói kvóták, előnézeti képek, fájl-élettartam és törlési szabályok, forgalmi limitek, AI-feladat-kvóták és költségriasztások.
- [TERVEZETT] Készüljön háromlépcsős infrastruktúra-terv: (1) induló kis közösség és alapgenerátorok; (2) növekedési szakasz galériával, projektekkel és versenyekkel; (3) nagy platform piactérrel, AI-feldolgozással és skálázott tárolással.
- [TERVEZETT] Minden szakaszhoz külön egyszeri indulási költség, havi fix költség, használatfüggő költség és bevételi fedezeti pont készüljön. A szolgáltatók és árak kiválasztása csak aktuális ajánlatok és terhelési becslés alapján történjen.
- [TERVEZETT] A tárhelyigény nem indokolja önmagában nagy alkalmazásszerver bérlését; a tárolást és a számítási kapacitást külön kell méretezni.

## 5.14. Tervezett bevételi források

- [TERVEZETT] Előfizetések/prémium tagság.
- [TERVEZETT] AI-kreditek és kvótán felüli AI-feldolgozás.
- [TERVEZETT] Professzionális vagy speciális generátorok fizetős használata.
- [TERVEZETT] Piactéri tranzakciós jutalék felhasználók közötti nyomtatásból, tervezésből és digitális modellek értékesítéséből.
- [TERVEZETT] Fizetős Innovation Challenge szervezési/meghirdetési díja, külön a nyereményalaptól és járulékos költségektől.
- [TERVEZETT] Szponzoráció, szponzorált kihívások, releváns kiemelt megjelenések és partneri együttműködések.
- [TERVEZETT] Opcionális szolgáltatói/alkotói kiemelés; a közösségi alapfunkciók maradjanak hozzáférhetők.
- [TERVEZETT] A bevételi modell ne kizárólag egyetlen forrásra épüljön, és a közösség növekedését ne akadályozza túl korai vagy túl agresszív monetizáció.

## 5.15. Megvalósítási prioritás – termékstratégiai sorrend

1. [TERVEZETT] Jelenlegi 3MF fejlesztés technikai validálása és a meglévő generátor stabilizálása.
2. [TERVEZETT] A közös 3D Model Processing Engine / geometriai feldolgozó motor architektúrájának megtervezése a meglévő kód és dokumentáció vizsgálata után.
3. [TERVEZETT] A platform közösségi adatmodelljének és minimális profil-/projektfunkcióinak megtervezése, a képességprofilokkal együtt.
4. [TERVEZETT] A költségkímélő induló infrastruktúra és a háromlépcsős költségterv kidolgozása, még a szolgáltató kiválasztása előtt.
5. [TERVEZETT] A közösségi kihívások és a fizetős Innovation Challenges termékfolyamatainak specifikálása.
6. [TERVEZETT] Jogi/adózási szakértői felmérés és fizetési szolgáltató kiválasztása még a pénzdíjas nemzetközi versenyek és piactér indulása előtt.
7. [TERVEZETT] Később fokozatosan: piactér, AI Model Preparation Studio, szponzoráció, nemzetközi versenyek és skálázott infrastruktúra.

## Keret-, előnézet- és mobilfelület-javítások
- [MEGVALÓSÍTOTT, MÉG NEM BÖNGÉSZŐBEN ELLENŐRZÖTT] A keret felső felülete külön színindexet kap; a 3D előnézetben és 3MF-ben a kiválasztott alapanyag-preset színe jelenik meg, a kép színmintája a belső alakzatra korlátozódik.
- [MEGVALÓSÍTOTT, MÉG NEM KÜLSŐLEG VALIDÁLT] A 3MF ZIP központi könyvtárának fejlécében egy felesleges 2 bájtos mező eltávolítva; a korábbi exportok központi könyvtár mezőeltolódása javítva.
- [MEGVALÓSÍTOTT] A böngészőoldali 3MF-validátor már a ZIP központi könyvtárát, az EOCD rekordot, a bejegyzésszámot, a méreteket, az eltolásokat és a helyi fejlécekkel való egyezést is ellenőrzi.
- [MEGVALÓSÍTOTT] Az alapminta középső jelölése eltávolítva, így kép nélküli induláskor nem jelenik meg kicsinyített alakzat a modell közepén.
- [MEGVALÓSÍTOTT] A félreérthető „Belső margó + alakzat maszk” második előnézeti kártya eltávolítva; a mobil elrendezés tömörebb és a paramétermezők könnyebben kezelhetők.

- [MEGVALÓSÍTOTT, MOBILON MÉG ELLENŐRIZENDŐ] A mobil 3D előnézet kisebb, 26–28dvh közötti magasságot kapott, hogy a modell folyamatosan látható maradjon, miközben több beállítás férjen a képernyőre.

## Szilárdtest-háló zártságának javítása
- [MEGVALÓSÍTOTT, SZINTETIKUS GEOMETRIAI REGRESSZIÓTESZTTEL ELLENŐRZÖTT] A `solidGeometryBuilder.js` körvarrata index szerint is záródik: a gyűrűk 360 egyedi szegmenst tárolnak, a záró szegmens az első csúcshoz kapcsolódik, nincs duplikált varratcsúcs.
- [MEGVALÓSÍTOTT] A kép és a keret átmenetéből eltávolítva az azonos XY-helyre eső, nulla szélességű köztes gyűrű; a keret gyűrűi folytonosan interpolálnak a képfelület peremétől a külső peremig.
- [MEGVALÓSÍTOTT] A felső és alsó ventilátorok, valamint a külső oldalfal háromszögsorrendje kifelé mutató, egységes normálirányt követ.
- [MEGVALÓSÍTOTT] A 3MF szín-hozzárendelése a pozitív Z normálú felső felületeket színezi, összhangban az új háromszögsorrenddel.
- [MEGVALÓSÍTOTT] A 3MF-validátor elutasítja a degenerált háromszögeket, a nyitott/nem-manifold éleket és az inkonzisztens élirányokat.
- [ELLENŐRZÖTT, SZINTETIKUS TESZT] A módosított 360 szegmenses, 96 radiális + 8 keretgyűrűs tesztgeometria 149 760 háromszöget eredményezett; 0 degenerált háromszög, 0 nyitott él, 0 túlhasznált él és 0 inkonzisztens élirány mellett.
- [ISMERT KORLÁT] A feltöltött korábbi `lithophane_rect_86x86mm_bambu.3mf` még a régi geometriát tartalmazza: azon 720 degenerált háromszög és 422 nyitott él volt mérhető. Az új kódot még böngészőben kell futtatni, majd új exporttal valós szeletelőben ellenőrizni.

- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] A domborítás beállítása külön egy-/kétoldalas választómező lett. Kétoldalas módban a 3MF-export a felső és alsó, közel vízszintes domború képfelületeket is színezi; a hátoldali színmintavétel követi a vízszintes tükrözési beállítást. Egyoldalas módban a hátoldal nem kap képszínt.

- [MEGVALÓSÍTOTT, MOBILON ELLENŐRIZENDŐ] A mobil munkaterület rögzített, teljes képernyős elrendezést kapott: a 3D előnézet állandóan látható, kizárólag az inspector beállítási panelje görgethető. A Three.js nézet ResizeObserverrel követi a konténer méretváltozását.


## Studio felület – első moduláris átalakítás
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] Az alkalmazás felső navigációja külön eszközválasztó sávot kapott; a Litofán és Dombormű gomb a meglévő generátormódokat váltja, az Alakzatok gomb megnyitja a katalógusfiókot.
- [MEGVALÓSÍTOTT] A katalógus oldalsáv külön, becsúszó eszközfiókként működik, így az asztali munkaterületet nem szűkíti folyamatosan.
- [MEGVALÓSÍTOTT] Az asztali Studio két fő területe a központi 3D viewport és a jobb oldali Inspector; mobilon a viewport felül marad, az Inspector külön görgethető.
- [MEGVALÓSÍTOTT] A felső eszköz-navigáció eseménykezelése külön `js/studioNavigation.js` modulba került.
- [TERVEZETT] Projektek, közösség, sablonkönyvtár, AI Model Preparation Studio és szerveroldali fiók-/billing funkciók külön modulokként és oldalterületekként épülnek majd ki; jelenleg ezek még nem működő funkciók.

- [MEGVALÓSÍTOTT] A Studio induló állapota külön `js/studioState.js` modulba került; a felső eszköz-navigáció külön `js/studioNavigation.js` modulból működik. Az `appShell.js` ezek összekötéséért felel.


## Következő Studio fejlesztési ütem – Inspector és generátor-regiszter
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] Az Inspector panel összeállítása külön `js/inspectorRenderer.js` modulba került; az `appShell.js` csak meghívja a renderelőt, az állapot és az eseménykezelés továbbra is az alkalmazásvezérlőben maradt.
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] Létrejött a `js/generatorRegistry.js` központi regiszter a Litofán és Dombormű módokhoz. A regiszter szolgáltatja a generátorspecifikus Inspector-szakasz címkulcsát; új generátor felvételekor ez bővíthető.
- [MEGVALÓSÍTOTT] Az előző körben létrehozott hibás `</header>r>` HTML-részlet javítva.
- [ELLENŐRZÉS KORLÁTJA] A megadott GitHub Pages URL-t a böngészős lekérő nem tudta megnyitni, ezért valós böngészőben történő interakciós teszt nem történt.
- [PUBLIKÁLÁSI ÁLLAPOT] A GitHub API szerint a repó alapértelmezett ága `main`; az éles Pages oldal forrása ebből a vizsgálatból nem volt közvetlenül lekérhető. A módosítások kizárólag a `feature/multicolor-3mf` ágon vannak, így a Pages URL-en nem tekinthetők publikáltnak. A `main` ágat nem módosítottuk.
- [KÖVETKEZŐ] Inspector-eseménykezelés és paramétervezérlők további modulokra bontása; ezután böngészős regresszióteszt, majd a 3MF export újraellenőrzése.


## Studio következő szint – Inspector vezérlés szétválasztása
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] Az Inspector eseménykezelése és a range/számmező párosok szinkronizálása külön `js/inspectorController.js` modulba került.
- [MEGVALÓSÍTOTT] Az Inspector nézet `js/inspectorRenderer.js` modulja az új vezérlőt hívja; a beállítási mezők eseményei kikerültek az `appShell.js` osztályból.
- [MEGVALÓSÍTOTT, DUPLIKÁLT KÖTÉS ELTÁVOLÍTVA] A felső navigáció eseményeit kizárólag a `js/studioNavigation.js` kezeli. Az `appShell.js` korábbi, párhuzamos Litofán/Dombormű/Alakzatok eseménykötései eltávolítva.
- [MEGVALÓSÍTOTT] A 3MF export eseménykezelése az Inspector vezérlőmodulban maradt, az exportmotor továbbra is a külön `threeMFExporter.js` modul.
- [ELLENŐRZÉS KORLÁTJA] A modulok GitHubról történő visszaolvasása és a hivatkozások statikus ellenőrzése megtörtént; valódi böngészős futtatás és interakciós regresszióteszt még szükséges.
- [KÖVETKEZŐ] A Litofán és Dombormű beállítási mezőinek külön generátorspecifikus konfigurációs/renderelő modulokba szervezése, majd automatikus tesztek és mobil böngészős ellenőrzés.


## Hibajavítás – menü, anyagválasztás és kétoldalas színezés
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] A mobil menü nyitásakor a kezdeti `is-collapsed` állapot többé nem tartja nullaszélességen az oldalsávot; a nyitott mobil fiók explicit módon visszakapja a szélességét.
- [MEGVALÓSÍTOTT] A hamburger menü és az Alakzatok navigáció ugyanazt a fióknyitó logikát használja; a menü eseményei a `studioNavigation.js` modulban vannak.
- [MEGVALÓSÍTOTT] Az anyagválasztó (`ctrlMaterial`) és a nyomtatási színmód (`ctrlPrintColorMode`) eseményei állapotfrissítést és újrarajzolást indítanak.
- [MEGVALÓSÍTOTT] A 3D előnézetben megszűnt az alsó oldali vertexek fehérre kényszerítése. Kétoldalas dombornál mindkét felület a kép színadatait kapja; tükrözött hátoldalnál a színmintavétel is tükrözött.
- [ELLENŐRZÉS KORLÁTJA] A 3MF exportáló már korábban is külön kezelte a negatív normálú (hátoldali) háromszögeket, és kétoldalas modellnél engedte a színezésüket. Az új javítás ezt a 3D előnézetben teszi következetessé. Valós telefonos böngészőteszt és szeletelőpróba továbbra is szükséges.


## Alapértelmezett neumorfikus arculat és globális színtéma
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] A `css/layout.css` egységes sötét navy/lila neumorfikus felületet, mélyített kártyákat, gradienssel kitöltött tartományvezérlőket és modern toggle megjelenést ad a meglévő vezérlőknek; az eredeti checkbox-azonosítók és eseménykezelők megmaradnak.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] A hamburger fiókban az Alkalmazásbeállítások helyére Alapbeállítások került. A megnyíló ablakban jelenleg kizárólag az oldal színtémája választható: narancs–piros, zöld–sötétzöld vagy sárga–sötétsárga.
- [MEGVALÓSÍTOTT] A téma az egész oldalon CSS-változókon keresztül érvényesül, és a `localStorage` megőrzi az újratöltések között. Az alapértelmezett téma a narancs–piros.
- [MEGVALÓSÍTOTT] Új modul: `js/themeSettings.js`; az `appShell.js` inicializálja. A `index.html` tartalmazza a megjelenési beállítások párbeszédablakát.
- [MEGVALÓSÍTOTT] A tartományvezérlők kitöltési aránya változtatás közben frissül a `js/inspectorController.js` modulban.
- [ELLENŐRZÉS KORLÁTJA] A GitHub fájlmódosítások commitolva vannak, de valódi böngészős, mobilos és billentyűzetes hozzáférhetőségi teszt még nem történt; ezért a működés ELLENŐRZÖTT státuszt nem kap.

## 3MF filament-paletta és anyagpreset javítás
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRZÖTT] A 3MF export a fénykép palettájától külön BaseMaterial bejegyzést ad a keret/alap anyagának. Így a keret színe nem foglalja el és nem vonja össze a fotó négy színének egyik indexét.
- [MEGVALÓSÍTOTT] A 3MF háromszög-hozzárendelései a fotófelületekhez a fotópaletta indexeit, a kerethez és oldalfalakhoz külön anyagindexet használnak. Márvány preset esetén egy további sötét szemcseanyag jelenik meg determinisztikus, térbeli mintázattal.
- [MEGVALÓSÍTOTT] A 3D előnézet keret- és oldalfelületei a kiválasztott anyagpreset tényleges színét használják; a márvány előnézet szabályos, ismételhető sötét szemcséket kap.
- [ELLENŐRZÉS KORLÁTJA] A Bambu Studio által ténylegesen felkínált filamentek számát és a színek vizuális megjelenését még valós exporttal kell ellenőrizni. A 3MF BaseMaterials displaycolor vizuális színadat, nem önmagában nyomtatófilament-profil vagy AMS slot-hozzárendelés.

## 3D Studio Core – első integrációs réteg
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] Új `js/studioCore.js` közös belépési pontot ad a jelenlegi Litofán/Dombor modelladat- és hálófolyamatához. A meglévő generátor-algoritmusok változatlanul a `modelBuilder.js` és `solidGeometryBuilder.js` modulokban maradnak.
- [MEGVALÓSÍTOTT] A Core modell-adat szerződést ellenőriz: rácsméretek, kötelező tömbök, RGB-adatméret, mód és pozitív mm-méretek.
- [MEGVALÓSÍTOTT] A Core közös hálóépítési belépési pontja ellenőrzi a csúcskoordinátákat, háromszögindexeket, indexhatárokat, valamint kiszámítja a befoglaló méretet.
- [MEGVALÓSÍTOTT] Az `appShell.js` modellépítése, a Three.js előnézet, az STL-export és a 3MF-export most a közös Core adaptert használja. A tényleges geometriát továbbra is a meglévő geometriai builder állítja elő; a váltás célja a közös validációs határ, nem a geometriai algoritmus újraírása.
- [SZÁNDÉKOSAN NEM VÁLTOZOTT] A meglévő Litofán/Dombor számítás, beállítások, színpaletta, kétoldalas működés, fájlformátumok és exportfelületek megmaradtak.
- [KÖVETKEZŐ TERVEZETT LÉPÉS] Generátorfüggetlen projektadat-séma, műveleti/előzmény modell és célzott automatikus tesztkészlet. Új generátor csak ezek után csatlakozzon.
- [ELLENŐRZÉS KORLÁTJA] A GitHub fájlokat visszaolvastuk, a hivatkozások és integrációk statikusan ellenőrizhetők; böngészős regressziós futtatás, valós STL/3MF export és slicerpróba ebben az ütemben nem történt.
## 5.16. Projektkezelés – megvalósítási alap és következő lépések
- [MEGVALÓSÍTOTT, MÉG NEM BÖNGÉSZŐBEN TESZTELT] Létrejött az első generátorfüggetlen projekt-adattárolási réteg (`js/projectRepository.js`). IndexedDB-ben verziózott rekordként tárolja a projekt nevét, a Studio-beállításokat, a generátormódot, az időbélyegeket és az opcionális forrásképet.
- [ELFOGADOTT MŰSZAKI ELV] A generált háló és az STL/3MF export nem a projekt elsődleges adattartalma. A projekt a forrásképet és a generáláshoz szükséges beállításokat őrzi; a geometria újranyitáskor determinisztikusan újraépítendő.
- [TERVEZETT] A következő lépés a Projektek felület bekötése: mentés, projektek listája, megnyitás, törlés és az aktuális projekt nevének/azonosítójának követése.
- [TERVEZETT] Betöltéskor a meglévő szerkesztési munkamenet csak a projekt rekordjának és képének sikeres dekódolása után cserélhető le; hiba esetén a jelenlegi munka maradjon érintetlen.
- [TERVEZETT] A helyi IndexedDB-tár később cserélhető vagy kiegészíthető szerveroldali repository adapterrel. A helyi mentés nem helyettesíti a felhasználói fiókhoz kötött, több eszköz közötti szinkronizálást.
- [TERVEZETT] A projektkezelés további bővítése előtt szükséges az IndexedDB CRUD, újratöltés utáni visszaolvasás, sérült/korábbi sémaverzió és nagyobb forráskép tesztelése.
## 5.17. Projektkezelő felület – első kliensoldali bekötés
- [MEGVALÓSÍTOTT, MÉG NEM BÖNGÉSZŐBEN TESZTELT] A `navProjectsBtn` és a mobil eszköztár projektgombja megnyitja a projektkezelő modált. A felület mentést, mentést új projektpéldányként, listázást, megnyitást és törlést biztosít.
- [MEGVALÓSÍTOTT] A forráskép mentés előtt PNG Blobként készül el. Projektmegnyitásnál a képet előbb dekódoljuk; a Studio állapota csak sikeres betöltés után cserélődik.
- [MEGVALÓSÍTOTT] A projektek listája megmutatja a generátormódot és a legutóbbi módosítás idejét. A törlés külön megerősítést kér.
- [TERVEZETT] Böngészőteszt: új mentés, meglévő mentés frissítése, mentés újként, oldalfrissítés utáni lista, projekt visszatöltése, törlés, IndexedDB letiltása és sérült/hiányzó forráskép kezelése.
- [TERVEZETT] A projektadatok export/import funkciója később hasznos lehet biztonsági mentéshez és eszközök közötti kézi átvitelhez.
- [FONTOS KORLÁT] A mostani projektkezelő kizárólag az adott böngésző helyi IndexedDB-tárában tárol. Nincs felhasználói fiókhoz kötés, szerveroldali mentés vagy eszközök közötti szinkronizálás.

## Mobilos érintési viselkedés – lehúzásos frissítés
- [MEGVALÓSÍTOTT, MOBIL BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] Az Alapbeállítások ablak Érintési beállítások részében külön kapcsoló szabályozza a lehúzásos frissítést. Alapértelmezésben KI; a választás helyi böngészőtárban megmarad.
- [MEGVALÓSÍTOTT, MOBIL BÖNGÉSZŐBEN MÉG ELLENŐRIZENDŐ] Bekapcsolva a lefelé húzás kizárólag a felső eszközsávon, egyujjas gesztusként indít frissítést. A modellasztal érintéskezelése és OrbitControls vezérlése változatlan marad.
- [FONTOS KORLÁT] A weboldal nem tudja rendszerszinten engedélyezni vagy letiltani az Android képernyőkép-készítését; ezt az operációs rendszer, a böngésző (például inkognitó mód) vagy eszközfelügyeleti szabályzat vezérli.
- [ELLENŐRZÉSI FELADAT] Android Chrome normál és inkognitó mód: kapcsoló KI/BE, frissítés a felső sávon, modellforgatás, kétujjas nagyítás, képbetöltés, projektmegnyitás és oldal-újratöltés regressziós ellenőrzése.

## 5.18. Automatikus tesztkörnyezet és export-önellenőrzés
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM FUTTATOTT] Létrejött a `tests/regression.html` és `tests/regression.js` első, szerver- és buildrendszer nélküli böngészős regressziós tesztoldala.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM FUTTATOTT] A tesztoldal szintetikus modelladatokon ellenőrzi a Studio Core modelladat-szerződését, a Litofán keret nélküli és keretes geometriáját, az egy- és kétoldalas Dombormű geometriáját, a degenerált háromszögeket, valamint a hibás rácsadat elutasítását. Egy keretes Litofán esetben teljes élhasználati/zártsági ellenőrzést is végez.
- [TERVEZETT] A tesztkészlet bővítése STL bináris szerkezeti ellenőrzéssel, 3MF ZIP/XML és anyag-hozzárendelési ellenőrzéssel, hibás exportokkal és további geometriai szélső esetekkel.
- [TERVEZETT] Export-önellenőrzési réteg: minden export egy közös validálási folyamaton menjen át a letöltés előtt. A validálás legalább a fájl alapszerkezetét, méreteit, hálóindexeit, véges koordinátáit, degenerált háromszögeit és zártságát ellenőrizze; formátumonként további szabályokkal.
- [TERVEZETT] A validálás eredménye legyen látható és érthető: sikeres, figyelmeztetés vagy blokkoló hiba. Hibás fájlt ne kínáljunk letöltésre; a javítható figyelmeztetéseket különítsük el a valódi hibáktól.
- [TERVEZETT] A fájlformátumokhoz külön export adapterek készüljenek egy közös, formátumfüggetlen Studio mesh/projekt-adatból. Elsőként STL és 3MF; később igény szerint OBJ, GLB/glTF és más formátumok. Nem ígérünk minden formátumot előre: az import/export képességet, szín-/anyagmegőrzést és korlátokat formátumonként kell specifikálni.
- [ELV] A strukturális validálás nem bizonyítja önmagában a szeletelő-kompatibilitást vagy a nyomtathatóságot. A Bambu Studio, OrcaSlicer és PrusaSlicer valós próbája külön kompatibilitási ellenőrzési szint marad.
- [KORLÁT] A most elkészült böngészős tesztoldal forráskódja GitHubra került, de tényleges böngészős futtatás és a jelenlegi STL/3MF exportfolyamat végponttól végpontig tartó tesztelése még nem történt.


## Studio Diagnostics – export-visszaellenőrzés és részletes eredményablak
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM FUTTATOTT] Új `js/exportDiagnostics.js` réteg a közös Studio háló alapvizsgálatához, STL bináris visszaolvasásához, valamint 3MF-validátor bekötéséhez.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM FUTTATOTT] Új `js/exportDiagnosticsUI.js` részletes, külön felugró diagnosztikai ablakot ad. Tételesen kijelzi a csúcs- és háromszögszámot, indexhibákat, nem véges koordinátákat, degenerált háromszögeket, élzártságot, exportfájl-méretet, visszaolvasott elemszámokat és 3MF anyagindex-ellenőrzést.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM FUTTATOTT] Az STL- és 3MF-export most először Blobot készít letöltés nélkül; a diagnosztika visszaolvassa és ellenőrzi a fájlt, összeveti a forrás háló és az exportált geometria elemszámait, majd csak blokkoló hiba hiányában indítja a letöltést.
- [KORLÁT] A zárt háló ellenőrzése diagnosztikai figyelmeztetés, mert egyes jelenlegi keret nélküli geometriai módok nyitott felületet is adhatnak. A 3MF-validátor saját zártsági követelménye ettől függetlenül megmarad.
- [ELLENŐRZÉS KORLÁTJA] A kód GitHubra került, de még nem futott böngészőben. A tesztoldal, a tényleges STL/3MF export, a mobilos modal és a szeletelőpróba ellenőrzése hátravan.
- [KÖVETKEZŐ] Böngészőben futtatni a regressziós tesztet és mindkét exportot, majd szükség esetén javítani a diagnosztikai feltételeket. Ezután a vizsgálati sorok részletes magyarázata és geometriai eltérések javítási javaslatai bővíthetők.

- [MEGVALÓSÍTOTT, MÉG NEM BÖNGÉSZŐBEN ELLENŐRZÖTT] A Studio Diagnostics ablak reszponzív méretezése javítva: desktopon széles, legfeljebb 980 px-es párbeszédablak, kétoszlopos kompakt eredménylista, külön görgethető tartalom és mindig látható fejléc/bezárás; mobilon egyoszlopos, kisebb térközű lista.

## Studio Diagnostics – összetett vizsgálat és választható biztonságos javítás
- [MEGVALÓSÍTOTT, FORRÁSKÓDBAN ELLENŐRIZENDŐ] A részletes diagnosztika kiegészült a duplikált háromszögek, nem használt csúcsok, befoglaló méret, éltúlhasználat és iránykonzisztencia vizsgálatával.
- [MEGVALÓSÍTOTT, OPCIONÁLIS] Az export előtti diagnosztikai ablakban a felhasználó külön kapcsolóval kérheti a biztonságos automatikus javítást. Alapértelmezésben kikapcsolt; a projekt és az eredeti modellállapot nem módosul.
- [MEGVALÓSÍTOTT] A javítás kizárólag degenerált/duplikált háromszögeket és nem hivatkozott csúcsokat távolít el. Topológiai hézagzárást, normálfordítást vagy önmetszés-javítást nem végez, és nem állítja, hogy minden hálóhibát megold.
- [MEGVALÓSÍTOTT] A STL/3MF exportmotorok a javított ideiglenes hálót képesek használni; az eredeti Studio geometria változatlan marad.
- [STABILITÁSI VÉDELEM] A részletes élvizsgálat 250 ezer háromszög felett kihagyásra kerül figyelmeztetéssel, hogy a nagy háló ne okozzon korlátlan memóriahasználatot. Ez a limit később célzott teljesítményméréssel hangolható.
- [TESZT] A regressziós készlet új hibafelismerési és javítási teszteket tartalmaz; böngészős futtatás és külső szeletelőpróba továbbra is szükséges.


## Geometry Test Lab és 3D Model Repair – hibainjektálás, import és javítás

**Állapot:** [ELFOGADOTT TERVEZET] A termékirány és a felhasználói munkafolyamat elfogadott; a modul még nem készült el. A fejlesztés a `feature/multicolor-3mf` ágon történjen, a `main` érintése nélkül.

### Cél és termékfelosztás

A fejlesztés két, közös geometriai motorra épülő, de eltérő célú felületből álljon:

1. **Geometry Test Lab:** belső minőségbiztosítási és algoritmustesztelő labor. Ismert, szándékosan létrehozott geometriai hibákkal ellenőrzi a diagnosztikai és javítóalgoritmusokat.
2. **3D Model Repair:** felhasználói eszköz meglévő 3D fájlok megnyitására, vizsgálatára, biztonságos javítására és exportjára. Később a CMS adminisztrációs felületébe is beágyazható, illetve a nyilvános eszközkatalógusban is elérhető.

A két felület ugyanazt a formátumfüggetlen mesh-adatmodellt, diagnosztikai motort és javítókomponenseket használja. A tesztlabor belső tesztadatokkal, a felhasználói javítóeszköz importált fájlokkal dolgozik. A tesztlaborban alkalmazott hibainjektálás soha nem érintheti a felhasználó eredeti fájlját.

### 1. Geometry Test Lab – ismert hibák beültetése

- [TERVEZETT] A felhasználó képet tölthet fel, amelyből a meglévő kép–3D generáló folyamat elkészíti az alapmodellt.
- [TERVEZETT] Az alapmodellből több, egymástól független tesztpéldány készül. Minden példány ugyanabból a változatlan alapgeometriából induljon; a példányok között kizárólag az előre meghatározott, szándékosan beültetett hiba különbözzön. A geometriai generálás paraméterei és az eredeti csúcs-/háromszögadatok azonosak legyenek a hibainjektálás előtti pillanatban.
- [TERVEZETT] Az első példány hibátlan referencia maradjon. A további példányok különböző, ismert hibákat kapjanak, például nyitott éleket, duplikált vagy degenerált háromszögeket, nem használt csúcsokat, hibás indexet, nem véges koordinátát, hibás felületi irányt és – ha a detektor elkészül – önmetszést.
- [TERVEZETT] A hibainjektáló minden módosításról teszt-orákulumot/naplót készítsen: a hiba típusa, darabszáma, érintett elemek, a beavatkozás előtti és utáni geometriai állapot, valamint az elvárt diagnosztikai eredmény. A tesztelőnek nem szabad a diagnosztika saját eredményéből kikövetkeztetnie az elvárt választ.
- [TERVEZETT] A tesztpéldányok egymás alatt, külön 3D előnézettel és külön műveletgombokkal jelenjenek meg. Minden sor mutassa a modell nevét, a beültetett hiba típusát, a teszt állapotát és az eredmény rövid összefoglalóját.
- [TERVEZETT] A külön **Teszt** művelet részletesen jelenítse meg a csúcs-, háromszög- és élmennyiségeket, a vizsgált és hibás elemek darabszámát, valamint minden ellenőrzés státuszát. Példa: vizsgált élek 36 085 352; helyes élek 36 085 350; hibás/nyitott élek 2. A számok mindig a tényleges tesztfutásból származzanak, ne legyenek előre beírt vagy becsült értékek.
- [TERVEZETT] A **Javítás** csak az adott tesztpéldányon fusson, és kizárólag az adott javítómodul által támogatott hibákat módosítsa. A javítás előtt/után állapot és minden módosítás naplózandó.
- [TERVEZETT] A javítás után ugyanazon a soron megjelenő művelet **Önellenőrzés** funkcióra váltson. Ez új, külön diagnosztikai futtatást indítson, és a független teszt-orákulumhoz hasonlítsa az eredményt. A gomb felirata és művelete az állapotnak megfelelően változzon; a folyamat állapotai legyenek egyértelműek.
- [TERVEZETT] Az eredmény különböztesse meg: helyesen felismert hiba, fel nem ismert hiba, sikeresen javított hiba, fennmaradó hiba, sikertelen javítás és a javítás által okozott új hiba. A javító nem minősítheti saját magát sikeresnek.
- [TERVEZETT] A hibátlan referencia modell ellenőrzése igazolja, hogy a diagnosztika nem jelez hamis pozitív hibát. A javítás után a tesztlabor ellenőrizze azt is, hogy az eredeti referencia és a többi tesztpéldány változatlan maradt.
- [TERVEZETT] A tesztkészlet minden hibafajtához tartalmazzon egyszerű, szélsőértékű és nagyobb hálós eseteket. Mérje a futási időt, memóriaigényt és a nagy modelleknél alkalmazott korlátozások működését.

### 2. 3D Model Repair – saját fájlok megnyitása

- [TERVEZETT] A felhasználó képfeltöltés helyett vagy mellett meglévő 3D fájlt is kiválaszthasson, megnyithasson és előnézetben megtekinthessen.
- [TERVEZETT] Első importformátumok: **STL és 3MF**. További, külön validálás után támogatható formátumok: OBJ, PLY, GLB/glTF és AMF. A formátumlista csak ténylegesen elkészült és tesztelt importálóval bővíthető.
- [TERVEZETT] A fájlimport formátumonként külön adapteren keresztül történjen, közös, formátumfüggetlen belső mesh-adatmodellbe. Az import ellenőrizze a fájl szerkezetét, méretkorlátait, csúcsait, háromszögindexeit, koordinátáit és – ahol értelmezhető – anyagait/színeit.
- [TERVEZETT] A 3MF import kezelje a ZIP-csomag és XML-erőforrások ellenőrzését, a modellobjektumokat, komponenskapcsolatokat és anyag-/szín-hozzárendeléseket. Nem elegendő kizárólag a háromszöggeometriát beolvasni, ha ezzel a felhasználó szín- vagy objektuminformációja elveszne.
- [TERVEZETT] Az STL import kezelje a bináris és ASCII változatot, és ellenőrizze a fájl tényleges hosszát, háromszögadatait és koordinátáit.
- [TERVEZETT] A betöltött modell eredeti példánya legyen változatlan és visszaállítható. A diagnosztika és javítás másolaton vagy tranzakciós munkapéldányon dolgozzon; az eredeti fájl felülírása soha ne történjen automatikusan.
- [TERVEZETT] A felhasználó kapjon részletes diagnosztikát, majd külön dönthessen az egyes biztonságos javításokról. A nem támogatott vagy geometriailag kockázatos javításokat a rendszer csak jelezze, ne hajtsa végre automatikusan.
- [TERVEZETT] A javított modellt új fájlként lehessen exportálni az eredeti formátumba, illetve más támogatott formátumba. Az export előtt ismételt diagnosztika és fájl-visszaellenőrzés fusson. A szín-, anyag-, objektum- és komponensinformációk megőrzését formátumonként külön tesztelni kell.
- [TERVEZETT] A felület mutassa az eredeti és a javított modell összehasonlítását, a javítási naplót, a megmaradt figyelmeztetéseket és az export eredményét.

### 3. Közös diagnosztikai és javító motor – műszaki elvek

- [TERVEZETT] A geometriai diagnosztika és a javítás ne függjön a CMS-től, a felülettől vagy egy adott fájlformátumtól. A motor tiszta bemenetet és strukturált eredményt használjon.
- [TERVEZETT] A vizsgálat különítse el a lokális geometriai hibákat, a topológiai hibákat, az orientációs problémákat és a nyomtathatósági figyelmeztetéseket. A „zárt/manifold” minősítés önmagában nem jelent teljes nyomtathatósági garanciát.
- [TERVEZETT] A javítás legyen képességalapú és konzervatív: csak olyan módosítást végezzen automatikusan, amelynek előfeltételei, várható hatása és utóellenőrzése definiált. Hézagzárás, normál-/orientációjavítás, önmetszés-kezelés és nagy topológiai átalakítás külön fejlesztési és tesztelési feladat.
- [TERVEZETT] Minden javítás előtt/után mérjük a csúcs-, háromszög- és élmennyiséget, a befoglaló méretet és az érintett diagnosztikai hibákat. A váratlan geometriai méret- vagy topológiaváltozás figyelmeztetést vagy megszakítást eredményezzen.
- [TERVEZETT] Nagy fájloknál legyen importméret-, háromszögszám-, memória- és futásidő-korlát, megszakítható feldolgozás és érthető hibaüzenet. A részletes topológiai ellenőrzés korlátozása esetén a felület jelezze, mely vizsgálatok maradtak ki; részleges vizsgálat nem jelenhet meg teljes ellenőrzésként.
- [TERVEZETT] A tesztlaborban a hibainjektálás és az ellenőrzés legyen determinisztikus és reprodukálható: azonos alapmodell + azonos tesztbeállítás ugyanazt a hibát és ugyanazt az elvárt eredményt adja.

### 4. CMS és nyilvános eszközkatalógus integráció

- [TERVEZETT] A Geometry Test Lab elsődlegesen adminisztrációs/fejlesztői minőségbiztosítási eszköz legyen, jogosultsággal védett CMS-admin modulba ágyazható felülettel. A tesztfuttatások, hibainjektálási profilok és eredmények később adminisztrátori naplóként is tárolhatók.
- [TERVEZETT] A 3D Model Repair a felhasználóknak szánt, önálló eszköz legyen, és kerüljön be a hét fő kategóriát megtartó eszközkatalógusba. Elsődleges helye a **Háló** kategória alatt egy **Modelljavítás / 3D Model Repair** alkategória vagy eszközbejegyzés. A hét fő kategória számát ez a bővítés ne változtassa meg külön döntés nélkül.
- [TERVEZETT] A CMS kezelhesse a javítóeszköz leírását, súgóját, elérhető formátumait és hozzáférési szabályait, de a geometriai motor biztonságkritikus működését ne szerkeszthesse.
- [TERVEZETT] A javítás alapfunkciója legyen átlátható és a felhasználó számára elérhető; későbbi kvótázás vagy fizetős nagyfájlos/prémium funkció csak külön üzleti döntés alapján kerüljön be. A termék célja, hogy használható és megfizethető alternatívát adjon a gyenge vagy drága online modelljavító eszközökkel szemben.

### 5. Javasolt fejlesztési sorrend

1. A közös mesh-adatmodell és az importadapter-határ pontosítása.
2. STL és 3MF import, előnézet és sérülésbiztos fájlbetöltés.
3. Determinisztikus hibainjektáló és független teszt-orákulum, először kis szintetikus hálókon.
4. A jelenlegi diagnosztikai motor tesztelése ismert hibás és hibátlan modellekkel.
5. Opcionális, konzervatív javítás és független utóellenőrzés.
6. Geometry Test Lab egymás alatti modellpéldányokkal, tételes eredménylistával és állapotfüggő Teszt/Javítás/Önellenőrzés művelettel.
7. Felhasználói 3D Model Repair felület, javítási napló és új fájlba export.
8. Bővített formátumtámogatás, nagy fájlos teljesítménymérés, CMS-admin integráció és a Háló kategóriába történő katalógusfelvétel.

**Elfogadási feltétel:** a modul nem jelölhető ellenőrzöttnek pusztán azért, mert a kód elkészült vagy a teszt lefutott. Minden támogatott hibafajtához legyen legalább egy ismert hibát tartalmazó tesztmodell, egy előre rögzített elvárt diagnosztikai eredmény, javítható hiba esetén javítás utáni független ellenőrzés, valamint hibátlan referenciaeset a téves riasztások kiszűrésére. A böngészős, nagyfájlos és külső szeletelőpróbákat külön státuszban kell vezetni.


## Geometry Test Lab / 3D Model Repair – import alapréteg állapota
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM FUTTATOTT] Létrejött a `js/meshImport.js` formátumfüggetlen importáló API. Elsőként bináris és ASCII STL, valamint 3MF ZIP/modellgeometria beolvasása támogatott.
- [MEGVALÓSÍTOTT, KÓDBAN RÖGZÍTETT VÉDELEM] STL fájlméret-, elemszám-, koordináta- és fájlhossz-ellenőrzés; az STL ismeretlen mértékegységét a visszaadott figyelmeztetés jelzi.
- [MEGVALÓSÍTOTT, KÓDBAN RÖGZÍTETT VÉDELEM] 3MF ZIP bejegyzés- és CRC32 ellenőrzés, tömörítetlen és deflate-raw bejegyzések kezelése, kibontott méretkorlát, ZIP útvonalellenőrzés, XML- és hálóindex-validálás, mértékegység-átváltás és build transzformáció.
- [MEGVALÓSÍTOTT] A 3MF BaseMaterials és ColorGroup csoportok, valamint a háromszög-anyagindexek import-metaadatként megmaradnak; tükröző build transzformációnál a háromszög winding korrigálódik.
- [SZÁNDÉKOS KORLÁT] A 3MF komponens-alapú objektumok, ZIP64 és többkötetes ZIP jelenleg nem támogatott; a beolvasó egyértelmű hibával leáll. Nem állítjuk, hogy a teljes 3MF specifikációt támogatja.
- [MEGVALÓSÍTOTT, BÖNGÉSZŐBEN MÉG NEM FUTTATOTT] A regressziós tesztkészlet bináris STL, ASCII STL, csonka STL és egyszerű, tárolt ZIP-es 3MF mintát tartalmaz.
- [KÖVETKEZŐ] Import UI, 3D előnézet, diagnosztikai motor bekötése, majd javítás és export. A tesztoldal böngészős futtatása és tömörített 3MF valós mintával történő ellenőrzése továbbra is szükséges.

---

## 8. kategória – Lézeres tervezés, gravírozás és vágás (LightBurn-jellegű munkakörnyezet)

**Állapot:** [ELFOGADOTT TERMÉKIRÁNY / TERVEZETT FEJLESZTÉS] A lézerrel dolgozó felhasználók – lézergravírozással, lézervágással és kapcsolódó műhelymunkával foglalkozó hobbisták és szakemberek – a platform önálló célcsoportját alkotják. A platform ne kizárólag 3D nyomtatási eszköztár legyen: a 2D tervezés, a gravírozás és a vágási munkafolyamat is kapjon teljes értékű helyet.

### 8.1. Termékcél és kategóriarendszer

- [TERVEZETT] A főmenü bővüljön egy **8. kategóriával: Lézer** néven. Ez önálló belépési pontot adjon a lézeres munkafolyamatoknak, ne a 3D nyomtatási eszközök egyik rejtett almenüje legyen.
- [TERVEZETT] A lézeres funkciók egy része a Lézer kategóriában kapjon teljes munkafolyamatot, más, általánosan használható eszközök pedig jelenjenek meg a meglévő kategóriákban is. Egy közös eszköz több kategóriából is elérhető lehet, de ugyanazt a modult és projektformátumot használja.
- [TERVEZETT] A hét meglévő fő kategória megmarad; a nyolcadik kategória kiegészíti, nem lecseréli vagy átrendezi azokat. A kezdőlap, a kereső, a mobil drawer, a jogosultságok és a lokalizáció is kezelje az új kategóriát.
- [TERVEZETT] A munkakörnyezet a **LightBurn által képviselt munkafolyamatokból** merítsen funkcionális inspirációt – vektoros és raszteres grafika előkészítése, rétegek, anyag- és lézerparaméterek, munkaterület, előnézet és gépkimenet –, de saját, moduláris felületet és saját implementációt kapjon. Nem cél a LightBurn felületének vagy védett megoldásainak másolása.
- [TERVEZETT] A lézeres projekt legyen önállóan menthető, újranyitható és szerkeszthető. A projekt őrizze meg a forrásgrafikát, a rétegeket, a művelettípusokat, a gép-/anyagprofilt, a sebesség- és teljesítménybeállításokat, valamint a munkadarab elhelyezését.

### 8.2. A Lézer kategória tervezett fő eszközei

- [TERVEZETT] **Lézer Studio / munkatér:** méretezhető munkafelület valós gépágy-méretekkel, mm-alapú koordinátákkal, rácsozással, vonalzókkal, segédvonalakkal, igazítással, objektumkijelöléssel, csoportosítással, rétegsorrenddel és több objektum kezelésével.
- [TERVEZETT] **Vektoros szerkesztő:** vonalak, polivonalak, téglalapok, körök, ellipszisek, sokszögek, ívek és szabad görbék rajzolása; csomópont-szerkesztés; méretezés, forgatás, tükrözés, igazítás, elosztás, csoportosítás és Boolean műveletek.
- [TERVEZETT] **Szöveg és felirat:** szöveg elhelyezése, betűtípus- és méretválasztás, sorköz és igazítás, szöveg görbére illesztése, körív menti felirat, valamint a szöveg lézerbiztos vektoros útvonallá alakítása. A betűkészlet-licenceket és a hiányzó fontok kezelését figyelembe kell venni.
- [TERVEZETT] **Raszterkép-előkészítés:** PNG/JPG/WebP és más indokolt képformátumok importja; szürkeárnyalatos, fekete-fehér, küszöbértékes, ditheringes és kontraszt-/gamma-alapú előfeldolgozás; féltónus- és rasztergravírozási előnézet.
- [TERVEZETT] **Vektorizálás / kontúrkövetés:** raszterképből kontúrok és vonalak kinyerése, küszöbérték és simítás szabályozásával; a keletkező útvonalak szerkeszthetők és ellenőrizhetők legyenek.
- [TERVEZETT] **Réteg- és műveletkezelés:** színekhez vagy külön rétegekhez rendelhető műveletek – gravírozás, vonaljelölés, vágás –, rétegsorrend, engedélyezés/letiltás, külön paraméterek és műveletenkénti előnézet.
- [TERVEZETT] **Lézerparaméterek:** sebesség, teljesítmény, maximális/minimális teljesítmény, menetszám, vonalintervallum / DPI, raszterirány, légsegédlethez kapcsolódó jelölések, valamint az adott vezérlő által támogatott frekvencia- és impulzusparaméterek. A nem támogatott paramétereket a rendszer ne exportálja félrevezető módon.
- [TERVEZETT] **Anyagkönyvtár és tesztmátrix:** anyag, vastagság, géptípus, lencse/fókusz és művelet szerint menthető profilok; anyagteszt-rács generálása több sebesség-/teljesítményértékkel, feliratozással és jól összehasonlítható előnézettel. A profilok ajánlásként szolgálnak, nem garantált gyártási értékek.
- [TERVEZETT] **Elrendezés és anyagkihasználás:** objektumok elhelyezése, forgatása, másolása, tükrözése, kiosztása, egyszerű nesting és maradékanyag figyelembevétele; a vágási sorrend optimalizálása későbbi, külön ellenőrzött lépés legyen.
- [TERVEZETT] **Vágási kompenzáció:** kerf-kompenzáció, belső/külső kontúrok eltolása, sarkok és kis részletek kezelése, fülek / mikrohidak (tabs) hozzáadása és eltávolítása, valamint alkatrészillesztési tesztek.
- [TERVEZETT] **Gép- és munkadarab-beállítás:** gépágy mérete, origó, koordinátarendszer, munkadarab-pozíció, fókuszmagasság és – ahol releváns – forgótengelyes munkadarab paraméterei.
- [TERVEZETT] **Szimuláció és keretezés:** a feldolgozási útvonalak, sorrend, becsült menet és munkaterület vizuális előnézete; gépkeretezéshez (frame) szükséges útvonal vagy vezérlőparancs csak támogatott vezérlőprofil esetén készülhet. A becsült időtartamot becslésként kell jelölni.
- [TERVEZETT] **Gépkimenet és export:** első körben letölthető, vezérlőprofilhoz illesztett G-code vagy más dokumentált gépformátum; később további vezérlők és eszközök támogatása. A kimenet előtt méret-, határérték-, útvonal- és gépkompatibilitási ellenőrzés szükséges.

### 8.3. Kapcsolódás a meglévő hét kategóriához

A közös funkciók ne csak a Lézer kategóriából legyenek elérhetők. A kategóriák tervezett bővítése:

- **AI 3D:** [TERVEZETT] Kép vagy szöveg alapján 3D dombormű / gravírozható domborzati modell készítése; 2D grafika 3D-s átalakítása, illetve lézergravírozásra alkalmas kép-előkészítési javaslatok. Az AI csak javasoljon és előkészítsen; a tényleges gépkimenetet determinisztikus ellenőrző réteg állítsa elő.
- **Generátorok:** [TERVEZETT] Lézervágott dobozok és illesztett szerkezetek, ujjillesztéses doboztervező, táblák, névtáblák, kulcstartók, díszek, sablonok, stencilek, kirakók, mandalák, karácsonyi dekorációk és parametrikus 2D termékek generálása. A méretek, anyagvastagság, kerf és illesztési hézag legyen állítható.
- **Textúrák:** [TERVEZETT] Gravírozási minták, ismétlődő vektoros ornamentikák, rasztergravírozáshoz optimalizált ditherelt képek, fa-/kő-/bőrhatású minták és felületkitöltések készítése.
- **Háló:** [TERVEZETT] A lézeres 2D kontúrok és a 3D hálók közötti konverziós segédeszközök; kontúrokból extrudált 3D testek, 3D modellekből sík metszetek és lézervágási sablonok, alkatrész-szétterítési / lapra fektetési segédfunkciók. A 3D modell szeletelése és a síkbeli lézeres kontúrkészítés külön művelet maradjon.
- **Nyomtatás:** [TERVEZETT] Közös anyag- és gyártási profilok, méret- és illesztési tesztek, több technológiát összehasonlító gyártási útmutatók. A 3D nyomtatási szeletelőbeállítások ne keveredjenek a lézer sebesség-/teljesítményparamétereivel.
- **Konvertálás:** [TERVEZETT] SVG, DXF, PDF, EPS (ahol támogatott), PNG és JPG közötti import/export; vektoros útvonalak tisztítása, vonalak egyesítése, duplikált kontúrok eltávolítása, méret- és mértékegység-konverzió, raszterizálás és vektorizálás. A formátumonkénti korlátokat és a geometria megőrzését külön ellenőrizni kell.
- **Nézegetők:** [TERVEZETT] SVG/DXF előnézet, rétegenkénti nézet, útvonal- és sorrendnézet, rasztergravírozási szimuláció, gépágy-előnézet és – később – G-code vizualizáló, amely megmutatja a mozgásokat, a művelettípusokat és a becsült munkaterületet.

### 8.4. Import/export és közös technikai alapok

- [TERVEZETT] A 2D vektoros geometria külön, formátumfüggetlen belső modellben tárolódjon (útvonalak, görbék, zárt kontúrok, rétegek, transzformációk és műveleti metaadatok). A raszterképek külön képadatként kapcsolódjanak hozzá.
- [TERVEZETT] A formátumspecifikus import/export adapterek végezzék az SVG/DXF/PDF és a gépvezérlői formátumok közötti átalakítást. A belső szerkesztési modell ne függjön egyetlen gyártó vagy vezérlő formátumától.
- [TERVEZETT] Elsőként az SVG legyen az alapvető vektoros projektcsere-formátum; a DXF import/export külön kompatibilitási tesztekkel készüljön. A PDF elsősorban dokumentum- és grafikaimport/export szerepet kapjon, nem tekintjük automatikusan szerkeszthető vektorforrásnak.
- [TERVEZETT] A projektadatok őrizzék meg a réteg- és műveleti beállításokat akkor is, ha a sima SVG/DXF export ezeket nem tudja teljes egészében tárolni. A natív projektformátum legyen veszteségmentes a saját funkcióinkhoz.
- [TERVEZETT] A lézeres modul is használja a platform közös fájlkezelési, lokalizációs, projektmentési, jogosultsági és diagnosztikai infrastruktúráját, de a 2D vektoros műveletek ne függjenek a 3D mesh motortól.
- [TERVEZETT] A közös alakzatgenerátorok és szövegmodulok lehetőség szerint újrafelhasználhatók legyenek a 3D nyomtatható modellek és a lézeres 2D projektek között. A közös felhasználói élmény ne jelentse a geometriai és gyártási szabályok összemosását.

### 8.5. Biztonság, gépvezérlés és ellenőrzés

- [TERVEZETT] Első kiadásban a platform **fájl-előkészítő és exportáló munkakörnyezet** legyen; közvetlen lézerindítás, USB/Wi-Fi gépvezérlés vagy felügyelet nélküli futtatás ne legyen automatikusan része az első verziónak.
- [TERVEZETT] Közvetlen gépkapcsolat csak külön architekturális és biztonsági felülvizsgálat, dokumentált vezérlőprotokoll, felhasználói jóváhagyás, vészleállítási és gépoldali védelmi feltételek mellett vizsgálható. A böngészős felület nem helyettesítheti a gép fizikai biztonsági reteszeit és felügyeletét.
- [TERVEZETT] A szoftver figyelmeztesse a felhasználót a gép anyagkompatibilitásának, elszívásának, tűzvédelmének, fókuszának és védőburkolatának ellenőrzésére. Ismeretlen vagy tiltott anyaghoz ne adjon magabiztos gyártási ajánlást.
- [TERVEZETT] G-code vagy más gépfájl exportja előtt ellenőrizze a munkaterületen kívüli koordinátákat, a nem támogatott parancsokat, a hiányzó gépprofilt és a szélsőséges paramétereket. A gép tényleges viselkedését csak megfelelő gépen, felügyelettel végzett próba igazolhatja.
- [TERVEZETT] Legyen tesztprojekt és szimulált kimenet, amellyel a geometria, az útvonalak, a sorrend és a határérték-ellenőrzés gép nélkül is tesztelhető. A valós géppróba külön elfogadási szint maradjon.


### 8.7. Gyors képelőkészítés – önálló, vezetett felhasználói munkafolyamat

**Állapot:** [ELFOGADOTT TERMÉKIRÁNY] A Lézer kategóriában a teljes értékű vektoros szerkesztő mellett külön, egyszerű képelőkészítő belépési pont is legyen. A célcsoport az a felhasználó, aki nem akar rajzolni, csomópontokat szerkeszteni vagy útvonalakat építeni: csak képet importál, a saját gépéhez és anyagához igazítja, ellenőrzi az előnézetet, majd a megfelelő gépkimenetet készíti elő.

- [ELFOGADOTT] A gyors képelőkészítő önálló eszközként jelenjen meg a Lézer kategóriában, a Vektoros rajzoló és szerkesztő mellett. Nem új fő kategória, és nem a vektorszerkesztő leegyszerűsített módja.
- [ELFOGADOTT] Varázsló jellegű, lépésenkénti folyamat: (1) kép importálása, (2) felhasználási mód – fénykép vagy logó/grafika, (3) gép- és anyagprofil, automatikus javaslatok és kézi finomhangolás, (4) eredmény ellenőrzése és kimenet.
- [ELFOGADOTT] A felhasználó minden lényeges automatikus módosítás után azonnal lássa az előnézetet, és legyen lehetősége az eredeti/feldolgozott kép összehasonlítására. Az automatikus beállítások javaslatok, nem megváltoztathatatlan döntések.
- [ELFOGADOTT] A gyakori paraméterek – szürkeárnyalat, dithering, küszöbérték, fényerő, kontraszt, gamma, felbontás és képméret – egyszerű, kontextusfüggő kezelőfelületet kapjanak. A haladó értékek szükség esetén kézzel módosíthatók.
- [ELFOGADOTT ARCHITEKTÚRA] A varázsló és a vektoros szerkesztő ugyanazt a közös js/image/imagePipeline.js feldolgozómotort használja. A varázsló nem hozhat létre párhuzamos raszterfeldolgozási algoritmusokat. A későbbi M06 Image Analysis és az anyag-/gépprofil-rendszer strukturált ajánlásokat adhat a varázslónak.
- [ELFOGADOTT ARCHITEKTÚRA] A varázslóban létrehozott előkészítési eredmény később átadható legyen a teljes vektoros szerkesztőnek, a forráskép és a feldolgozási beállítások megőrzésével.
- [BIZTONSÁGI HATÁR] A képelőkészítés, a géphez tartozó javaslatok és a gépvezérlés külön felelősségi kör. A sebesség/teljesítmény értékek csak megfelelően azonosított és ellenőrzött gép-/anyagprofilból ajánlhatók; általános preset nem állítható be univerzális, biztonságos lézerreceptként. A közvetlen gépindítás, USB/Wi-Fi vezérlés és felügyelet nélküli égetés külön biztonsági és architekturális jóváhagyást igényel.
- [ELSŐ IMPLEMENTÁCIÓ] A gyors felület első verziója előkészített raszterfájlt exportál. Ez nem G-code és nem közvetlen gépvezérlő kimenet; a gépspecifikus exportot a későbbi gépprofil- és kimeneti modulokhoz kell kötni.

**Elfogadási kritériumok:** képfeltöltési hiba és fájlméretkorlát látható; az előnézet minden módosítás után frissül; a felhasználó vissza tud lépni; az eredeti kép összehasonlítható a feldolgozottal; az exportált raszter a megjelenített feldolgozási állapotot tartalmazza; a felület mobilon is használható; gépvezérlés nem indul el véletlenül.
### 8.6. Javasolt fejlesztési sorrend

1. A 8. kategória és a lézeres célcsoport felvétele a termék- és menütervbe; kategóriák, jogosultságok, keresés és HU/EN fordítás előkészítése.
2. Közös 2D vektoros adatmodell és SVG import/export, alap munkatér, alakzatok, szöveg és rétegek.
3. Raszterkép-előkészítés, dithering, kontúrkövetés és vektorizálás.
4. Lézeres művelettípusok, sebesség-/teljesítményparaméterek, anyagprofilok és tesztmátrix-generátor.
5. DXF és további grafikai formátumok import/export, kerf-kompenzáció, fülek és parametrikus generátorok.
6. Gépágy-profilok, útvonal-előnézet, szimuláció és első, dokumentált vezérlőprofilhoz tartozó fájlexport.
7. Automatizált geometriai és kimeneti tesztek, majd felügyelt valós géppróbák több géptípussal.
8. Később nesting, kameraillesztés, forgótengelyes munkadarabok, további vezérlők és – külön biztonsági döntés után – közvetlen gépkapcsolat.

**Elfogadási elv:** egy lézeres funkció csak akkor jelölhető megvalósítottnak vagy ellenőrzöttnek, ha a bemeneti grafika, a belső útvonalmodell, az előnézet és az exportált kimenet egymással összevethető teszteken megfelel. A géptípusonként eltérő viselkedést nem szabad általános kompatibilitásként feltüntetni.

---

## 9. Saját G-code generátorok és 3D nyomtatási szeletelő

**Állapot:** [ELFOGADOTT HOSSZÚ TÁVÚ FEJLESZTÉSI IRÁNY / TERVEZETT FEJLESZTÉS] A platform célja, hogy a lézeres munkafolyamatokhoz saját, ellenőrizhető G-code generátort, hosszabb távon pedig a 3D nyomtatáshoz is saját, precíz szeletelőmotort készítsen. A cél nem egy meglévő szeletelő vagy lézerprogram felületének lemásolása, hanem a platform saját belső adatmodelljére, diagnosztikájára és gépprofiljaira épülő, moduláris gyártás-előkészítő rendszer.

### 9.1. Közös architekturális alapelvek

- [TERVEZETT] A lézeres G-code generátor és a 3D nyomtatási szeletelő külön feldolgozómotor legyen. A két gyártási technológia eltérő geometriát, mozgásokat, paramétereket és biztonsági szabályokat használ; ezeket nem szabad egyetlen összemosott algoritmusba kényszeríteni.
- [TERVEZETT] Készüljön közös, formátumfüggetlen gépútvonal- és G-code köztes reprezentáció (IR), amely képes a mozgásokat, koordinátákat, sebességeket, művelettípusokat, eszközállapotokat és géphez kötött metaadatokat egyértelműen leírni.
- [TERVEZETT] A technológiaspecifikus motorok ezt a köztes modellt állítsák elő; a gép-/firmware-specifikus postprocesszorok alakítsák át a kiválasztott vezérlő által támogatott G-code-változatra.
- [TERVEZETT] A G-code ne közvetlenül a felhasználói felületből, elszórt string-összefűzésekkel készüljön. A generálás determinisztikus, verziózott és tesztelhető feldolgozási lépésekből álljon.
- [TERVEZETT] Minden generált kimenethez tartozzon gépprofil, technológiai profil, beállítás-pillanatkép, motorverzió és diagnosztikai jelentés, hogy a későbbi reprodukálhatóság biztosítható legyen.
- [TERVEZETT] Legyen közös G-code parser, statikus validátor, útvonal-vizualizáló, becsült idő- és anyag-/energiafelhasználás-számító, valamint gépágy- és határérték-ellenőrző infrastruktúra. A becslések mindig becslésként jelenjenek meg.
- [TERVEZETT] A generálás és az ellenőrzés váljon szét: a generátor állítsa elő a kimenetet, a tőle független validátor olvassa vissza és ellenőrizze a parancsokat, koordinátákat, mozgási határértékeket és a technológiai szabályokat.
- [TERVEZETT] A G-code modalitását és állapotát (például abszolút/relatív pozicionálás, mértékegység, sík, koordinátarendszer, előtolás, orsó/lézer állapot, extruder mód) a parser és a szimulátor explicit állapotgéppel kezelje; ismeretlen vagy nem támogatott parancsot ne értelmezzen csendben félre.
- [TERVEZETT] A gépvezérlői eltérések adapterekben és postprocesszorokban legyenek kezelve. A támogatott vezérlők listája és a kompatibilitás határai legyenek dokumentáltak; általános G-code kompatibilitást nem szabad automatikusan állítani.

### 9.2. Lézeres G-code generátor

- [TERVEZETT] A Lézer Studio 2D belső geometriai modelljéből közvetlenül generáljon gépútvonalat és vezérlőprofil szerinti G-code-ot.
- [TERVEZETT] Kezelje külön a rasztergravírozási sorokat, vektoros gravírozást, vonaljelölést és kontúrvágást; minden művelettípushoz saját útvonal-stratégia és paraméterkészlet tartozzon.
- [TERVEZETT] A vektoros útvonalak feldolgozásánál legyen kontúrzárás-ellenőrzés, duplikált vagy önmetsző szakaszok diagnosztikája, belső/külső kontúrok felismerése, útvonal-összefűzés, belépési/kilépési pont és sorrendoptimalizálás.
- [TERVEZETT] A rasztergenerátor kezelje a sorirányt, ditheringet, vonalintervallumot/DPI-t, szürkeárnyalatból teljesítményérték képzését és a lézer kikapcsolt állapotában végzett átállásokat.
- [TERVEZETT] A lézer teljesítményét és engedélyezését a kiválasztott vezérlő dokumentált parancsai szerint állítsa; a gyorsjárat, munkasebesség, lézerbe-/kikapcsolás és irányváltás során ne keletkezhessen nem kívánt sugárzás.
- [TERVEZETT] A generátor kezelje a gép origóját, munkaterületét, koordináta-irányait, eltolásait, keretezési útvonalát és – támogatott gépeknél – a forgótengelyt.
- [TERVEZETT] A kimenet előtt ellenőrizze a gépágyon kívülre eső pontokat, a nulla vagy negatív sebességet, a szélsőséges teljesítményt, a hiányzó lézer-off állapotot, a nem támogatott parancsokat és a veszélyes mozgási átmeneteket.
- [TERVEZETT] Készüljön szimulátor, amely színekkel vagy más jól megkülönböztethető jelöléssel mutatja a gyorsjáratot, gravírozást, vágást, lézerállapotot, sorrendet és a gép munkaterületét.
- [TERVEZETT] Elsőként egy dokumentált, jól tesztelhető vezérlőprofil-család támogatása készüljön el; további vezérlők csak külön postprocesszorral és kompatibilitási tesztekkel kerüljenek be.
- [TERVEZETT] A lézeres G-code export kezdetben letölthető fájl legyen. Közvetlen gépkapcsolat és lézerindítás csak külön biztonsági és architekturális döntés után vizsgálható.

### 9.3. Saját 3D nyomtatási szeletelő

- [TERVEZETT] Készüljön saját 3D szeletelőmotor, amely STL/3MF és később további támogatott 3D formátumok belső hálómodelljéből rétegeket, kontúrokat, kitöltéseket és nyomtatási útvonalakat állít elő.
- [TERVEZETT] A szeletelő a platform közös hálódiagnosztikájára épüljön, de a hibás háló automatikus javítása ne történjen észrevétlenül. A javítás legyen külön, naplózott és visszaellenőrzött lépés.
- [TERVEZETT] Alap geometriai funkciók: síkkal történő rétegmetszés, kontúrok összerendezése, lyukak és belső szigetek felismerése, nyitott/önmetsző kontúrok kezelése, vékony falak és kis részletek diagnosztikája.
- [TERVEZETT] Alap útvonalstratégiák: külső és belső falak, felső/alsó rétegek, kitöltés, perem (brim), szoknya (skirt), támaszok és utazó mozgások. Minden stratégia legyen külön tesztelhető és kapcsolható.
- [TERVEZETT] Legyen változó rétegmagasság és adaptív rétegezés, ha a geometria és a nyomtatóprofil ezt indokolja; a rétegváltás, első réteg és felső/alsó zárás külön ellenőrzést kapjon.
- [TERVEZETT] A falak és kitöltések találkozásánál a szeletelő kezelje a vonalszélességet, átfedést, hézagokat, vékony falakat, apró szigeteket és az útvonalak folytonosságát.
- [TERVEZETT] A támaszgenerálás külön modul legyen: túlnyúlásvizsgálat, támasz-elhelyezés, érintkezési hézag, interfészrétegek, fa-/tree support későbbi lehetőségként. A támasz ne fedjen el szükségtelenül fontos felületeket vagy üregeket.
- [TERVEZETT] A nyomtatási útvonalakhoz tartozzon sebesség, gyorsulás, jerk vagy firmware-specifikus mozgásparaméter, hűtés, hőmérséklet, visszahúzás, wipe/coast és egyéb extruderbeállítás; csak a kiválasztott gépprofil által támogatott parancs készüljön.
- [TERVEZETT] A motor kezelje az egy- és többextruderes, valamint a későbbi többanyag-/többszínű munkafolyamatokat. A szín-/anyagváltás, purge tower, purge line és filamentcsere gépfüggő művelet legyen.
- [TERVEZETT] A 3MF anyag- és színcsoportokat a szeletelési folyamat lehetőség szerint őrizze meg, és az anyag-hozzárendeléseket ellenőrizhető módon alakítsa nyomtatási extruder-/eszköz-hozzárendeléssé.
- [TERVEZETT] Legyen nyomtató- és firmware-profil: gépkinematika, tengelyhatárok, munkatér, origó, extruderek, fúvóka, filament, hőmérsékleti és mozgási korlátok, start/end G-code és támogatott funkciók.
- [TERVEZETT] A szeletelés után legyen rétegenkénti vizualizáló, amely megmutatja a falakat, kitöltést, támaszokat, utazó mozgásokat, extruder-/színváltásokat, rétegidőt és becsült anyagfelhasználást.
- [TERVEZETT] A kimenet előtt ellenőrizze a munkatér-határokat, a réteg- és útvonalgeometriát, a nem támogatott parancsokat, az extruderállapotot, a filamentmennyiséget és a gépprofil-korlátokat.
- [TERVEZETT] A saját szeletelő fokozatosan készüljön: először egyszerű, egyfúvókás FDM és alap geometriák, utána összetettebb támaszok, többanyagú/többszínű nyomtatás és speciális firmware-funkciók.

### 9.4. Közös G-code ellenőrzés és vizualizáció

- [TERVEZETT] A G-code parser soronként és parancsonként értelmezze a modalitásokat, a koordinátákat, az előtolást, a lézer-/extruderállapotot és a gépállapotot; a parser ne hajtson végre gépmozgást.
- [TERVEZETT] A validátor külön ellenőrizze a szintaktikai helyességet, a gép-/firmware-kompatibilitást, a koordináta-határokat, a sebesség- és teljesítménykorlátokat, a technológiai állapotátmeneteket és a veszélyes vagy ismeretlen parancsokat.
- [TERVEZETT] A G-code visszaolvasása és vizualizálása független legyen a generátortól, hogy a generátor hibái ne maradjanak rejtve a saját előnézetben.
- [TERVEZETT] A felhasználó tételes jelentést kapjon: melyik parancs vagy útvonalszakasz hibás, miért, milyen következménnyel járhat, és milyen javítási lehetőség van.
- [TERVEZETT] Legyen összehasonlítás a tervezett útvonalmodell és a visszaolvasott G-code útvonal között; a geometriai eltérés, kihagyott művelet vagy nem támogatott utasítás exportblokkoló hiba lehessen.
- [TERVEZETT] A G-code megtekintő ugyanazt a közös parser/állapotgépet használja mindkét technológiához, de a lézeres és 3D nyomtatási mozgások eltérő vizuális rétegeket és magyarázatokat kapjanak.

### 9.5. Tesztelési és elfogadási szintek

- [TERVEZETT] Minden geometriai algoritmushoz kis, kézzel ellenőrizhető referenciaeset, regressziós teszt és határesetkészlet tartozzon.
- [TERVEZETT] A generált G-code-ot független parserrel is vissza kell olvasni; a generátor saját belső adatai önmagukban nem igazolják a kimenet helyességét.
- [TERVEZETT] Készüljön determinisztikus tesztkészlet: azonos bemenet és beállítás azonos útvonalat és G-code-ot eredményezzen, kivéve a dokumentált, szándékos változó adatokat.
- [TERVEZETT] A referenciafájlokat ismert szeletelőkkel, G-code elemzőkkel vagy szimulátorokkal is össze kell vetni, ahol ez jogilag és technikailag megengedett; az eltéréseket dokumentálni kell.
- [TERVEZETT] A gép nélküli szimuláció és statikus ellenőrzés nem helyettesíti a valós géppróbát. A hardveres elfogadási teszt csak felügyelt, biztonságos körülmények között történhet.
- [TERVEZETT] Egy gép-/firmware-profil csak a saját tesztmátrixán sikeresen ellenőrzött funkciókra kaphat támogatott státuszt.

### 9.6. Javasolt fejlesztési sorrend

1. Közös G-code parser, modalitás-állapotgép, útvonal-köztes modell és független validátor megtervezése.
2. G-code vizualizáló és visszaellenőrző eszköz elkészítése tesztfájlokkal.
3. Lézeres 2D útvonal-generátor első vezérlőprofilhoz, előnézettel, statikus validálással és letölthető G-code-dal.
4. Lézeres rasztergravírozási útvonalak, műveleti sorrend és további vezérlőprofilok.
5. Egyszerű, egyfúvókás 3D FDM szeletelő alap külső/belső falakkal, kitöltéssel és utazó mozgásokkal.
6. Nyomtatóprofilok, hőmérséklet- és extruderkezelés, start/end G-code, rétegenkénti vizualizáció.
7. Támaszok, adaptív rétegek, vékony falak és összetettebb geometriai esetek.
8. Többanyagú/többszínű nyomtatás, 3MF anyag-hozzárendelés és speciális firmware-funkciók.
9. Kiterjedt regressziós, független parseres és szimulátoros tesztelés, majd felügyelt valós géppróbák.

**Elfogadási elv:** saját szeletelő vagy G-code generátor csak akkor tekinthető használhatónak, ha az előállított útvonalat egy tőle független visszaolvasó is helyesen értelmezi, a gépprofil korlátait betartja, és a referencia- illetve hardveres teszteken igazoltan megfelel. A „G-code elkészült” önmagában nem jelent gépkompatibilitást vagy biztonságos végrehajthatóságot.



## 4. Lézeres fejlesztési szakasz – M07 Vector Engine

Az M07 bevezető auditja elkészült a `M07 Vector Engine.md` dokumentumban. A cél a meglévő `js/vector/` és `js/interaction/` modulok egységes, DOM-független, újrafelhasználható motorba szervezése; nem új vektorszerkesztő és nem LightBurn-másolat.

Első munkacsomag: M07.1 nyilvános dokumentumszerződés és M07.2 vékony Engine façade. A meglévő algoritmusokat első körben nem írjuk újra; a lézeres editor fokozatosan a közös API-t fogja használni. A DOM-alapú szöveg/raster feldolgozás és a renderelés adapterrétegbe kerül.


## Közös Studio UI – elfogadott irány és megvalósítási feladat
- [ELFOGADOTT IRÁNY] A Parametrikus Studio és a Kulcstartó készítő navy–narancs felületi vonala legyen a teljes platform vizuális alapja.
- [ELFOGADOTT IRÁNY] Minden aloldal egységes fejlécet használjon: márka, eszközmód-címke, releváns visszalépés és csak az adott oldalon ténylegesen működő műveletek.
- [ELFOGADOTT IRÁNY] A Viewer/rács kapja a legnagyobb helyet; a beállítások kompakt, csoportosított és szükség esetén összecsukható panelekben jelenjenek meg.
- [MEGVALÓSÍTÁS ELINDÍTVA] Közös témafájl, fejlécstílus és az aktív eszközoldalakra való bekötés.
- [MEGVALÓSÍTÁS ELINDÍTVA] Lézer mobil nézetben külön Eszköztár és Beállítások kapcsoló; a fejlécben undo/redo.
- [MEGVALÓSÍTÁS ELINDÍTVA] Lézer rácsnál a vászon saját kétujjas nagyítása/pásztázása nem zárhatja el az oldal görgetését és a felső kezelősávokat.
- [KÖVETKEZŐ] Mobil és asztali böngészős vizuális teszt minden aktív oldalon; különösen a böngészőoldal-zoom és a vászonzoom együttes használatakor.
- Részletes szabályok: docs/studio-ui-design-system.md.


---

## 10. Felhasználói fiók, projektkezelés és felhőszinkron – új fejlesztési munkacsomag

**Állapot:** [ELFOGADOTT FEJLESZTÉSI IRÁNY] A projektmentési és projekt-életciklus alapot a generátorok teljes Studio Core-integrációja előtt kell elkészíteni. Az új univerzális Studio és a későbbi generátorok ugyanazt a közös szolgáltatást használják.

### 10.1. Jóváhagyott sorrend

1. Felhasználói fiók és adatmodell.
2. Közös, verziózott `.stlproj` projektformátum.
3. Helyi automatikus mentési motor.
4. Projektkezelő felület.
5. Felhasználói profil és beállítások.
6. Felhőszinkron és tárhelykezelés.

Az előfizetés és fizetési rendszer külön, későbbi 7. szakasz; ebben a munkacsomagban nem kezdjük el.

### 10.2. Meglévő alap, amelyet tovább kell használni

- A `js/projectRepository.js` IndexedDB-alapú helyi repository már szerepel a fejlesztési ágban.
- A projektkezelő első UI-integrációs részei is megjelentek a kódbázisban.
- A következő fejlesztés előtt a meglévő adattár, projektműveletek és UI-kapcsolatok auditja szükséges; működő részeket nem duplikálunk és nem írunk újra indokolatlanul.
- A generált STL/3MF kimenetek helyett a szerkeszthető projektforrást, paramétereket és szükséges asseteket kell megőrizni; az újraépíthető exportok nem kerülnek automatikusan a felhőtárba.

### 10.3. Elfogadott reszponzív Projektkezelő

- Desktop: többpaneles nézet, bal oldali projekt-navigáció, középső kártyarács és jobb oldali projekt-részletező.
- Tablet: összevonható navigáció és adaptív kártyarács.
- Mobil: külön mobilra tervezett felület, állandó alsó navigációval és hamburgerfiókkal.
- Mobilon a projektlista teljes szélességű, függőlegesen egymás alá rendezett vízszintes kártyákból álljon. A bal oldali, kellő méretű előnézeti kép mellett jobb oldalon jelenjen meg a projekt neve, típusa/formátuma és módosítási ideje.
- A kedvenc és mentési/szinkronállapot legyen könnyen felismerhető. A kártyák mérete és olvashatósága fontosabb, mint a képernyőn egyszerre látható projektek száma.
- A desktop jobb oldali részletező paneljét mobilon külön részletező oldal váltsa fel, visszalépési lehetőséggel.
- A jelenlegi sötét navy/kék, lila, türkiz/kék és zöld színpaletta változatlanul megőrzendő.

### 10.4. Részletes specifikációk

- Fiók, adatmodell, mentés, szinkron és tárhely: `docs/user-account-project-storage-plan.md`.
- Desktop/tablet/mobil elrendezés, kártyák és állapotjelzések: `docs/project-manager-responsive-design.md`.


## Platformszintű Design System és kategóriadizájn – elfogadott irány

**Állapot: ELFOGADOTT ALAPELV; implementációs és vizuális auditfeladatként ütemezendő.**

A platform nyolc fő kategóriája nem nyolc külön dizájnt kap. Egyetlen, minden oldalon felismerhető márka és közös Design System kötelező. A kategóriák a közös rendszer szabályozott hangsúlyszíneit használhatják, miközben a fejléc, logó, navigáció, tipográfia, ikonok, komponensek, felületi rétegek és reszponzív alapelvek állandók.

A munkafolyamatok eltérő képernyőelrendezést kaphatnak anélkül, hogy eltérő arculatot kapnának. Tervezendő sablonok: Studio, AI-asszisztált létrehozás, feldolgozó/diagnosztikai felület, kötegelt konverter, elemző/Viewer, gyártás-előkészítő és 2D szerkesztő.

Következő feladatok:
1. A `docs/platform-design-system.md` közös szabályainak alkalmazása a meglévő oldalakra.
2. A jelenlegi aktív oldalak vizuális auditja: eltérő fejlécek, logók, menük, betűk, gombok, panelek és színkódok felderítése.
3. Közös design tokenek és komponensek használatának ellenőrzése; párhuzamos, kategóriaspecifikus UI-stílusok megszüntetése.
4. A kategóriák hangsúlyszíneinek meghatározása és kontrasztellenőrzése úgy, hogy a globális márkaarculat ne változzon.
5. Minden munkafolyamat saját elrendezésének megtervezése a közös fejléc és komponenskészlet megtartásával.
6. Desktop-, tablet- és mobil-ellenőrzés; megosztható képernyőképeken is legyen azonnal felismerhető a platform.

A kategóriaszínek és munkafolyamatok csak a közös Design Systemen keresztül vezethetők be; önálló, a platform arculatától eltérő dizájn nem fogadható el.


## Platform Design System – első négy szakasz állapota (2026-12-11)

- [ELKÉSZÜLT] 1. szakasz – a meglévő közös UI, téma, navigáció és shell forráskód-auditja; részletek: `docs/design-system-audit.md`.
- [ELKÉSZÜLT] 2. szakasz – közös Design Token alap: `css/design-tokens.css`.
- [ELKÉSZÜLT] 3. szakasz – opt-in közös UI-komponensek: `css/ui-components.css`.
- [ELKÉSZÜLT, BÖNGÉSZŐBEN ELLENŐRIZENDŐ] 4. szakasz – Platform Shell és főoldali navigáció: `css/platform-shell.css`, `js/platformShell.js`, bekötve az `index.html` és `appShell.js` fájlokba.
- [KÖVETKEZŐ] 5. szakasz – kategóriaszínek és témakezelés teljes összehangolása.
- [KÉSŐBB] A Generátorok kategória külön auditja és átvezetése, kizárólag a párhuzamos generátorátalakítás lezárulta után.

A mostani munkacsomag nem módosította a Generátorok kategória oldalait, generátorlogikáját vagy Studio munkafelületét. A főoldali kategóriacsempék csak a Platform Shell részeként maradtak érintetlenül.


## Platform Design System – lezárási jegyzet (2026-12-12)

Az 5–10. szakasz közös UI- és navigációs alapmunkája megvalósítva a `feature/multicolor-3mf` ágon. A főoldali dashboard és a kategóriaoldalak a közös tokenrendszert használják; a kategóriatémák csak hangsúlyszíneket módosítanak; a mobil kategórianavigáció és a közös workflow-layout alapok elkészültek. A Háló és Lézer aktív oldalak, valamint az általános eszköz-előnézeti oldal betöltik a közös tokeneket.

**Kötelezően megőrzött határ:** a Generátorok belső Studio-felületei és generátorlogikája nem része ennek a munkának. Ezeket külön későbbi munkacsomagban vizsgáljuk át.

**Nyitott ellenőrzés:** a Node/npm tesztek tényleges futtatása, böngészős desktop/mobil screenshot-ellenőrzés, Android érintéses teszt, valamint a billentyűzetes navigáció gyakorlati ellenőrzése. A kategóriajegyzékben `planned` állapotú funkciókat nem tekintjük elkészült eszköznek.

## Tesztközpont – következő bővítési lépések
- [ELKÉSZÜLT] Meglévő böngészős tesztek csoportosítása, tesztenkénti cél- és modulmegjelölés, részletes hibakiírás, JSON-jelentés export.
- [KÖVETKEZŐ] Új tesztcsomagok hozzáadása a Kulcstartóhoz, projektmentéshez, 3MF validátorhoz, exportálókhoz és a többi aktív modulhoz.
- [KÉSŐBB] Playwright alapú desktop/mobil böngészős E2E tesztek, képernyőkép-összehasonlítás, valós slicer-validációs ellenőrzőlista.


## Átmeneti Studio-belépés – 2026-12-12

- [ELFOGADOTT] Amíg a teljes felhasználói fiókrendszer és adatbázis nincs napirenden, a nyilvános oldalról csak egyetlen, előre engedélyezett felhasználó léphessen be a Studio-ba, felhasználónév és jelszó megadásával.
- [ELFOGADOTT] A megadott hitelesítő adatok pontos értékei nem kerülhetnek a repóba vagy a kliensoldali kódba; biztonságos, szerveroldali konfigurációban kell majd megadni őket.
- [ELFOGADOTT] A böngésző/jelszókezelő szabványos mentési ajánlata legyen támogatott; az alkalmazás ne tárolja a jelszót localStorage-ban.
- [ELFOGADOTT] A regisztráció maradjon kikapcsolva. Később kötelező lesz a jelszóerősség ellenőrzése, az e-mail-cím formátumának ellenőrzése és a visszaigazoló e-mailes címhitelesítés.
- [HALASZTVA] Új hitelesítési háttérszolgáltatás (például Cloudflare Worker) és adatbázis bevezetése. Ezt most nem kezdjük el; a felhasználó később ismerteti a további szempontokat.
- [FONTOS] Ez jelenleg követelmény és terv, nem működő beléptetés. A statikus GitHub Pages klienskódban tárolt jelszó nem elfogadható biztonsági megoldás.


## Átmeneti fejlesztői belépés – megvalósítva

- A nyilvános kezdőlap bejelentkezési útvonala az átmeneti, egyszemélyes fejlesztői belépőre vezet.
- Az azonosító mező kizárólag a korábban megadott pontos azonosítót fogadja el; a jelszó is pontos egyezést követel.
- A regisztrációs mód jelenleg nem használható.
- Sikeres belépés után a böngészőlap `sessionStorage` munkamenet-jelölést kap; a Studio, kategóriaoldalak és projektkezelő ezt ellenőrzi, és jelölés nélkül a belépőoldalra irányít.
- A jelszó és az azonosító SHA-256 lenyomata szerepel a kliensoldali kódban, a nyers értékek nem kerültek a repóba. Ez csak a véletlen közvetlen belépést akadályozó fejlesztői kényelmi kapu: a hash, a vezérlés és a munkamenet-jelölés a böngészőből megvizsgálható és megkerülhető.
- Ez nem hitelesítés, nem hozzáférés-védelem, és nem alkalmas bizalmas adatok védelmére. Később valódi szerveroldali hitelesítésre kell cserélni.
- A jelszómező `autocomplete="current-password"`, az azonosítómező `autocomplete="username"` értéket használ, hogy a böngésző jelszókezelője felajánlhassa a mentést.


## Műhely – egységes eszköz-navigáció
- [TERV RÖGZÍTVE] A külön Generátorok főmenüpont megszűnik; a Studio fő navigációs neve Műhely lesz. A Műhely közös, kétlépcsős eszközválasztóként tartalmazza az AI, Generátorok, Textúrák, Háló és modellek, 3D nyomtatás, Konvertálás, Nézegetők és Lézer kategóriákat.
- [TERV RÖGZÍTVE] A kategóriaválasztás ugyanazon, a Műhely gombhoz igazított panelen nyitja meg az adott kategória eszközlistáját. A menü tartalma a data/toolDirectory.json központi katalógusból származik; az elérhető és tervezett eszközök státusza megmarad.
- [TERV RÖGZÍTVE] Közös navigációs komponens készül, amelyet a Projektkezelő, Studio belépő, kategóriaoldalak és lézeres felületek használnak. A generátorok belső működése, a lézeres munkatér és a helyi projektmentés nem része a navigációs refaktornak.
- [TERV RÖGZÍTVE] A magyar/angol szöveghossz, mobil/tablet/desktop tördelés, billentyűzetes és érintéses használat külön elfogadási kritérium.
- Részletes terv: docs/muhely-navigation-terv.md (W01–W06 megvalósítási szakaszok és elfogadási feltételek).


## Műhely navigáció – W01–W06 forráskódos megvalósítása
- [MEGVALÓSÍTOTT] Elkészült a közös `js/workshopNavigation.js` és `css/workshop-navigation.css`; a kategóriák és eszközök a `data/toolDirectory.json` katalógusból származnak.
- [MEGVALÓSÍTOTT] A Projektkezelő, Studio, kategóriaoldal, Lézer vektoros szerkesztő és gyors képelőkészítő oldal a közös Műhely komponenst használja.
- [MEGVALÓSÍTOTT] A fő navigációban a Generátorok külön pontja megszűnt; a Studio fő navigációs bejárata Műhely lett. A mobil Projektkezelő navigáció négy elemes.
- [MEGVALÓSÍTOTT] A kategória → almenü → eszköz folyamat, visszalépés, Escape és panelen kívüli bezárás elkészült.
- [AUTOMATIZÁLT CI SIKERES] A Platform UI regression, 3D generator regression tests, Laser vector editor checks és M06 image analysis regression futások sikeresen lefutottak.\n- [FELHASZNÁLÓI TESZT MÉG SZÜKSÉGES] A magyar/angol, kis képernyős, tablet és desktop vizuális teszt, valamint az összes élő eszközútvonal felhasználói ellenőrzése. A forráskódos megvalósítás és az automatizált teszt nem helyettesíti a valós böngészős ellenőrzést.
- Részletes megvalósítási napló: `docs/muhely-navigation-terv.md`.


## 2026-12-13 – Műhely navigáció és diagnosztikai napló stabilizálása
- A Műhely modulban a DOM-kereső helper két fordított argumentumsorrendű hívása javítva; ezek okozták a `root.querySelector is not a function` inicializálási hibát.
- A diagnosztikai napló törlőfelülete egyértelmű siker- és hibaállapotot jelez. A napló törlése után az új események új munkamenetként gyűlnek.
- A kódmódosítások után kötelező a mobil/desktop böngészős ellenőrzés; az automatizált forrásellenőrzés önmagában nem igazolja a teljes menüinterakciót.


## 2026-12-13 – Műhely menü és Profil láthatóság
- A felhasználói teszt régi `workshop-14` JS-t töltött be; ezért a régi DOM-root hiba a logban ismét megjelent. A legújabb kód cache-verziója `workshop-16`.
- A desktop és mobil Műhely hostok egymástól függetlenül inicializálódnak, így egyik hibája nem rejtheti el a másikat.
- A desktop fejléc fiókmenüje látható „Profil” feliratot kapott, miközben mobilon megmarad a hárompontos alsó navigáció: Műhely – Projektek – Profil.


## 2026-12-13 – Kötelező moduláris architektúra és megjelenésmegőrző refaktor
- A következő fejlesztési szakasz elsődleges feladata a teljes repó moduláris auditja és a már meglévő közös képességek újrahasználatának kikényszerítése.
- Új program nem készíthet saját, párhuzamos fejlécet, projektmentést, fájlkezelést, képfeldolgozást, 3D viewportot, geometriai alapműveletet, hálóvalidátort vagy exportmotort, ha a repóban már létezik erre közös szolgáltatás.
- Minden közös modulnak dokumentált publikus API-val és regressziós teszttel kell rendelkeznie. A modulok egymás belső DOM-szerkezetét vagy privát állapotát nem használhatják.
- A refaktor kizárólag belső szerkezeti változtatás lehet: a meglévő kinézet, színek, méretek, térközök, elrendezések, feliratok és felhasználói munkafolyamatok változatlanok maradnak.
- A részletes szakaszokat a `docs/modular-architecture-audit.md` tartalmazza. A teljes audit és migráció még folyamatban van; a következő lépések eredményeit tesztekkel és friss fájltérképpel kell igazolni.


---

## M07 – Vector Engine: aktuális végrehajtási állapot és további szakaszok

### Elkészült alap
- **M07.1 – Nyilvános szerződés:** mm koordinátarendszer, Vector Document v9, stabil azonosítók, rétegkapcsolatok, véges koordináták, compoundPath-topológia és adapterhatárok rögzítve.
- **M07.2 – Vector Engine façade:** elkészült a `js/vector/engine.js`, a meglévő modulokra delegáló egységes API, a tranzakciós módosítás, Undo/Redo, rollback, dokumentumvalidálás és projekt round-trip.
- Az új API nem írja át a lézeres szerkesztő teljes belső működését. Az editor átállítása külön, tesztelt integrációs lépés lesz.
- A jelenlegi dokumentumséma v9 marad; M07.1/M07.2 nem indokol adatbázis- vagy projektmigrációt.

### Következő fejlesztési szakaszok – egyértelmű bontás

#### M07.3 – Geometry Core
1. Közös geometriai primitívek és numerikus toleranciák (pont, vektor, szakasz, bounds, metszés).
2. Bézier-görbék adaptív lapítása megadott mm-tűréssel.
3. CompoundPath- és lyuktopológia egységes, DOM-független geometriai API-n keresztül.
4. Boolean műveletek: union, subtract, intersect; előbb robusztus tesztfixture-ekkel.
5. Offset/inset, kontúrelőkészítés és minimális fal-/résellenőrzés.
6. Degenerált és nagy koordinátájú bemenetek, determinisztikus regresszió és teljesítményteszt.

#### M07.4 – Render adapterek
1. Renderer-szerződés (render, clear, hit-target mapping, viewport update).
2. A jelenlegi SVG renderer adapterként való bekötése, vizuális eltérés nélkül.
3. Egységes world/screen koordináta- és zoomtranszformáció.
4. Canvas adapter lehetőségének előkészítése.
5. Three.js/3D adapter a közös dokumentum megjelenítéséhez; csak a szükséges 3D nézet- és kijelölési műveletekkel.
6. DOM nélküli geometriai core tesztelhetőségének megőrzése.

#### M07.5 – Interaction és Command rendszer
1. Hit-test és kijelölés egységesítése.
2. Move/rotate/scale és node-edit parancsok.
3. Bézier fogantyúk, pont beszúrás/törlés, görbe zárás/nyitás.
4. Egér, touch és billentyűzet input adapterek.
5. Többujjas navigáció és egyujjas szerkesztés elkülönítése.
6. Egy felhasználói művelet = egy tranzakció = egy Undo/Redo lépés; megszakításkor rollback.
7. Lézeres editor fokozatos átállítása a façade és command API használatára, folyamatos regresszióval.

#### M07.6 – Manufacturing / Toolpath pipeline
1. Geometriai toolpath-generálás szétválasztása a megjelenítéstől.
2. Szöveg- és raster-raszterizáló adapter kivitele a Canvas-függő útvonalból.
3. Line/fill/cut útvonalak, compoundPath lyukak és műveleti paraméterek konzisztens kezelése.
4. Útvonal-sorrend, nesting, irányoptimalizálás, duplikációszűrés.
5. Munkaterület-, minimális távolság- és gépi korlátellenőrzés.
6. Idő- és anyagbecslés, majd később gépprofil-alapú postprocesszorok.

#### M07.7 – IO és alkalmazásintegráció
1. Natív Vector Document import/export és verziómigrációs tesztek.
2. SVG import/export kiterjesztése, stílus- és compoundPath-megőrzés.
3. M06 Image Analysis adapter stabil bekötése és provenance-megőrzése.
4. 3D litofán/dombor generátorok közös geometriai/vektoros adatátvételi szerződése.
5. Parametrikus Studio és lézeres munkaterület közös objektum-/geometria-alapja.
6. Hibás vagy részleges importok biztonságos diagnosztikája és helyreállítása.

#### M07.8 – Regresszió, teljesítmény és kiadásra kész állapot
1. Unit, contract, integration és end-to-end tesztmátrix.
2. Régi projektfájlok visszatöltése, Undo/Redo, import/export round-trip.
3. Nagy objektumszámú és sokpontos kontúrok teljesítménytesztje.
4. Memóriahasználat, megszakíthatóság és hosszú munkamenetek ellenőrzése.
5. Böngésző-, mobil- és desktop viewport tesztek.
6. Felhasználói elfogadási lista, valós lézeres és 3D nyomtatási próba.
7. Csak az összes elfogadási feltétel teljesülése után tekinthető M07 lezártnak.

### M07 elfogadási kapuk
- Nincs második, párhuzamos vektor-adatmodell vagy duplikált geometriai algoritmus.
- A lézeres szerkesztő és a későbbi 3D modulok ugyanazon dokumentum-/geometriai szerződésre épülnek.
- A Geometry Core DOM nélkül fut és tesztelhető.
- Az adapterek cserélhetők; a render/interakció/raszter/gépkommunikáció nem szivárog a core-ba.
- A compoundPath lyukai, M06 provenance és projektverziók round-trip során megmaradnak.
- Minden módosító felhasználói művelet determinisztikus Undo/Redo tranzakció.
- A teljes CI, böngészős ellenőrzés és valós felhasználói teszt sikeres.



### M07.2 ellenőrzés megjegyzés
A dedikált `.github/workflows/m07-vector-engine.yml` workflow elkészült, Node 22 alatt szintaxisellenőrzést és a `tests/vector-engine-facade.test.js` tesztcsomagot futtatja. A GitHub App által létrehozott dokumentációs/kód commitokhoz a futás nem jelent meg automatikusan; ezért az M07.2 CI kapu addig nyitott, amíg a workflow-t a GitHub Actions felületén ténylegesen nem futtattuk és zöld eredményt nem kaptunk.


**CI-megjegyzés (2026-12-13):** A `17e220cc` commiton a `npm test` eljutott az új Vector Engine tesztcsomagig; 10 tesztből 9 sikerült. Az egyetlen bukás a compoundPath teszt túl szűk hibaüzenet-elvárása volt, nem motorhiba. Az elvárást javítottuk (`fb10c377`), a javított commit utáni GitHub Actions-futás azonban nem jelent meg, ezért a zöld utóellenőrzés még nyitott. A 3D regression ugyanazon korábbi futása emiatt piros; a M06, Laser Vector Editor és Platform UI futások azon a commiton zöldek voltak. Ezt nem tekintjük végleges CI-elfogadásnak.

### M07.2 integrációs előrelépés
A lézeres `js/vector/editor.js` dokumentum-, objektum-, réteg-, kijelölés-, transzformáció-, history-, IO-, műveleti és compoundPath-validálási szolgáltatásainak importjai már a `js/vector/engine.js` belépési ponton keresztül érkeznek. Ez viselkedésmegőrző első integrációs lépés; a szerkesztő lokális dokumentum-életciklusának teljes átállítása a `VectorEngine` példányra külön, későbbi munkacsomag marad.


## M07 Vector Engine – 2026-12-14 fejlesztési állapot
Az M07.3–M07.6 első implementációs csomagjai megkezdődtek. A részletes, fájlszintű státusz és elfogadási feltételek az M07 Vector Engine.md dokumentumban találhatók.

- Geometry Core: pont/vektor, metszés, Bezier, nyílt/zárt útvonal-segédek, compoundPath adapter és közös tolerancia.
- Render alap: viewport koordináta-transzformációk és DOM-független SVG path szerializáló.
- Interaction alap: VectorEngine-hez kötött gesztus adapter, egyetlen Undo-lépéses commit és pontos cancel/restore.
- Manufacturing alap: a böngészős szövegraszterizálás adapterbe került; a toolpath core injektált rasterizerrel DOM nélkül tesztelhető.
- A Boolean/Offset algoritmusok, a teljes editor Engine-példányra migrálása, Canvas/Three.js render adapterek, a 3D generátorintegráció és a teljes M07.8 regresszió még hátravan.
- M08-ra jelenleg nincs korábbi, rögzített specifikáció a repository-ban. Javasolt belépési téma a közös geometriai motor integrációja a Parametric 3D Studio és a 3D generátorok felé; a scope az M07.8 lezárásakor véglegesítendő.


### M07.7 / M07.8 frissítés
- [MEGVALÓSÍTOTT] M06 képelemzésből közvetlen VectorEngine példány hozható létre a js/vector/adapters/m06Engine.js adapterrel; a v9 Vector Document, compoundPath lyukak és provenance megmaradnak.
- [MEGVALÓSÍTOTT, CI-BEN ZÖLD] A Geometry Core stressz/regressziós teszt 20 000 pontos nyílt útvonalat és 4096 pontos compound ringet vizsgál. A külön M07 workflow a 2026-12-14-i 634f0cdc commiton sikeres.
- [FOLYAMATBAN] A teljes M07.7 SVG/3D/Parametric integráció és M07.8 teljes platform-regresszió még hátravan; a M07 Vector Engine zöld workflow önmagában nem jelenti az M07 lezárását.


### M07.6 – Toolpath validáció és mérés
- [MEGVALÓSÍTOTT] A toolpath eredmények DOM-független validálása; objektumhivatkozások, műveleti módok, menetszámok, pontkoordináták és raszter-metaadatok ellenőrzése.
- [MEGVALÓSÍTOTT] Külön megmunkálási úthossz és gyorsjárati távolság, befoglalókeret, objektum- és műveleti bontás.
- [CI-BEN ZÖLD] A M07 Vector Engine regressziós workflow a 2026-12-14-i 05f10f7 commiton sikeres.


### M07.3.7 / M07.7 frissítés
- [MEGVALÓSÍTOTT, RÉSZLEGES] Egyszerű, önmetszésmentes gyűrűk kifelé/befelé miter és bevel offsetje, Boolean művelet előtti topológiai elővizsgálattal. Összeomlott inward offset eredmény nem jelölhető érvényesnek.
- [MEGVALÓSÍTOTT] Vector Document → SVG export DOM nélkül; a meglévő renderer exportSvg() hívása az új szerializálót használja.
- [CI-BEN ZÖLD] A M07 Vector Engine workflow az offset, toolpath, SVG, interakciós és geometriai regressziókat is futtatja; a legutóbbi 0d11fea commit futása sikeres tesztlépést jelzett.
- [HÁTRAVAN] 2D Boolean műveletek, SVG import, teljes 3D/Parametric integráció és M07.8 teljes lezárás.


### M07.5 – Command bus és billentyűparancsok
- [MEGVALÓSÍTOTT] Többobjektumos mozgatás, törlés, duplikálás és módosítás egyetlen VectorEngine tranzakcióként.
- [MEGVALÓSÍTOTT] Ctrl/Cmd Undo/Redo, Delete és nyílbillentyűs mozgatás 1 mm / Shift esetén 10 mm lépéssel.
- [FOLYAMATBAN] A parancsbusz lézeres editor UI-ba kötése, node-edit/Bezier handle és touch/pinch parancsok.


## M08 – 2D/3D Geometry Integration előkészítése
Létrejött az M08 Geometry Integration.md dokumentum. Ez nem korábban elfogadott specifikáció, hanem a jelenlegi Vector Engine, M06 és Parametric 3D Studio architektúrából levezetett javaslat. A cél a 2D compoundPath profilokból validált, lyukakat megőrző 3D testek előállítása, a meglévő Parametric Scene v1 és Manifold 3D kernel újrafelhasználásával. Az M08 implementáció csak az M07.8 lezárása és a pontos scope jóváhagyása után indulhat.


## 2026-12-15 – M07 → M08 → M09 végrehajtási sorrend

A fejlesztés célja az M09 stabil, ellenőrizhető lezárása. A sorrend kötelező, mert az M08 a Vector Engine-re, az M09 pedig a stabil 2D/3D geometriára épül.

1. **M07 teljes lezárása:** 2D Boolean/Offset megbízható megoldás; render adapter-kontraktus; teljes Engine/CommandBus editor-integráció; node/Bezier/touch műveletek; toolpath nesting, munkaterület és becslés; SVG import/export round-trip; 3D/Parametric adapter; teljes CI és dokumentált elfogadási tesztek.
2. **M08 teljes implementáció:** 2D profiladapter, lyukmegőrző extrudálás, Manifold Boolean integráció, Parametric Scene adapter, UI és export/regresszió.
3. **M09 teljes implementáció:** Manufacturing Job v1, gép-/anyagprofilok, közös validáció, becslések, adapteres export, munkafolyamat és kiadási kapu.
4. **Közös kiadás előtti kapu:** teljes workflow-mátrix, böngészős desktop/mobil ellenőrzés, régi projektek kompatibilitása, valós 3D nyomtatási és lézeres próbák.

A GitHub `main` ág érintetlen marad; minden munka a `feature/multicolor-3mf` branchen történik. Egyik szakasz sem jelölhető lezártnak pusztán dokumentáció vagy zöld unit teszt alapján.


### 2026-12-15 – M07.3.7 első Boolean adaptercsomag
- Elkészült a compoundPath ↔ GeoJSON MultiPolygon adapter Union/Subtract/Intersect műveletekkel, bemeneti és eredmény-topológiai validálással.
- A polygon-clipping 0.15.7 MIT licencű backend lazy CDN importtal kapcsolódik; az adapter backend-injektálható.
- Az új regressziós csomag bekerült a `test:vector-engine` scriptbe.
- A 079b0a1c commiton az M07, M06, 3D generator, Laser és Platform UI GitHub Actions workflow-k mind sikeresek.
- Következő: a valódi upstream algoritmust használó böngészős/fixture tesztek és a Boolean eredmények editor-integrációja; a 2D offset robusztus tisztítása továbbra is nyitott.


### 2026-12-19 – M07.3.7 valódi geometriai regressziók
- A `polygon-clipping@0.15.7` közvetlen, pontos verzióra rögzített függőség.
- A M07 Boolean tesztcsomag már az upstream könyvtár tényleges algoritmusát is ellenőrzi determinisztikus téglalap/lyuk fixture-ökkel és nettó területméréssel.
- Lefedett esetek: átfedő union/intersection, kivágott lyuk, diszjunkt multipolygon, élérintkezés, több kivágó, meglévő lyukas bemenet.
- Következő: a Boolean műveletek lézeres editor UI/CommandBus integrációjának ellenőrzése és az SVG import/export round-trip folytatása.


### 2026-12-19 – Boolean eredményazonosítók
- A külön Boolean műveletek eredményei most egyedi object/ring ID-ket kapnak, így több művelet eredménye ugyanabba a Vector Documentbe is biztonságosan beilleszthető.
- Explicit ID-előtag megadható a determinisztikus importhoz és teszteléshez.


### 2026-12-19 – M07.7 SVG path parser
- Megkezdődött a teljes SVG import/export round-trip: elkészült a DOM-független path parser a gyakori M/L/H/V/C/S/Q/T/Z parancsokra.
- A quadratic görbék cubic Bezier fogantyúkká alakulnak; a záró szakasz fogantyúit a parser megőrzi.
- Az A/a ívparancs még explicit módon nem támogatott.
- Következő: DOMParser-alapú allowlist adapter, shape/path objektum-konverzió, biztonságos stílus- és transzformációkezelés, editor integráció.


### 2026-12-19 – M07 Boolean és SVG path parser CI
- A Boolean műveletek tényleges upstream algoritmusra épülő tesztjei és az ütközésmentes eredményazonosítók elkészültek.
- A DOM-független SVG path parser M/L/H/V/C/S/Q/T/Z parancsokat dolgoz fel; quadratic → cubic konverzióval.
- A `deb9921` HEAD-en a M07, M06, M09, 3D generator, Laser, Platform UI és MAIS GitHub Actions workflow-k mind sikeresek.
- Következő: DOMParser-alapú SVG dokumentumimport és az import/export round-trip bekötése; ezután a CommandBus teljes editor-integrációja.

---


## 12. Modellbontó és összeállító stúdió – új termékmodul

A modellbontó önálló, moduláris eszköz a Háló és nyomtatás-előkészítés fő kategóriában. Nem új főmenü. Részletes specifikáció: `model-splitting-studio/README.md`; végrehajtási szakaszok: `model-splitting-studio/FEJLESZTESI_SZAKASZOK.md`; fájl- és kapcsolattérkép: `model-splitting-studio/FAJLMAP_ES_KAPCSOLATOK.md`.

A modul F0–F12 szakaszban készül: feltárás/szerződések; import és mesh-diagnosztika; geometriai elemzés; régiókijelölés/manuális eszközök; automatikus geometriai bontás; színalapú/kombinált bontás; illesztőmotor; anyag-/gép-/illesztéskalibráció; assembly/Exploded View; gyárthatósági optimalizálás; UI-integráció; export és külső gyártási elfogadás; stabilizálás.

A bontómotor több algoritmuscsaládot használ, AI nélkül is működő determinisztikus alapfolyamattal. Az illesztési hézagot nem univerzális konstansból számítja: külön csap-/furatkorrekciót, anyag- és gépprofilt, valamint valós próbatest-kalibrációt alkalmaz. A színalapú bontás elsődleges mód, nem csupán geometriai kiegészítés. A fejlesztés státusza egyelőre specifikáció.


### 2026-12-27 – M07 render adapterek és round offset
- Elkészült a Canvas 2D és Three.js render adapter közös szerződéssel; a compoundPath lyuktopológia megmarad.
- Az egyszerű zárt kontúrok offsetje miter/bevel/round illesztést támogat. Önmetsző inputot nem javít automatikusan, hanem invalidként visszaad.
- M07 automatizált kód- és böngészős tesztelése a CI workflow-kban történik; kézi user acceptance továbbra is külön kapu.


### 2026-12-27 – M09 tartós gyártási feladat-archívum és export readback
- A Manufacturing Job v1 feladatok verziózott localStorage archívumba kerülnek; az export artifact lista ugyanazon job ID alatt frissül.
- STL/3MF/SVG readback validáció került az export adapterbe; a 3MF és SVG DOM-alapú ellenőrzés a böngészőben fut.
- M14 E2E ellenőrzi a laser toolpath/SVG és a 3D STL/3MF többexportos előzményeit.


### 2026-12-27 – M09 slicer estimate adapter
- A 3D panel forrás-hashhez kötött slicer JSON importot kapott; a külső slicer tényleges ideje külön jelenik meg a geometriai alsókorláttól.
- Közvetlen vendor slicer API/szeletelés nincs, a forrás a felhasználó által importált slicer riport.


## 2026-12-28 – M07–M09 aktuális GitHub-audit és végrehajtási állapot

### Auditált kiindulópont
- Repository: `zsopro/stl_generators`; célbranch: `feature/multicolor-3mf`.
- Audit kezdeti HEAD: `fe18a18f1b10ada1a42bc7a907ec76aabe84e9d5`; a `main` branch nem módosítható.
- Auditált fájlfa: 844 bejegyzés, a GitHub tree válasza nem volt csonkolt.
- A meglévő Vector Engine, Manifold kernel, Parametric Scene és Manufacturing modulok az újrahasználandó kanonikus implementációk.

### HEAD CI bizonyíték
- M07 Vector Engine: sikeres – https://github.com/zsopro/stl_generators/actions/runs/52341681091
- M09 Manufacturing Pipeline: sikeres – https://github.com/zsopro/stl_generators/actions/runs/52341681151
- M06, 3D generator, QAE, Laser Vector Editor és Platform UI célzott workflow-k: sikeresek.
- M14 Chromium acceptance: az audit pillanatában még futott – https://github.com/zsopro/stl_generators/actions/runs/52341681157

### M08 CI-megerősítés
- Új `.github/workflows/m08-geometry-integration.yml` workflow készült; a `test:parametric` és a Vector/Manifold/Scene/Binding modulok szintaxisellenőrzését futtatja.
- A workflow eredményét csak a GitHub Actions futás lezárulta után szabad sikeresnek minősíteni.

### Valós lezárási szabályok
1. M07: célzott Node regresszió + M07 CI + M14 browser acceptance; a teljes SVG/CSS specifikáció nem állítható támogatottnak, ha a dokumentált korlátok megmaradnak.
2. M08: célzott parametrikus regresszió + valós Manifold WASM Chromium acceptance + kapcsolt profil/mesh regenerálás ellenőrzése.
3. M09: célzott manufacturing regresszió + export/readback + M14 panel E2E; valós slicer és fizikai gép külön felhasználói kapu.
4. A desktop/mobil kézi teszt és a valós gyártási próba nem számítható bele a GitHub CI sikerébe.
5. A régi, egymásnak ellentmondó státuszokat az aktuális kódhoz és tesztbizonyítékhoz kell igazítani; a zöld workflow önmagában nem bizonyít hardveres elfogadást.



## 2026-12-28 – M09 zárt toolpath gyorsjárati hiba javítása

- Kódszintű audit során talált hiba: a `measureToolpathResult()` zárt útvonal után tévesen az utolsó felsorolt csúcsból indította a következő gyorsjáratot.
- Javítás: zárt útvonalnál a fizikai végpont az első pont; nyitott útvonalnál az utolsó pont marad.
- Új regresszió: zárt 10×? tesztgeometria helyett 3×4 mm-es négyzet (14 mm kerület), majd 10 mm-re induló nyitott szakasz; elvárt gyorsjárat 10 mm.
- Érintett közös modul: `js/vector/toolpathMetrics.js`; célzott teszt: `tests/vector-toolpath-metrics.test.js`.
- A M07, M08, M09 és M14 workflow-k újraindultak a módosított branchen; a futásokat a végleges eredményig külön kell ellenőrizni.
- Kézi lézergép-próba és tényleges gépidő összevetése továbbra is felhasználói elfogadási feladat.
