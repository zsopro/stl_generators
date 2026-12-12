# Felhasználói fiók, projektek és tárhely – műszaki és üzleti terv

Állapot: **ELFOGADOTT ARCHITEKTÚRAI IRÁNY – az IndexedDB-alapú helyi adattár első része már létezik; a teljes fiók-, mentési és felhőrendszer még nincs kész.**
Dátum: 2026-12-11
Célág: `feature/multicolor-3mf`

## 1. Jóváhagyott termékdöntések

- A projektkezelés alapértelmezett adattárolása helyi, böngészőoldali tárolás (IndexedDB).
- A felhőszinkronizálás opcionális, a felhasználó által bekapcsolható szolgáltatás.
- A felhőtárhely csomagonként eltérő, bővíthető kvótával működik.
- A felhőkvóta betelésekor a rendszer nem törölhet automatikusan felhasználói projektet vagy mentést.
- Új felhőmentés csak akkor fogadható el, ha van elég szabad hely; ellenkező esetben tárhelyfelszabadítást vagy csomagbővítést kell felajánlani.
- A helyi és felhőpéldány állapotát egyértelműen külön kell jelezni.
- A szerkesztőváltás és a projektváltás nem okozhat adatvesztést.

## 2. Alapvető felhasználói probléma: több eszköz közötti folytatás

Az IndexedDB az adott böngészőprofilhoz és eszközhöz kötődik. A munkahelyi gépen helyben mentett projekt önmagától nem jelenik meg az otthoni számítógépen.

Ezért két külön állapotot kell megkülönböztetni:
- **Helyben mentve:** az aktuális eszközön biztonságosan elérhető.
- **Felhőbe szinkronizálva:** a felhasználói fiókhoz kötött, másik bejelentkezett eszközön is letölthető.

A felület soha ne sugallja, hogy a helyi mentés automatikusan több eszköz között is elérhető. A felhasználó bekapcsolhatja az automatikus felhőszinkront, vagy manuálisan választhatja a „Szinkronizálás most” műveletet. Munkahelyi és otthoni gép között a felhőbe feltöltött állapot az átjáró.

## 3. Tárhelycsomag és a 100 MB-os alapkeret értékelése

### Javasolt induló ajánlás

A **100 MB-os ingyenes felhőkeret** elfogadható induló keret, de csak akkor, ha világosan kommunikáljuk, hogy ez felhőszinkronizálási tárhely, nem a helyi projektek teljes méretkorlátja.

100 MB elegendő lehet:
- több kis paraméteres projekthez;
- néhány kisebb, optimalizált képhez;
- kisebb dokumentumokhoz és beállításokhoz.

Nem kényelmes keret több nagy felbontású kép, nagy háló és több projektverzió tartós felhőbeli tárolására. Emiatt a felület mutassa a várható mentési méretet és a kvóta kihasználtságát.

A végleges csomagméreteket valós használati mérés után kell rögzíteni. Javasolt vizsgálati tartományok: ingyenes 100 MB; belépő fizetős csomag 1–2 GB; középszint 5–10 GB; magasabb csomag 25–50 GB; opcionális külön tárhelybővítés. Ezek terméktervezési hipotézisek, nem végleges ár- vagy csomagígéretek.

### Kvóta betelése

- 80%: diszkrét figyelmeztetés.
- 95%: jól látható figyelmeztetés és tárhelykezelő gyorselérés.
- 100%: új felhőfeltöltés blokkolása, a helyi mentés folytatódik.
- A felhasználó törölhet régi felhőprojektet/verziót, letöltheti és archiválhatja az adatot, vagy nagyobb csomagra válthat.
- A törlés előtt legyen megerősítés; a törölt elemek számára rövid, meghatározott visszaállítási időablak csak akkor ígérhető, ha a háttérrendszer ezt valóban biztosítja.
- Kvótatúllépéskor a rendszer soha ne írja felül csendben a régebbi mentést.

## 4. Adattárolási rétegek

### 4.1 Helyi adattár – IndexedDB

