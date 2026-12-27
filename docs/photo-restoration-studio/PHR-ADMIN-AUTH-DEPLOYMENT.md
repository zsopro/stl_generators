# PHR admin hitelesítés – telepítési konfiguráció

A Diagnostic Validation adminfelület hitelesítése kizárólag a szerveroldali `/api/phr-admin/auth` végponton történik. A böngésző nem kapja meg a jelszót, a munkamenet HttpOnly, Secure és SameSite=Strict cookie-ban él, nyolcórás lejárattal.

## Kötelező szerverkörnyezeti változók

A deployment szolgáltató titkos környezeti változói között állítsd be:

- `PHR_ADMIN_USERNAME`: a már rögzített admin felhasználónév.
- `PHR_ADMIN_PASSWORD`: a már rögzített admin jelszó.
- `PHR_ADMIN_SESSION_SECRET`: legalább 32 véletlen bájtból képzett, különálló, hosszú titok. Ne legyen azonos az admin jelszóval.

Ezeket a GitHub repository fájljaiba, commitba, frontend konfigurációba vagy publikus build változóba tilos beírni. A GitHub Actions secret nem válik automatikusan a webes deployment runtime környezeti változójává; a ténylegesen kiszolgáló platformon kell beállítani. Módosítás után új deployment szükséges.

## Végpontok

- `POST /api/phr-admin/auth`: felhasználónév/jelszó ellenőrzés és session cookie kiadása.
- `GET /api/phr-admin/auth`: session ellenőrzése.
- `DELETE /api/phr-admin/auth`: kijelentkezés és cookie törlése.

A hitelesítés beállítás hiányában fail-closed módon 503 választ ad. Hibás belépés 401 választ ad. A frontend nem tárol jelszót localStorage-ban, nem olvas cookie-t, és nem fogad el URL-paramétert jogosultságként.

## Telepítés előtti ellenőrzőlista

1. A deployment platform támogatja a repository `api/` serverless végpontjait.
2. A három változó a Production és a szükséges Preview környezetben is titkos változóként be van állítva.
3. A site HTTPS-en fut.
4. A login/session/logout végpontok ellenőrzése sikeres.
5. A közvetlen admin URL bejelentkezés nélkül csak a belépési űrlapot mutatja.
6. A session cookie nem olvasható JavaScriptből.
7. Lejárat vagy kijelentkezés után a munkamenet nem használható.

## Korlátok és későbbi szigorítás

A mostani megoldás egyetlen adminfiókhoz készült, a kért átmeneti felhasználónév/jelszó belépés megtartásával. Nincs többfelhasználós szerepkör, jelszócsere UI, tartós brute-force rate limit vagy központi session revocation. Ezek külön biztonsági munkacsomagban szigoríthatók. A rate limitet lehetőleg a deployment platform/WAF szintjén is be kell kapcsolni.

A böngészőben tárolt IndexedDB tanulási adatok nem kerülnek automatikusan a szerverre; a szerveroldali belépés az adminoldalhoz való hozzáférést védi, nem jelent többeszközös szinkront vagy központi adatmentést.


## GitHub Pages admin előnézet (2026-12-27)

A `.github/workflows/phr-admin-pages.yml` workflow a `feature/multicolor-3mf` ágról külön GitHub Pages előnézetet telepít. Csak a `photo-restoration-studio/` könyvtár kerül a Pages artifactba; a teljes repo nem.

Várható oldal:
`https://zsopro.github.io/stl_generators/photo-restoration-studio/admin/diagnostic-validation.html`

Egyszeri GitHub-beállítás:
1. Repository → Settings → Pages.
2. Build and deployment → Source: **GitHub Actions**.
3. Actions fülön a **PHR Admin GitHub Pages Preview** workflow kézi indítása is elérhető (`workflow_dispatch`), a push automatikusan indítja.

**Fontos korlát:** ez statikus UI-előnézet. A GitHub Pages nem futtatja a `/api/phr-admin/auth` Node.js végpontot, így az admin belépés, az IndexedDB-s tanulási munkafolyamat és az adatkezelő funkciók ezen a címen nem aktiválhatók. A felület ezt egyértelműen jelzi, és nem kínál kliensoldali jelszókerülőt. A tényleges admin használathoz a statikus oldallal azonos origin mögött vagy megfelelően konfigurált API URL-lel HTTPS-es serverless/backend szolgáltatás kell; a három `PHR_ADMIN_*` secret kizárólag annak szerveroldali környezetében állítható be.


### Első GitHub Pages telepítés eredménye

- Workflow: `PHR Admin GitHub Pages Preview`
- Run: [52135531248](https://github.com/zsopro/stl_generators/actions/runs/52135531248) – **success**
- A Pages deployment visszaigazolt környezeti címe: `https://zsopro.github.io/stl_generators/`
- Admin előnézet: `https://zsopro.github.io/stl_generators/photo-restoration-studio/admin/diagnostic-validation.html`
- A deploy workflow csak a `photo-restoration-studio/` könyvtárat publikálta, nem a teljes repository-t.
- A Pages UI telepítése sikeres. Ez nem igazolja és nem biztosítja a server-side admin API-t; az oldal statikus előnézeti módban jelzi ezt.
