# Munkamenet- és nézetdiagnosztika

## Cél
A `js/sessionDiagnostics.js` adatminimalizált, kliensoldali diagnosztikai naplót biztosít a munkamenet-felismerés, az oldalbetöltések és a mobil/asztali nézetváltás vizsgálatához. A modul a későbbi hibakereséshez is újrahasználható alap.

## Rögzített események
- `page-load`, `pageshow`, `pagehide`
- `viewport-resize` és `visibility-change`
- belső hivatkozásra kattintás (csak céloldal útvonala)
- munkamenet-ellenőrzés és elfogadás/elutasítás
- munkamenet mentési kísérlet, az írási helyek és a visszaolvasás eredménye
- bejelentkezési folyamat eseményei (űrlapértékek nélkül)

A környezeti adatok között csak az oldal útvonala, a viewport és képernyő mérete, a devicePixelRatio, a láthatósági állapot és az érintéses mutató jelzése szerepel.

## Adatvédelem és működés
- Jelszót, azonosítót, űrlapértéket, gépelt szöveget és teljes URL-queryt nem rögzít.
- A napló külön kulcs alatt, legfeljebb 80 eseményig tárolódik: `stlGeneratorsDiagnosticsV1`.
- A diagnosztika nem módosítja, nem hosszabbítja meg és nem törli a munkamenetet.
- Ha a diagnosztikai napló nem írható, a működés a konzolra történő naplózással folytatódik; a session-kezelést nem blokkolja.
- Ez böngészőoldali hibakeresés, nem biztonsági napló és nem szerveroldali audit.

## Használat
A böngésző fejlesztői konzoljában:
```js
STLSessionDiagnostics.getEvents()
STLSessionDiagnostics.exportJSON()
STLSessionDiagnostics.clear()
```

A `exportJSON()` eredményét JSON-fájlként vagy szövegként lehet megőrizni és hibakereséskor megosztani. A napló összehasonlításához:
1. Töröld a korábbi naplót.
2. Jelentkezz be, majd azonnal válts Chrome-ban nézetet.
3. Jegyezd fel/exportáld a naplót.
4. Ismételd meg úgy, hogy előbb egy almenübe navigálsz.
5. Hasonlítsd össze a `login-success`, `session-check`, `session-rejected`, `viewport-resize` és navigációs eseményeket.

## Integráció
A diagnosztikai scriptet a védett oldalak `<head>` részében, a `sessionManager.js` előtt kell betölteni. A Session Manager csak opcionálisan hívja a diagnosztikai API-t, ezért a modul hiánya nem akadályozhatja a munkamenet-kezelést.