Feladata:
- aktív projekt és munkamenet;
- projektparaméterek, objektumok, szövegek, transzformációk;
- forrásképek, ha a felhasználó a helyi projektben meg akarja őrizni őket;
- automatikus mentési pillanatképek és korlátozott undo/redo állapot;
- helyi előnézeti gyorsítótár, amely újraépíthető.

Követelmények:
- verziózott adatbázis- és dokumentumséma;
- tranzakciós mentés;
- megszakadt írás felismerése;
- kvóta- és tárolóállapot vizsgálata a Storage API-val, ahol támogatott;
- exportálható projekt-archívum, hogy a felhasználó felhő nélkül is vihesse a munkáját;
- helyi tárhely megtelésekor a felhasználó kapjon figyelmeztetést; adatot automatikusan ne töröljünk.

A böngésző helyi tárhelye eszköz- és böngészőfüggő, és a felhasználó böngészőadat-törlése is eltávolíthatja. Ezért a helyi mentés önmagában nem helyettesíti a felhőszinkront vagy a kézi projektmentést.

### 4.2 Felhőtár

Feladata:
- felhasználói fiókhoz kötött projektek;
- több eszköz közötti szinkronizálás;
- verziózott biztonsági mentések;
- felhasználó által megosztott projektek későbbi támogatása.

Követelmények:
- hitelesített hozzáférés és minden objektumnál tulajdonos-ellenőrzés;
- titkosított adatátvitel és titkosított szerveroldali tárolás;
- kvótaszámítás és atomikus kvóta-foglalás feltöltés előtt;
- megszakadt feltöltés folytathatósága vagy biztonságos újraindítása;
- ellenőrzőösszeg és fájlméret-ellenőrzés;
- törlés, verziómegőrzés és helyreállítási szabályzat;
- naplózás úgy, hogy a naplók ne tartalmazzanak projektképeket vagy érzékeny tartalmat.

### 4.3 Exportfájlok

Az STL/3MF és más gyártási exportok alapértelmezésben a felhasználó eszközére töltődnek le. Felhőbe csak kifejezett választással kerüljenek. A generált háló és előnézet ne legyen automatikusan duplán tárolva, ha determinisztikusan újraépíthető a projektforrásból.

## 5. Projekt-dokumentummodell

A projekt ne pusztán egy kész STL/3MF legyen. Verziózott, szerkeszthető forrásdokumentum szükséges.

Javasolt felső szintű mezők:
- `projectId`, `ownerId`, `name`, `createdAt`, `updatedAt`;
- `editorModuleId` és `editorModuleVersion`;
- `documentSchemaVersion`;
- `parameters`, `objects`, `transforms`, `assets`;
- `previewState` (kamera, zoom, nézet – opcionális és újraépíthető);
- `syncState`, `localRevision`, `cloudRevision`;
- `assetManifest` (méret, MIME-típus, ellenőrzőösszeg).

A modul-specifikus adatok saját névtérben legyenek. A közös Studio Core csak a közös dokumentum-életciklust és az általános objektum-/eszközszerződést kezelje.

A projekt betöltésekor ellenőrizni kell, hogy a szükséges szerkesztőmodul és annak kompatibilis verziója rendelkezésre áll-e. Ismeretlen vagy újabb sémájú projektet nem szabad csendben felülírni; csak olvasható/upgrade figyelmeztetés vagy biztonságos migráció engedélyezett.

## 6. Mentési és szinkronizálási folyamat

### Helyi automatikus mentés
1. A felhasználói művelet módosítja a szerkesztő dokumentumát.
2. A Studio Core változásjelzést kap.
3. Rövid késleltetéses összevonás után tranzakciósan ment az IndexedDB-be.
4. A fejléc jelzi: „Mentés folyamatban”, „Helyben mentve” vagy „Mentési hiba”.
5. A mentés sikertelensége látható és újrapróbálható.

