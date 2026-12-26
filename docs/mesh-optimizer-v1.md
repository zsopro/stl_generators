# 3D eszközoptimalizáló – első kiadás

## Elérhetőség

- Menü: Műhely → 3D optimalizálás → 3D eszközoptimalizáló
- Oldal: `mesh-optimizer.html`
- UI: `js/meshOptimizerStudio.js`
- Algoritmus: `js/meshOptimization.js`
- Tesztek: `tests/mesh-optimization.test.js`

## Mit végez el?

A `optimizeGenericAsset` új Generic Asset objektumot állít elő; a forrásobjektumot és annak typed array bufferjeit nem módosítja.

1. Összevonja az azonos vagy a megadott milliméteres tolerancián belül azonos helyen lévő csúcsokat, de csak akkor, ha a normál-, UV- és színattribútumok is megegyeznek.
2. Eltávolítja az ismétlődő indexű vagy a területküszöb alatti degenerált háromszögeket.
3. Eltávolítja az azonos irányítású, azonos anyaghoz rendelt duplikált lapokat.
4. Az eltávolítás után nem használt csúcsokat tömöríti.
5. Megőrzi a mesh anyaglistáját, háromszög-anyag hozzárendeléseit, transzformját, normáljait, UV-it és színcsatornáit.

Az ellentétes irányítású háromszögek külön maradnak; eltérő anyaghoz rendelt azonos geometriájú lapok sem kerülnek automatikusan összevonásra.

## Biztonsági korlátok

- A koordináták a Generic Asset szerződés szerint mm-ben vannak.
- Az alapértelmezett csúcsösszevonási tűrés 0,00001 mm.
- A művelet nem változtatja meg az élhosszt, a felület alakját vagy a háromszögek számát decimálás útján.
- Ha minden lap eltávolításra kerülne, a művelet hibával leáll; üres modellt nem exportál.
- A tisztítás nem bizonyít manifold geometriát vagy nyomtathatóságot. Export előtt a QAE/IMR diagnosztika továbbra is szükséges.
- Az optimalizálás a `js/meshOptimizationWorker.js` modulmunkásban fut, ha a böngésző támogatja a Web Worker API-t; támogatás hiányában szinkron fallback működik. A bemeneti Generic Asset strukturált klónozása miatt nagy hálóknál többletmemória kell.

## Ami még nincs kész a C területből

- geometriai hibakorlátos edge-collapse decimation;
- automatikus LOD-szintek és LOD átmenetek;
- instancing és draw-call optimalizálás;
- impostor atlasz (albedo/normal/depth) és shader;
- scene profiler, memória- és render benchmark;
- forgatható bemutató és GIF export.

Ezeket a funkciókat nem jelöljük késznek a tisztító algoritmus elkészülte miatt.
