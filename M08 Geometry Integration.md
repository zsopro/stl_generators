# M08 – 2D/3D Geometry Integration

**Státusz: ELŐKÉSZÍTÉSI JAVASLAT – implementáció nem indult.**
**Függőség: M07 Vector Engine lezárása.**
**Döntési megjegyzés:** a repository korábbi dokumentációjában nem volt külön M08 specifikáció. Ez a dokumentum a jelenlegi M07 Geometry Core, a Parametric 3D Studio és a Manifold 3D kernel meglévő képességei alapján készített javaslat; a pontos scope a felhasználó jóváhagyásával válik végleges fejlesztési szerződéssé.

## 1. Cél

A közös 2D Vector Engine geometria és a meglévő Parametric 3D Studio között legyen stabil, verziózott adatátadási út. A lézeres tervezésben elkészített kontúrokból később 3D nyomtatható testek készülhessenek, miközben a 2D és 3D modulok saját szerkesztési feladataikat megtartják.

Nem készítünk második dokumentummodellt:
- a 2D oldal forrása a Vector Document v9;
- a 3D oldal forrása a Parametric Scene v1;
- a kettő között külön, validált adapterek dolgoznak;
- a gyártásra kész zárt test ellenőrzését a meglévő mesh-validátor végzi.

## 2. Koordináta- és geometriai szerződés

- 2D profil: XY sík, milliméterben.
- 3D jelenet: XYZ koordináták, Z a felfelé irány.
- A 2D kontúr origója és 3D elhelyezése explicit transzformációval történik.
- A külső kontúrok és lyukak compoundPath szerkezetben maradnak; a lyukak nem válhatnak kitöltött testté.
- Csak véges koordinátájú, önmetszésmentes, topológiailag validált profil adható át.
- A geometriai forrásazonosítók és M06 provenance metaadatok megőrzendők.

## 3. Javasolt fejlesztési bontás

### M08.1 – Integrációs audit
- A Parametric Scene v1, Manifold kernel, mesh validátor és Vector Document v9 közötti adatút dokumentálása.
- A Manifold 3D könyvtár pontos API- és memória-életciklusának tesztelése.
- A 2D profilokhoz szükséges lyukas poligon trianguláció/extrudálás technológiai döntése.

### M08.2 – 2D Profile Adapter
- CompoundPath külső kontúrok és lyukak normalizálása.
- XY mm profilobjektum, orientáció, bounds és provenance.
- Több, egymástól független külső kontúr külön profilként kezelése.
- Érvénytelen vagy önmetsző profil elutasítása, diagnosztikai riporttal.

### M08.3 – Extrusion Kernel
- Z irányú, állítható vastagságú extrudálás.
- Felső/alsó fedőfelület és oldalfalak zárt, konzisztens hálója.
- Lyukak megőrzése és topológiai ellenőrzése.
- A létrejött háló független zárt-háló validálása és térfogat-összevetése.

### M08.4 – 3D Boolean integráció
- A meglévő Manifold 3D kernel újrafelhasználása union/subtract/intersect műveletekhez.
- 2D Vector Engine Boolean és 3D Manifold Boolean felelősségi határának rögzítése.
- Hibatűrő üres/érintkező/koplanáris bemeneti esetek és WASM memóriafelszabadítás tesztje.

### M08.5 – Parametric Studio adapter
- Profilból Parametric Scene objektum vagy mesh asset létrehozása.
- A forrás Vector Document és a létrejött 3D objektum közötti provenance kapcsolat.
- Paraméterezett vastagság és későbbi módosítás esetén újragenerálható kapcsolat.

### M08.6 – Felület és munkafolyamat
- Vector Editor → 3D előnézet átadás.
- 3D szerkesztésből visszajelzés a 2D profil hibáiról.
- Mobil és desktop használat, progress és hibaállapotok.

### M08.7 – Regresszió és export
- Téglalap, kör, összetett kontúr, több lyuk, több külső sziget és degenerált profil tesztje.
- STL/3MF export és független mesh-validáció.
- Régi Vector Document v9 és Parametric Scene v1 kompatibilitás.
- Böngészős elfogadási teszt és valós slicer-próba.

## 4. Belépési feltételek

M08 implementáció csak akkor indulhat, ha:
1. M07 Geometry Core és VectorEngine API elfogadott és stabil.
2. A 2D Boolean/Offset támogatás vagy annak tudatosan korlátozott első scope-ja rögzített.
3. SVG export/import és M06 → Engine integráció tesztelt.
4. A lézeres editor Engine tranzakciói és parancsai regresszióval védettek.
5. A teljes M07.8 CI és böngészős elfogadás lezárult.

## 5. Nyitott technológiai döntések

- Lyukas 2D profil triangulációja: saját algoritmus helyett ellenőrzött, licencelt és karbantartott megoldás kiválasztása.
- Extrudálás: közvetlen Manifold cross-section/extrude API vagy ellenőrzött triangulált mesh út.
- A parametrikus eredmény tárolása: paraméterekből újragenerált test vagy csak mesh snapshot; a preferált irány a reprodukálható paraméterezett forrás.
- Több külső kontúr és egymásba ágyazott szigetek reprezentációja.

