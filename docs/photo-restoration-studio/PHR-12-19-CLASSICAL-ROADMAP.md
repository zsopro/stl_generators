# PHR-12–19 – AI nélküli klasszikus algoritmusmotor
Dokumentumazonosító: PHR-CLASSICAL-019
Repository: zsopro/stl_generators
Ág: feature/multicolor-3mf

## Alapelv
A PHR-12–19 szakaszok kizárólag klasszikus, determinisztikus, helyben futó képfeldolgozó algoritmusokat valósítanak meg. Nincs hálózati AI-hívás, nincs generatív képtartalom-előállítás. A forráskép mérete, képaránya, kivágása, perspektívája és a képelemek helye nem változhat. Az automatikus javítás csak igazolt vagy felhasználó által jóváhagyott maszkterületen módosíthat; az ép pixelek védelme elsődleges.

## Szakaszok
| ID | Szakasz | Algoritmusok | Elfogadási feltétel |
|---|---|---|---|
| PHR-12 | Tónus és kontraszt | hisztogram-percentilis, gamma-korrekció és tónusnyújtás | [x] első determinisztikus operátorok; CLAHE/LAB-Luma még nyitott |
| PHR-13 | Zaj és részlet | medián, élvédő bilaterális zajcsökkentés, korlátozott élesítés | [x] alapoperátorok; vizuális halo-regresszió még nyitott |
| PHR-14 | Sérülésdiagnosztika | vonal-/karcjelölt, impulzusos folt/por, repedés és gyűrődés-jelöltek | osztályonkénti confidence; jelölt nem egyenlő bizonyított sérüléssel |
| PHR-15 | Maszkkezelés | morfológiai műveletek, kombinálás, védőmaszk | [x] alapműveletek; komponensszűrés és interaktív maszk UI még nyitott |
| PHR-16 | Rekonstrukció | korlátozott lokális interpoláció, bizonytalansági térkép, nagy maszk elutasítása | [x] konzervatív alap; patch matching és él-/textúrafolytonosság még nyitott |
| PHR-17 | AI nélküli színezés | Lab globális statisztikai referencia-színtranszfer | [x] első változat; lokális illesztés és palettakezelés még nyitott |
| PHR-18 | Megőrzés és minőség | vászon/alpha és védett pixelek szigorú ellenőrzése | [x] geometriai/alpha/védett pixel kapu; arc-szemantikai validálás nincs |
| PHR-19 | Integráció és elfogadás | külön AI-mentes integrált pipeline, csempézés adapter, manifest és tesztcsomag | [x] integrációs API és tesztforrás létrejött; futtatott CI, golden corpus és eszközös elfogadás még igazolandó |

## Közös algoritmikus szerződés
- Input/output: azonos width, height, RGBA pixelrács; a forrás buffer nem módosítható.
- Minden operátor validálja a paramétereket, és új képpuffert ad vissza.
- Alpha-csatorna változatlan marad, kivéve ha külön, dokumentált alpha-operátor fut.
- Maszkolt operátor csak az engedélyezett pixeleket írhatja; maszk nélküli alapértelmezés nem végez destruktív rekonstrukciót.
- A művelet eredménye és paraméterei reprodukálható manifestbe kerülnek.
- A bizonytalan detektálás csak jelöltterületet ad; automatikus javítás előtt confidence-küszöb és ép területeket védő szabály szükséges.

## Fokozatos megvalósítás
### PHR-12 – első iteráció
Percentilis-alapú tónusnormalizálás, gamma-korrekció és lokális kontrasztjavítás. A lokális kontraszt algoritmus csempézhető, de a csempék határán interpolációval kell elkerülni a varratokat.

### PHR-13 – első iteráció
Élvédő zajcsökkentés és korlátozott élesítés. A meglévő mediánszűrő megmarad kompatibilitási operátorként.

### PHR-14–19
Külön almodulok és külön tesztfájlok; a diagnosztikai osztályok, a maszkolás, a rekonstrukció, a színezés és a quality gate nem olvadhat egyetlen nehezen tesztelhető függvénybe.

## Kizárások
- Nem ígérhető 100%-os eredeti szín visszanyerés.
- Nem rekonstruálható bizonyosan olyan képrészlet, amelynek információja teljesen hiányzik.
- Arcazonosságot nem szabad pusztán vászonméret-egyezésből igazoltnak tekinteni.
- A PHR-08 szakértői szerkesztő UI és fizetési integráció a korábbi döntés szerint most nem része a fejlesztésnek; a webes költözéskor aktiválandó.

