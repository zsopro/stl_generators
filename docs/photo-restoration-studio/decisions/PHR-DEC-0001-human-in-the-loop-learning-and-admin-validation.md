# PHR-DEC-0001 – Emberi jóváhagyású tanulás és adminisztrátori validáció

- **Döntésazonosító:** PHR-DEC-0001
- **Dokumentumverzió:** 1.0.0
- **Állapot:** ELFOGADVA
- **Dátum:** 2026-12-27
- **Projekt:** Photo Restoration Studio 2.0
- **Célág:** `feature/multicolor-3mf`
- **Tulajdonosi jóváhagyás:** a projekt tulajdonosa
- **Hatókör:** PHR Learning Engine, Diagnostic Validation Engine, tanulóadat-kezelés, adminisztrációs hozzáférés és emberi döntési folyamat

## 1. Döntés röviden

A PHR 2.0 példákból tanuló restaurálási rendszere **emberi visszajelzéssel vezérelt (human-in-the-loop)** működést használ. A rendszer több diagnosztikai és restaurálási jelöltet készíthet, mérhet és rangsorolhat, de a tanulási adatbázisba kerülő, felhasználó által jóváhagyott „legjobb eredményt” az adminisztrátor/tulajdonos választja ki vagy hagyja jóvá.

A Diagnostic Validation Engine külön adminisztrációs eszköz. Nem része a normál, nyilvános felhasználói navigációnak. Ideiglenesen külön admin útvonalról érhető el; a látható link eltávolítható, de a hozzáférést ettől függetlenül szerveroldali vagy az alkalmazás megbízható hitelesítési rétegében ellenőrzött admin jogosultság védi. A rejtett URL önmagában nem hozzáférés-védelem.

A felhasználó által feltöltött jelenlegi **41 kép mindegyike felhasználható a tanulóadatbázisban**. Ebből a 41 képből nem tartunk vissza vak tesztkészletet. A később feltöltött képek is hozzáadhatók, a források és az adatverziók visszakövethetőségével.

## 2. Emberi döntési folyamat

Minden kép és restaurálási feladat a következő lépéseken halad át:

1. **Eredeti forrás rögzítése:** változatlan, csak olvasható eredeti; egyedi case ID, fájlhash, formátum- és metaadatok.
2. **Automatikus diagnosztika:** a PHR sérüléstípusokat, régiókat/maszkokat, súlyosságot és bizonyosságot becsül. A bizonytalan felismerést bizonytalanként jelöli, nem tényként.
3. **Diagnosztikai felülvizsgálat:** az adminisztrátor megtekintheti és javíthatja a sérüléscímkéket, a maszkokat, a régiókat és a súlyosságot. Az eredeti gépi diagnózis és minden módosítás megmarad az előzményekben.
4. **Jelöltváltozatok előállítása:** a PHR több algoritmust/paraméterezést futtathat külön jelöltként (például A/B/C/D). Minden jelölt azonosítható algoritmus- és paraméterverziót, bemeneti szülőverziót, futási naplót és QA-méréseket kap.
5. **Összehasonlítás:** eredeti és jelöltek egymás mellett, nagyítással, váltott/overlay nézettel és régiók szerinti összehasonlítással vizsgálhatók.
6. **Emberi értékelés:** az adminisztrátor minden jelöltet minősíthet: „jóváhagyom”, „részben jó / további javítás kell”, „elutasítom”, „nem értékelhető”. Kiválaszthat egy jelöltet, több jelöltet megőrizhet különböző célokra, vagy jelezheti, hogy egyik sem megfelelő.
7. **Tanulási rekord:** a kiválasztás, az indoklás, a diagnózis korrekciója, a negatív mellékhatás és az összes alternatív próbálkozás is rögzül.
8. **Adaptív ajánlás:** a korábbi esetek később hasonló bemeneteknél algoritmus- és paraméterajánlást adhatnak. Az ajánlás nem jelent automatikus elfogadást.
9. **Végső alkalmazás:** automatikus elfogadás csak külön, bizonyítottan biztonságos, feladatspecifikus QA-szabályok mellett engedhető; bizonytalan vagy ellentmondó eredmény adminisztrátori/felhasználói jóváhagyást igényel.

A felhasználó/tulajdonos tehát nem pusztán visszajelzést ad: ő választja ki, hogy az adott feladatban melyik eredményt tekinti megfelelőnek. A rendszer ettől külön kezeli az objektív technikai metrikákat és a szubjektív vizuális preferenciát.

## 3. Diagnosztikai referencia és pontosság

- A gépi diagnózis nem használható saját maga igazolására.
- Az adminisztrátor által ellenőrzött címke/maszk lesz az adott eset emberileg ellenőrzött referenciája; az eredeti automatikus diagnózis változatlanul megőrzendő.
- A címkéknél rögzíteni kell az értékelő személy/folyamat szerepét, dátumot, címkeverziót, bizonyosságot és vitatott részeket.
- A 41 feltöltött kép tanulásra használható, ezért az ezeken mért eredmény nem nevezhető független, vak teszteredménynek.
- A diagnosztika független értékeléséhez később külön, tanulásba nem kevert képek, szakértőileg/emberileg címkézett referenciaanyag, valamint ismert ground-truth-tal előállított szintetikus degradációs tesztek szükségesek.
- A metrikákat feladatonként és sérüléstípusonként kell jelenteni: precision, recall, F1, hamis pozitív/negatív arány, régió-IoU/Dice, súlyossági eltérés és bizonyosságkalibráció. Kis mintánál a darabszámokat és bizonytalanságot is közölni kell; egyetlen összesített százalék nem elegendő.
- A rendszer különböztesse meg: gépi becslés, emberileg ellenőrzött címke, szintetikus ground truth és külső referencia.

