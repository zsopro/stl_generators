# Moduláris architektúra audit és átállási terv

Állapot: folyamatban  
Aktív ág: `feature/multicolor-3mf`  
Alapelv: **csak belső szerkezeti/moduláris átalakítás; a jelenlegi UI kinézete, méretezése, színei, elrendezése, szövegezése és felhasználói munkafolyamata nem változhat.**

## 1. Auditált kiinduló állapot

A Git-fa rekurzív listázása 315 bejegyzést adott, a lista nem volt csonkolt. A repó már több jól elkülönített moduláris területet tartalmaz:

- 3D Studio Core: `studioCore.js`, `modelBuilder.js`, `solidGeometryBuilder.js`, `studioState.js`.
- Generátor-regiszter és generátorspecifikus modulok: `generatorRegistry.js`, `generators/lithophane/*`, `generators/emboss/*`.
- Projektmentés: `projectRepository.js`.
- Képfolyamat és képelemzés: `image/imagePipeline.js`, `imageAnalysis*.js`.
- Mesh import/javítás: `meshImport.js`, `meshImportAdapters.js`, `meshRepair.js`, `intelligentMeshRepair/*`.
- Vector Engine építőelemek: `vector/*`, `interaction/*`.
- Parametrikus 3D: `parametric3d/*`.
- Export: STL, 3MF, glTF, OBJ, PLY, export manager és validátor modulok.
- Közös UI-alapok: design tokenek, UI komponensek és platform shell.

Ez azt jelenti, hogy nem nulláról kell moduláris rendszert építeni. A már meglévő közös motorokat kell stabil szerződésekkel összekapcsolni, a párhuzamos implementációkat pedig fokozatosan megszüntetni.

## 2. Első körben igazolt szerkezeti problémák

### 2.1 Fejléc és navigáció
A különböző oldalak saját HTML-fejlécet tartalmaztak, eltérő class nevekkel és külön visszalépési hivatkozásokkal. A Studio, Projektkezelő, kategóriaoldal, eszköz-előnézet, lézeres felületek és tesztlabor nem ugyanazt a fejléc-renderelési belépési pontot használták. Emellett a Workshop navigáció néhány oldalon külön, önálló menürendszerként volt beágyazva.

**Megkezdett refaktor:** létrejött a `js/core/ui/PlatformHeader.js`, a `headerConfigs.js` és a `headerBootstrap.js`. A konfiguráció az oldalspecifikus szöveget és útvonalat adja át, miközben megtartja a korábbi CSS class hookokat. A kategória, import, kulcstartó, lézeres képelőkészítő, lézeres vektorszerkesztő, parametrikus Studio és tesztlabor oldal már ezt példányosítja. A megjelenést adó meglévő CSS-fájlokat ez a refaktor nem módosította.

### 2.2 Párhuzamos alkalmazás-shell-ek
A repóban több belépési/shell rendszer van: nyilvános kezdőoldal, Projektkezelő, hagyományos Studio, önálló import munkafelület, parametrikus Studio, lézeres szerkesztő és tesztlabor. Ezek külön oldalszintű alkalmazásvezérlőkkel rendelkeznek. Ez önmagában nem hiba: az eltérő munkafelületek maradhatnak külön alkalmazások, de a közös infrastruktúrát (fejléc, navigációs szolgáltatás, projekt API, fájlkezelés, export, viewport/interaction) közös modulokból kell igénybe venniük.

### 2.3 Közös funkciók újrahasználata
Már vannak közös projekt-, export-, kép-, geometria- és interakciós modulok, de az import munkafelület és a parametrikus Studio saját Three.js viewport-életciklust is tartalmaz. Ezeknél az audit következő lépése annak meghatározása, hogy mi általánosítható biztonságosan anélkül, hogy az adott felület működése vagy vizuális megjelenése megváltozna.

### 2.4 Katalógus és eszközjegyzék
A repóban több katalógusfájl található (`catalog.json`, `data/catalog.json`, `data/toolDirectory.json`). Az aktív olvasási/írási útvonalak és az esetleges duplikált adatok teljes felhasználási gráfját még ellenőrizni kell; addig egyik fájl sem törölhető.

