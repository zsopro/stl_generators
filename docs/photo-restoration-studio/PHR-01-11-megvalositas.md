# PHR-01–PHR-11 – megvalósítási és elfogadási dokumentáció

Dokumentumazonosító: PHR-SPEC-011  
Modul: PHR-MODULE-001 · Photo Restoration Studio  
Alap: PHR-SPEC-000 · PHR-ARCH-001 · PHR-MANIFEST-001  
Ág: feature/multicolor-3mf

## Szakaszok és tényleges státusz

| Szakasz | Tartalom | Ebben a kiadásban |
|---|---|---|
| PHR-01 | Forráskép-diagnosztika, képi statisztika, sérülésjelölt-térkép | Klasszikus diagnosztikai modul elkészült |
| PHR-02 | AI nélküli javítási pipeline, A/B/C | Tónusnormalizálás, mediánszűrés, élesítés, három variáns |
| PHR-03 | Színezés | Determinisztikus, visszafogott tónusbecslés; nem szemantikus színező |
| PHR-04 | Kompozíció- és azonosságvédelem | Vászonméret-invariáns, pixel-eltérés térkép; arcazonosság szemantikai védelme még korlátozott |
| PHR-05 | Quality Gate és referenciaadat | Geometriai kapu és diagnosztikai jelentés; arany standard képkészlet külön felveendő |
| PHR-06 | Csempézett feldolgozás, Worker | Worker protokoll és háttérfeldolgozó belépő elkészült; memóriakorlátos csempézés további optimalizálást igényel |
| PHR-07 | Részletes javítás | Jogosultsági határ előkészítve; részletes maszk-/ecsetes UI nem része a kész automatikus motornak |
| PHR-08 | Szakértői szerkesztés | Jogosultsági határ előkészítve; teljes réteg-/maszk-/history editor további kiadás |
| PHR-09 | Export és projektmanifest | PNG export és reprodukálható feldolgozási manifest |
| PHR-10 | Regresszió és elfogadási tesztek | Automatizált determinisztikus tesztcsomag |
| PHR-11 | Hozzáférés, termékhatárok, kiadási keményítés | AUTO/DETAIL/EXPERT/AI entitlement szerződés, AI explicit consent |

## Algoritmikus korlátok – kötelezően látható

A jelenlegi, AI nélküli implementáció valódi képpontműveleteket végez. Nem állítja, hogy tökéletesen rekonstruál karcolást, eltüntet tükröződést vagy szemantikailag helyes színeket állít elő. A sérülésmaszk heurisztikus jelöltmaszk; az automatikus színezés tónusalapú becslés. Az eredmény minden esetben ugyanazon vászonméreten készül, nincs crop/zoom/perspektívamódosítás.

Arcazonosságot megőrző szemantikai modell nincs a klasszikus feldolgozásban. Ezért a rendszer nem végez arcátalakítást, szépségretust vagy arcgenerálást. Bizonytalan rekonstrukciót nem szabad bizonyított eredeti részletként kommunikálni.

## Futtatás

- `npm run test:photo-restoration`
- `npm run test:photo-restoration-engine`

A browser pipeline `photo-restoration-studio/core/pipeline.js` belépési ponttal használható. A UI a `ui/controller.js` vezérlőt tölti be.

## Entitlement szerződés

- `photo.auto`: ingyenes automatikus javítás.
- `photo.detail`: fizetős részletes javítási szolgáltatás.
- `photo.expert`: fizetős szakértői szerkesztés.
- `photo.ai-assist`: opcionális AI-kiegészítés, külön explicit hozzájárulással.

Ez kliensoldali jogosultsági kapu és termékhatár. Valódi fizetési jogosultságot és szerveroldali ellenőrzést csak backend/API integráció tehet biztonságossá; böngészőoldali entitlement önmagában nem tekinthető fizetési védelemnek.

## Elfogadási megjegyzés

Ez a kiadás a klasszikus automatikus motor első működő, helyben futó változata. Nem minősül a felhasználó által megadott referenciafotókhoz mért fotórestaurálási minőségi célszint igazolásának. Ehhez jóváhagyott referencia-adatkészlet, vak összehasonlító értékelés és emberi elfogadás szükséges.
