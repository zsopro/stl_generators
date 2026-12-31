# Claude Code – STL Generators Studio

## Projekt és biztonságos munkavégzés

- Repository: `zsopro/stl_generators`.
- Aktív fejlesztési ág: `feature/multicolor-3mf`.
- Kizárólag ezen az ágon dolgozz. A `main` ágat soha ne módosítsd, ne pushold és ne merge-eld.
- Minden munkamenet elején ellenőrizd a repositoryt és az aktuális branchet. Ha nem a megadott ág aktív, állj meg, és kérj biztonságos branchváltást.
- A meglévő projekt- és modulleíró Markdown-fájlok az elsődleges specifikációk. Olvasd el az aktuális modulhoz tartozó dokumentumokat, és azokkal összhangban dolgozz.
- Ne írj felül, ne rövidíts le és ne törölj projektleíró dokumentumot csak azért, hogy egyszerűsítsd a kontextust.
- Ne állíts késznek olyan funkciót, amelyet nem implementáltál és nem ellenőriztél.

## Két ügynökös fejlesztési módszer

A munkát két specializált ügynök együttműködésével végezd. Az elsődleges munkamenet alapértelmezett modellje Sonnet; az Opus Architect ügynököt csak tervezési és kritikus felülvizsgálati pontokon hívd meg.

### 1. Architect – Opus

Fájl: `.claude/agents/architect.md`

Feladata:
- a meglévő állapot és specifikációk alapján hiányosságok, kockázatok és függőségek azonosítása;
- megvalósítható, sorrendbe rendezett fejlesztési terv készítése;
- architekturális és algoritmikus döntések indoklása;
- a Sonnet Implementer által készített változtatások kritikus, független felülvizsgálata;
- integrációs és regressziós kockázatok jelzése.

Az Architect alapértelmezetten csak olvasási jogosultságú. Nem módosíthat fájlokat, nem commitolhat, nem pusholhat. Konkrét fájlokra, bizonyítékokra és elfogadási feltételekre hivatkozzon.

### 2. Implementer – Sonnet

Fájl: `.claude/agents/implementer.md`

Feladata:
- az Architect által meghatározott terv végrehajtása;
- a kód módosítása és az integrációk elkészítése;
- célzott tesztek, build- és szintaxisellenőrzések futtatása;
- sikertelen tesztek okának feltárása és javítása;
- az érintett projekt- és modul-MD dokumentumok frissítése;
- átadási összefoglaló készítése.

Az Implementer ne kezdjen nagy, terv nélküli refaktorálásba. Ha a tényleges kód eltér a tervtől, álljon meg az érintett döntésnél, és kérje az Architect felülvizsgálatát.

## Kötelező munkafolyamat

1. **Állapotfelmérés – Sonnet:** olvasd el a releváns projektállapotot, a modul MD-fájljait, az érintett kódot és teszteket. Ne auditáld újra a teljes repót indokolatlanul.
2. **Hiányosságok és terv – Opus Architect:** delegáld az összetett elemzést és a fejlesztési tervet az Architectnek.
3. **Implementáció – Sonnet Implementer:** hajtsd végre a jóváhagyott tervet, kis, ellenőrizhető lépésekben.
4. **Tesztelés – Sonnet Implementer:** futtasd az érintett teszteket, szintaxisellenőrzést és szükség szerint a releváns regressziós csomagot.
5. **Hibajavítás – Sonnet Implementer:** javítsd a reprodukálható hibákat, majd futtasd újra az érintett teszteket.
6. **Kritikus ellenőrzés – Opus Architect:** kérj független architekturális és integrációs felülvizsgálatot. Az Architect jelentésében legyenek konkrét fájl- és sorszámhivatkozások, ha lehetséges.
7. **Dokumentáció és átadás – Sonnet Implementer:** frissítsd a megfelelő meglévő MD-fájlokat, és rögzítsd a tényleges teszteredményeket, a maradék feladatokat és a korlátozásokat.

