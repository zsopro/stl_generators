/**
 * Navigation-only configuration for the shared PlatformHeader.
 * Existing CSS class names are preserved so this refactor does not alter appearance.
 */
export const platformHeaderConfigs = Object.freeze({
  brandDefaults: { brandHref: "./projects.html?view=workshop" },
  category: {
    headerClass: "category-topbar studio-site-header",
    brandClass: "category-brand studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "STL Generators",
    brandLabel: "STL Generators",
    backLabel: "Műhely",
    backHref: "./projects.html?view=workshop",
    backClass: "studio-parent-back"
  },
  import: {
    headerClass: "iw-topbar studio-site-header",
    brandClass: "iw-brand studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Háló és nyomtatás-előkészítés kategóriához",
    backLabel: "Háló kategória",
    backHref: "./category.html?category=mesh",
    backClass: "iw-back"
  },
  keychain: {
    headerClass: "top studio-site-header",
    brandClass: "studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Generátorok kategóriához",
    backLabel: "Generátorok",
    backHref: "./category.html?category=generators",
    backClass: "top-back"
  },
  laserImageWizard: {
    headerClass: "wizard-header studio-site-header",
    brandClass: "studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Lézer kategóriához",
    backLabel: "Lézer",
    backHref: "./category.html?category=laser",
    backClass: "wizard-back"
  },
  laserVector: {
    headerClass: "lv-top studio-site-header",
    brandClass: "lv-brand studio-brand",
    markClass: "lv-brand-mark studio-brand-mark",
    titleClass: "lv-brand-title studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Lézer kategóriához",
    backLabel: "Lézer",
    backHref: "./category.html?category=laser",
    backClass: "lv-back"
  },
  photoRestoration: {
    headerClass: "topbar studio-site-header",
    brandClass: "brand-lockup studio-brand",
    markClass: "brand-mark studio-brand-mark",
    titleClass: "brand-title studio-brand-title",
    brandTitle: "Photo Restoration Studio",
    brandLabel: "STL Generators – Képjavító Studio",
    backLabel: "Kép",
    backHref: "./category.html?category=image",
    backClass: "parametric-header-back",
    wrapperClass: "topbar-left"
  },
  parametric3d: {
    headerClass: "topbar studio-site-header",
    brandClass: "brand-lockup studio-brand",
    markClass: "brand-mark studio-brand-mark",
    titleClass: "brand-title studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Generátorok kategóriához",
    backLabel: "Generátorok",
    backHref: "./category.html?category=generators",
    backClass: "parametric-header-back",
    wrapperClass: "topbar-left"
  },
  testlab: {
    headerClass: "tl-topbar studio-site-header",
    brandClass: "tl-brand studio-brand",
    markClass: "studio-brand-mark",
    titleClass: "studio-brand-title",
    brandTitle: "3D STL Stúdió",
    brandLabel: "Vissza a Háló kategóriához",
    backLabel: "Háló",
    backHref: "./category.html?category=mesh",
    backClass: "tl-back"
  }
});

export function getPlatformHeaderConfig(pageId) {
  const config = platformHeaderConfigs[pageId];
  if (!config) throw new Error(`Unknown platform header configuration: ${pageId}`);
  return { ...platformHeaderConfigs.brandDefaults, ...config };
}