## Implementációs státusz – őszinte állapot

Az első klasszikus algoritmuscsomag és az integrált PHR-19 API elkészült. Ez nem jelenti azt, hogy minden tervezett algoritmus kész: a patch matching, komponensalapú maszkszűrés, CLAHE, lokális Lab illesztés, vizuális golden corpus és arcazonosság-védelmi modell még hiányzik. A detektorok heurisztikus jelöltek; a javítás csak explicit jóváhagyott maszkkal indul. A `runClassicalRestoration()` külön API marad az összetett szakmai feldolgozáshoz. A felhasználói A/B/C útvonal most már a régi `createVariants()` helyett közvetlenül használja a PHR-14 sérülésjelölt-detektorokat, a PHR-15 védőmaszkot, a PHR-16 lokális rekonstrukciót és a PHR-12/13 zaj-/élesség-operátorokat. A UI változatonként kijelzi a sérülésjelöltek és a ténylegesen interpolált pixelek számát. A Worker teljes integrációja, golden corpus, vizuális CI és valós fényképeken végzett kalibráció továbbra is nyitott.

## A/B/C felhasználói feldolgozás – első integráció\n\n- A: konzervatív küszöb, csak scratch/dust jelöltek, szigorú 1,2%-os maszkterület-korlát.\n- B: kiegyensúlyozott küszöb, scratch/dust jelöltek, 2,5%-os korlát.\n- C: érzékenyebb küszöb, crease jelöltekkel, 4%-os korlát.\n- Mindhárom profil külön zajcsökkentési, élesítési és enyhe tónusparamétert használ.\n- A javítási maszk a védett területekből 2 pixeles sávot kizár. A lokális interpoláció nem tekinthető szemantikai rekonstrukciónak.\n- A UI a jelölt és ténylegesen interpolált pixeleket külön mutatja; a „javítás” becslésként jelenik meg.\n- Szintetikus karc regressziós teszt került a `tests/photo-restoration-variants.test.js` fájlba.\n\n## Elfogadási ellenőrzőlista
- [ ] Determinisztikus tesztek minden operátorhoz.
- [ ] Forrásbuffer változatlansága.
- [ ] Azonos vászon és alpha.
- [ ] Maszkon kívüli pixelek bitpontos védelme.
- [ ] Ismert zaj-, karc-, por- és színreferencia tesztképek.
- [ ] Golden image és vizuális regresszió.
- [ ] Csempézett/nem csempézett eredmény összevetése.
- [ ] Mobil és desktop teljesítmény és memória benchmark.
- [ ] A becslés és bizonytalanság egyértelmű UI-jelzése.


## Újratervezési döntés – PHR-20–27

A felhasználói A/B/C tesztfotó alapján a PHR-12–19 első implementációja nem fogadható el fotórestaurálási eredményként: az A/B profil nulla javított pixelt jelzett, a C profil pedig csak 105 pixelt. A teljes képen módosított pixelek száma nem bizonyítja a sérülésjavítást, ezért a feldolgozási és javítási mérőszámokat külön kell kezelni.

A PHR-20 szakaszban a karcdetektor újratervezése megtörtént: a detektor a vonal középvonalát a két oldalával hasonlítja össze, több irányt vizsgál, folytonossági feltételt használ, és a maxWidth paramétert ténylegesen alkalmazza. Az A/B/C küszöbök az új, 0–255 közötti confidence maszkhoz igazodnak. A PHR-20 regressziós teszt fényes és sötét, egy pixel széles függőleges karcot is vizsgál.

### Új elfogadási szabályok
- A sérülésjelölt nem egyenlő bizonyított sérüléssel.
- A teljes képen módosult pixelek száma nem használható javítási eredményként.
- A javított pixeleket, a jelölt pixeleket és a rekonstrukció bizonytalanságát külön kell jelenteni.
- A javítás minőségét ismert sérülésmaszkhoz viszonyítva kell mérni: sérült terület hibája csökkenjen, ép terület hibája ne növekedjen érdemben.
- Arcok és fontos részletek automatikus védelme nélkül a rendszer nem állíthatja, hogy személyazonosságot megőrzött.
- Ha nincs elég információ egy hiányzó részlet hiteles rekonstruálásához, a rendszer jelezze a bizonytalanságot, és ne találjon ki részletet.

A részletes végrehajtási terv: `docs/photo-restoration-studio/PHR-20-27-REBUILD-STRATEGY.md`.
