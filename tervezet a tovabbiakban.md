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