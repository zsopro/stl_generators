# MAIS – rövid felhasználói átvételi teszt (M0–M9)

Állapot: fejlesztői automatizált tesztek sikeresek; a gyakorlati böngészős és szeletelőprogramos ellenőrzés még szükséges.

## Előkészítés

Készíts elő:
- egy 3MF fájlt legalább 3 különálló objektummal, eltérő nevekkel és legalább két anyagszínnel;
- egy több node-ot tartalmazó GLB fájlt;
- egy OBJ fájlt legalább két `o` vagy `g` szakasszal;
- egy STL fájlt két egymástól fizikailag különálló héjjal.

## Tesztlépések

### 1. Formátumfelismerés
1. Importáld egymás után a négy mintafájlt.
2. Ellenőrizd, hogy a formátum a fájl tényleges tartalma alapján helyesen jelenik-e meg.
3. Nevezd át próbaképpen az egyik fájl kiterjesztését hibásra.

**Elvárt:** a hibás kiterjesztésű fájlt a rendszer utasítsa el, és ne kezdjen hibás importot.

### 2. Alkatrészek és hierarchia
1. Importáld a többobjektumos 3MF-et.
2. Ellenőrizd az objektumneveket, a csoportokat, az alkatrészek darabszámát és a méreteket.
3. Importáld a GLB-t, majd az OBJ-t is.

**Elvárt:** a 3MF objektumai és komponenscsoportjai, a GLB scene/node struktúrája, valamint az OBJ object/group részei külön kártyákon jelenjenek meg. Az STL esetén a fizikailag különálló héjak legyenek külön választhatók.

### 3. Előnézet és szűrés
1. Ellenőrizd, hogy a kártyákon megjelenik-e a geometriai előnézet.
2. Próbáld ki a név szerinti keresést.
3. Szűrj típusra, anyagra és színre.
4. Próbáld ki az összes kijelölését és a kijelölés megfordítását.

**Elvárt:** a kártyák, a számláló és a kijelölés állapota egymással összhangban maradjon.

### 4. Átadás a Mesh Repair munkaterületnek
1. Jelölj ki két különálló alkatrészt.
2. Nyisd meg őket a Mesh Repair munkaterületen.
3. Ellenőrizd a darabszámot, a méreteket és a térbeli elhelyezkedést.
4. Futtasd le a hálódiagnosztikát.

**Elvárt:** csak a kijelölt alkatrészek kerüljenek át; a méretek milliméterben, a tájolás Z-fel koordinátarendszerben legyen helyes. Az eredeti assembly maradjon változatlan.

### 5. Export
1. Exportáld a javított kiválasztást STL formátumba.
2. Az eredeti assemblyből exportáld a kiválasztott részeket külön objektumokat tartalmazó 3MF-ként.
3. Nyisd meg a 3MF-et Bambu Studio-ban.

**Elvárt:** az STL hibamentesen megnyíljon. A 3MF-ben az alkatrészek külön build objektumként jelenjenek meg, a színek és az elhelyezkedés maradjanak helyesek.

## Hibajelentés

Minden hibánál jegyezd fel:
- melyik fájlformátummal történt;
- melyik tesztlépésnél jelentkezett;
- mi volt a várt és a tényleges eredmény;
- lehetőleg csatolj képernyőképet vagy a hibás mintafájlt.

## Ismert korlátozások

- A PLY jelenleg egy összefüggő hálóként jelenik meg, nem több önálló objektumként.
- Az OBJ külső MTL-fájljai és a glTF textúrák képadatainak teljes megőrzése még nem garantált.
- A Mesh Repair munkafolyamat a kiválasztott alkatrészeket egy hálóvá egyesíti; az eredeti assembly külön objektumstruktúrája a forrás assemblyben megmarad, de a javított háló exportja ezt nem feltétlenül őrzi meg.
- A külön objektumos 3MF export megőrzi az objektumhatárokat, a világpozíciót és az anyagszíneket, de az eredeti csoporthierarchiát build objektumokra lapítja, a textúrákat pedig nem ágyazza be.
- A végleges kompatibilitást a Bambu Studio-ban is ellenőrizni kell.