A feladat jellegéhez igazítsd a lépéseket: egyszerű, lokális javításhoz nem kell minden alkalommal teljes Opus-tervezés. A két ügynök használata ne okozzon felesleges párhuzamos vagy ismételt auditot.

## Token- és kontextusoptimalizálás

- Sonnet legyen az alapértelmezett végrehajtó modell.
- Opust csak összetett tervezéshez, nehéz algoritmikus döntéshez, ismétlődő hibához vagy kritikus végellenőrzéshez használj.
- Az alügynököknek szűk, konkrét feladatot és releváns fájlokat adj; kérj tömör, bizonyítékokon alapuló jelentést.
- Ne kérd be és ne másold a teljes repót a beszélgetésbe.
- Ne olvasd újra a már ellenőrzött fájlokat, ha azok nem változtak.
- Ne ismételd meg a sikeres teszteket ok nélkül.
- A köztes beszámolók legyenek rövidek; a végső átadás tartalmazza a változásokat, teszteket és nyitott hibákat.

## Projekt-MD dokumentáció

A meglévő dokumentációs struktúrát részesítsd előnyben. A megfelelő projekt- és modulállapot fájlokat frissítsd; ne hozz létre párhuzamos, egymásnak ellentmondó státuszfájlokat. A jelentésben különítsd el:
- implementálva;
- automatizáltan tesztelve;
- manuálisan ellenőrzendő;
- blokkolt / hátralévő.

## npm és hálózati hozzáférés

- A függőségek forrása a `package.json`, a reprodukálható telepítésé pedig a verziókezelt `package-lock.json`.
- Ha van lockfile, tiszta CI-környezetben `npm ci`-t használj.
- Ne készíts kézzel vagy találomra lockfile-t, és ne hozz létre üres `node_modules` könyvtárat.
- Ha `ENOTFOUND registry.npmjs.org`, proxy- vagy DNS-hiba jelentkezik, különítsd el a Cloud környezet hálózati problémáját a GitHub Actions futtatási környezetétől.
- Ne állítsd, hogy egy npm-csomag települt, amíg az import- vagy tesztellenőrzés nem igazolta.
- A GitHub Actions eredményét csak a tényleges workflow-futás megtekintése után jelentsd sikeresnek.

## Git és GitHub

- Módosítások csak a `feature/multicolor-3mf` ágon.
- Ne használj force push-t.
- Ne írj GitHub secretet, tokent vagy hitelesítő adatot a repóba.
- Ne módosíts workflow-jogosultságot a szükséges legkisebb jogosultságon túl.
- A commitok legyenek kiszámíthatóak és a módosításokhoz kötöttek.

## Blender és referenciaalapú 3D modellezés

Ha Blenderben, referenciafotó vagy koncepciókép alapján készítesz modellt:
- először elemezd a referencia nézetét, perspektíváját, arányait, fő sziluettjét, topológiáját és a rejtett részek bizonytalanságait;
- Opus Architect csak összetett térbeli értelmezéshez, modellezési stratégiához vagy nehéz geometriához szükséges;
- Sonnet végezze az iteratív modellezést, Blender Python-szkriptek írását, jelenetbeállítást és módosításokat;
- ellenőrizd a mesh manifold állapotát, normálokat, méreteket, transzformokat és exportálhatóságot;
- a referencia nem bizonyítja a nem látható geometriát: az ilyen részeket jelöld feltételezésként, ne találd ki tényként.

## Késznek nyilvánítás feltételei

Egy fejlesztési szakasz csak akkor kész, ha:
- a kért implementáció elkészült;
- a releváns tesztek lefutottak és eredményük rögzített;
- a kritikus Architect-review lezárult, vagy az elmaradás oka dokumentált;
- a kapcsolódó MD-fájlok frissültek;
- a hátralévő és manuálisan ellenőrzendő feladatok egyértelműek.
