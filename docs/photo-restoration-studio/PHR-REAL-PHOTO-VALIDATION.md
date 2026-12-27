# PHR – valós fotós smoke teszt és elfogadási jegyzőkönyv

Dátum: 2026-12-27  
Ág: `feature/multicolor-3mf`

## Tesztforrás

A felhasználó által ebben a munkamenetben megadott fénykép helyben került megvizsgálásra. A személyes fotó NEM került a repositoryba, tesztfixture-be vagy CI artifactba.

- Méret: 1322 × 1536 px
- Színmód: RGB
- Típus: régi fekete-fehér portréfotó fényképezett/keretezett reprodukciója
- Látható jelenségek: alacsony helyi élesség, szemcsézettség, tónusfakulás, kisebb foltok/sérülések, valamint a fotó körüli világos keret és a képernyő/felület szélei.
- Szürkeárnyalatos percentilisek (1/50/99): 18 / 84 / 226
- 1–99 percentilis közötti dinamikatartomány: 208
- Laplace-variancia: 53.73 (csak élességi proxy, nem abszolút minőségi osztályzat)
- Canny élpixelek aránya: 1.61%

## Mit bizonyít ez a próba?

Ez a fájl valós fényképes bemeneti smoke teszt, de NEM ground-truth Golden Corpus pár: nincs hozzá ugyanarról a fotóról sérülés előtti, tiszta referencia és pixelpontos sérülésmaszk. Ezért a restaurálási MAE-javulás és az ép képrészek torzulása ebből a képből önmagában nem számítható ki hitelesen.

A fotó tartalmazza a fénykép környezetét is. Automatikus crop vagy perspektíva-javítás jelenleg nem része a pipeline-nak; ezeket tilos a restaurálás közben észrevétlenül módosítani. A képarány és a vászonméret megőrzése ellenőrizhető, de a portré tartalmának szemantikai azonosságát csak kézi felülvizsgálat igazolhatja.

## Biztonsági követelmények a valós fotós teszthez

1. A/B/C eredmény az eredeti kép méretét és pixelrácsát tartsa meg.
2. A kézzel védett arc-/tartalomrégiók pixelpontosan maradjanak változatlanok.
3. Ne legyen automatikus arc-újragenerálás vagy nem ellenőrzött szemantikus kitöltés.
4. A sérülésmaszk csak jelöltterület; a javítás nem állíthatja bizonyíték nélkül, hogy a sérülés eltűnt.
5. A színezés minden esetben becslésként legyen jelölve; a felhasználó által beállított osztályszín legyen visszaolvasható a manifestből.
6. A túl nagy vagy bizonytalan sérülésnél a rendszer hagyja érintetlenül a területet, és jelezze az elutasítást.
7. A felhasználói fényképet csak kifejezett külön engedéllyel szabad tartós tesztadatként megőrizni.

## E munkamenetben elvégzett ellenőrzések és módosítások

- Valós fotó betöltése és lokális képi diagnosztikai mérőszámok rögzítése.
- Interaktív A/B/C előtte–utána nézet: csúszka, variánsválasztó, nagyítás és pásztázás.
- A kézi színmaszkhoz színválasztó hozzáadása; a választott RGB paletta a pipeline-nak továbbítódik.
- Restaurálási manifest JSON-exportja a variánsok minőségi/repair/metrics adataival.
- Patch Repair hibajavítása: nulla elfogadott exemplar esetén a művelet többé nem jelenti tévesen sikeresnek a javítást.
- Regressziós teszt a Patch Repair hamis pozitív elfogadásának kizárására.

## Nyitott validációs pontok

- Jogtisztán felhasználható, tiszta referenciafotók és hozzájuk tartozó szintetikus sérülésmaszkok gyűjteménye.
- A/B/C vizuális kalibráció többféle textúrájú és tónusú valós fotón.
- Patch Repair paraméterkalibráció és emberi vizuális elfogadás.
- A csempézett feldolgozás bekötése a fő pipeline-ba; az önálló tile helper megléte még nem bizonyítja a teljes pipeline memóriabiztonságát.
- Mobil/asztali Chromium és további böngészők valódi automatizált tesztje.
- Automatikus arc-/szemantikus felismeréshez külön, ellenőrizhető detektor és felhasználói jóváhagyási folyamat szükséges; jelenleg az adapter csak detektoreredményt fogad.
- A kézi színmaszk ecsetes kijelölése működik, de a komplex objektumhatárokhoz finom kijelölési eszközök és maszkjavító műveletek később indokoltak.

## Státusz

A valós fotó diagnosztikai smoke tesztje megtörtént. A fotó nem bizonyít restaurálási pontosságot ground truth hiányában. A kódmódosítások CI-ellenőrzése a GitHub Actions eredményének beérkezése után tekinthető igazoltnak.
