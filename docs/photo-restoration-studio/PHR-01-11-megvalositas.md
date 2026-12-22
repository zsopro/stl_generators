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
| PHR-06 | Csempézett feldolgozás, Worker | Overlap-alapú csempéző feldolgozó és Worker belépő elkészült; Worker/UI integráció és nagyméretű benchmark még szükséges |
| PHR-07 | Részletes javítás | Ecsetes javítómaszk és maszkolt mediánjavító motor elkészült; külön UI és entitlement-integráció még szükséges |
| PHR-08 | Szakértői szerkesztés | Nem roncsoló rétegmodell és undo/redo core elkészült; teljes interaktív szerkesztő UI még szükséges |
| PHR-09 | Export és projektmanifest | PNG export és reprodukálható feldolgozási manifest |
| PHR-10 | Regresszió és elfogadási tesztek | Automatizált determinisztikus tesztcsomag |
| PHR-11 | Hozzáférés, termékhatárok, kiadási keményítés | AUTO/DETAIL/EXPERT/AI entitlement szerződés, AI explicit consent |

## Algoritmikus korlátok – kötelezően látható

A jelenlegi, AI nélküli implementáció valódi képpontműveleteket végez. Nem állítja, hogy tökéletesen rekonstruál karcolást, eltüntet tükröződést vagy szemantikailag helyes színeket állít elő. A sérülésmaszk heurisztikus jelöltmaszk; az automatikus színezés tónusalapú becslés. Az eredmény minden esetben ugyanazon vászonméreten készül, nincs crop/zoom/perspektívamódosítás.

Arcazonosságot megőrző szemantikai modell nincs a klasszikus feldolgozásban. Ezért a rendszer nem végez arcátalakítást, szépségretust vagy arcgenerálást. Bizonytalan rekonstrukciót nem szabad bizonyított eredeti részletként kommunikálni.

## PHR-06–08 további integrációs feladatok

A csempéző API jelenleg önálló, tesztelt feldolgozó, a fő automatikus pipeline még nem delegál minden operátort erre az API-ra. A részletes javítómaszk és az ExpertDocument core rendelkezésre áll, de a fő Studio felületen nincs teljes ecsetes/rétegkezelő UI. A hozzáférési kapu a szolgáltatási belépési ponton alkalmazandó, és a következő integrációs körben kell az editor adapterekbe is bekötni.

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


## Színezési alapelv és korlát

A szürkeárnyalatos intenzitás önmagában nem tartalmazza az eredeti színárnyalatot: több eltérő szín azonos vagy közeli szürkeszintre képeződhet le. A tónus alapján történő színezés ezért nem visszafejtés, hanem becslés. A rendszer a következő módszereket külön képességként kezelje: (1) tónusvezérelt palettaszínezés, (2) szemantikai/tárgykörnyezeti színbecslés, (3) referenciafotó vagy felhasználói színminta átvétele, (4) opcionális AI-színbecslés. Minden színezett eredményen jelezni kell, hogy a szín becsült, nem bizonyított eredeti adat. A színezés nem módosíthatja a geometriai kompozíciót.

## A teljes értékű sérülésjavítás további elfogadási feltételei

- Sérüléstípusonkénti felismerés: karc, repedés, gyűrődés, por/folt, fakulás, szakadás és hiányzó képrész.
- Pontos, szerkeszthető maszk; ép képrészek automatikus védelme és maszkhatár-ellenőrzés.
- Textúra-, él-, tónus- és mintázatfolytonosságot figyelembe vevő lokális rekonstrukció; nagy hiányoknál több alternatíva és becslésjelzés.
- Kézi ecsetes maszk-korrekció, nagyítás/pásztázás, előtte-utána összehasonlítás, lokális visszavonás.
- Confidence/uncertainty térkép, amely a bizonytalan rekonstruált területeket megjelöli.
- Golden/reference képkészlet különböző sérüléstípusokkal, ismert maszkokkal és vizuális regresszióval.
- A vászonméret, képarány, crop, forgatás, perspektíva és pixelkoordináta-geometria megőrzésének automatikus ellenőrzése.

A hiányzó információ nem állítható vissza biztosan. A rekonstruált tartalmat becsült pótlásként kell megjeleníteni, nem az eredeti részlet hiteles visszaállításaként.

## Arcazonosság-védelem – szükséges további munka

- Arcdetektálás és stabil arckulcspontok (szemek, szemöldök, orr, száj, állkapocs, arcforma) meghatározása.
- Arcmaszk és környező védősáv, amely korlátozza az agresszív javítást és élesítést.
- Forrás és eredmény geometriai összevetése; arány-, pozíció- és kulcspont-eltérés küszöbértékei.
- Opcionális, helyben futó arcazonosság-embedding összehasonlítás, kizárólag védelmi minőségkapuként, arcgenerálás nélkül.
- Bizonytalanság esetén automatikus visszautasítás vagy emberi jóváhagyás; külön arcazonossági regressziós tesztkészlet.

A klasszikus PHR motor jelenleg nem tartalmaz szemantikai arcazonosság-ellenőrzést. A jelenlegi geometriai vászonvédelem nem bizonyítja, hogy egy arc felismerhető azonossága változatlan maradt.

## PHR-08 szakértői szerkesztő – webes költözéskor aktiválandó

Állapot: **ELŐKÉSZÍTVE / KÉSŐBB FIZETŐS / UI MÉG NINCS**. A jelenlegi műhelyfelületen csak tájékoztató jelölés látható; nincs bekapcsolt szerkesztő és nincs fizetési folyamat. A weboldalra költözéskor vissza kell térni a teljes interaktív felület megvalósítására és a szerveroldali jogosultságkezelésre.

Tervezett szerkesztő: réteglista és rétegtípusok; ecset/maszk; lokális javítóeszközök; nagyítás és pásztázás; előtte-utána nézet; nem roncsoló műveleti verem; undo/redo; réteg láthatóság/átlátszóság; projektmentés és visszatöltés; export; billentyűzetes és mobil érintéses vezérlés. A meglévő ExpertDocument core-t adapteren keresztül kell a felülethez kötni. A fizetős státusz backend entitlementtel védendő, kliensoldali jelölés önmagában nem hozzáférés-védelem.