### 2.5 Dokumentáció és fájltérkép
A `fajlterkep.md` egyes részei szó szerinti `\\n` karaktereket tartalmaznak, és több leírás már nem feltétlenül tükrözi a jelenlegi importkapcsolatokat. A fájltérképet az audit végén a tényleges importgráf alapján kell frissíteni.

## 3. Refaktorálási szabályok

1. A felhasználói felület vizuális szerződése változatlan: CSS class hookok, méretek, színek, betűk, térközök, elrendezések és látható szövegek megőrzendők.
2. Meglévő, működő algoritmus nem írható újra pusztán esztétikai vagy szerkezeti okból.
3. Új funkció csak meglévő közös szolgáltatás újrafelhasználása után készülhet.
4. A modulok publikus API-ja legyen kicsi, dokumentált és tesztelt; más modul nem támaszkodhat belső DOM-részletekre vagy privát állapotokra.
5. A közös UI-komponens csak konfigurációt kapjon; az oldalspecifikus útvonalak és feliratok ne kerüljenek a komponensbe beégetve.
6. Egy refaktor egyszerre egy felelősségi területet érintsen, és a hozzá tartozó regressziós tesztekkel együtt kerüljön be.
7. Törlés/összevonás előtt import-, dinamikus import-, HTML script- és teszthivatkozásokat is ellenőrizni kell.
8. Minden módosítás kizárólag a `feature/multicolor-3mf` ágon történik. A `main` ágat érintetlenül kell hagyni.

## 4. Tervezett audit- és refaktor-szakaszok

- **A01 – Forrásleltár és importgráf:** HTML belépési pontok, statikus/dinamikus importok, globális változók, duplikált fájlok, nem használt modulok és adatkatalógusok feltérképezése.
- **A02 – UI Core:** PlatformHeader, navigációs kontextus, modal/popup, toast/status, közös gomb/panel komponensek. Vizuális változtatás nélkül.
- **A03 – Application Core:** közös alkalmazás-életciklus, oldalindítás, konfiguráció, nyelv és hibakezelés.
- **A04 – Project/File Core:** projekt-repository szerződés, fájlimport/export, helyi mentés és helyreállítás egységesítése.
- **A05 – 3D Core:** geometriai adatmodell, transzformációk, validálás, viewport adapter és export adapter szerződések.
- **A06 – Image Core:** képbeolvasás, előfeldolgozás, képelemzés és generátorok közötti közös adatátadás.
- **A07 – Mesh Core:** import adapterek, hálódiagnosztika, javítás, javítási előnézet és validálás közös szerződése.
- **A08 – Vector/Interaction Core:** vektordokumentum, műveleti modell, kijelölés, pointer/keyboard interakció és eszközútvonalak újrahasználható határai.
- **A09 – Generátoradapterek:** Litofán, Dombormű, Kulcstartó és későbbi generátorok közös bemeneti/kimeneti szerződése.
- **A10 – Teszt és dokumentáció:** teljes regressziós futás, importgráf-ellenőrzés, fájltérkép és projektleírás frissítése.

## 5. Első körös ellenőrzés

- Új `tests/platform-header.test.js` ellenőrzi a konfigurációt, a korábbi CSS class hookok megőrzését és az érintett oldalak komponenshasználatát.
- A `test:platform-ui` npm parancs már ezt a tesztet is futtatja.
- A GitHub Actions eredményét a módosítás után ellenőrizni kell; sikeres futás nélkül a tesztcsomag nem tekinthető igazoltnak.
- Böngészős vizuális regresszióteszt szükséges desktop és mobil nézetben. Forráskód alapján önmagában nem állítható, hogy a pixelazonos megjelenés már bizonyított.

## 6. Jelenlegi korlát

Ez a dokumentum az első szerkezeti audit és az első fejlécmodul-refaktor állapotát rögzíti, nem állítja, hogy a teljes, 315 bejegyzéses repó minden moduljának mély kódauditja és átállítása befejeződött. A további szakaszok eredményeit és a teszteredményeket itt kell folyamatosan rögzíteni.