### Felhőszinkron
1. A helyi mentés sikeres.
2. Ha a felhasználó engedélyezte a szinkront, a háttérfolyamat előkészíti a változásokat.
3. A kliens előzetes méretbecslést kér, majd a szerver atomikusan ellenőrzi és lefoglalja a kvótát.
4. Feltöltés ellenőrzőösszeggel.
5. A szerver visszaigazolja a verziót; a kliens frissíti a `cloudRevision` értéket.
6. Hiba esetén a helyi projekt érintetlen marad, és a felület „Helyben mentve – felhőszinkronra vár” állapotot mutat.

### Több eszköz és konfliktuskezelés
- Minden mentés monoton növekvő revíziószámot és eszközazonosítót kap.
- Ha ugyanazt a projektet két eszközön párhuzamosan módosítják, nem szabad vakon „utolsó írás nyer” szabállyal felülírni a másik munkát.
- Első verzióban konfliktus esetén külön másolat készüljön, például „Projekt – konfliktusmentés”, és a felhasználó választhassa ki a folytatandó változatot.
- Később bevezethető mező-/objektumszintű összevonás, ha az adott dokumentumtípus biztonságosan támogatja.

## 7. Tárhelykezelő felület

A felhasználói fiók „Tárhely és adatok” részében legyen:

- teljes felhőkvóta, felhasznált és szabad tárhely;
- helyi tárhely becsült használata és böngészőkorlátja, ha lekérdezhető;
- kategóriánkénti bontás: projektdokumentumok, képek/forrásfájlok, verziók, egyéb mellékletek;
- projektenkénti méret és utolsó szinkronizálás;
- legnagyobb projektek rendezése;
- felhőből törlés, helyi példány megtartásával;
- projekt letöltése/archiválása;
- csomagbővítés és tárhely-hozzáadás;
- automatikus szinkron be-/kikapcsolása;
- szinkronizálási hibák és konfliktusok kezelése.

A helyi és a felhőben lévő példány törlése külön művelet legyen, félreérthetetlen megerősítéssel.

## 8. Felhasználói fiók és beállítások információs architektúrája

Javasolt fiókbeállítási területek:

1. **Profil**
   - megjelenített név, profilkép, nyelv;
   - e-mail és hitelesítési mód;
   - fiók állapota.

2. **Előfizetés és számlázás**
   - aktuális csomag;
   - megújulás és fizetési mód;
   - számlák, csomagváltás, lemondás;
   - külön tárhelybővítés.

3. **Tárhely és adatok**
   - helyi/felhő használat;
   - projektek, archívumok;
   - szinkron és biztonsági mentés.

4. **Alkalmazásbeállítások**
   - nyelv, téma, mértékegység;
   - alapértelmezett export;
   - Viewer és szerkesztő alapbeállításai.

5. **Adatvédelem és biztonság**
   - aktív munkamenetek és eszközök;
   - bejelentkezési biztonság;
   - adatexport és fióktörlés;
   - hozzájárulások és adatkezelési tájékoztatók.

6. **Értesítések**
   - tárhelyfigyelmeztetések;
   - szinkronhibák;
   - számlázási és fióküzenetek.

7. **Fejlesztői és közösségi profil** – későbbi platformszakaszban.

A profiladatok, alkalmazásbeállítások, projektadatok és számlázási adatok külön adatdoménbe kerüljenek; a jogosultságok és megőrzési idők ne keveredjenek.

## 9. Üzleti modell

### Alapelv
A helyi szerkesztés és helyi mentés maradjon a platform alapfunkciója. A fizetős érték a több eszköz közötti kényelmes szinkronizálás, nagyobb felhőkvóta, verziómegőrzés és később a megosztás.

### Lehetséges csomagszerkezet – tesztelendő hipotézis

| Csomag | Felhőkeret | Szerep |
|---|---:|---|
| Free | 100 MB | Alap szinkron és kipróbálás |
| Basic | 1–2 GB | Rendszeres egyéni használat |
| Plus | 5–10 GB | Aktív alkotók |
| Pro | 25–50 GB | Nagy projektek, több eszköz |
| Kiegészítő tárhely | külön bővíthető | Meglévő csomag mellé |

