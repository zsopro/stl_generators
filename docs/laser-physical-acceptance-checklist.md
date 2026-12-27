# Lézeres fizikai elfogadás és kalibrációs jegyzőkönyv

**Állapot:** kitöltendő, helyszíni elfogadási dokumentum. A szoftveres teszt nem helyettesíti a fizikai géppróbát.

## 1. Gép és környezet azonosítása

- Gép gyártó / típus / sorozatazonosító: [kitöltendő]
- Vezérlő és firmware-verzió: [kitöltendő]
- Lézer típusa és névleges teljesítménye: [kitöltendő]
- Munkaterület (mm): [kitöltendő]
- Operációs rendszer / böngésző / eszköz: [kitöltendő]
- Dátum, kezelő, felügyelő: [kitöltendő]
- Kalibráló műszer / ellenőrzés érvényessége: [kitöltendő]

## 2. Kötelező biztonsági kapuk

Minden pontot a gép gyártói kézikönyve szerint, működő állapotban kell ellenőrizni. Hiányzó vagy bizonytalan pont esetén a próba **nem indítható el**.

- [ ] Vészleállító hozzáférhető, működését dokumentáltan ellenőrizték.
- [ ] Burkolat és ajtókapcsoló / hardveres interlock működik; a nyitás a gyártói előírás szerint tiltja a lézer működését.
- [ ] Füstelszívás és szűrés megfelelően működik; légáram / szűrőállapot ellenőrzött.
- [ ] Tűzoltó eszköz elérhető és alkalmas a helyi kockázatra; felügyelet biztosított.
- [ ] Air-assist / hűtés / hővédelem a gép kézikönyve szerint működik.
- [ ] Anyagazonosítás megtörtént; ismeretlen, klórtartalmú vagy más tiltott anyag nincs a munkatérben.
- [ ] Optika, fókusz, mechanika, földelés és kábelezés ellenőrzött.
- [ ] A gép nullpontja, tengelyiránya és munkaterület-határai kis teljesítményű, lézer nélküli mozgáspróbával igazoltak.
- [ ] A kezelő ismeri a leállítási és tűzeseti eljárást.

**Biztonsági kapu eredménye:** [PASS / FAIL]  
**Eltérés / javító intézkedés:** [kitöltendő]

## 3. Gépkoordináta és G-code kompatibilitás

Minden vezérlőprofilnál külön rögzítendő. A Marlin és GRBL M3/M4/M5 viselkedése firmware-függő; a GRBL dinamikus raszter módhoz a vezérlő lézermód-beállítását (jellemzően `$32=1`) a firmware kézikönyvével és tényleges gépen kell igazolni. A szoftver által generált fájl önmagában nem igazolja a kompatibilitást.

| Ellenőrzés | Elvárt eredmény | Mért / megfigyelt eredmény |
|---|---|---|
| Egység (mm/inch) | A profilnak megfelelő | [kitöltendő] |
| Abszolút / relatív koordináta | A profilnak megfelelő | [kitöltendő] |
| X/Y tengelyirány | Helyes, dokumentált | [kitöltendő] |
| Origó és homing | Ismételhető | [kitöltendő] |
| S-tartomány / firmware maximum | Kézikönyvvel igazolt | [kitöltendő] |
| M3 / M5 | Állandó teljesítményű lézer be/ki igazolt | [kitöltendő] |\n| M4 / dinamikus teljesítmény | GRBL/firmware dinamikus mód engedélyezett, pixel-S parancsok igazoltak | [kitöltendő] |
| Rapid mozgás lézer nélkül | Igazolt | [kitöltendő] |
| Programvégi lézer-off állapot | Igazolt | [kitöltendő] |
| Vészleállítás / ajtónyitás | Hardveresen megszakít | [kitöltendő] |

## 4. Anyagkalibrációs mátrix

Minden anyaghoz külön, a gyártó által engedélyezett és a gép kézikönyve szerint biztonságos tesztmintán kell kalibrálni. **Ne használj más anyagból átvett vagy találomra választott teljesítmény-/sebességértékeket.**

| Anyag / gyártó / típus | Vastagság (mm) | Művelet | Profilverzió | Próbaazonosító | Eredmény / megjegyzés |
|---|---:|---|---|---|---|
| [kitöltendő] | | Vágás | | | |
| [kitöltendő] | | Gravírozás | | | |
| [kitöltendő] | | Vonaljelölés | | | |

Minden próba rekordjához rögzítendő: anyag gyártói adatlapja, vastagságmérés, lencse/fókusz, fókusztávolság, air-assist, elszívás, firmware, gépprofil, anyagprofil, tényleges beállítások, próbafájl hash, eredményfotó, méreteltérés, vágási teljesség, élminőség és kezelői jóváhagyás.

## 5. Elfogadási döntés

- [ ] Biztonsági kapuk teljesültek.
- [ ] Gépkoordináták és firmware-parancsok igazoltak.
- [ ] Anyagonkénti vágási/gravírozási próbák dokumentáltak.
- [ ] Független fájl-visszaolvasás és geometriai ellenőrzés sikeres.
- [ ] Hibák és eltérések lezárva.
- [ ] Kezelő és felelős jóváhagyta.

**Végső döntés:** [ACCEPT / CONDITIONAL / REJECT]  
**Nyitott kockázat / korlátozás:** [kitöltendő]  
**Felelős aláírása és dátuma:** [kitöltendő]

## 6. Korlátok

- Ez a dokumentum nem tanúsít gépet, firmware-t, burkolatot, elszívót vagy tűzvédelmi rendszert.
- A szoftveres kezelői visszaigazolások nem szenzorok és nem hardveres reteszek.
- Fizikai próbát csak megfelelően képzett kezelő, felügyelet mellett, a gép és az anyag gyártói biztonsági előírásai szerint végezhet.
- Ha egy anyag vagy firmware képessége nem igazolt, a hozzá tartozó gyártási profil nem aktiválható.