## 4. Adminisztrációs hozzáférés

A Diagnostic Validation Engine külön adminfelületként készül.

- Tervezett útvonal: `/admin/photo-restoration/diagnostic-validation`.
- Nem jelenik meg a normál felhasználói menüben.
- Ideiglenes adminlink vagy közvetlen útvonal használható a fejlesztés/kalibráció idején.
- A link eltávolítása nem helyettesíti a hitelesítést és jogosultság-ellenőrzést.
- Minden admin API-műveletet, adatletöltést, exportot és módosítást jogosultság-ellenőrzés véd.
- A jogosulatlan hozzáférés megtagadandó; a kliensoldali elrejtés önmagában nem elegendő.
- A funkció konfigurációval letiltható, illetve később kizárólag adminisztrátori eszközként megtartható.
- A diagnosztikai képek és személyes fotók alapértelmezésben helyben/magán tárhelyen maradnak; külső szolgáltatásba továbbítás csak külön, kifejezett hozzájárulással történhet.

## 5. Tanulási és verziózási szabályok

- Az eredeti képfájl soha nem módosítható felül.
- Minden diagnózis, maszk, javítási jelölt, emberi döntés, algoritmus és tanulási rekord verziózott.
- Minden rekord tartalmazzon stabil azonosítót, schema versiont, forrás- és szülőverziót, algoritmusazonosítót/verziót, paramétereket, futási időt, QA-metrikákat és döntési állapotot.
- Sikertelen próbálkozásokat is meg kell őrizni, a hiba/mellékhatás és rollback okával.
- Az emberi jóváhagyás nem írhatja át a nyers mérési adatokat; külön értékelési eseményként tárolandó.
- A tanulás első szakasza esetalapú visszakeresés és rangsorolás. Későbbi modell vagy adaptív rangsoroló csak verziózott tanulási adatokkal, benchmarkkal és regressziós kapuval vezethető be.
- A tanuló rendszer nem írhatja át észrevétlenül az algoritmus implementációját vagy paramétereit.
- Új algoritmus-/rangsorverzió csak összehasonlító értékelés után aktiválható; romláskor visszaállás szükséges.

## 6. 41 képes induló adatállomány

- A jelenleg feltöltött 41 kép mindegyike tanulóadatként felhasználható.
- A képek egy közös, vegyes mappából érkezhetnek; a kategorizálás a diagnosztika és az emberi ellenőrzés feladata.
- A forrásfájlokat változatlanul kell megőrizni; a feldolgozási másolatok és a címkék külön tárolandók.
- A 41 képen végzett tanulási és fejlesztési mérés nem független általánosítási bizonyíték.
- A később feltöltött képek hozzáadhatók, de a tanulás előtti és utáni adatverziókat, valamint az adott algoritmus/rangsor értékelési eredményeit meg kell őrizni.
- A független vak tesztkészletet később új, a tanulásban nem használt képekből kell létrehozni; a tesztcímkéket a kiértékelésig el kell különíteni.

## 7. Elfogadási kritériumok a későbbi implementációhoz

A döntés akkor tekinthető implementáltnak, ha az alábbiak mindegyike tesztelt:

1. A 41 kép külön case rekordként importálható, hash-ellenőrzéssel és eredetvédelemmel.
2. A gépi diagnózis és az emberi címke egymástól elkülönülten tárolható.
3. A sérülésmaszk, súlyosság és bizonyosság kézzel felülvizsgálható.
4. Több restaurálási jelölt reprodukálhatóan előállítható és összehasonlítható.
5. Az adminisztrátor jóváhagyhat, elutasíthat, részlegesnek jelölhet, újrapróbálást kérhet, vagy minden jelöltet elutasíthat.
6. Minden döntés és próbálkozás visszakövethető és verziózott.
7. A tanuló/rangsoroló csak a jóváhagyott rekordokat használja pozitív preferenciaként, a negatív visszajelzéseket pedig ellenpéldaként kezeli.
8. A normál felhasználói menü nem mutat adminfunkciót.
9. A védett adminútvonal és az adat/API-műveletek jogosultságtesztje sikeres; a közvetlen URL nem kerülheti meg a védelmet.
10. A tanulóadatbázisban szereplő 41 kép nem jelenik meg független vak tesztként.
11. Új, különálló tesztképeken mérhető a diagnosztikai és algoritmusválasztási teljesítmény.
12. Minden változás után célzott teszt, regresszió és dokumentációfrissítés készül.

## 8. Verziótörténet

| Verzió | Dátum | Változás | Állapot |
|---|---|---|---|
| 1.0.0 | 2026-12-27 | Első elfogadott döntés: emberi jóváhagyás, 41 kép tanulási felhasználása, külön admin Diagnostic Validation Engine, valódi hozzáférés-védelem és verziózott tanulás | ELFOGADVA |

## 9. Kapcsolódó dokumentumok

- `../PHR-2.0-ROADMAP.md`
- `../PHR-2.0-IMPLEMENTATION-STATUS.md`
- `../2.0 szakaszok.md`

**Megjegyzés:** ez a dokumentum elfogadott architekturális döntést rögzít. Nem állítja, hogy a Learning Engine, a Diagnostic Validation Engine vagy az adminfelület már implementálva van. A megvalósítási állapotot kizárólag a státuszdokumentum és a sikeres tesztek igazolhatják.