A csomagok végleges tárhelyét, árát, verziómegőrzését és egyéb előnyeit felhasználói mérés és költségmodell alapján kell meghatározni. Az AI-kreditek és a felhőtárhely külön elszámolási egységek legyenek.

### Költségmodell

A felhőszolgáltatás költsége nem csak a tárolt GB:
- tárolási kapacitás és redundancia;
- feltöltés/letöltés adatforgalma;
- API- és tranzakciószám;
- verziók és biztonsági mentések;
- vírus-/fájlvalidálás, feldolgozás;
- monitoring, naplózás és ügyfélszolgálat.

Árazás előtt számolni kell az átlagos és p95 tárhelyhasználattal, havi letöltési forgalommal, verziók miatti többlettel és a fizető/ingyenes felhasználók arányával. Ne ígérjünk korlátlan felhőmentést.

## 10. Adatvédelem és biztonság

- TLS minden adatátvitelhez, titkosított tárolás.
- Szerveroldali tulajdonos- és jogosultságellenőrzés minden projekt- és assetműveletnél.
- Rövid életű, korlátozott hozzáférésű feltöltési/letöltési tokenek.
- Fájltípus-, méret- és tartalomellenőrzés.
- A projektfájlok ne legyenek nyilvánosan elérhetők alapértelmezésben.
- A fióktörlés és adatexport legyen tervezett, dokumentált folyamat.
- Adatmegőrzési és törlési szabályzat a verziókhoz, törölt elemekhez és biztonsági mentésekhez.
- Céges eszközön a helyi mentés csak az adott böngészőprofilban érhető el; a felhasználót figyelmeztetni kell, hogy megosztott eszközön jelentkezzen ki, és ne hagyjon érzékeny projektet helyben.

A végleges megoldás előtt adatvédelmi és jogi felülvizsgálat szükséges, különösen a magyar/EU-s adatvédelmi, fogyasztóvédelmi és előfizetési követelmények miatt.

## 11. Fejlesztési szakaszok és elfogadási kritériumok

A projektet hat egymásra épülő szakaszban valósítjuk meg. A sorrend szándékos: a mentési és projekt-életciklus alapnak a generátorok teljes Studio Core-integrációja előtt kell elkészülnie, hogy az új univerzális Studio és a későbbi generátorok már ugyanazt a szolgáltatást használják.

### 1. szakasz – Felhasználói fiók és adatmodell

- Felhasználói fiók, profil, hitelesítési állapot és jogosultsági modell megtervezése.
- A felhasználói profil, alkalmazásbeállítások, projektek, fájl-eszközök és későbbi számlázási adatok külön adatdoménbe szervezése.
- Eszköz- és munkamenet-nyilvántartás előkészítése; egy felhasználó több eszközről is dolgozhasson.
- Tulajdonosi és hozzáférés-ellenőrzési szabályok rögzítése.
- A szerveroldali fiókmodell előkészítése úgy, hogy a helyi, bejelentkezés nélküli használat se szűnjön meg.

**Elfogadás:** dokumentált adatmodell és jogosultsági mátrix; a helyi projektek tulajdonosi/fiók-kapcsolata később biztonságosan kialakítható; a profil- és projektadatok nem keverednek.

### 2. szakasz – Közös, verziózott projektformátum

- A generátorfüggetlen `.stlproj` dokumentumformátum véglegesítése.
- Közös metaadatok: projektazonosító, név, létrehozás/módosítás ideje, séma- és szerkesztőverzió.
- Generátorspecifikus névterek és adatok: paraméterek, objektumok, transzformációk, rétegek, szövegek és szerkesztési állapot.
- Forrásképek és egyéb mellékletek manifestje, MIME-típussal, mérettel és ellenőrzőösszeggel.
- Migrációs és kompatibilitási stratégia régebbi és újabb projektverziókhoz.
- A generált STL/3MF fájlok ne legyenek kötelező részei a szerkeszthető projektnek; újraépíthető kimenetek alapértelmezésben ne duplázzák a tárhelyhasználatot.

**Elfogadás:** legalább a jelenlegi Litofán/Dombor és Kulcstartó projektek veszteség nélkül szerializálhatók és visszatölthetők; ismeretlen vagy újabb séma nem írható felül csendben.

