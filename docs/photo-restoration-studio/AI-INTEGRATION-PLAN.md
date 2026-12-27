# Photo Restoration Studio – hibrid AI-integrációs terv
Ág: `feature/multicolor-3mf`

## Döntések
- Hibrid architektúra: a jelenlegi klasszikus JavaScript motor önállóan, offline AI nélkül is használható.
- Külső AI csak minden egyes feldolgozási menet előtt adott, külön felhasználói engedéllyel hívható.
- A böngésző kizárólag saját backend végpontot hívhat. Külső szolgáltatói API-kulcs, titok vagy közvetlen provider URL nem kerülhet klienskódba.
- A kép továbbítása HTTPS-en, az alkalmazás saját backendjén keresztül történik.
- A szolgáltató, adatfeldolgozási hely, megőrzési idő, törlési folyamat és felhasználási feltételek ellenőrzése kötelező az éles bekapcsolás előtt.
- A felhasználó számára a klasszikus feldolgozás mindig elérhető marad, és az AI-kimenet külön eredményként jelenik meg.

## Architektúra
1. UI: külön, alapértelmezetten kikapcsolt, egy feldolgozásra érvényes AI-engedély.
2. AI orchestration: A/B/C profilok, megszakítás, szolgáltatófüggetlen válaszszerződés.
3. Backend adapter: same-origin `POST /api/photo-restoration/ai`, multipart kép + profil.
4. Provider adapter (backend-only, következő szakasz): szolgáltatói hitelesítés, timeout, kvóta, költségkorlát, retry és naplózás kép-adat nélkül.
5. Quality gate: méret/alpha/kompozíció, védett régiók, sérült és ép régiók, bizonytalanság.
6. UI: AI eredmények elkülönítése a klasszikus A/B/C eredményektől, összehasonlítás, export és AI-becslés jelölése.

## A/B/C AI-profil
- A – Természetes: konzervatív sérülésjavítás, minimális arcrekonstrukció, nincs generatív kitöltés.
- B – Professzionális: kiegyensúlyozott javítás, közepes részletjavítás, nincs generatív kitöltés.
- C – Részletes: erősebb javítás, generatív kitöltés engedélyezhető, minden becsült részlet külön jelölendő.
A védelmi kapuk mindhárom profilon azonosan kötelezőek; a C profil sem írhatja felül az arc-/tartalomvédelmet.

## Backend válaszszerződés (v1)
```json
{"schemaVersion":1,"provider":"provider-id","retention":"policy-reference","variants":[{"id":"A","image":{"mimeType":"image/png","data":"base64"},"estimatedRegions":[],"warnings":[]}]}
```
Az éles adapternek a méretkorlátot, MIME-t, dimenziót és payloadméretet ellenőriznie kell. A fenti kliens első integrációs iterációban csak a szerződést validálja; képadat dekódolása és minőségkapu a következő lépés.

## Szakaszok
- AI-01 – Architektúra, beleegyezési kapu, profilok, backend kliensszerződés és unit tesztek. Első implementáció.
- AI-02 – Backend szolgáltatás és titokkezelés; provider kiválasztása és integráció.
- AI-03 – Sérülésjavító és inpainting modell.
- AI-04 – Arcrestaurálás és identitásvédelmi ellenőrzés.
- AI-05 – Objektumszintű színezés és becslésjelölés.
- AI-06 – Super-resolution, méret- és memóriahatárok.
- AI-07 – Kimeneti minőségkapu, A/B/C összehasonlítás, export/manifest.
- AI-08 – adatvédelmi, költség-, mobil/asztali, biztonsági és teljes regressziós elfogadás.

## Élesítés előtti blokkolók
- AI-szolgáltató kiválasztása és licenc/kereskedelmi feltételeinek vizsgálata.
- Backend infrastruktúra és titokkezelés; a jelenlegi statikus GitHub Pages környezet önmagában nem futtat backend API-t.
- Adatfeldolgozási tájékoztató, szolgáltatói adatmegőrzés, régió, törlés és esetleges alfeldolgozók ellenőrzése.
- Képmérethatár, díjplafon, felhasználói kvóta és visszaélés elleni védelem.
- Valós fotós golden corpus, emberi vizuális elfogadás és regressziós minőségkapu.

## Állapot
AI-01 kliensoldali szerződés és beleegyezési kapu implementálva. Még nincs bekötve éles szolgáltató vagy backend; az AI-funkció nem tekinthető működőnek, amíg AI-02..AI-08 nincs végrehajtva.
