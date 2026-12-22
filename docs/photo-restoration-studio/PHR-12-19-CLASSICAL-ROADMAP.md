# PHR-12–19 – AI nélküli klasszikus algoritmusmotor
Dokumentumazonosító: PHR-CLASSICAL-019
Repository: zsopro/stl_generators
Ág: feature/multicolor-3mf

## Alapelv
A PHR-12–19 szakaszok kizárólag klasszikus, determinisztikus, helyben futó képfeldolgozó algoritmusokat valósítanak meg. Nincs hálózati AI-hívás, nincs generatív képtartalom-előállítás. A forráskép mérete, képaránya, kivágása, perspektívája és a képelemek helye nem változhat. Az automatikus javítás csak igazolt vagy felhasználó által jóváhagyott maszkterületen módosíthat; az ép pixelek védelme elsődleges.

## Szakaszok
| ID | Szakasz | Algoritmusok | Elfogadási feltétel |
|---|---|---|---|
| PHR-12 | Tónus és kontraszt | hisztogram-percentilis, gamma, tónusgörbe, lokális CLAHE/LAB-Luma | determinisztikus, csatorna- és alpha-megőrzés, nincs clipping-regresszió |
| PHR-13 | Zaj és részlet | medián, élvédő/bilaterális zajcsökkentés, korlátozott unsharp mask | élek védelme, alpha megőrzése, nincs túlélesítési halo a tesztmintákon |
| PHR-14 | Sérülésdiagnosztika | vonal-/karcjelölt, impulzusos folt/por, repedés és gyűrődés-jelöltek | osztályonkénti confidence; jelölt nem egyenlő bizonyított sérüléssel |
| PHR-15 | Maszkkezelés | morfológiai nyitás/zárás, dilatáció/erózió, komponensszűrés, védőmaszk | determinisztikus maszk, ép terület kizárása, koordináták változatlanok |
| PHR-16 | Rekonstrukció | lokális interpoláció, patch matching, él-/textúrafolytonosság, uncertainty map | csak maszkban ír; nagy hiánynál elutasít vagy becslésként jelöl |
| PHR-17 | AI nélküli színezés | Lab színtranszfer, lokális referenciaillesztés, tónusvezérelt paletta | referencia nélkül becslésjelzés; színezés nem módosít geometriát |
| PHR-18 | Megőrzés és minőség | pixel-geometria invariánsok, él-/struktúra-eltérés, arc körüli konzervatív védelem | minden kimenet Quality Gate-en megy át; kétes eset elutasítva |
| PHR-19 | Integráció és elfogadás | pipeline/Worker/csempézés, golden corpus, vizuális és teljesítményteszt | teljes pipeline tesztelt; mobil/desktop elfogadási jegyzőkönyv |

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

## Elfogadási ellenőrzőlista
- [ ] Determinisztikus tesztek minden operátorhoz.
- [ ] Forrásbuffer változatlansága.
- [ ] Azonos vászon és alpha.
- [ ] Maszkon kívüli pixelek bitpontos védelme.
- [ ] Ismert zaj-, karc-, por- és színreferencia tesztképek.
- [ ] Golden image és vizuális regresszió.
- [ ] Csempézett/nem csempézett eredmény összevetése.
- [ ] Mobil és desktop teljesítmény és memória benchmark.
- [ ] A becslés és bizonytalanság egyértelmű UI-jelzése.