### 3. szakasz – Helyi automatikus mentési motor

- A meglévő `js/projectRepository.js` IndexedDB-alapú adattár auditja és továbbfejlesztése; párhuzamos, második adattár nem készül.
- A közös projektformátum bekötése a helyi repositoryba.
- Automatikus, késleltetett/összevont mentés és tranzakciós írás.
- Mentési állapotok: „Mentés folyamatban”, „Helyben mentve”, „Felhőszinkronra vár”, „Mentési hiba”.
- Helyi pillanatképek, visszaállítás és korlátozott verzió-/undo előzmények.
- Offline működés, tárhelykvóta- és íráshiba-kezelés.
- Projekt-archívum export/import, hogy a felhasználó felhő nélkül is vihesse a munkáját.

**Elfogadás:** újratöltés és böngésző-újraindítás után a projekt visszaállítható; szimulált írási vagy kvótahiba nem okoz csendes adatvesztést; a mentési hiba látható és újrapróbálható.

### 4. szakasz – Projektkezelő felület

- A meglévő projektműveletek és nézetek auditja; a már működő részeket tovább kell használni, nem újraírni.
- Új projekt, megnyitás, mentés, „Mentés új projektként”, másolás, átnevezés, kedvencek, archiválás és törlés.
- Keresés, típus szerinti szűrés, rendezés, legutóbbi projektek, megosztott elemek és sablonok előkészítése.
- Projekt-részletező nézet előnézettel, fájl-/méretadatokkal, címkékkel és verziótörténettel.
- Mentetlen módosítások és szerkesztő-/projektváltás biztonságos kezelése.
- Reszponzív desktop, tablet és mobil felület a külön `docs/project-manager-responsive-design.md` dokumentumban rögzített szabályok szerint.

**Elfogadás:** a felhasználó a projektet adatvesztés nélkül létrehozhatja, megnyithatja, másolhatja, átnevezheti és törölheti; minden művelet visszajelzést ad; mobilon a kártyák jól olvashatók és érintésre kényelmesek.

### 5. szakasz – Felhasználói profil és beállítások

- Profiladatok, megjelenített név, profilkép és nyelv.
- Alkalmazásbeállítások: téma, mértékegység, alapértelmezett export és szerkesztői preferenciák.
- Fiók és biztonság: hitelesítési mód, aktív munkamenetek/eszközök, kijelentkezés.
- Adatvédelem, adatexport és fióktörlési folyamat előkészítése.
- Szinkronpreferenciák és értesítési beállítások előkészítése; felhőfunkció csak a 6. szakaszban aktiválható.

**Elfogadás:** a profil és alkalmazásbeállítások külön tárolódnak a projektadatoktól; bejelentkezett felhasználónál visszaállnak, helyi használat esetén pedig az alapvető szerkesztés és mentés továbbra is működik.

### 6. szakasz – Felhőszinkron és tárhelykezelés

- Hitelesített, fiókhoz kötött projekt API és felhő-asset tárolás.
- Felhasználó által bekapcsolható automatikus szinkron és „Szinkronizálás most” művelet.
- Feltöltés/letöltés, ellenőrzőösszeg, megszakadt feltöltés kezelése és szerveroldali kvóta-foglalás.
- Eszközök közötti revíziókövetés és konfliktuskezelés; első verzióban konfliktus esetén külön másolat, nem vak felülírás.
- Helyi és felhőpéldány külön állapotjelzése.
- Tárhelykezelő: teljes/felhasznált/szabad kvóta, kategóriánkénti és projektenkénti méret, rendezés, archiválás, felhőből törlés a helyi példány megtartásával.
- 80/95/100%-os kvótafigyelmeztetés; kvóta betelésekor a felhőfeltöltés blokkolódik, de a helyi mentés folytatódik.
- Csomagonként eltérő, később bővíthető felhőkvóta; a végleges csomagméretek és árak mérés alapján rögzítendők.

