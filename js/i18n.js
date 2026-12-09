/**
 * js/i18n.js
 * Többnyelvű (HU / EN) fordítási rendszer a felülethez, menühöz, alakzatokhoz,
 * 2D előnézetekhez és paraméterpanelekhez.
 */

const STORAGE_KEY = "studio_3d_lang_v1";

const TRANSLATIONS = {
  hu: {
    "home.kicker": "3D STL STÚDIÓ / MUNKATÉR",
    "home.title": "Mivel szeretnél dolgozni?",
    "home.description": "Válassz kategóriát, majd nyisd meg a hozzá tartozó 3D eszközt. A stúdió egy helyen gyűjti a modellezést, az AI-generálást és a nyomtatás-előkészítést.",
    "home.categories": "Eszközkategóriák",
    "home.categoryCount": "7 fő kategória",
    "home.notice": "A meglévő Litofán és Dombormű eszközök már megnyithatók. A többi kategória fokozatosan kap működő generátorokat.",
    "nav.cat.ai": "AI 3D",
    "nav.cat.generators": "Generátorok",
    "nav.cat.texture": "Textúrák",
    "nav.cat.mesh": "Háló",
    "nav.cat.print": "Nyomtatás",
    "nav.cat.convert": "Konvertálás",
    "nav.cat.viewer": "Nézegetők",
    "category.ai": "AI 3D modellgenerátorok",
    "category.aiItems": "Kép → 3D · Szöveg → 3D · Kép + szöveg · Több nézet · Karakterek · Állatok · Épületek",
    "category.openAi": "AI 3D Stúdió megnyitása",
    "category.generators": "3D generátorok",
    "category.generatorItems": "Dombormű · 3D szöveg · Logó · Figurák · Paraméteres alakzatok · Tárgyak",
    "category.openEmboss": "Dombormű megnyitása",
    "category.texture": "Textúrázás és UV-eszközök",
    "category.textureItems": "Anyagok · Színezés · Textúrázás · UV-kezelés",
    "category.mesh": "Háló és nyomtatás-előkészítés",
    "category.meshItems": "Háló javítása · Manifold ellenőrzés · Méretezés · Üregesítés · Falvastagság · Optimalizálás",
    "category.print": "3D nyomtatási generátorok",
    "category.printItems": "Litofán · Fogaskerék · Doboz · Lámpa · Kulcstartó · Kiszúróforma",
    "category.openLitho": "Litofán készítő megnyitása",
    "category.convert": "3D fájlkonverterek",
    "category.convertItems": "STL · OBJ · 3MF · GLB / glTF · PLY",
    "category.viewer": "3D nézegetők",
    "category.viewerItems": "Modellmegnyitás · 360° forgatás · Nagyítás · Méretek és modelladatok",
    "category.planned": "Tervezett kategória",
    "category.comingSoon": "Hamarosan",
    "menu.accountSettings": "Fiók és beállítások",
    "menu.accountProfile": "Fiók és profil",
    "menu.settings": "Alapbeállítások",
    "menu.appearance": "Megjelenés",
    "menu.personalize": "Személyre szabás",
    "app.title": "3D STL Stúdió",
    "nav.back": "Vissza az előző oldalra",
    "menu.navigation": "Eszközkategóriák",
    "nav.shapes": "Alakzatok",
    "nav.projects": "Projektek",
    "ui.language": "Nyelv",
    "ui.profile": "Profil",
    "ui.searchPlaceholder": "Keresés a készletben...",
    "ui.collapseMenu": "Menü összecsukása",
    "ui.menu": "Menü",
    "ui.close": "Bezárás",
    "ui.historyQuota": "Előzmény keret",
    "ui.uploadImage": "Kép feltöltése",
    "ui.activeShape": "Alakzat",
    "ui.noImageLoaded": "Alap minta (nincs kép)",
    "ui.imageLoaded": "{name} ({w}×{h}px)",
    "ui.settings": "Beállítások",
    "ui.touchHint": "1 ujj: forgatás · 2 ujj: nagyítás (pinch zoom)",
    "settings.interactionTitle": "Érintési beállítások",
    "settings.pullRefresh": "Lehúzásos frissítés",
    "settings.pullRefreshHint": "Bekapcsolva a felső sávon lefelé húzva frissítheted az oldalt. A modellasztal érintésvezérlését nem módosítja.",
    "settings.screenshotNote": "A képernyőkép készítését a böngésző vagy az Android szabályozza; ezt a weboldal nem tudja engedélyezni vagy letiltani.",
    "profile.title": "Profil és előfizetés",
    "profile.activeMode": "Aktív mód",
    "profile.modeLitho": "Litofán",
    "profile.modeEmbossTwoSided": "Dombor (kétoldalas, tükrözött)",
    "profile.frame": "Keret",
    "profile.frameOn": "Külső {outer} mm / Belső {inner} mm",
    "profile.frameOff": "Kikapcsolva",
    "profile.shape": "Alakzat",

    "badge.emboss": "Dombor",
    "badge.lithophane": "Litofán",

    "cat.generators": "Módok / Generátorok",
    "cat.shapes_basic": "Alap alakzatok",
    "cat.shapes_polygons": "Sokszögek",
    "cat.shapes_arcs_symbols": "Ívek és szimbólumok",
    "cat.shapes_3d": "Térbeli formák",

    "tool.emboss": "Dombor (kétoldalas)",
    "tool.lithophane": "Litofán",

    "shape.rect": "Téglalap / Négyzet",
    "shape.rect_rounded": "Lekerekített négyszög",
    "shape.circle": "Kör medál",
    "shape.oval": "Ovális / Ellipszis",
    "shape.triangle": "Háromszög",
    "shape.rhombus": "Rombusz",
    "shape.trapezoid": "Trapéz",
    "shape.pentagon": "Ötszög",
    "shape.hexagon": "Hatszög",
    "shape.heptagon": "Hétszög",
    "shape.octagon": "Nyolcszög",
    "shape.dodecagon": "Tizenkétszög",
    "shape.semicircle": "Félkör",
    "shape.ring": "Körgyűrű",
    "shape.crescent": "Félhold",
    "shape.star_5": "5 ágú csillag",
    "shape.star_multi": "Többágú csillag",
    "shape.heart": "Szív",
    "shape.cross": "Kereszt",
    "shape.arrow": "Nyíl",
    "shape.banner": "Szalag / Banner",
    "shape.cylinder": "Henger",
    "shape.cone": "Kúp",
    "shape.sphere": "Gömb",
    "shape.pyramid": "Gúla / Hasáb",

    "preview2d.title": "2D előnézetek (Eredeti & Maszk)",
    "preview2d.original": "Eredeti kép",
    "preview2d.empty": "Alap minta",
    "preview2d.masked": "Belső margó + alakzat maszk",

    "group.modeSize": "Mód és méretek",
    "param.mode": "Munkamód",
    "modeOpt.emboss": "Dombor (medál / érme)",
    "modeOpt.lithophane": "Litofán (átvilágítós)",
    "param.widthMm": "Szélesség",
    "param.heightMm": "Magasság",
    "param.maintainAspect": "Képarány megtartása",
    "param.innerMarginPx": "Belső margó",

    "group.frame": "3D Keret (külső és belső átmérő)",
    "param.frameEnabled": "Keret generálása az alakzat köré",
    "param.frameOuterDia": "Külső átmérő",
    "param.frameInnerDia": "Belső átmérő",
    "param.frameInnerZ": "Belső keret Z-eltolás",
    "param.frameOuterZ": "Külső keret Z-eltolás",

    "group.litho": "Litofán falvastagság",
    "param.minThick": "Legvékonyabb (világos)",
    "param.maxThick": "Legvastagabb (sötét)",
    "param.backlit": "Háttérvilágítás szimuláció",

    "group.emboss": "Dombor vastagság és kétoldalas minta",
    "param.baseThick": "Alaplap vastagság",
    "param.reliefDepth": "Dombormű kiemelkedés",
    "param.twoSided": "Kétoldalas domborítás (mindkét oldal)",
    "param.reliefSides": "Domborítás oldala",
    "param.reliefOneSide": "Egyoldalas domborítás",
    "param.reliefTwoSides": "Kétoldalas domborítás (mindkét oldal színes)",
    "param.mirrorBack": "Hátoldali minta vízszintes tükrözése",
    "param.invertRelief": "Világos részek emelkedjenek (alap: sötét kiemelkedő)",
    "param.material": "Anyag / szín",
    "mat.pla_white": "PLA Fehér",
    "mat.silk_white": "Selyem fehér",
    "mat.gold": "Arany",
    "mat.bronze": "Bronz",
    "mat.marble": "Márvány",

    "group.extra": "Képillesztés, eltolás, élsimítás és STL",
    "param.zoomPct": "Nagyítás",
    "param.offsetX": "Kép eltolás X tengelyen",
    "param.offsetY": "Kép eltolás Y tengelyen",
    "param.smoothPct": "Szél- és felületsimítás",
    "param.flipH": "Vízszintes tükrözés",
    "param.printColorMode": "Nyomtatási színmód",
    "print.grayscale": "Fekete-fehér",
    "print.color": "Színes",
    "print.colorPaper": "Színes, fehér háttérrel",
    "print.material": "Egyszínű – kiválasztott anyag",
    "projects.title": "Saját projektek",
    "projects.subtitle": "Mentsd el a munkádat, és folytasd később.",
    "projects.name": "Projekt neve",
    "projects.namePlaceholder": "Adj nevet a projektnek",
    "projects.save": "Munka mentése",
    "projects.saveAsNew": "Mentés új néven",
    "projects.savedProjects": "Saját munkáim",
    "projects.localOnly": "A projektek ezen a böngészőn tárolódnak.",
    "projects.nameRequired": "A mentéshez adj nevet a projektnek.",
    "projects.saving": "Mentés folyamatban…",
    "projects.saved": "A projekt sikeresen elmentve.",
    "projects.saveFailed": "A projekt mentése nem sikerült.",
    "projects.empty": "Még nincs elmentett projekted.",
    "projects.noImage": "Nincs hozzá forráskép",
    "projects.open": "Munka megnyitása",
    "projects.delete": "Eltávolítás",
    "projects.confirmDelete": "Biztosan törlöd ezt a projektet: {name}?",
    "projects.opened": "A projekt betöltve.",
    "projects.deleted": "A projekt törölve.",
    "projects.operationFailed": "A művelet nem sikerült.",
    "projects.listFailed": "A projektek listája nem tölthető be.",
    "projects.invalidImage": "A forráskép mérete nem olvasható.",
    "projects.imageReadFailed": "A forráskép nem olvasható.",
    "projects.imageSaveFailed": "A forráskép nem menthető.",
    "projects.notFound": "A projekt nem található.",
    "projects.noImageToOpen": "Ehhez a projekthez nem tartozik forráskép.",
    "projects.imageDecodeFailed": "A projekt képe nem tölthető be; a jelenlegi munka változatlan maradt.",
    "projects.savedAsNew": "A projekt másolata elmentve.",
    "projects.saveCurrent": "Jelenlegi munka mentése",
    "projects.saveHint": "Nevezd el a projektet, hogy később könnyen megtaláld.",
    "btn.exportStl": "Bináris STL letöltése"
  },

  en: {
    "home.kicker": "3D STL STUDIO / WORKSPACE",
    "home.title": "What would you like to create?",
    "home.description": "Choose a category, then open its 3D tool. The studio brings modeling, AI generation, and print preparation together in one place.",
    "home.categories": "Tool categories",
    "home.categoryCount": "7 main categories",
    "home.notice": "Lithophane and Emboss tools are already available. Working generators will be added to the other categories gradually.",
    "nav.cat.ai": "AI 3D",
    "nav.cat.generators": "Generators",
    "nav.cat.texture": "Textures",
    "nav.cat.mesh": "Mesh",
    "nav.cat.print": "Printing",
    "nav.cat.convert": "Convert",
    "nav.cat.viewer": "Viewers",
    "category.ai": "AI 3D generators",
    "category.aiItems": "Image → 3D · Text → 3D · Image + text · Multi-view · Characters · Animals · Buildings",
    "category.openAi": "Open AI 3D Studio",
    "category.generators": "3D generators",
    "category.generatorItems": "Relief · 3D text · Logos · Figures · Parametric shapes · Objects",
    "category.openEmboss": "Open Emboss",
    "category.texture": "Texturing & UV tools",
    "category.textureItems": "Materials · Coloring · Texturing · UV editing",
    "category.mesh": "Mesh & print preparation",
    "category.meshItems": "Mesh repair · Manifold check · Scaling · Hollowing · Wall thickness · Optimization",
    "category.print": "3D printing generators",
    "category.printItems": "Lithophane · Gears · Boxes · Lamps · Keychains · Cookie cutters",
    "category.openLitho": "Open Lithophane Studio",
    "category.convert": "3D file converters",
    "category.convertItems": "STL · OBJ · 3MF · GLB / glTF · PLY",
    "category.viewer": "3D viewers",
    "category.viewerItems": "Open models · 360° rotation · Zoom · Dimensions & model data",
    "category.planned": "Planned category",
    "category.comingSoon": "Coming soon",
    "menu.accountSettings": "Account & settings",
    "menu.accountProfile": "Account & profile",
    "menu.settings": "Preferences",
    "menu.appearance": "Appearance",
    "menu.personalize": "Personalization",
    "app.title": "3D STL Studio",
    "nav.back": "Back to previous page",
    "menu.navigation": "Tool categories",
    "nav.shapes": "Shapes",
    "nav.projects": "Projects",
    "ui.language": "Language",
    "ui.profile": "Profile",
    "ui.searchPlaceholder": "Search in catalog...",
    "ui.collapseMenu": "Collapse menu",
    "ui.menu": "Menu",
    "ui.close": "Close",
    "ui.historyQuota": "History quota",
    "ui.uploadImage": "Upload image",
    "ui.activeShape": "Shape",
    "ui.noImageLoaded": "Default sample (no image)",
    "ui.imageLoaded": "{name} ({w}×{h}px)",
    "ui.settings": "Settings",
    "ui.touchHint": "1 finger: rotate · 2 fingers: pinch zoom",
    "settings.interactionTitle": "Touch settings",
    "settings.pullRefresh": "Pull to refresh",
    "settings.pullRefreshHint": "When enabled, pull down on the top bar to reload the page. Model-table touch controls are unaffected.",
    "settings.screenshotNote": "Screenshots are controlled by the browser or Android; this website cannot enable or disable them.",
    "profile.title": "Profile & subscription",
    "profile.activeMode": "Active mode",
    "profile.modeLitho": "Lithophane",
    "profile.modeEmbossTwoSided": "Emboss (two-sided, mirrored)",
    "profile.frame": "Frame",
    "profile.frameOn": "Outer {outer} mm / Inner {inner} mm",
    "profile.frameOff": "Disabled",
    "profile.shape": "Shape",

    "badge.emboss": "Emboss",
    "badge.lithophane": "Lithophane",

    "cat.generators": "Modes / Generators",
    "cat.shapes_basic": "Basic shapes",
    "cat.shapes_polygons": "Polygons",
    "cat.shapes_arcs_symbols": "Arcs & symbols",
    "cat.shapes_3d": "3D forms",

    "tool.emboss": "Emboss (two-sided)",
    "tool.lithophane": "Lithophane",

    "shape.rect": "Rectangle / Square",
    "shape.rect_rounded": "Rounded rectangle",
    "shape.circle": "Circle medallion",
    "shape.oval": "Oval / Ellipse",
    "shape.triangle": "Triangle",
    "shape.rhombus": "Rhombus",
    "shape.trapezoid": "Trapezoid",
    "shape.pentagon": "Pentagon",
    "shape.hexagon": "Hexagon",
    "shape.heptagon": "Heptagon",
    "shape.octagon": "Octagon",
    "shape.dodecagon": "Dodecagon",
    "shape.semicircle": "Semicircle",
    "shape.ring": "Ring",
    "shape.crescent": "Crescent",
    "shape.star_5": "5-point star",
    "shape.star_multi": "Multi-point star",
    "shape.heart": "Heart",
    "shape.cross": "Cross",
    "shape.arrow": "Arrow",
    "shape.banner": "Ribbon / Banner",
    "shape.cylinder": "Cylinder",
    "shape.cone": "Cone",
    "shape.sphere": "Sphere",
    "shape.pyramid": "Pyramid / Prism",

    "preview2d.title": "2D previews (Original & Mask)",
    "preview2d.original": "Original image",
    "preview2d.empty": "Default sample",
    "preview2d.masked": "Inner margin + shape mask",

    "group.modeSize": "Mode & dimensions",
    "param.mode": "Work mode",
    "modeOpt.emboss": "Emboss (medallion / coin)",
    "modeOpt.lithophane": "Lithophane (backlit)",
    "param.widthMm": "Width",
    "param.heightMm": "Height",
    "param.maintainAspect": "Maintain image aspect ratio",
    "param.innerMarginPx": "Inner margin",

    "group.frame": "3D Frame (outer & inner diameter)",
    "param.frameEnabled": "Generate frame around shape",
    "param.frameOuterDia": "Outer diameter",
    "param.frameInnerDia": "Inner diameter",
    "param.frameInnerZ": "Inner frame Z offset",
    "param.frameOuterZ": "Outer frame Z offset",

    "group.litho": "Lithophane wall thickness",
    "param.minThick": "Thinnest (bright)",
    "param.maxThick": "Thickest (dark)",
    "param.backlit": "Backlight simulation",

    "group.emboss": "Emboss thickness & two-sided relief",
    "param.baseThick": "Base thickness",
    "param.reliefDepth": "Relief depth",
    "param.twoSided": "Two-sided relief (both sides)",
    "param.reliefSides": "Relief sides",
    "param.reliefOneSide": "One-sided relief",
    "param.reliefTwoSides": "Two-sided relief (both sides colored)",
    "param.mirrorBack": "Mirror back side horizontally",
    "param.invertRelief": "Raise bright areas (default: dark raised)",
    "param.material": "Material / color",
    "mat.pla_white": "PLA White",
    "mat.silk_white": "Silk White",
    "mat.gold": "Gold",
    "mat.bronze": "Bronze",
    "mat.marble": "Marble",

    "group.extra": "Image fit, offset, smoothing & STL",
    "param.zoomPct": "Zoom",
    "param.offsetX": "Offset X axis",
    "param.offsetY": "Offset Y axis",
    "param.smoothPct": "Edge & surface smoothing",
    "param.flipH": "Flip horizontally",
    "param.printColorMode": "Print color mode",
    "print.grayscale": "Grayscale",
    "print.color": "Full color",
    "print.colorPaper": "Color with white background",
    "print.material": "Single color – selected material",
    "projects.title": "My projects",
    "projects.subtitle": "Save your work and continue later.",
    "projects.name": "Project name",
    "projects.namePlaceholder": "Name your project",
    "projects.save": "Save work",
    "projects.saveAsNew": "Save under a new name",
    "projects.savedProjects": "My work",
    "projects.localOnly": "Projects are stored in this browser.",
    "projects.nameRequired": "Enter a name before saving.",
    "projects.saving": "Saving…",
    "projects.saved": "Project saved successfully.",
    "projects.saveFailed": "Could not save the project.",
    "projects.empty": "You have no saved projects yet.",
    "projects.noImage": "No source image attached",
    "projects.open": "Open work",
    "projects.delete": "Remove",
    "projects.confirmDelete": "Are you sure you want to delete this project: {name}?",
    "projects.opened": "Project loaded.",
    "projects.deleted": "Project deleted.",
    "projects.operationFailed": "The operation failed.",
    "projects.listFailed": "Could not load the project list.",
    "projects.invalidImage": "The source image dimensions could not be read.",
    "projects.imageReadFailed": "The source image could not be read.",
    "projects.imageSaveFailed": "The source image could not be saved.",
    "projects.notFound": "Project not found.",
    "projects.noImageToOpen": "This project has no source image.",
    "projects.imageDecodeFailed": "The project image could not be loaded; the current work was left unchanged.",
    "projects.savedAsNew": "Project copy saved.",
    "projects.saveCurrent": "Save current work",
    "projects.saveHint": "Give your project a name so you can find it later.",
    "btn.exportStl": "Download binary STL"
  }
};

let currentLang = "hu";
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved && TRANSLATIONS[saved]) {
    currentLang = saved;
  } else if (navigator.language && navigator.language.toLowerCase().startsWith("en")) {
    currentLang = "en";
  }
} catch (_) {}

export function getLanguage() {
  return currentLang;
}

export function setLanguage(lang) {
  if (!TRANSLATIONS[lang]) return currentLang;
  currentLang = lang;
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch (_) {}
  applyTranslationsToDOM();
  return currentLang;
}

export function t(key, params = {}) {
  const dict = TRANSLATIONS[currentLang] || TRANSLATIONS.hu;
  const fallback = TRANSLATIONS.hu;
  let str = dict[key] ?? fallback[key] ?? key;
  for (const [k, v] of Object.entries(params)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}

export function applyTranslationsToDOM(root = document) {
  document.documentElement.lang = currentLang;

  root.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  });

  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (key) el.setAttribute("placeholder", t(key));
  });

  root.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    if (key) el.setAttribute("title", t(key));
  });
}
