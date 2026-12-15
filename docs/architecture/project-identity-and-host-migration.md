# Projektazonosítás és önálló tárhelyes migráció

Státusz: architekturális követelmény  
Dátum: 2026-12-15

## 1. Végleges üzemeltetési cél

A STL Generators teljes alkalmazása a felhasználó saját tárhelyén fut. A GitHub kizárólag fejlesztési forráskód-tároló a migrációig; az éles weboldal nem igényel GitHub API-kapcsolatot, GitHub tokeneket vagy GitHub runtime szolgáltatást.

## 2. Fejlesztési források

| Projekt | Repository | Fejlesztési branch | Felelősség |
|---|---|---|---|
| STL Generators | `zsopro/stl_generators` | `feature/multicolor-3mf` | Alkalmazáskód, generátorok, szerkesztők, geometriai és gyártási modulok |
| Projektirányítás | `zsopro/project_separation_helper` | `All_project` | Projekt-, modul- és fájlazonosítók, registry, szabályzatok és validátor |

A két repository önálló fejlesztési egység marad. Nem kerül automatikus Git merge-re sor.

## 3. Integrációs alapelvek

- A stabil projektazonosító `PRJ-*`, a modulazonosító `MOD-*`, a fájlazonosító `FILE-*` formátumú.
- A forráskód és a központi registry külön felelősségi terület.
- A projektirányítási registry migrálható konfigurációként és adminisztratív szolgáltatásként; nem kell az alkalmazás kliensoldaláról GitHubon keresztül lekérni.
- A végleges rendszeren belüli kommunikáció belső modulimporttal, helyi API-val vagy közös adatbázis-sémával történhet, a későbbi szerverarchitektúra szerint.
- A runtime nem függhet a GitHub elérhetőségétől.

## 4. Javasolt későbbi tárhelystruktúra

A végleges struktúrát a hosting és build rendszer ismeretében kell véglegesíteni. Kiinduló, logikai felosztás:

```text
/application
  /platform                 # közös webes shell és navigáció
  /projects
    /stl-generators         # STL Generators termékmodulok
    /project-governance     # belső registry és adminisztratív szabályok
  /shared
    /contracts              # verziózott adat- és API-szerződések
    /identity               # projekt-, modul- és fájlazonosítók
  /server                   # szerveroldali szolgáltatások
  /storage                  # feltöltések és felhasználói projektek
  /tests
```

Ez javasolt logikai struktúra, nem a jelenlegi repository tényleges könyvtárainak automatikus átnevezése.

## 5. Migrációs sorrend

1. Forrásfájlok és assetek teljes leltára.
2. Eredet-, modul-, függőség- és reuse-besorolás bizonyítékokkal.
3. Közös adat-/modul-szerződések rögzítése.
4. Két projekt elkülönített célkönyvtárba vagy csomagba rendezése.
5. Importok, útvonalak, build- és konfigurációs hivatkozások átvezetése.
6. Szerveroldali konfigurációk és környezeti változók kialakítása; titkok nem kerülhetnek a repositoryba.
7. Teljes unit-, integration-, browser-, export- és deployment teszt.
8. GitHub runtime hivatkozások keresése és eltávolítása.
9. Biztonsági mentés, próbamigráció, visszaállítási teszt.
10. Éles átállás csak sikeres elfogadási kapu után.

## 6. Migrációs elfogadási feltételek

- Minden leltározott forrás és szükséges asset megvan a célrendszerben.
- Nincs feloldatlan, szükséges import vagy hiányzó runtime asset.
- A projekt-, modul- és fájlazonosítók megmaradnak.
- A két terület egymástól elkülöníthető és önállóan tesztelhető.
- Az integrált rendszer összes elfogadott tesztje sikeres.
- A weboldal GitHub elérés nélkül működik.
- A biztonsági mentésből visszaállítás sikeres.

## 7. Amit most nem szabad előre eldönteni

A tényleges könyvtárnevek, szervernyelv, adatbázis, belső API és build/deploy eszköz a tárhely műszaki korlátainak felmérésekor választható ki. A jelenlegi registry csak a későbbi migrációhoz szükséges identitásokat és bizonyítékokat rögzíti.
