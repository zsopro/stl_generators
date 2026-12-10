export const FONT_CATALOG = [
  { id: "helvetiker_regular", label: "Helvetiker – klasszikus", category: "Alap", kind: "three", file: "helvetiker_regular.typeface.json", preview: "Arial, sans-serif" },
  { id: "helvetiker_bold", label: "Helvetiker – vastag", category: "Alap", kind: "three", file: "helvetiker_bold.typeface.json", preview: "Arial, sans-serif" },
  { id: "optimer_regular", label: "Optimer – elegáns", category: "Alap", kind: "three", file: "optimer_regular.typeface.json", preview: "Cinzel, serif" },
  { id: "optimer_bold", label: "Optimer – karakteres", category: "Alap", kind: "three", file: "optimer_bold.typeface.json", preview: "Cinzel, serif" },
  { id: "gentilis_regular", label: "Gentilis – talpas", category: "Alap", kind: "three", file: "gentilis_regular.typeface.json", preview: "Lora, serif" },
  { id: "gentilis_bold", label: "Gentilis – félkövér talpas", category: "Alap", kind: "three", file: "gentilis_bold.typeface.json", preview: "Lora, serif" },
  { id: "droid_sans_regular", label: "Droid Sans – modern", category: "Alap", kind: "three", file: "droid/droid_sans_regular.typeface.json", preview: "Droid Sans, sans-serif" },
  { id: "droid_sans_bold", label: "Droid Sans – erős", category: "Alap", kind: "three", file: "droid/droid_sans_bold.typeface.json", preview: "Droid Sans, sans-serif" },
  { id: "droid_serif_regular", label: "Droid Serif – könyvszerű", category: "Alap", kind: "three", file: "droid/droid_serif_regular.typeface.json", preview: "Droid Serif, serif" },
  { id: "droid_serif_bold", label: "Droid Serif – hangsúlyos", category: "Alap", kind: "three", file: "droid/droid_serif_bold.typeface.json", preview: "Droid Serif, serif" },
  { id: "bebas_neue", label: "Bebas Neue – plakát", category: "Modern", kind: "opentype", file: "https://raw.githubusercontent.com/google/fonts/main/ofl/bebasneue/BebasNeue-Regular.ttf", preview: "Bebas Neue, sans-serif" },
  { id: "oswald", label: "Oswald – keskeny", category: "Modern", kind: "opentype", file: "https://raw.githubusercontent.com/google/fonts/main/ofl/oswald/Oswald%5Bwght%5D.ttf", preview: "Oswald, sans-serif" },
  { id: "montserrat", label: "Montserrat – geometrikus", category: "Modern", kind: "opentype", file: "https://raw.githubusercontent.com/google/fonts/main/ofl/montserrat/Montserrat%5Bwght%5D.ttf", preview: "Montserrat, sans-serif" },
  { id: "orbitron", label: "Orbitron – futurisztikus", category: "Műszaki", kind: "opentype", file: "https://raw.githubusercontent.com/google/fonts/main/ofl/orbitron/Orbitron%5Bwght%5D.ttf", preview: "Orbitron, sans-serif" },
  { id: "bungee", label: "Bungee – tömbös", category: "Dekoratív", kind: "opentype", file: "https://raw.githubusercontent.com/google/fonts/main/ofl/bungee/Bungee-Regular.ttf", preview: "Bungee, sans-serif" },
  { id: "pacifico", label: "Pacifico – kézírásos", category: "Kézírásos", kind: "opentype", file: "https://raw.githubusercontent.com/google/fonts/main/ofl/pacifico/Pacifico-Regular.ttf", preview: "Pacifico, cursive" },
  { id: "lobster", label: "Lobster – retro script", category: "Kézírásos", kind: "opentype", file: "https://raw.githubusercontent.com/google/fonts/main/ofl/lobster/Lobster-Regular.ttf", preview: "Lobster, cursive" },
  { id: "playfair_display", label: "Playfair Display – klasszikus", category: "Talpas", kind: "opentype", file: "https://raw.githubusercontent.com/google/fonts/main/ofl/playfairdisplay/PlayfairDisplay%5Bwght%5D.ttf", preview: "Playfair Display, serif" },
  { id: "cormorant_garamond", label: "Cormorant Garamond – finom", category: "Talpas", kind: "opentype", file: "https://raw.githubusercontent.com/google/fonts/main/ofl/cormorantgaramond/CormorantGaramond%5Bwght%5D.ttf", preview: "Cormorant Garamond, serif" },
  { id: "special_elite", label: "Special Elite – írógép", category: "Vintage", kind: "opentype", file: "https://raw.githubusercontent.com/google/fonts/main/apache/specialelite/SpecialElite-Regular.ttf", preview: "Special Elite, monospace" }
];

export const FONT_BY_ID = Object.fromEntries(FONT_CATALOG.map(font => [font.id, font]));
export const DEFAULT_FONT_ID = "helvetiker_bold";
export const getFontDefinition = id => FONT_BY_ID[id] || FONT_BY_ID[DEFAULT_FONT_ID];
export const getFontLabel = id => getFontDefinition(id).label;