**Elfogadás:** egy eszközön feltöltött projekt egy másik bejelentkezett eszközön megnyitható; párhuzamos szerkesztés nem írja felül csendben a másik változatot; kvótatúllépés nem okoz adatvesztést; a helyi mentés felhőhiba esetén is működik.

### Későbbi 7. szakasz – Előfizetés és fizetési rendszer

Ez a jelenlegi munkacsomag hatókörén kívül esik. A csomag- és jogosultsági modell előkészítése megtörténhet, de fizetési szolgáltató, előfizetés-aktiválás, számlázás és webhook-integráció csak a hat szakasz lezárása és külön jóváhagyás után kezdhető el.

### Közös minőségi kapuk minden szakaszhoz

- A meglévő Litofán, Dombor, Kulcstartó és más generátorok működése nem romolhat.
- A meglévő `js/projectRepository.js` és a már bekötött projektkezelő-funkciók felmérése kötelező; működő részt nem duplikálunk.
- Minden adatmodell- és tárolási változáshoz migrációs és visszaállítási teszt tartozik.
- A „MEGVALÓSÍTOTT” és „ELLENŐRZÖTT” státusz nem keverhető: a forráskód megléte önmagában nem bizonyít működést.
- A `main` ág érintetlen marad; a fejlesztés a `feature/multicolor-3mf` ágon történik.

## 12. Mérőszámok

- helyi mentések sikerességi aránya;
- felhőszinkron sikeressége és késleltetése;
- konfliktusok gyakorisága;
- átlagos és p95 tárhelyhasználat csomagonként;
- felhasználónkénti havi tárolási és adatforgalmi költség;
- kvótakimerülés miatti sikertelen feltöltések;
- felhőszinkront aktiváló felhasználók aránya;
- csomagbővítés és lemorzsolódás.

## 13. Tudatosan nem része az első verziónak

- valós idejű, többfelhasználós közös szerkesztés;
- automatikus, objektumszintű konfliktusösszevonás;
- korlátlan verziótörténet;
- automatikus felhőfeltöltés a felhasználó egyértelmű engedélye nélkül;
- felhőbe mentett STL/3MF exportok automatikus tárolása;
- minden kategória azonnali migrációja a közös projektformátumra.

## 14. Végső architekturális alapelv

**A helyi mentés védi a folyamatban lévő munkát. A felhőszinkron biztosítja az eszközök közötti folytonosságot. A tárhelycsomag a felhőben tárolt adatmennyiséget korlátozza, nem a felhasználó saját eszközén végzett munkáját.**

Ezt a különbséget a felületen, a csomagleírásokban és a súgóban is következetesen kommunikálni kell.


## 14. A mentési modell és a platform Design Systemjének kapcsolata

A fiók-, projekt- és tárhelyszolgáltatás közös platformszolgáltatás, de nem minden eszköz köteles projektalapú mentést használni.

- A projektalapú munkafolyamatok (elsősorban Generátorok/Studio, valamint a szerkeszthető Lézer Studio és későbbi Textúra-szerkesztő) használják a verziózott projektformátumot, helyi automatikus mentést és opcionális felhőszinkront.
- Az ideiglenes feldolgozási munkamenetek (például Háló/Mesh Repair), a kötegelt konverziók és az egyszerű Viewer-munkamenetek alapértelmezésben nem hoznak létre tartós projektet. Eredményük letölthető; előzmény vagy projektmentés később opcionálisan adható hozzá.
- A Nyomtatás kategória a feladat jellegétől függően gyártási feladatot, gép-/anyagprofilt és opcionálisan menthető előkészítési projektet használhat. Nem kell minden egyszeri ellenőrzést teljes projektté alakítani.
- Az AI 3D generálási munkameneteknél a promptok, generálási változatok és kiválasztott eredmények munkamenetként kezelhetők; tartós projekt csak akkor jön létre, amikor a felhasználó szerkeszthető Studio-projektként folytatja vagy kifejezetten elmenti az eredményt.
- A közös tárhelykezelő és fiókbeállítások a platform egységes arculatát követik, de a mentési funkciók csak ott jelennek meg, ahol az adott munkafolyamat támogatja őket.

