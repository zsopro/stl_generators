# G – Lézeres gyártási folyamat és ellenőrzés

**Aktív ág:** `feature/multicolor-3mf`  
**Állapot:** első, tesztelhető gyártás-előkészítő pipeline és kezelői biztonsági kapu integrálva; teljes fizikai gyártási elfogadás még nyitott.

## Implementált útvonal
- `Vector Document v9` → `generateToolpaths()` → `validateToolpathResult()` / `measureToolpathResult()` → Manufacturing Job v1 → preflight → SVG vagy gépfüggetlen toolpath JSON.
- Gép- és anyagprofil explicit módon menthető, aktiválható, több profil között váltható és törölhető.
- A preflight ellenőrzi a munkaterületet, műveleti módot, sebességet, teljesítményt, menetszámot, toolpath geometriát és forrás hash-t.
- A négy kezelői biztonsági visszaigazolás kötelező; hiányuk exportblokkolást okoz.
- A preflight frissességét export előtt újraellenőrzi a forrás hash, a gép-/anyagprofil és a biztonsági állapot alapján.
- A M14 böngészős teszt ellenőrzi a blokkolt és engedélyezett útvonalat.

## Biztonsági határ
A visszaigazolások nem szenzoradatok. Nincs közvetlen gépvezérlés, hardveres interlock, füstérzékelő-integráció vagy automatikus tűzfelügyelet. Ismeretlen vagy nem validált anyaghoz nem szabad lézerparamétert kitalálni.

## Nyitott feladatok
1. Gyártónkénti postprocessor adapterek és dokumentált paraméterprofilok.
2. Független SVG/toolpath fájl-visszaolvasó és geometriai ellenőrzés.
3. Valós gépen végzett, anyagonkénti vágási/gravírozási próba és paraméterkalibráció.
4. Mobil/desktop valós eszközös kezelhetőség és vészleállítási eljárás felhasználói tesztje.
5. A G szakasz csak dokumentált postprocessor-, valós gép- és anyagpróba után zárható le.