A felületi és vizuális egységesség szabályait a `docs/platform-design-system.md`, az adott munkafolyamatok elrendezését pedig az egyes kategóriaspecifikus UI-specifikációk határozzák meg.


## 15. Átmeneti, egyszemélyes Studio-hozzáférés – elfogadott döntés (2026-12-12)

- [ELFOGADOTT KÖVETELMÉNY] A nyilvános bemutatóoldalról elérhető Studio-ba az átmeneti időszakban kizárólag az előre engedélyezett egyetlen felhasználó léphessen be.
- [ELFOGADOTT KÖVETELMÉNY] A belépés felhasználónév és jelszó párossal történjen; más felhasználó vagy regisztráció jelenleg ne kapjon hozzáférést.
- [ELFOGADOTT KORLÁT] A teljes regisztrációs, többfelhasználós fiókrendszer és az adatbázis bevezetése most nem része a folyamatban lévő fejlesztési fókusznak.
- [BIZTONSÁGI KÖVETELMÉNY] A konkrét belépési titkok nem kerülhetnek Git-repóba, HTML/JavaScript klienskódba, dokumentációba vagy naplóba. Kizárólag szerveroldali titokként vagy más, nem kliensoldalon hozzáférhető biztonságos konfigurációban tárolhatók.
- [BIZTONSÁGI KÖVETELMÉNY] A Studio védelme nem merülhet ki a belépési oldal elrejtésében: a védett munkaterület és a védett műveletek közvetlen URL-es megkerülését is meg kell akadályozni.
- [BÖNGÉSZŐS UX] A belépési űrlap szabványos felhasználónév/jelszó autocomplete attribútumokat használjon, hogy a böngésző vagy jelszókezelő felajánlhassa az adatok mentését. A jelszó megőrzése a felhasználó böngészőjének/jelszókezelőjének döntése; az alkalmazás ne tároljon jelszót localStorage-ban.
- [HALASZTVA] A jelszóerősség-vizsgálat, e-mail-formátum-ellenőrzés és visszaigazoló e-mailes címhitelesítés a későbbi nyilvános regisztráció része lesz, de a regisztráció most maradjon kikapcsolva.
- [NEM JÓVÁHAGYOTT MOST] Cloudflare Worker, adatbázis vagy más új háttérszolgáltatás bevezetése. Ezekről később, a felhasználó külön indoklása és jóváhagyása alapján születik döntés.
- [STÁTUSZ] Ez a szakasz elfogadott termékkövetelményt rögzít, nem kész implementációt. A jelenlegi `auth.html` még nem végez tényleges hitelesítést; a biztonságos megvalósítás módját a későbbi egyeztetés határozza meg.


## Átmeneti fejlesztői belépés – megvalósítva

- A nyilvános kezdőlap bejelentkezési útvonala az átmeneti, egyszemélyes fejlesztői belépőre vezet.
- Az azonosító mező kizárólag a korábban megadott pontos azonosítót fogadja el; a jelszó is pontos egyezést követel.
- A regisztrációs mód jelenleg nem használható.
- Sikeres belépés után a böngészőlap `sessionStorage` munkamenet-jelölést kap; a Studio, kategóriaoldalak és projektkezelő ezt ellenőrzi, és jelölés nélkül a belépőoldalra irányít.
- A jelszó és az azonosító SHA-256 lenyomata szerepel a kliensoldali kódban, a nyers értékek nem kerültek a repóba. Ez csak a véletlen közvetlen belépést akadályozó fejlesztői kényelmi kapu: a hash, a vezérlés és a munkamenet-jelölés a böngészőből megvizsgálható és megkerülhető.
- Ez nem hitelesítés, nem hozzáférés-védelem, és nem alkalmas bizalmas adatok védelmére. Később valódi szerveroldali hitelesítésre kell cserélni.
- A jelszómező `autocomplete="current-password"`, az azonosítómező `autocomplete="username"` értéket használ, hogy a böngésző jelszókezelője felajánlhassa a mentést.
